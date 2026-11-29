-- Executar uma única vez por operador autorizado, via acesso administrativo.
-- Não altera auth.users nem define senha. Falha se o ambiente já foi provisionado.
begin;
set local role postgres;
set local lock_timeout='10s';
lock table public.companies, public.memberships, private.login_identities in exclusive mode;
do $$
declare target_user uuid; target_company uuid; target_membership uuid;
begin
 select id into strict target_user from auth.users
 where email='administrador@users.longanimos.invalid'
   and email_confirmed_at is not null and encrypted_password<>'';
 if exists(select 1 from public.companies) or exists(select 1 from public.memberships)
   or exists(select 1 from private.login_identities) then
  raise exception 'Environment already provisioned; review existing records';
 end if;
 insert into public.companies(name) values('Longanimos Equipamentos') returning id into target_company;
 insert into public.memberships(company_id,user_id,role)
 values(target_company,target_user,'administrator') returning id into target_membership;
 insert into public.membership_permissions(membership_id,permission)
 values(target_membership,'company.read'),(target_membership,'company.update');
 insert into private.login_identities(user_id,username) values(target_user,'administrador');
 -- Sem sessão de usuário: ator nulo identifica bootstrap administrativo externo.
 insert into public.company_audit_events(company_id,actor_id,target_user_id,action,changed_fields)
 values(target_company,null,target_user,'system.initial_admin_bootstrapped',array['company','username','role','active','permissions']);
end;
$$;
commit;
