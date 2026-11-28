-- Pascal Wallet (ADR-074): bootstrap, balances, loans, undo and own rows only.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;

insert into users (id, phone_e164, full_name, status) values
  ('00000000-0000-4000-8000-000000000909', '+573000000909', 'Pedro Prueba Ficticia', 'active')
on conflict do nothing;
delete from wallet_transactions; delete from wallet_counterparties; delete from wallet_category_rules;
delete from wallet_categories; delete from wallet_accounts;

-- First use: cash account and categories, only once.
select wallet_bootstrap('00000000-0000-4000-8000-000000000101');
select wallet_bootstrap('00000000-0000-4000-8000-000000000101');
select pg_temp.assert((select count(*) = 1 and bool_and(is_default and name = 'Efectivo') from wallet_accounts
  where user_id = '00000000-0000-4000-8000-000000000101'), 'one default cash account');
select pg_temp.assert((select count(*) = 17 from wallet_categories where user_id = '00000000-0000-4000-8000-000000000101'),
  'the usual categories, once');

insert into wallet_accounts (id, user_id, name, kind) values
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000101', 'Nequi', 'wallet');
insert into wallet_counterparties (id, user_id, name) values
  ('30000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000101', 'Pedro');

-- Movements: income 4.000.000 to cash, expense 2.000, transfer 500.000 to Nequi, lend 50.000 to Pedro,
-- Pedro pays back 20.000.
insert into wallet_transactions (id, user_id, kind, amount, account_id, to_account_id, counterparty_id, occurred_on, source)
select x.id::uuid, '00000000-0000-4000-8000-000000000101', x.kind, x.amount,
  (select id from wallet_accounts where user_id = '00000000-0000-4000-8000-000000000101' and is_default),
  x.to_acc::uuid, x.cp::uuid, '2026-11-20', 'voice'
from (values
  ('31000000-0000-4000-8000-000000000001', 'income', 4000000, null, null),
  ('31000000-0000-4000-8000-000000000002', 'expense', 2000, null, null),
  ('31000000-0000-4000-8000-000000000003', 'transfer', 500000, '30000000-0000-4000-8000-000000000002', null),
  ('31000000-0000-4000-8000-000000000004', 'loan_given', 50000, null, '30000000-0000-4000-8000-000000000003'),
  ('31000000-0000-4000-8000-000000000005', 'repayment_in', 20000, null, '30000000-0000-4000-8000-000000000003')
) as x(id, kind, amount, to_acc, cp);

select pg_temp.assert((select balance = 3468000 from wallet_balances('00000000-0000-4000-8000-000000000101') where name = 'Efectivo'),
  'cash: 4.000.000 − 2.000 − 500.000 − 50.000 + 20.000');
select pg_temp.assert((select balance = 500000 from wallet_balances('00000000-0000-4000-8000-000000000101') where name = 'Nequi'),
  'Nequi receives the transfer');
select pg_temp.assert((select owed_to_me = 30000 and i_owe = 0 from wallet_loans('00000000-0000-4000-8000-000000000101')),
  'Pedro still owes 30.000');

-- Undo: a deleted movement no longer counts.
update wallet_transactions set deleted_at = now() where id = '31000000-0000-4000-8000-000000000002';
select pg_temp.assert((select balance = 3470000 from wallet_balances('00000000-0000-4000-8000-000000000101') where name = 'Efectivo'),
  'undone expense does not count');

-- A transfer needs a destination; a loan needs a person.
do $$ begin
  insert into wallet_transactions (id, user_id, kind, amount, account_id, occurred_on, source)
  values (gen_random_uuid(), '00000000-0000-4000-8000-000000000101', 'transfer', 1,
          (select id from wallet_accounts where name = 'Nequi'), '2026-11-20', 'text');
  raise exception 'FAILED: transfer without destination';
exception when check_violation then null;
end $$;
do $$ begin
  insert into wallet_transactions (id, user_id, kind, amount, account_id, occurred_on, source)
  values (gen_random_uuid(), '00000000-0000-4000-8000-000000000101', 'loan_given', 1,
          (select id from wallet_accounts where name = 'Nequi'), '2026-11-20', 'text');
  raise exception 'FAILED: loan without person';
exception when check_violation then null;
end $$;

-- Portal: María sees and edits only her Wallet; Pedro's account sees nothing of hers.
insert into auth.users (id, email) values
  ('20000000-0000-4000-8000-000000000001', 'maria.web@example.invalid'),
  ('20000000-0000-4000-8000-000000000009', 'pedro.web@example.invalid')
on conflict do nothing;
update users set auth_user_id = '20000000-0000-4000-8000-000000000001' where id = '00000000-0000-4000-8000-000000000101';
update users set auth_user_id = '20000000-0000-4000-8000-000000000009' where id = '00000000-0000-4000-8000-000000000909';
set role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000009', false);
select pg_temp.assert((select count(*) = 0 from wallet_transactions), 'Pedro sees none of María''s movements');
select pg_temp.assert((select count(*) = 0 from wallet_balances('00000000-0000-4000-8000-000000000101')),
  'nor her balances through the function');
do $$ begin
  insert into wallet_accounts (user_id, name, kind) values ('00000000-0000-4000-8000-000000000101', 'Intruso', 'cash');
  raise exception 'FAILED: writing in another person''s Wallet';
exception when insufficient_privilege then null;
end $$;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000001', false);
select pg_temp.assert((select count(*) = 4 from wallet_transactions where deleted_at is null), 'María sees her movements');
insert into wallet_category_rules (user_id, pattern, category_id)
select '00000000-0000-4000-8000-000000000101', 'Rappi', id from wallet_categories where name = 'Comida';
select pg_temp.assert((select count(*) = 1 from wallet_category_rules), 'María writes her own rules');
reset role;
update users set auth_user_id = null where id in ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000909');
delete from wallet_transactions; delete from wallet_counterparties; delete from wallet_category_rules;
delete from wallet_categories; delete from wallet_accounts;
