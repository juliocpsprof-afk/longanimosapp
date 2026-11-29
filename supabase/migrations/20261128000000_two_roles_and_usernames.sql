begin;
-- Evolução da migration já aplicada; não reescrever o histórico.
alter table public.memberships drop constraint memberships_role_check;
update public.memberships set role = 'service_sales' where role = 'operator';
alter table public.memberships add constraint memberships_role_check
 check (role in ('administrator', 'service_sales'));
-- Perfil operacional nunca recebe permissão de configuração, mesmo por grant residual.
delete from public.membership_permissions p using public.memberships m
 where p.membership_id=m.id and m.role='service_sales' and p.permission='company.update';
create or replace function private.has_company_permission(target_company uuid, required_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
 select coalesce((select auth.jwt()->>'aal') = 'aal2', false) and exists (
  select 1 from public.memberships m
  join public.membership_permissions p on p.membership_id = m.id
  where m.company_id = target_company and m.user_id = (select auth.uid())
   and m.active and p.permission = required_permission
   and (required_permission = 'company.read' or m.role = 'administrator')
 );
$$;

alter table public.company_audit_events add column target_user_id uuid references auth.users(id);

create table private.login_identities (
 user_id uuid primary key references auth.users(id),
 username text not null unique check (username ~ '^[a-z][a-z0-9._-]{2,31}$'),
 created_at timestamptz not null default now()
);
create table private.login_attempt_buckets (
 key text primary key,
 window_start timestamptz not null,
 attempts integer not null check(attempts>0)
);
create index login_attempt_buckets_expiry_idx on private.login_attempt_buckets(window_start);
alter table private.login_identities enable row level security;
alter table private.login_attempt_buckets enable row level security;
revoke all on private.login_identities, private.login_attempt_buckets from public, anon, authenticated, service_role;

-- Executável apenas pelo servidor. Não existe função pública de enumeração.
create function public.resolve_login_identity(p_username text, p_ip_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare k text; n integer; cap integer; target_email text; allowed boolean := true;
begin
 if p_username is null or p_username !~ '^[a-z][a-z0-9._-]{2,31}$'
  or p_ip_hash is null or p_ip_hash !~ '^[a-f0-9]{64}$' then
  raise exception 'Invalid login request' using errcode='22023';
 end if;
 -- Ambas as cotas são consumidas antes de qualquer lookup, inclusive para desconhecidos.
 foreach k in array array['ip:'||p_ip_hash, 'username:'||md5(p_username)] loop
  cap := case when k like 'ip:%' then 30 else 5 end;
  insert into private.login_attempt_buckets(key,window_start,attempts) values(k,clock_timestamp(),1)
  on conflict(key) do update set
   attempts=case when login_attempt_buckets.window_start <= clock_timestamp()-interval '1 minute' then 1 else login_attempt_buckets.attempts+1 end,
   window_start=case when login_attempt_buckets.window_start <= clock_timestamp()-interval '1 minute' then clock_timestamp() else login_attempt_buckets.window_start end
  returning attempts into n;
  if n>cap then allowed:=false; end if;
 end loop;
 delete from private.login_attempt_buckets where key in
  (select key from private.login_attempt_buckets where window_start<clock_timestamp()-interval '1 day' limit 100);
 if not allowed then return jsonb_build_object('allowed',false); end if;
 select u.email into target_email from private.login_identities i join auth.users u on u.id=i.user_id
 where i.username=p_username and exists(select 1 from public.memberships m where m.user_id=i.user_id and m.active);
 return jsonb_build_object('allowed',true,'email',target_email);
end;
$$;
revoke all on function public.resolve_login_identity(text,text) from public,anon,authenticated;
grant execute on function public.resolve_login_identity(text,text) to service_role;

-- Administração de nomes usa a identidade do admin, nunca uma chave privilegiada no cliente.
-- O username é global por usuário. Admins só podem gerenciar usuários cujo conjunto de
-- vínculos está contido nas empresas que eles próprios administram (evita impacto cruzado).
create function public.assign_username(p_user_id uuid, p_username text)
returns void language plpgsql security definer set search_path = '' as $$
declare target_company uuid;
begin
 if not coalesce(auth.jwt()->>'aal'='aal2',false) or auth.uid() is null then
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
revoke all on function public.assign_username(uuid,text) from public,anon,service_role;
grant execute on function public.assign_username(uuid,text) to authenticated;
commit;
