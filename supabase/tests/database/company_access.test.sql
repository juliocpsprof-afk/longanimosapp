begin;
select plan(15);
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000011'), ('00000000-0000-0000-0000-000000000012');
insert into public.companies(id,name) values ('00000000-0000-0000-0000-000000000021','Empresa teste A'), ('00000000-0000-0000-0000-000000000022','Empresa teste B');
insert into public.memberships(id,company_id,user_id,role) values
 ('00000000-0000-0000-0000-000000000031','00000000-0000-0000-0000-000000000021','00000000-0000-0000-0000-000000000011','administrator'),
 ('00000000-0000-0000-0000-000000000032','00000000-0000-0000-0000-000000000022','00000000-0000-0000-0000-000000000012','service_sales');
insert into public.membership_permissions values
 ('00000000-0000-0000-0000-000000000031','company.read'),('00000000-0000-0000-0000-000000000031','company.update'),
 ('00000000-0000-0000-0000-000000000032','company.read');
select ok(not has_table_privilege('anon','public.companies','SELECT'), 'anônimo não lê empresas');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000011","aal":"aal1"}',true);
select is((select count(*)::int from public.companies),1,'admin com senha lê empresa autorizada');
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000011","aal":"aal1"}',true);
select is((select count(*)::int from public.companies),1,'admin com MFA lê empresa autorizada');
select is((select count(*)::int from public.companies where id='00000000-0000-0000-0000-000000000022'),0,'empresa alheia invisível');
select lives_ok($$update public.companies set name='Nome atualizado' where id='00000000-0000-0000-0000-000000000021'$$,'update autorizado');
select is((select name from public.companies where id='00000000-0000-0000-0000-000000000021'),'Nome atualizado','update persistiu');
select throws_ok($$update public.companies set time_zone='Invalid/Zone'$$,'23514','Invalid company timezone','timezone inválido negado');
select throws_ok($$update public.memberships set role='administrator'$$,'42501','permission denied for table memberships','não autoatribui papel');
select throws_ok($$insert into public.membership_permissions values ('00000000-0000-0000-0000-000000000032','company.update')$$,'42501','permission denied for table membership_permissions','não autoatribui permissão');
select throws_ok($$delete from public.companies$$,'42501','permission denied for table companies','exclusão negada');
reset role;
select is((select count(*)::int from public.company_audit_events),1,'alteração gera uma auditoria');
update public.memberships set active=false where id='00000000-0000-0000-0000-000000000031';
set local role authenticated;
select is((select count(*)::int from public.companies),0,'revogação de vínculo tem efeito imediato');
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000012","aal":"aal1"}',true);
select is((select count(*)::int from public.companies),1,'operador lê sua empresa');
update public.companies set name='Modificação indevida';
select is((select name from public.companies),'Empresa teste B','operador sem permissão não altera');
select throws_ok($$select * from public.company_audit_events$$,'42501','permission denied for table company_audit_events','auditoria não exposta');
reset role;
select * from finish();
rollback;
