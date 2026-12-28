-- 50 documents a month per person (ADR-096).
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', msg; end if; end $$;
delete from hey_usage; delete from hey_subscriptions;
select hey_start_trial('00000000-0000-4000-8000-000000000101');
select pg_temp.assert((select ok and remaining = 0 from hey_use_quota('00000000-0000-4000-8000-000000000101', 'read_documents', 50)),
  '50 documents fit');
select pg_temp.assert((select not ok and quota = 50 from hey_use_quota('00000000-0000-4000-8000-000000000101', 'read_documents', 1)),
  'the 51st does not');
select pg_temp.assert((select ok and remaining = 39 from hey_use_quota('00000000-0000-4000-8000-000000000101', 'exact_reminders', 1)),
  'the other quotas are untouched');
delete from hey_usage; delete from hey_subscriptions;
