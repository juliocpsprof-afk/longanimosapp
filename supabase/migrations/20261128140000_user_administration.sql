begin;
create function private.is_company_admin(p_company uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(auth.jwt()->>'aal'='aal2',false) and exists(select 1 from public.memberships where company_id=p_company and user_id=auth.uid() and active and role='administrator');
$$;
revoke all on function private.is_company_admin(uuid) from public,anon;
grant execute on function private.is_company_admin(uuid) to authenticated;
create function public.list_company_users(p_company uuid) returns table(user_id uuid,username text,role text,active boolean)
language plpgsql security definer set search_path='' as $$
begin
 if not private.is_company_admin(p_company) then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select m.user_id,i.username,m.role,m.active from public.memberships m left join private.login_identities i on i.user_id=m.user_id where m.company_id=p_company order by i.username nulls last,m.user_id limit 500;
end;
$$;
create function public.update_company_user(p_company uuid,p_user uuid,p_role text,p_active boolean) returns void
language plpgsql security definer set search_path='' as $$
declare old_row public.memberships; fields text[]:='{}';
begin
 perform 1 from public.companies where id=p_company for update;
 if not private.is_company_admin(p_company) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_role is null or p_role not in ('administrator','service_sales') or p_active is null then raise exception 'Invalid role or status' using errcode='22023'; end if;
 select * into old_row from public.memberships where company_id=p_company and user_id=p_user for update;
 if not found then raise exception 'Not authorized' using errcode='42501'; end if;
 if old_row.active and old_row.role='administrator' and (not p_active or p_role<>'administrator') and
  not exists(select 1 from public.memberships where company_id=p_company and user_id<>p_user and active and role='administrator') then
  raise exception 'Last administrator' using errcode='23514';
 end if;
 if old_row.role is distinct from p_role then fields:=array_append(fields,'role'); end if;
 if old_row.active is distinct from p_active then fields:=array_append(fields,'active'); end if;
 if cardinality(fields)=0 then return; end if;
 update public.memberships set role=p_role,active=p_active where id=old_row.id;
 delete from public.membership_permissions where membership_id=old_row.id;
 insert into public.membership_permissions values(old_row.id,'company.read');
 if p_role='administrator' then insert into public.membership_permissions values(old_row.id,'company.update'); end if;
 insert into public.company_audit_events(company_id,actor_id,target_user_id,action,changed_fields) values(p_company,auth.uid(),p_user,'user.access_updated',fields);
end;
$$;
create table private.user_provisioning (
 id uuid primary key,
 company_id uuid not null references public.companies,
 actor_id uuid not null references auth.users,
 username text not null check(username ~ '^[a-z][a-z0-9._-]{2,31}$'),
 role text not null check(role in ('administrator','service_sales')),
 internal_email text not null unique,
 created_at timestamptz not null default now(),
 completed_user_id uuid references auth.users
);
create unique index user_provisioning_pending_username on private.user_provisioning(username) where completed_user_id is null;
create index user_provisioning_actor_time on private.user_provisioning(actor_id,created_at);
alter table private.user_provisioning enable row level security;
revoke all on private.user_provisioning from public,anon,authenticated,service_role;
create function public.begin_user_provisioning(p_request uuid,p_company uuid,p_username text,p_role text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare mail text;
begin
 -- Serializa requisições do mesmo administrador para a cota distribuída.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,0));
 perform 1 from public.companies where id=p_company for update;
 if not private.is_company_admin(p_company) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_request is null or p_username is null or p_username !~ '^[a-z][a-z0-9._-]{2,31}$' or p_role is null or p_role not in ('administrator','service_sales') then raise exception 'Invalid input' using errcode='22023'; end if;
 if exists(select 1 from private.user_provisioning where id=p_request) then raise exception 'Request already received' using errcode='23505'; end if;
 if (select count(*) from private.user_provisioning where actor_id=auth.uid() and created_at>now()-interval '1 hour')>=10 then raise exception 'Rate limited' using errcode='P0429'; end if;
 if exists(select 1 from private.login_identities where username=p_username) then raise exception 'Username unavailable' using errcode='23505'; end if;
 mail:=p_request::text||'@users.longanimos.invalid';
 insert into private.user_provisioning(id,company_id,actor_id,username,role,internal_email) values(p_request,p_company,auth.uid(),p_username,p_role,mail);
 return jsonb_build_object('id',p_request,'email',mail);
end;
$$;
create function public.complete_user_provisioning(p_request uuid,p_user uuid) returns void
language plpgsql security definer set search_path='' as $$
declare task private.user_provisioning; member_id uuid;
begin
 select * into task from private.user_provisioning where id=p_request for update;
 if not found then raise exception 'Not authorized' using errcode='42501'; end if;
 if task.completed_user_id=p_user then return; end if;
 if task.completed_user_id is not null then raise exception 'Not authorized' using errcode='42501'; end if;
 perform 1 from public.companies where id=task.company_id for update;
 if task.created_at<now()-interval '15 minutes' or not exists(select 1 from public.memberships where company_id=task.company_id and user_id=task.actor_id and active and role='administrator') then raise exception 'Not authorized' using errcode='42501'; end if;
 if not exists(select 1 from auth.users where id=p_user and email=task.internal_email) or exists(select 1 from public.memberships where user_id=p_user) then raise exception 'Not authorized' using errcode='42501'; end if;
 insert into public.memberships(company_id,user_id,role) values(task.company_id,p_user,task.role) returning id into member_id;
 insert into public.membership_permissions values(member_id,'company.read');
 if task.role='administrator' then insert into public.membership_permissions values(member_id,'company.update'); end if;
 insert into private.login_identities(user_id,username) values(p_user,task.username);
 update private.user_provisioning set completed_user_id=p_user where id=p_request;
 insert into public.company_audit_events(company_id,actor_id,target_user_id,action,changed_fields) values(task.company_id,task.actor_id,p_user,'user.created',array['username','role','active']);
end;
$$;
revoke all on function public.list_company_users(uuid), public.update_company_user(uuid,uuid,text,boolean),public.begin_user_provisioning(uuid,uuid,text,text) from public,anon,service_role;
grant execute on function public.list_company_users(uuid), public.update_company_user(uuid,uuid,text,boolean),public.begin_user_provisioning(uuid,uuid,text,text) to authenticated;
revoke all on function public.complete_user_provisioning(uuid,uuid) from public,anon,authenticated;
grant execute on function public.complete_user_provisioning(uuid,uuid) to service_role;
commit;
