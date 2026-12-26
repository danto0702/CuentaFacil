-- Savings goals (ADR-082): saving, taking out, undoing, repeated taps and own rows only.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;
create or replace function pg_temp.mv(n integer, amt bigint) returns bigint language sql as $$
  select wallet_goal_move('00000000-0000-4000-8000-000000000101', '60000000-0000-4000-8000-000000000001',
    ('60000000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid, amt) $$;
create or replace function pg_temp.undo(n integer) returns boolean language sql as $$
  select wallet_goal_undo('00000000-0000-4000-8000-000000000101',
    ('60000000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid) $$;

delete from wallet_goals;
insert into wallet_goals (id, user_id, name, target) values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Viaje', 3000000);
select pg_temp.assert(pg_temp.mv(1, 100000) = 100000, 'saves');
select pg_temp.assert(pg_temp.mv(1, 100000) = 100000, 'the same tap twice counts once');
select pg_temp.assert(pg_temp.mv(2, -150000) is null, 'cannot take out more than there is');
select pg_temp.assert(pg_temp.mv(3, -60000) = 40000, 'takes out');
select pg_temp.assert(not pg_temp.undo(1), 'the money was already taken out');
select pg_temp.assert(pg_temp.undo(3) and pg_temp.undo(1) and not pg_temp.undo(1), 'undo once');
select pg_temp.assert((select saved from wallet_goal_list('00000000-0000-4000-8000-000000000101')) = 0, 'back to zero');
select pg_temp.assert(wallet_goal_move('00000000-0000-4000-8000-000000000102', '60000000-0000-4000-8000-000000000001',
  gen_random_uuid(), 5) is null, 'not in someone else''s goal');
select pg_temp.mv(4, 5000);

insert into auth.users (id, email) values ('20000000-0000-4000-8000-000000000002', 'otra.web@example.invalid') on conflict do nothing;
update users set auth_user_id = '20000000-0000-4000-8000-000000000002' where id = '00000000-0000-4000-8000-000000000102';
set role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', false);
select pg_temp.assert((select count(*) from wallet_goals) + (select count(*) from wallet_goal_moves) = 0, 'own rows only');
select pg_temp.assert((select count(*) from wallet_goal_list('00000000-0000-4000-8000-000000000101')) = 0, 'nor by function');
select pg_temp.assert(pg_temp.mv(5, 1) is null and not pg_temp.undo(4), 'nor changes');
do $$ begin
  insert into wallet_goal_moves (id, user_id, goal_id, amount) values
    (gen_random_uuid(), '00000000-0000-4000-8000-000000000102', '60000000-0000-4000-8000-000000000001', 1);
  raise exception 'FAILED: wrote in someone else''s goal';
exception when insufficient_privilege then null; end $$;
reset role;
select set_config('request.jwt.claim.sub', '', false);
update users set auth_user_id = null where id = '00000000-0000-4000-8000-000000000102';
delete from wallet_goals;
