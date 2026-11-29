begin;
alter table public.rental_payments add column actor_name text not null default 'Usuário';
create function private.snapshot_payment_actor() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.actor_name:=coalesce((select username from private.login_identities where user_id=new.actor_id),'Usuário');
 return new;
end;
$$;
revoke all on function private.snapshot_payment_actor() from public,anon,authenticated,service_role;
create trigger payment_actor before insert on public.rental_payments for each row execute function private.snapshot_payment_actor();
create or replace function public.rental_detail(p_company uuid,p_rental uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',r.id,'number',r.number::text,'customer_name',r.customer_name,'equipment_name',r.equipment_name,'equipment_code',r.equipment_code,
 'starts_at',r.starts_at,'ends_at',r.ends_at,'state',r.state,'total',r.total::text,'notes',r.notes,'delivered_at',r.delivered_at,'returned_at',r.returned_at,
 'received',coalesce((select sum(amount) from public.rental_payments where company_id=r.company_id and rental_id=r.id),0)::numeric(16,2)::text,
 'payments',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'amount',p.amount::text,'actor_name',p.actor_name,'method',p.method,'reverses_id',p.reverses_id,'reason',p.reason,'created_at',p.created_at) order by p.created_at,p.id) from public.rental_payments p where company_id=r.company_id and rental_id=r.id),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'actor_name',e.actor_name,'action',e.action,'notes',e.notes,'created_at',e.created_at) order by e.created_at,e.id) from public.rental_events e where company_id=r.company_id and rental_id=r.id),'[]'::jsonb))
 from public.rentals r where r.company_id=p_company and r.id=p_rental;
$$;
commit;
