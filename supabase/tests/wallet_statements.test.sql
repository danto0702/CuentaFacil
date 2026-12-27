-- Statements (ADR-089): only the worker reads them.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;
insert into wallet_statements (id, user_id, sha256, status, reading) values
  ('71000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'abc', 'pending', '{}');
set role authenticated;
do $$ begin
  perform 1 from wallet_statements;
  raise exception 'FAILED: statements are not for the web';
exception when insufficient_privilege then null; end $$;
reset role;
set role service_role;
select pg_temp.assert((select count(*) from wallet_statements) = 1, 'the worker reads them');
reset role;
delete from wallet_statements;
