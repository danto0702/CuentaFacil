-- Debts without a movement (ADR-093): they add up with loans and payments, and end their installment.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;
\set u '\'00000000-0000-4000-8000-000000000101\''
\set c '\'52000000-0000-4000-8000-000000000001\''
begin;
select wallet_bootstrap(:u);
insert into wallet_counterparties (id, user_id, name) values (:c, :u, 'Banco Ficticio');
insert into wallet_debts (id, user_id, counterparty_id, side, amount, on_date)
values (gen_random_uuid(), :u, :c, 'i_owe', 700000, '2026-12-28');
insert into wallet_recurring (user_id, name, amount, starts_on, due_day, counterparty_id)
values (:u, 'Cuota Banco Ficticio', 350000, '2027-01-01', 5, :c);
select pg_temp.assert((select i_owe = 700000 and owed_to_me = 0 and last_on = '2026-12-28'
  from wallet_loans(:u) where counterparty_id = :c), 'the debt counts');
select pg_temp.assert((select next_due = '2027-01-05' from wallet_upcoming(:u) where name = 'Cuota Banco Ficticio'),
  'its installment is due');
insert into wallet_transactions (id, user_id, kind, amount, account_id, counterparty_id, occurred_on, source, recurring_id, recurring_due)
select '52000000-0000-4000-8000-000000000002', :u, 'repayment_out', 350000, a.id, :c, '2027-01-05', 'text', r.id, '2027-01-05'
from wallet_accounts a, wallet_recurring r where a.user_id = :u and a.is_default and r.counterparty_id = :c;
select pg_temp.assert((select i_owe = 350000 from wallet_loans(:u) where counterparty_id = :c), 'a payment lowers it');
select pg_temp.assert((select next_due = '2027-02-05' from wallet_upcoming(:u) where name = 'Cuota Banco Ficticio'), 'next one');
insert into wallet_debts (id, user_id, counterparty_id, side, amount, on_date)
values (gen_random_uuid(), :u, :c, 'i_owe', -350000, '2027-01-06');
select pg_temp.assert(not exists (select 1 from wallet_upcoming(:u) where name = 'Cuota Banco Ficticio'),
  'nothing owed, nothing to pay');
select pg_temp.assert(not has_table_privilege('anon', 'wallet_debts', 'select'), 'not for visitors');
set local role authenticated;
select pg_temp.assert((select count(*) from wallet_debts) = 0, 'only the person');
rollback;
