-- Pascal Daily (ADR-092): constraints, who reads it and the morning summary.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;
create or replace function pg_temp.fails(q text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return true; end $$;
create or replace function pg_temp.sent(d date) returns bigint language sql as $$
  select count(*) from daily_claim_summaries(d, array['00000000-0000-4000-8000-000000000101']::uuid[]) $$;

delete from hey_subscriptions where user_id = '00000000-0000-4000-8000-000000000101';
select pg_temp.assert(pg_temp.fails($q$insert into daily_items (id, user_id, kind, title)
  values (gen_random_uuid(), '00000000-0000-4000-8000-000000000101', 'event', 'Sin fecha')$q$), 'an event needs its day');
select pg_temp.assert(pg_temp.fails($q$insert into daily_items (id, user_id, kind, title, at_time)
  values (gen_random_uuid(), '00000000-0000-4000-8000-000000000101', 'task', 'Hora sin día', '08:00')$q$), 'a time needs a day');
insert into daily_items (id, user_id, kind, title)
values (gen_random_uuid(), '00000000-0000-4000-8000-000000000101', 'task', 'Comprar pan');
select pg_temp.assert(pg_temp.sent('2099-01-05') = 0, 'no subscription, no summary');
select hey_start_trial('00000000-0000-4000-8000-000000000101');
select pg_temp.assert(pg_temp.sent('2099-01-05') = 1 and pg_temp.sent('2099-01-05') = 0, 'once a day');
select pg_temp.assert(pg_temp.sent('2099-01-06') = 1, 'the next day again');
update daily_settings set summary = false where user_id = '00000000-0000-4000-8000-000000000101';
select pg_temp.assert(pg_temp.sent('2099-01-07') = 0, 'off');
select pg_temp.assert(not has_table_privilege('anon', 'daily_items', 'select')
  and not has_function_privilege('authenticated', 'daily_claim_summaries(date, uuid[])', 'execute'), 'who can');
-- Somebody without a person behind them sees nothing.
set role authenticated;
select pg_temp.assert((select count(*) from daily_items) = 0, 'only the person');
reset role;
delete from daily_items where user_id = '00000000-0000-4000-8000-000000000101';
delete from daily_settings where user_id = '00000000-0000-4000-8000-000000000101';
delete from hey_subscriptions where user_id = '00000000-0000-4000-8000-000000000101';
