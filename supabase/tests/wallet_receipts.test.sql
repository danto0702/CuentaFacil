-- Receipts (ADR-084): one per movement, only for their owner, and read-only from the web except deleting.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;
select wallet_bootstrap('00000000-0000-4000-8000-000000000101');
insert into wallet_transactions (id, user_id, kind, amount, account_id, occurred_on, source)
select '70000000-0000-4000-8000-000000000001', user_id, 'expense', 45000, id, '2026-12-20', 'receipt'
from wallet_accounts where user_id = '00000000-0000-4000-8000-000000000101' and is_default;
insert into wallet_receipts (id, user_id, tx_id, file_path, mime, sha256, amount, reading) values
  ('70000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000101', '70000000-0000-4000-8000-000000000001',
   'x/1.jpg', 'image/jpeg', 'abc', 45000, '{}');
insert into auth.users (id, email) values ('20000000-0000-4000-8000-000000000002', 'otra.web@example.invalid') on conflict do nothing;
update users set auth_user_id = '20000000-0000-4000-8000-000000000002' where id = '00000000-0000-4000-8000-000000000102';
set role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', false);
select pg_temp.assert((select count(*) from wallet_receipts) = 0, 'own rows only');
delete from wallet_receipts;
do $$ begin
  update wallet_receipts set amount = 1;
  raise exception 'FAILED: receipts cannot be edited from the web';
exception when insufficient_privilege then null; end $$;
reset role;
select pg_temp.assert((select count(*) from wallet_receipts) = 1, 'nobody else deletes it');
select set_config('request.jwt.claim.sub', '', false);
update users set auth_user_id = null where id = '00000000-0000-4000-8000-000000000102';
delete from wallet_transactions where id = '70000000-0000-4000-8000-000000000001';
select pg_temp.assert((select count(*) from wallet_receipts) = 0, 'goes with its movement');
