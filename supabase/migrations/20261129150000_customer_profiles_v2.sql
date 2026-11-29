begin;
-- Campos opcionais: os registros legados continuam íntegros e utilizáveis.
alter table public.customers
 add column person_type text check(person_type in ('PF','PJ')),
 add column document text check(document is null or (person_type is not null and ((person_type='PF' and document ~ '^[0-9]{11}$') or (person_type='PJ' and document ~ '^[A-Z0-9]{12}[0-9]{2}$')))),
 add column trade_name text not null default '' check(length(trade_name)<=120),
 add column registration text not null default '' check(length(registration)<=40),
 add column email text not null default '' check(length(email)<=254),
 add column whatsapp text not null default '' check(length(whatsapp)<=40),
 add column contact_name text not null default '' check(length(contact_name)<=120),
 add column postal_code text not null default '' check(postal_code='' or postal_code ~ '^[0-9]{8}$'),
 add column street text not null default '' check(length(street)<=160),
 add column address_number text not null default '' check(length(address_number)<=30),
 add column complement text not null default '' check(length(complement)<=100),
 add column district text not null default '' check(length(district)<=100),
 add column city text not null default '' check(length(city)<=100),
 add column uf text not null default '' check(uf in ('','AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
 add column worksite text not null default '' check(length(worksite)<=300),
 add column profile_revision bigint not null default 0 check(profile_revision>=0);
create unique index customers_company_document_v2 on public.customers(company_id,document) where document is not null;
create function public.customer_v2_available() returns boolean language sql stable security invoker set search_path='' as $$ select true; $$;
revoke all on function public.customer_v2_available() from public,anon,service_role;
grant execute on function public.customer_v2_available() to authenticated;
create function public.save_customer_v2(p_company uuid,p_request uuid,p_customer uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare prev private.operation_requests; rec public.customers; entity uuid; result jsonb; action_name text; payload_hash text; doc text; kind text; revision bigint;
begin
 if not private.can_operate(p_company) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_request is null or p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>8192 then raise exception 'Invalid input' using errcode='22023'; end if;
 action_name:=case when p_customer is null then 'customer.create.v2' else 'customer.update.v2' end;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_company::text||p_request::text,0));
 payload_hash:=encode(extensions.digest(jsonb_build_object('customer',p_customer,'data',p_data)::text,'sha256'),'hex');
 select * into prev from private.operation_requests where company_id=p_company and request_id=p_request;
 if found then
  if prev.actor_id<>auth.uid() or prev.action<>action_name or prev.payload_hash<>payload_hash then raise exception 'Idempotency conflict' using errcode='22023'; end if;
  return prev.result;
 end if;
 if exists(select 1 from jsonb_object_keys(p_data) as k(key) where key not in ('name','phone','notes','person_type','document','trade_name','registration','email','whatsapp','contact_name','postal_code','street','address_number','complement','district','city','uf','worksite','profile_revision')) then raise exception 'Invalid input' using errcode='22023'; end if;
 if length(btrim(coalesce(p_data->>'name',''))) not between 2 and 120 then raise exception 'Invalid name' using errcode='22023'; end if;
 kind:=nullif(p_data->>'person_type',''); doc:=nullif(upper(btrim(p_data->>'document')),'');
 if kind is not null and kind not in ('PF','PJ') then raise exception 'Invalid person type' using errcode='22023'; end if;
 if doc is not null and (kind is null or (kind='PF' and doc !~ '^[0-9]{11}$') or (kind='PJ' and doc !~ '^[A-Z0-9]{12}[0-9]{2}$')) then raise exception 'Invalid document format' using errcode='22023'; end if;
 if p_customer is null then
  insert into public.customers(company_id,name,created_by) values(p_company,btrim(p_data->>'name'),auth.uid()) returning id into entity;
 else
  select * into rec from public.customers where company_id=p_company and id=p_customer for update;
  if not found then raise exception 'Not authorized' using errcode='42501'; end if;
  revision:=(p_data->>'profile_revision')::bigint;
  if revision is distinct from rec.profile_revision then raise exception 'Customer changed' using errcode='22023'; end if;
  entity:=p_customer;
 end if;
 update public.customers set name=btrim(p_data->>'name'),phone=btrim(coalesce(p_data->>'phone','')),notes=coalesce(p_data->>'notes',''),person_type=kind,document=doc,
 trade_name=btrim(coalesce(p_data->>'trade_name','')),registration=btrim(coalesce(p_data->>'registration','')),email=btrim(coalesce(p_data->>'email','')),whatsapp=btrim(coalesce(p_data->>'whatsapp','')),contact_name=btrim(coalesce(p_data->>'contact_name','')),
 postal_code=coalesce(p_data->>'postal_code',''),street=btrim(coalesce(p_data->>'street','')),address_number=btrim(coalesce(p_data->>'address_number','')),complement=btrim(coalesce(p_data->>'complement','')),district=btrim(coalesce(p_data->>'district','')),city=btrim(coalesce(p_data->>'city','')),uf=coalesce(p_data->>'uf',''),worksite=btrim(coalesce(p_data->>'worksite','')),profile_revision=profile_revision+1
 where company_id=p_company and id=entity;
 insert into public.company_audit_events(company_id,actor_id,action,changed_fields) values(p_company,auth.uid(),action_name,array['customer:'||entity::text]);
 result:=jsonb_build_object('id',entity);
 insert into private.operation_requests(company_id,request_id,actor_id,action,payload_hash,result) values(p_company,p_request,auth.uid(),action_name,payload_hash,result);
 return result;
end;
$$;
revoke all on function public.save_customer_v2(uuid,uuid,uuid,jsonb) from public,anon,service_role;
grant execute on function public.save_customer_v2(uuid,uuid,uuid,jsonb) to authenticated;
commit;
