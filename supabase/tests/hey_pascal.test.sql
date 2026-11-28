-- Hey Pascal core (ADR-072): trial once, paid time, quotas, CuentaFacil configuration waived, own rows only.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;

-- María (seed) has contracts; Pedro is a new person without contracts.
insert into users (id, phone_e164, full_name, status) values
  ('00000000-0000-4000-8000-000000000909', '+573000000909', 'Pedro Prueba Ficticia', 'active')
on conflict do nothing;
delete from hey_usage; delete from hey_payments; delete from hey_subscriptions;

select pg_temp.assert((select status from hey_state('00000000-0000-4000-8000-000000000909')) = 'none', 'no subscription yet');
select pg_temp.assert((select not ok from hey_use_quota('00000000-0000-4000-8000-000000000909', 'sign_documents')),
  'without trial or subscription nothing fits');

-- Trial: once per person, 7 days.
select pg_temp.assert(hey_start_trial('00000000-0000-4000-8000-000000000909'), 'trial starts');
select pg_temp.assert(not hey_start_trial('00000000-0000-4000-8000-000000000909'), 'the trial happens once');
select pg_temp.assert((select status = 'trial' and not paid and ends_at between now() + interval '6 days 23 hours' and now() + interval '7 days 1 minute'
  from hey_state('00000000-0000-4000-8000-000000000909')), 'trial lasts 7 days and is not paid');

-- Quotas: 10 Pascal Sign documents a month.
select pg_temp.assert((select ok and used = 9 and remaining = 1 from hey_use_quota('00000000-0000-4000-8000-000000000909', 'sign_documents', 9)),
  '9 of 10 documents');
select pg_temp.assert((select not ok and remaining = 1 from hey_use_quota('00000000-0000-4000-8000-000000000909', 'sign_documents', 2)),
  'asking for 2 when 1 is left does not fit and uses nothing');
select pg_temp.assert((select ok and remaining = 0 from hey_use_quota('00000000-0000-4000-8000-000000000909', 'sign_documents')),
  'the tenth fits');
select pg_temp.assert((select ok and used = 1 from hey_use_quota('00000000-0000-4000-8000-000000000909', 'pdf_conversions')),
  'each quota counts on its own');
do $$ begin
  perform hey_use_quota('00000000-0000-4000-8000-000000000909', 'unknown_metric');
  raise exception 'FAILED: an unknown quota is rejected';
exception when others then
  if sqlerrm like 'FAILED:%' then raise; end if;
end $$;

-- Expired trial: nothing fits.
update hey_subscriptions set trial_ends_at = now() - interval '1 minute' where user_id = '00000000-0000-4000-8000-000000000909';
select pg_temp.assert((select status from hey_state('00000000-0000-4000-8000-000000000909')) = 'expired', 'trial ended');
select pg_temp.assert((select not ok from hey_use_quota('00000000-0000-4000-8000-000000000909', 'pdf_conversions')),
  'expired: no quota');

-- A pending CuentaFacil configuration of María is waived when she pays Hey Pascal.
insert into charges (user_id, product, contract_id, amount, reference)
select '00000000-0000-4000-8000-000000000101', 'setup', id, 15000, 'test-setup-' || id from contracts
where user_id = '00000000-0000-4000-8000-000000000101' limit 1;
insert into hey_payments (user_id, product, amount, reference) values
  ('00000000-0000-4000-8000-000000000101', 'month', 19900, 'hey-test-1'),
  ('00000000-0000-4000-8000-000000000101', 'month', 19900, 'hey-test-2'),
  ('00000000-0000-4000-8000-000000000101', 'recording_pack', 4900, 'hey-test-3');
select pg_temp.assert(hey_settle_payment('hey-test-1', 'wompi', 'tx-1'), 'payment settles');
select pg_temp.assert(not hey_settle_payment('hey-test-1', 'wompi', 'tx-1'), 'a payment settles once');
select pg_temp.assert((select status = 'active' and paid from hey_state('00000000-0000-4000-8000-000000000101')), 'paid subscription is active');
select pg_temp.assert((select count(*) = 0 from charges where user_id = '00000000-0000-4000-8000-000000000101' and product = 'setup' and status = 'pending'),
  'pending configuration waived');
select pg_temp.assert((select bool_and(status = 'free' and method = 'hey_pascal') from charges where reference like 'test-setup-%'),
  'waived as free by hey_pascal');
-- Paying again before the end adds a month after the paid time.
select pg_temp.assert(hey_settle_payment('hey-test-2', 'cash_code'), 'second month');
select pg_temp.assert((select paid_until > now() + interval '58 days' from hey_subscriptions where user_id = '00000000-0000-4000-8000-000000000101'),
  'two months paid');
-- A recording pack adds 120 minutes to this month.
select pg_temp.assert(hey_settle_payment('hey-test-3', 'wompi'), 'pack settles');
select pg_temp.assert((select quota = 300 from hey_use_quota('00000000-0000-4000-8000-000000000101', 'recording_minutes', 30)),
  '180 + 120 minutes this month');

-- Portal: own rows only.
insert into auth.users (id, email) values ('20000000-0000-4000-8000-000000000001', 'maria.web@example.invalid') on conflict do nothing;
update users set auth_user_id = '20000000-0000-4000-8000-000000000001' where id = '00000000-0000-4000-8000-000000000101';
set role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000001', false);
select pg_temp.assert((select count(*) = 1 from hey_subscriptions), 'María sees only her subscription');
select pg_temp.assert((select count(*) = 3 from hey_payments), 'and her payments');
select pg_temp.assert((select count(*) = 1 from hey_plans), 'the plan is readable');
do $$ begin
  update hey_subscriptions set paid_until = now() + interval '10 years';
  if found then raise exception 'FAILED: the portal cannot extend its own subscription'; end if;
exception when insufficient_privilege then null;
end $$;
do $$ begin
  perform hey_start_trial('00000000-0000-4000-8000-000000000101');
  raise exception 'FAILED: the portal cannot call the functions';
exception when insufficient_privilege then null;
end $$;
reset role;
update users set auth_user_id = null where id = '00000000-0000-4000-8000-000000000101';
delete from hey_usage; delete from hey_payments; delete from hey_subscriptions;
delete from charges where reference like 'test-setup-%';
