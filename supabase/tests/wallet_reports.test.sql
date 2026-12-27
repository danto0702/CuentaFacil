-- Weekly and monthly summary (ADR-090): on its day, once, and only when there is something to tell.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;
create or replace function pg_temp.sent(d date) returns text language sql as $$
  select coalesce(string_agg(kind || ' ' || from_on || ' ' || to_on, ', '), '')
  from wallet_claim_reports(d, array['00000000-0000-4000-8000-000000000101']::uuid[]) $$;

delete from wallet_transactions where user_id = '00000000-0000-4000-8000-000000000101';
delete from wallet_settings where user_id = '00000000-0000-4000-8000-000000000101';
delete from hey_subscriptions where user_id = '00000000-0000-4000-8000-000000000101';
select wallet_bootstrap('00000000-0000-4000-8000-000000000101');
insert into wallet_transactions (id, user_id, account_id, kind, amount, occurred_on, source)
select gen_random_uuid(), a.user_id, a.id, 'expense', 1000, d, 'text'
from (select * from wallet_accounts where user_id = '00000000-0000-4000-8000-000000000101' limit 1) a,
     unnest(array['2027-01-06', '2027-01-13', '2027-02-10', '2027-02-26']::date[]) d;

select pg_temp.assert(pg_temp.sent('2027-01-11') = '', 'no subscription, no summary');
select hey_start_trial('00000000-0000-4000-8000-000000000101');
select pg_temp.assert(pg_temp.sent('2027-01-10') = '', 'the week is not over on Sunday');
select pg_temp.assert(pg_temp.sent('2027-01-11') = 'week 2027-01-04 2027-01-10', 'Monday, without settings yet');
select pg_temp.assert(pg_temp.sent('2027-01-11') = '' and pg_temp.sent('2027-01-12') = '', 'once');
select pg_temp.assert(pg_temp.sent('2027-01-20') = '', 'on Wednesday it is not news');
select pg_temp.assert(pg_temp.sent('2027-01-25') = '', 'a week without movements');
select pg_temp.assert(pg_temp.sent('2027-02-01') = 'month 2027-01-01 2027-01-31', 'the month');

update wallet_settings set start_day = 15 where user_id = '00000000-0000-4000-8000-000000000101';
select pg_temp.assert(pg_temp.sent('2027-02-15') = 'week 2027-02-08 2027-02-14', 'not two months in a row');
update wallet_settings set reported_month = null, reported_week = null, start_day = 28
where user_id = '00000000-0000-4000-8000-000000000101';
select pg_temp.assert(pg_temp.sent('2027-03-01') = 'week 2027-02-22 2027-02-28, month 2027-01-28 2027-02-27',
  'both on the same day, with the month of the person');

update wallet_settings set reported_month = null, reported_week = null, weekly_report = false, monthly_report = false
where user_id = '00000000-0000-4000-8000-000000000101';
select pg_temp.assert(pg_temp.sent('2027-03-01') = '', 'off');
select pg_temp.assert(not has_function_privilege('authenticated', 'wallet_claim_reports(date, uuid[])', 'execute')
  and not has_function_privilege('anon', 'wallet_claim_reports(date, uuid[])', 'execute'), 'only the worker claims');
delete from wallet_transactions where user_id = '00000000-0000-4000-8000-000000000101';
delete from wallet_settings where user_id = '00000000-0000-4000-8000-000000000101';
delete from hey_subscriptions where user_id = '00000000-0000-4000-8000-000000000101';
