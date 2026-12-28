-- Minutes of recorded meetings (ADR-099): queue, quota and who reads them.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', msg; end if; end $$;
create or replace function pg_temp.fails(q text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return true; end $$;
delete from hey_usage; delete from hey_subscriptions;
insert into daily_meetings (id, user_id, status, minutes_long, recorded_on, mime) values
  ('00000000-0000-4000-8000-00000000aa01', '00000000-0000-4000-8000-000000000101', 'waiting', 30, '2026-12-28', 'audio/ogg');
select pg_temp.assert((select count(*) = 0 from daily_claim_meeting()), 'without the consent nobody takes it');
update daily_meetings set status = 'queued';
select pg_temp.assert((select count(*) = 1 from daily_claim_meeting()), 'it is taken');
select pg_temp.assert((select count(*) = 0 from daily_claim_meeting()), 'only once');
update daily_meetings set claimed_at = now() - interval '31 minutes';
select pg_temp.assert((select attempts = 2 from daily_claim_meeting()), 'and again if it was left halfway');
select pg_temp.assert(pg_temp.fails($q$update daily_meetings set status = 'draft'$q$), 'a draft needs its minutes');
select hey_start_trial('00000000-0000-4000-8000-000000000101');
select pg_temp.assert((select ok and remaining = 30 from hey_use_quota('00000000-0000-4000-8000-000000000101', 'recording_minutes', 150)), '150 of 180');
select hey_return_quota('00000000-0000-4000-8000-000000000101', 'recording_minutes', 150);
select pg_temp.assert((select ok and remaining = 0 from hey_use_quota('00000000-0000-4000-8000-000000000101', 'recording_minutes', 180)), 'returned');
select pg_temp.assert(not has_table_privilege('anon', 'daily_meetings', 'select')
  and not has_table_privilege('authenticated', 'daily_meetings', 'update')
  and not has_function_privilege('authenticated', 'daily_claim_meeting()', 'execute')
  and not has_function_privilege('authenticated', 'hey_return_quota(uuid, text, integer)', 'execute'), 'who can');
set role authenticated;
select pg_temp.assert((select count(*) from daily_meetings) = 0, 'only the person');
reset role;
delete from daily_meetings; delete from hey_usage; delete from hey_subscriptions;
