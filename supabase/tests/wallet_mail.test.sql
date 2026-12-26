-- Mail address for invoices (ADR-086): only its owner sees it, and nobody changes it from the web.
create or replace function pg_temp.assert(ok boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', msg; end if; end $$;
insert into wallet_mailboxes (user_id, code) values
  ('00000000-0000-4000-8000-000000000101', 'aaaaaaaaaa'), ('00000000-0000-4000-8000-000000000102', 'bbbbbbbbbb');
insert into auth.users (id, email) values ('20000000-0000-4000-8000-000000000002', 'otra.web@example.invalid') on conflict do nothing;
update users set auth_user_id = '20000000-0000-4000-8000-000000000002' where id = '00000000-0000-4000-8000-000000000102';
set role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', false);
select pg_temp.assert((select array_agg(code) from wallet_mailboxes) = array['bbbbbbbbbb'], 'own address only');
do $$ begin
  update wallet_mailboxes set code = 'cccccccccc';
  raise exception 'FAILED: the address cannot be edited from the web';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform 1 from wallet_mails;
  raise exception 'FAILED: the mail log is private';
exception when insufficient_privilege then null; end $$;
reset role;
select set_config('request.jwt.claim.sub', '', false);
update users set auth_user_id = null where id = '00000000-0000-4000-8000-000000000102';
delete from wallet_mailboxes;
