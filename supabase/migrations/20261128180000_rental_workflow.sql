begin;
create extension if not exists btree_gist with schema extensions;
create function private.can_operate(p_company uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.has_company_permission(p_company,'company.read') and exists(select 1 from public.memberships where company_id=p_company and user_id=auth.uid() and active and role in ('administrator','service_sales'));
$$;
revoke all on function private.can_operate(uuid) from public,anon;
grant execute on function private.can_operate(uuid) to authenticated;
create table public.customers (
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies,
 name text not null check(length(btrim(name)) between 2 and 120), phone text not null default '' check(length(phone)<=40),
 notes text not null default '' check(length(notes)<=1000), active boolean not null default true,
 created_by uuid not null references auth.users, created_at timestamptz not null default now(), unique(company_id,id)
);
create index customers_company_name on public.customers(company_id,name,id);
create table public.equipment (
 id uuid primary key default gen_random_uuid(),company_id uuid not null references public.companies,
 code text not null check(length(btrim(code)) between 1 and 40),name text not null check(length(btrim(name)) between 2 and 120),
 serial_number text not null default '' check(length(serial_number)<=100), active boolean not null default true,
 created_by uuid not null references auth.users, created_at timestamptz not null default now(),unique(company_id,id),unique(company_id,code)
);
create index equipment_company_name on public.equipment(company_id,name,id);
create table public.rentals (
 id uuid primary key default gen_random_uuid(), number bigint generated always as identity,
 company_id uuid not null references public.companies,customer_id uuid not null,equipment_id uuid not null,
 customer_name text not null,equipment_name text not null,equipment_code text not null,
 starts_at timestamptz not null,ends_at timestamptz not null, total numeric(16,2) not null check(total>0),
 state text not null default 'reserved' check(state in ('reserved','out','returned','cancelled')),
 notes text not null default '' check(length(notes)<=1000),created_by uuid not null references auth.users,
 created_at timestamptz not null default now(),delivered_at timestamptz,returned_at timestamptz,
 unique(company_id,id),foreign key(company_id,customer_id) references public.customers(company_id,id),
 foreign key(company_id,equipment_id) references public.equipment(company_id,id),check(ends_at>starts_at),
 exclude using gist(company_id with =,equipment_id with =,tstzrange(starts_at,ends_at,'[)') with &&) where(state in ('reserved','out'))
);
create unique index equipment_only_one_out on public.rentals(company_id,equipment_id) where state='out';
create index rentals_company_created on public.rentals(company_id,created_at desc,id);
create table public.rental_payments (
 id uuid primary key default gen_random_uuid(),company_id uuid not null,rental_id uuid not null,
 amount numeric(16,2) not null check(amount<>0),method text not null check(method in ('pix','cash','card','transfer')),
 reverses_id uuid,reason text not null default '' check(length(reason)<=500),
 actor_id uuid not null references auth.users,created_at timestamptz not null default now(),
 unique(company_id,id),unique(reverses_id), foreign key(company_id,rental_id) references public.rentals(company_id,id),
 foreign key(company_id,reverses_id) references public.rental_payments(company_id,id),
 check((amount>0 and reverses_id is null) or (amount<0 and reverses_id is not null and length(btrim(reason))>=5))
);
create index rental_payments_parent on public.rental_payments(company_id,rental_id,created_at);
create table public.rental_events (
 id uuid primary key default gen_random_uuid(),company_id uuid not null,rental_id uuid not null,
 actor_id uuid not null references auth.users, actor_name text not null,action text not null,
 notes text not null default '' check(length(notes)<=1000),created_at timestamptz not null default now(),
 foreign key(company_id,rental_id) references public.rentals(company_id,id)
);
create index rental_events_parent on public.rental_events(company_id,rental_id,created_at);
create table private.operation_requests (
 company_id uuid not null references public.companies,request_id uuid not null,actor_id uuid not null references auth.users,
 action text not null,payload_hash text not null,result jsonb not null,created_at timestamptz not null default now(),primary key(company_id,request_id)
);
alter table public.customers enable row level security;
alter table public.equipment enable row level security;
alter table public.rentals enable row level security;
alter table public.rental_payments enable row level security;
alter table public.rental_events enable row level security;
alter table private.operation_requests enable row level security;
revoke all on private.operation_requests from public,anon,authenticated,service_role;
create policy customers_read on public.customers for select to authenticated using(private.can_operate(company_id));
create policy equipment_read on public.equipment for select to authenticated using(private.can_operate(company_id));
create policy rentals_read on public.rentals for select to authenticated using(private.can_operate(company_id));
create policy payments_read on public.rental_payments for select to authenticated using(private.can_operate(company_id));
create policy events_read on public.rental_events for select to authenticated using(private.can_operate(company_id));
grant select on public.customers,public.equipment,public.rentals,public.rental_payments,public.rental_events to authenticated;
-- Nenhuma escrita direta: transições, pagamentos e auditoria compõem a mesma transação.
create function public.execute_rental_operation(p_company uuid,p_request uuid,p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old_request private.operation_requests; entity uuid; r public.rentals; c public.customers; e public.equipment; pay public.rental_payments;
 amount_value numeric; paid numeric; start_value timestamptz; end_value timestamptz; zone text; result jsonb;
 actor_name text; note text:=coalesce(p_data->>'notes',''); hash text; tag text;
begin
 if not private.can_operate(p_company) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_request is null or p_action is null or p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>8192 then raise exception 'Invalid input' using errcode='22023'; end if;
 -- Por empresa + chave. Hash identifica reuso com outro payload; autorização é revalidada antes do replay.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_company::text||p_request::text,0));
 hash:=encode(extensions.digest(p_data::text,'sha256'),'hex');
 select * into old_request from private.operation_requests where company_id=p_company and request_id=p_request;
 if found then
  if old_request.actor_id<>auth.uid() or old_request.action<>p_action or old_request.payload_hash<>hash then raise exception 'Idempotency conflict' using errcode='22023'; end if;
  return old_request.result;
 end if;
 if length(note)>1000 then raise exception 'Invalid notes' using errcode='22023'; end if;
 select coalesce(i.username,'Usuário') into actor_name from auth.users u left join private.login_identities i on i.user_id=u.id where u.id=auth.uid();
 if p_action='customer.create' then
  insert into public.customers(company_id,name,phone,notes,created_by) values(p_company,btrim(p_data->>'name'),btrim(coalesce(p_data->>'phone','')),note,auth.uid()) returning id into entity;
 elsif p_action='equipment.create' then
  insert into public.equipment(company_id,code,name,serial_number,created_by) values(p_company,upper(btrim(p_data->>'code')),btrim(p_data->>'name'),btrim(coalesce(p_data->>'serial_number','')),auth.uid()) returning id into entity;
 elsif p_action='rental.create' then
  select * into c from public.customers where company_id=p_company and id=(p_data->>'customer_id')::uuid and active for share;
  if not found then raise exception 'Customer unavailable' using errcode='22023'; end if;
  select * into e from public.equipment where company_id=p_company and id=(p_data->>'equipment_id')::uuid and active for update;
  if not found then raise exception 'Equipment unavailable' using errcode='22023'; end if;
  if (p_data->>'total') is null or (p_data->>'total') !~ '^[0-9]{1,14}\.[0-9]{2}$' then raise exception 'Invalid amount' using errcode='22023'; end if;
  if (p_data->>'starts_at') is null or (p_data->>'ends_at') is null or (p_data->>'starts_at') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' or (p_data->>'ends_at') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' then raise exception 'Invalid period' using errcode='22023'; end if;
  select time_zone into zone from public.companies where id=p_company;
  start_value:=(p_data->>'starts_at')::timestamp at time zone zone;end_value:=(p_data->>'ends_at')::timestamp at time zone zone;
  insert into public.rentals(company_id,customer_id,equipment_id,customer_name,equipment_name,equipment_code,starts_at,ends_at,total,notes,created_by)
  values(p_company,c.id,e.id,c.name,e.name,e.code,start_value,end_value,(p_data->>'total')::numeric,note,auth.uid()) returning * into r;
  entity:=r.id;
 else
  -- Ordem única dos locks: equipamento, depois locação, para entrega/devolução/financeiro.
  select * into r from public.rentals where company_id=p_company and id=(p_data->>'rental_id')::uuid;
  if not found then raise exception 'Not authorized' using errcode='42501'; end if;
  perform 1 from public.equipment where company_id=p_company and id=r.equipment_id for update;
  select * into r from public.rentals where company_id=p_company and id=r.id for update;
  entity:=r.id;
  select coalesce(sum(amount),0) into paid from public.rental_payments where company_id=p_company and rental_id=r.id;
  if p_action='rental.deliver' then
   if r.state<>'reserved' then raise exception 'Invalid transition' using errcode='22023'; end if;
   if r.starts_at>clock_timestamp() or r.ends_at<=clock_timestamp() then raise exception 'Outside delivery period' using errcode='22023'; end if;
   if exists(select 1 from public.rentals where company_id=p_company and equipment_id=r.equipment_id and state='out') then raise exception 'Equipment already out' using errcode='23P01'; end if;
   update public.rentals set state='out',delivered_at=clock_timestamp() where id=r.id;
  elsif p_action='rental.return' then
   if r.state<>'out' then raise exception 'Invalid transition' using errcode='22023'; end if;
   update public.rentals set state='returned',returned_at=clock_timestamp() where id=r.id;
  elsif p_action='rental.cancel' then
   if not private.is_company_admin(p_company) then raise exception 'Not authorized' using errcode='42501'; end if;
   if r.state<>'reserved' or paid<>0 then raise exception 'Cancel requires reserved and no receipts' using errcode='22023'; end if;
   if length(btrim(note))<5 then raise exception 'Reason required' using errcode='22023'; end if;
   update public.rentals set state='cancelled' where id=r.id;
  elsif p_action='payment.receive' then
   if r.state='cancelled' then raise exception 'Invalid transition' using errcode='22023'; end if;
   if (p_data->>'amount') is null or (p_data->>'amount') !~ '^[0-9]{1,14}\.[0-9]{2}$' then raise exception 'Invalid amount' using errcode='22023'; end if;
   amount_value:=(p_data->>'amount')::numeric;
   if amount_value<=0 or amount_value>r.total-paid then raise exception 'Payment exceeds balance' using errcode='22023'; end if;
   insert into public.rental_payments(company_id,rental_id,amount,method,actor_id) values(p_company,r.id,amount_value,p_data->>'method',auth.uid());
  elsif p_action='payment.reverse' then
   if not private.is_company_admin(p_company) then raise exception 'Not authorized' using errcode='42501'; end if;
   select * into pay from public.rental_payments where company_id=p_company and rental_id=r.id and id=(p_data->>'payment_id')::uuid and amount>0;
   if not found then raise exception 'Not authorized' using errcode='42501'; end if;
   if length(btrim(note))<5 or length(note)>500 then raise exception 'Reason required' using errcode='22023'; end if;
   insert into public.rental_payments(company_id,rental_id,amount,method,reverses_id,reason,actor_id) values(p_company,r.id,-pay.amount,pay.method,pay.id,note,auth.uid());
  else raise exception 'Unknown operation' using errcode='22023'; end if;
 end if;
 if p_action like 'rental.%' or p_action like 'payment.%' then
  insert into public.rental_events(company_id,rental_id,actor_id,actor_name,action,notes) values(p_company,entity,auth.uid(),actor_name,p_action,note);
 end if;
 -- O evento de empresa não copia dados pessoais do cadastro.
 tag:=split_part(p_action,'.',1)||':'||entity::text;
 insert into public.company_audit_events(company_id,actor_id,action,changed_fields) values(p_company,auth.uid(),p_action,array[tag]);
 result:=jsonb_build_object('id',entity);
 insert into private.operation_requests(company_id,request_id,actor_id,action,payload_hash,result) values(p_company,p_request,auth.uid(),p_action,hash,result);
 return result;
end;
$$;
revoke all on function public.execute_rental_operation(uuid,uuid,text,jsonb) from public,anon,service_role;
grant execute on function public.execute_rental_operation(uuid,uuid,text,jsonb) to authenticated;
-- Retornos monetários são strings exatas; paginação estável e busca literal.
create function public.list_rentals(p_company uuid,p_search text default '',p_state text default '',p_offset integer default 0)
returns table(id uuid,number text,customer_name text,equipment_name text,equipment_code text,starts_at timestamptz,ends_at timestamptz,state text,total text,received text,balance text,delivered_at timestamptz,returned_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select r.id,r.number::text,r.customer_name,r.equipment_name,r.equipment_code,r.starts_at,r.ends_at,r.state,r.total::text,
 coalesce(p.paid,0)::numeric(16,2)::text,(case when r.state='cancelled' then 0 else r.total-coalesce(p.paid,0) end)::numeric(16,2)::text,r.delivered_at,r.returned_at
 from public.rentals r left join lateral(select sum(amount) paid from public.rental_payments p where p.company_id=r.company_id and p.rental_id=r.id) p on true
 where r.company_id=p_company and (p_state='' or r.state=p_state)
 and (coalesce(p_search,'')='' or position(lower(left(p_search,120)) in lower(r.customer_name||' '||r.equipment_name||' '||r.equipment_code||' '||r.number::text))>0)
 order by r.created_at desc,r.id limit 50 offset greatest(0,least(p_offset,100000));
$$;
create function public.rental_detail(p_company uuid,p_rental uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',r.id,'number',r.number::text,'customer_name',r.customer_name,'equipment_name',r.equipment_name,'equipment_code',r.equipment_code,
 'starts_at',r.starts_at,'ends_at',r.ends_at,'state',r.state,'total',r.total::text,'notes',r.notes,'delivered_at',r.delivered_at,'returned_at',r.returned_at,
 'received',coalesce((select sum(amount) from public.rental_payments where company_id=r.company_id and rental_id=r.id),0)::numeric(16,2)::text,
 'payments',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'amount',p.amount::text,'method',p.method,'reverses_id',p.reverses_id,'reason',p.reason,'created_at',p.created_at) order by p.created_at,p.id) from public.rental_payments p where company_id=r.company_id and rental_id=r.id),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'actor_name',e.actor_name,'action',e.action,'notes',e.notes,'created_at',e.created_at) order by e.created_at,e.id) from public.rental_events e where company_id=r.company_id and rental_id=r.id),'[]'::jsonb))
 from public.rentals r where r.company_id=p_company and r.id=p_rental;
$$;
revoke all on function public.list_rentals(uuid,text,text,integer),public.rental_detail(uuid,uuid) from public,anon,service_role;
grant execute on function public.list_rentals(uuid,text,text,integer),public.rental_detail(uuid,uuid) to authenticated;
commit;
