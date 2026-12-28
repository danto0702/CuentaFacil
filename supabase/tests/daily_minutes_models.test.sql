-- The person's own model for the minutes (ADR-100): one in use and one being tried, only for the worker.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', msg; end if; end $$;
create or replace function pg_temp.fails(q text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return true; end $$;
insert into daily_minutes_models (id, user_id, active, filename, file_path, map) values
  ('00000000-0000-4000-8000-00000000ab01', '00000000-0000-4000-8000-000000000101', true, 'a.docx', 'a', '{}'),
  ('00000000-0000-4000-8000-00000000ab02', '00000000-0000-4000-8000-000000000101', false, 'b.docx', 'b', '{}');
select pg_temp.assert(pg_temp.fails($q$insert into daily_minutes_models (id, user_id, active, filename, file_path, map)
  values ('00000000-0000-4000-8000-00000000ab03', '00000000-0000-4000-8000-000000000101', true, 'c.docx', 'c', '{}')$q$),
  'only one in use');
select pg_temp.assert(not has_table_privilege('anon', 'daily_minutes_models', 'select')
  and not has_table_privilege('authenticated', 'daily_minutes_models', 'select'), 'only the worker');
delete from daily_minutes_models;
