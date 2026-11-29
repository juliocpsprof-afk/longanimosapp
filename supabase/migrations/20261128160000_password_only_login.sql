begin;
-- Decisão explícita do proprietário: login por usuário/senha, sem MFA obrigatório.
create or replace function private.has_company_permission(target_company uuid, required_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
 select (select auth.uid()) is not null and exists (
  select 1 from public.memberships m
  join public.membership_permissions p on p.membership_id = m.id
  where m.company_id = target_company and m.user_id = (select auth.uid())
   and m.active and p.permission = required_permission
   and (required_permission = 'company.read' or m.role = 'administrator')
 );
$$;
create or replace function public.assign_username(p_user_id uuid, p_username text)
returns void language plpgsql security definer set search_path = '' as $$
declare target_company uuid;
begin
 if auth.uid() is null then
  raise exception 'Not authorized' using errcode='42501';
 end if;
 perform 1 from public.memberships where user_id=p_user_id order by company_id for update;
 if not exists(select 1 from public.memberships where user_id=p_user_id and active)
  or exists(select 1 from public.memberships t where t.user_id=p_user_id and not exists(
   select 1 from public.memberships a where a.company_id=t.company_id and a.user_id=auth.uid() and a.active and a.role='administrator'
  )) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_username is null or p_username !~ '^[a-z][a-z0-9._-]{2,31}$' then
  raise exception 'Invalid username' using errcode='22023';
 end if;
 insert into private.login_identities(user_id,username) values(p_user_id,p_username)
 on conflict(user_id) do update set username=excluded.username;
 for target_company in select company_id from public.memberships where user_id=p_user_id and active loop
  insert into public.company_audit_events(company_id,actor_id,target_user_id,action,changed_fields)
   values(target_company,auth.uid(),p_user_id,'user.username_assigned',array['username']);
 end loop;
end;
$$;
create or replace function private.is_company_admin(p_company uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.memberships where company_id=p_company and user_id=auth.uid() and active and role='administrator');
$$;
alter policy own_memberships on public.memberships using (user_id=(select auth.uid()) and active);
commit;
