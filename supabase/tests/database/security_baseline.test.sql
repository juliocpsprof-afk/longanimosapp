-- Fixtures transacionais: não são tabelas de domínio nem dados de produção.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);
select ok(not has_schema_privilege('anon', 'private', 'USAGE'), 'anon sem acesso ao schema privado');
select ok(not has_schema_privilege('authenticated', 'public', 'CREATE'), 'usuário não cria objetos expostos');
create table public.security_probe (id integer primary key, owner_id uuid not null);
alter table public.security_probe enable row level security;
select ok(not has_table_privilege('anon', 'public.security_probe', 'SELECT'), 'nova tabela não concede leitura anônima');
select ok(not has_table_privilege('authenticated', 'public.security_probe', 'INSERT'), 'nova tabela não concede escrita automática');
insert into public.security_probe values (1, '00000000-0000-0000-0000-000000000001'), (2, '00000000-0000-0000-0000-000000000002');
grant select, insert on public.security_probe to authenticated;
set local role authenticated;
select is((select count(*)::integer from public.security_probe), 0, 'RLS sem política nega leitura');
reset role;
create policy probe_owner on public.security_probe to authenticated
 using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is((select count(*)::integer from public.security_probe), 1, 'usuário lê a própria linha');
select is((select count(*)::integer from public.security_probe where id = 2), 0, 'IDOR: linha alheia invisível');
select lives_ok($$insert into public.security_probe values (3, '00000000-0000-0000-0000-000000000001')$$, 'escrita própria autorizada');
select throws_ok($$insert into public.security_probe values (4, '00000000-0000-0000-0000-000000000002')$$, '42501', 'new row violates row-level security policy for table "security_probe"', 'escrita alheia negada');
reset role;
select is((select count(*)::integer from pg_tables where schemaname='public' and not rowsecurity), 0, 'nenhuma tabela pública sem RLS');
select * from finish();
rollback;
