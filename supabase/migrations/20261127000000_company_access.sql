begin;
create table public.companies (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(btrim(name)) between 2 and 120),
 time_zone text not null default 'America/Bahia',
 currency text not null default 'BRL' check (currency = 'BRL'),
 created_at timestamptz not null default now()
);
create table public.memberships (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id),
 user_id uuid not null references auth.users(id),
 role text not null check (role in ('administrator', 'operator')),
 active boolean not null default true,
 unique (company_id, user_id)
);
create index memberships_user_idx on public.memberships(user_id, company_id) where active;
create table public.membership_permissions (
 membership_id uuid not null references public.memberships(id),
 permission text not null check (permission in ('company.read', 'company.update')),
 primary key (membership_id, permission)
);
create table public.company_audit_events (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.companies(id),
 actor_id uuid references auth.users(id),
 action text not null,
 changed_fields text[] not null,
 occurred_at timestamptz not null default now()
);
create index company_audit_events_company_time_idx on public.company_audit_events(company_id, occurred_at desc);
alter table public.companies enable row level security;
alter table public.memberships enable row level security;
alter table public.membership_permissions enable row level security;
alter table public.company_audit_events enable row level security;

create function private.has_company_permission(target_company uuid, required_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
 select coalesce((select auth.jwt()->>'aal') = 'aal2', false) and exists (
  select 1 from public.memberships m
  join public.membership_permissions p on p.membership_id = m.id
  where m.company_id = target_company and m.user_id = (select auth.uid())
   and m.active and p.permission = required_permission
 );
$$;
revoke all on function private.has_company_permission(uuid,text) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.has_company_permission(uuid,text) to authenticated;

create policy company_read on public.companies for select to authenticated
 using (private.has_company_permission(id, 'company.read'));
create policy company_update on public.companies for update to authenticated
 using (private.has_company_permission(id, 'company.update'))
 with check (private.has_company_permission(id, 'company.update'));
create policy own_memberships on public.memberships for select to authenticated
 using (user_id = (select auth.uid()) and active and (select auth.jwt()->>'aal') = 'aal2');
create policy own_permissions on public.membership_permissions for select to authenticated
 using (exists (select 1 from public.memberships m where m.id = membership_id));
-- Auditoria não exposta nesta etapa: sem grants e sem políticas de leitura.
grant select on public.companies, public.memberships, public.membership_permissions to authenticated;
grant update (name, time_zone) on public.companies to authenticated;

create function private.validate_company_timezone() returns trigger
language plpgsql set search_path = '' as $$
begin
 if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
  raise exception 'Invalid company timezone' using errcode = '23514';
 end if;
 return new;
end;
$$;
create trigger validate_company_timezone before insert or update on public.companies
 for each row execute function private.validate_company_timezone();

create function private.audit_company_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare fields text[] := '{}';
begin
 if new.name is distinct from old.name then fields := array_append(fields, 'name'); end if;
 if new.time_zone is distinct from old.time_zone then fields := array_append(fields, 'time_zone'); end if;
 if cardinality(fields) > 0 then
  insert into public.company_audit_events(company_id, actor_id, action, changed_fields)
   values (new.id, auth.uid(), 'company.updated', fields);
 end if;
 return new;
end;
$$;
create trigger audit_company_change after update on public.companies
 for each row execute function private.audit_company_change();
revoke all on function private.validate_company_timezone() from public, anon, authenticated;
revoke all on function private.audit_company_change() from public, anon, authenticated;
commit;
