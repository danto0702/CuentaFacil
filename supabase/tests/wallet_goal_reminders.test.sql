-- Monthly reminder to save (ADR-083): on its day, once, and only when it is useful.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;
create or replace function pg_temp.claims(d date) returns bigint language sql as $$
  select count(*) from wallet_claim_goal_reminders(d, array['00000000-0000-4000-8000-000000000101']::uuid[]) $$;

delete from wallet_goals;
delete from hey_subscriptions where user_id = '00000000-0000-4000-8000-000000000101';
insert into wallet_goals (id, user_id, name, target, remind_day, reminded_on) values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Viaje', 1000, 31, '2027-01-30');
select pg_temp.assert(pg_temp.claims('2027-01-31') = 0, 'no subscription, no reminder');
select hey_start_trial('00000000-0000-4000-8000-000000000101');
select pg_temp.assert(pg_temp.claims('2027-01-30') = 0, 'too early');
select pg_temp.assert(pg_temp.claims('2027-01-31') = 1 and pg_temp.claims('2027-01-31') = 0, 'on its day, once');
select pg_temp.assert(pg_temp.claims('2027-02-28') = 1, 'the last day of a short month');

update wallet_goals set remind_day = 10, reminded_on = '2027-03-11';
select pg_temp.assert(pg_temp.claims('2027-03-12') = 0, 'chosen after the day: next month');
select pg_temp.assert(pg_temp.claims('2027-04-13') = 0, 'three days late is not news');
insert into wallet_goal_moves (id, user_id, goal_id, amount, created_at) values
  (gen_random_uuid(), '00000000-0000-4000-8000-000000000101', '60000000-0000-4000-8000-000000000001', 400, '2027-05-06');
select pg_temp.assert(pg_temp.claims('2027-05-10') = 0, 'already saved this week');
select pg_temp.assert(pg_temp.claims('2027-06-10') = 1, 'next month again');
update wallet_goals set target = 400;
select pg_temp.assert(pg_temp.claims('2027-07-10') = 0, 'not when the goal is met');
update wallet_goals set target = 1000, remind_day = null;
select pg_temp.assert(pg_temp.claims('2027-07-10') = 0, 'off');
select pg_temp.assert(not has_function_privilege('authenticated', 'wallet_claim_goal_reminders(date, uuid[])', 'execute')
  and not has_function_privilege('anon', 'wallet_goal_list(uuid)', 'execute'), 'only the worker claims');
delete from wallet_goals;
delete from hey_subscriptions where user_id = '00000000-0000-4000-8000-000000000101';
