-- Fundação de privilégios. Nenhuma tabela comercial nesta etapa.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
revoke create on schema public from public, anon, authenticated;
-- Repetir para qualquer novo owner que passe a criar objetos da aplicação.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;
-- EXECUTE de PUBLIC é global por padrão, por isso a revogação também é global.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated, service_role;
commit;
