begin;
select plan(22);
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000051','admin@example.test'),
 ('00000000-0000-4000-8000-000000000052','staff@example.test'),
 ('00000000-0000-4000-8000-000000000053','other@example.test');
insert into public.companies(id,name) values('00000000-0000-4000-8000-000000000061','Company A'),('00000000-0000-4000-8000-000000000062','Company B');
insert into public.memberships(company_id,user_id,role) values
 ('00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000051','administrator'),
 ('00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000052','service_sales'),
 ('00000000-0000-4000-8000-000000000062','00000000-0000-4000-8000-000000000053','administrator');
select ok(not has_function_privilege('anon','public.list_company_users(uuid)','EXECUTE'),'anonymous cannot list users');
select ok(not has_function_privilege('authenticated','public.complete_user_provisioning(uuid,uuid)','EXECUTE'),'caller cannot attach an arbitrary Auth account');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000052","aal":"aal1"}',true);
select throws_ok($$select public.list_company_users('00000000-0000-4000-8000-000000000061')$$,'42501','Not authorized','staff cannot list users');
select throws_ok($$select public.update_company_user('00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000052','administrator',true)$$,'42501','Not authorized','staff cannot promote itself');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000051","aal":"aal1"}',true);
select lives_ok($$select public.list_company_users('00000000-0000-4000-8000-000000000061')$$,'admin password session is authorized');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000051","aal":"aal1"}',true);
select is((select count(*)::integer from public.list_company_users('00000000-0000-4000-8000-000000000061')),2,'admin lists own company');
select throws_ok($$select public.list_company_users('00000000-0000-4000-8000-000000000062')$$,'42501','Not authorized','cross company denied');
select throws_ok($$select public.update_company_user('00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000051','service_sales',false)$$,'23514','Last administrator','last admin protected');
select lives_ok($$select public.update_company_user('00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-000000000052','service_sales',false)$$,'admin blocks staff');
reset role;
select is((select active from public.memberships where user_id='00000000-0000-4000-8000-000000000052'),false,'block persisted');
select is((select actor_id::text from public.company_audit_events where action='user.access_updated'),'00000000-0000-4000-8000-000000000051','audit records actor');
set local role authenticated;
select lives_ok($$select public.begin_user_provisioning('00000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000061','new.user','service_sales')$$,'authorized reservation');
select throws_ok($$select public.begin_user_provisioning('00000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000061','new.user','service_sales')$$,'23505','Request already received','retry cannot create duplicate account');
reset role;
insert into auth.users(id,email) values('00000000-0000-4000-8000-000000000054','00000000-0000-4000-8000-000000000071@users.longanimos.invalid');
set local role service_role;
select throws_ok($$select public.complete_user_provisioning('00000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000053')$$,'42501','Not authorized','cannot attach another identity');
select lives_ok($$select public.complete_user_provisioning('00000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000054')$$,'server completes reserved identity');
select lives_ok($$select public.complete_user_provisioning('00000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000054')$$,'completion idempotent');
reset role;
select is((select count(*)::integer from public.company_audit_events where action='user.created'),1,'creation audit only once');
select is((select username from private.login_identities where user_id='00000000-0000-4000-8000-000000000054'),'new.user','username linked');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000052","aal":"aal1"}',true);
select throws_ok($$select public.begin_user_provisioning('00000000-0000-4000-8000-000000000072','00000000-0000-4000-8000-000000000061','another.user','administrator')$$,'42501','Not authorized','blocked staff cannot provision admin');
select is((select count(*)::integer from public.companies),0,'blocked staff loses company access');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000051","aal":"aal1"}',true);
select public.begin_user_provisioning('00000000-0000-4000-8000-000000000072','00000000-0000-4000-8000-000000000061','another.user','service_sales');
reset role;
insert into auth.users(id,email) values('00000000-0000-4000-8000-000000000055','00000000-0000-4000-8000-000000000072@users.longanimos.invalid');
update public.memberships set active=false where user_id='00000000-0000-4000-8000-000000000051';
set local role service_role;
select throws_ok($$select public.complete_user_provisioning('00000000-0000-4000-8000-000000000072','00000000-0000-4000-8000-000000000055')$$,'42501','Not authorized','revoked administrator cannot complete pending creation');
reset role;
select is((select count(*)::integer from public.memberships where user_id='00000000-0000-4000-8000-000000000055'),0,'unfinished Auth account has no company access');
select * from finish();
rollback;
