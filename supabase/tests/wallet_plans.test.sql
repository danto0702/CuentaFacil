-- Limits and recurring payments (ADR-081): due dates, paying, undoing, skipping, reminders and own rows only.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;

select pg_temp.assert(wallet_due('2027-01-01', 31, 1, 1) = '2027-02-28', '31 is the last day of a short month');
select pg_temp.assert(wallet_due('2027-01-01', 31, 1, 2) = '2027-03-31', 'and comes back to 31');
select pg_temp.assert(wallet_due('2026-11-01', 5, 3, 1) = '2027-02-05', 'every three months');

delete from wallet_transactions; delete from wallet_recurring; delete from wallet_budgets;
select wallet_bootstrap('00000000-0000-4000-8000-000000000101');
insert into wallet_recurring (id, user_id, name, amount, starts_on, due_day) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Arriendo', 800000, '2026-12-01', 5);
create or replace function pg_temp.next() returns date language sql as $$
  select next_due from wallet_upcoming('00000000-0000-4000-8000-000000000101') where name = 'Arriendo' $$;
select pg_temp.assert(pg_temp.next() = '2026-12-05', 'first due date');

insert into wallet_transactions (id, user_id, kind, amount, account_id, occurred_on, source, recurring_id, recurring_due)
select '50000000-0000-4000-8000-000000000011', user_id, 'expense', 800000, id, '2026-12-04', 'text',
  '50000000-0000-4000-8000-000000000001', '2026-12-05'
from wallet_accounts where user_id = '00000000-0000-4000-8000-000000000101' and is_default;
select pg_temp.assert(pg_temp.next() = '2027-01-05', 'paid: the next month');
do $$ begin
  insert into wallet_transactions (id, user_id, kind, amount, account_id, occurred_on, source, recurring_id, recurring_due)
  select '50000000-0000-4000-8000-000000000012', user_id, 'expense', 1, account_id, '2026-12-04', 'text', recurring_id, recurring_due
  from wallet_transactions where id = '50000000-0000-4000-8000-000000000011';
  raise exception 'FAILED: paid twice';
exception when unique_violation then null; end $$;
update wallet_transactions set deleted_at = now() where id = '50000000-0000-4000-8000-000000000011';
select pg_temp.assert(pg_temp.next() = '2026-12-05', 'undone: pending again');

select pg_temp.assert(not wallet_skip('00000000-0000-4000-8000-000000000101', '50000000-0000-4000-8000-000000000001', '2027-01-05'),
  'only the pending one can be skipped');
select pg_temp.assert(wallet_skip('00000000-0000-4000-8000-000000000101', '50000000-0000-4000-8000-000000000001', '2026-12-05'), 'skip');
select pg_temp.assert(pg_temp.next() = '2027-01-05', 'skipped: the next month');

-- Reminders: only with access, on time and once.
delete from hey_subscriptions where user_id = '00000000-0000-4000-8000-000000000101';
create or replace function pg_temp.claims(d date) returns bigint language sql as $$
  select count(*) from wallet_claim_reminders(d, array['00000000-0000-4000-8000-000000000101']::uuid[]) $$;
select pg_temp.assert(pg_temp.claims('2027-01-04') = 0, 'no subscription, no reminder');
select hey_start_trial('00000000-0000-4000-8000-000000000101');
select pg_temp.assert(pg_temp.claims('2027-01-03') = 0, 'too early');
select pg_temp.assert(pg_temp.claims('2027-01-04') = 1, 'the day before');
select pg_temp.assert(pg_temp.claims('2027-01-05') = 0, 'only once');
update wallet_recurring set reminded_due = null;
select pg_temp.assert(pg_temp.claims('2027-01-09') = 0, 'not when it is old');

-- One limit per category and one for everything.
insert into wallet_budgets (user_id, category_id, amount) values ('00000000-0000-4000-8000-000000000101', null, 1000000);
do $$ begin
  insert into wallet_budgets (user_id, category_id, amount) values ('00000000-0000-4000-8000-000000000101', null, 5);
  raise exception 'FAILED: two totals';
exception when unique_violation then null; end $$;

-- Another person sees nothing and cannot write in this one's name.
insert into auth.users (id, email) values ('20000000-0000-4000-8000-000000000002', 'otra.web@example.invalid') on conflict do nothing;
update users set auth_user_id = '20000000-0000-4000-8000-000000000002' where id = '00000000-0000-4000-8000-000000000102';
set role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', false);
select pg_temp.assert((select count(*) from wallet_budgets) = 0 and (select count(*) from wallet_recurring) = 0, 'own rows only');
select pg_temp.assert((select count(*) from wallet_upcoming('00000000-0000-4000-8000-000000000101')) = 0, 'nor through the function');
do $$ begin
  insert into wallet_settings (user_id, start_day) values ('00000000-0000-4000-8000-000000000101', 5);
  raise exception 'FAILED: wrote for someone else';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform * from wallet_claim_reminders('2027-01-04', '{}');
  raise exception 'FAILED: reminders are for the worker';
exception when insufficient_privilege then null; end $$;
reset role;
select set_config('request.jwt.claim.sub', '', false);
update users set auth_user_id = null where id = '00000000-0000-4000-8000-000000000102';
delete from hey_subscriptions where user_id = '00000000-0000-4000-8000-000000000101';
delete from wallet_transactions; delete from wallet_recurring; delete from wallet_budgets;
