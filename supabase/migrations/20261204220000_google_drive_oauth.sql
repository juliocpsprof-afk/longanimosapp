begin;
-- OAuth: estado efêmero e token cifrado; nenhuma leitura pelo navegador.
create table private.google_drive_attempts (
 state_hash text primary key,
 browser_hash text not null,
 verifier text not null,
 company_id uuid not null references public.companies(id),
 actor_id uuid not null references auth.users(id),
 expires_at timestamptz not null default now() + interval '10 minutes'
);
create table private.google_drive_connections (
 company_id uuid primary key references public.companies(id),
 permission_id text not null,
 account_email text not null,
 encrypted_token text not null,
 updated_at timestamptz not null default now()
);
alter table private.google_drive_attempts enable row level security;
alter table private.google_drive_connections enable row level security;
revoke all on private.google_drive_attempts, private.google_drive_connections from public, anon, authenticated, service_role;

create function private.drive_admin(p_company uuid, p_actor uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists (
  select 1 from public.memberships m
  join public.membership_permissions p on p.membership_id=m.id
  where m.company_id=p_company and m.user_id=p_actor and m.active
    and m.role='administrator' and p.permission='company.read'
 );
$$;
revoke all on function private.drive_admin(uuid,uuid) from public,anon,authenticated,service_role;

create function public.google_drive_admin(p_action text, p_company uuid, p_actor uuid, p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare attempt private.google_drive_attempts; connection private.google_drive_connections;
begin
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>16384 then
  raise exception 'Invalid input' using errcode='22023';
 end if;
 if p_action='consume' then
  delete from private.google_drive_attempts
   where state_hash=p_data->>'state_hash' and browser_hash=p_data->>'browser_hash'
     and expires_at>clock_timestamp()
   returning * into attempt;
  if not found or not private.drive_admin(attempt.company_id,attempt.actor_id) then
   raise exception 'Not authorized' using errcode='42501';
  end if;
  return jsonb_build_object('company_id',attempt.company_id,'actor_id',attempt.actor_id,'verifier',attempt.verifier);
 end if;
 if not private.drive_admin(p_company,p_actor) then
  raise exception 'Not authorized' using errcode='42501';
 end if;
 if p_action='begin' then
  if coalesce(p_data->>'state_hash','') !~ '^[a-f0-9]{64}$'
   or coalesce(p_data->>'browser_hash','') !~ '^[a-f0-9]{64}$'
   or coalesce(p_data->>'verifier','') !~ '^[A-Za-z0-9_-]{43,128}$' then
   raise exception 'Invalid input' using errcode='22023';
  end if;
  delete from private.google_drive_attempts where expires_at<=clock_timestamp();
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_company::text||p_actor::text,0));
  delete from private.google_drive_attempts where company_id=p_company and actor_id=p_actor;
  insert into private.google_drive_attempts(state_hash,browser_hash,verifier,company_id,actor_id)
   values(p_data->>'state_hash',p_data->>'browser_hash',p_data->>'verifier',p_company,p_actor);
  return jsonb_build_object('ok',true);
 elsif p_action='read' then
  select * into connection from private.google_drive_connections where company_id=p_company;
  if not found then return 'null'::jsonb; end if;
  return jsonb_build_object('permission_id',connection.permission_id,'account_email',connection.account_email,'encrypted_token',connection.encrypted_token);
 elsif p_action='store' then
  if length(coalesce(p_data->>'permission_id','')) not between 1 and 256
    or length(coalesce(p_data->>'account_email','')) not between 1 and 254
    or length(coalesce(p_data->>'encrypted_token','')) not between 40 and 8192 then
   raise exception 'Invalid input' using errcode='22023';
  end if;
  insert into private.google_drive_connections(company_id,permission_id,account_email,encrypted_token)
   values(p_company,p_data->>'permission_id',p_data->>'account_email',p_data->>'encrypted_token')
   on conflict(company_id) do update set account_email=excluded.account_email,encrypted_token=excluded.encrypted_token,updated_at=now()
   where private.google_drive_connections.permission_id=excluded.permission_id;
  if not found then raise exception 'Different Google account' using errcode='22023'; end if;
  insert into public.company_audit_events(company_id,actor_id,action,changed_fields)
   values(p_company,p_actor,'integration.google_drive.connect',array['google_drive']);
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'Unknown action' using errcode='22023';
end;
$$;
revoke all on function public.google_drive_admin(text,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.google_drive_admin(text,uuid,uuid,jsonb) to service_role;
commit;
