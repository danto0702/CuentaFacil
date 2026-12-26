-- Pascal Wallet: invoices forwarded by e-mail (ADR-086). Each person has a secret address,
-- <code>@facturas.pascalia.lat; the worker reads the mail that Resend received.
create table wallet_mailboxes (
  user_id     uuid primary key references users(id) on delete cascade,
  code        text not null unique check (code ~ '^[a-z0-9]{10}$'),
  created_at  timestamptz not null default now()
);

-- Mail already handled, so each one is read once. No subject, sender or content is kept.
create table wallet_mails (
  -- Id given by Resend.
  id           text primary key,
  user_id      uuid references users(id) on delete cascade,
  status       text not null check (status in ('recorded', 'empty', 'forwarding', 'unknown', 'no_access', 'limit', 'failed')),
  received_at  timestamptz not null,
  created_at   timestamptz not null default now()
);
create index wallet_mails_user on wallet_mails (user_id, created_at);

alter table wallet_mailboxes enable row level security;
alter table wallet_mails enable row level security;
revoke all on wallet_mailboxes, wallet_mails from anon, authenticated;
create policy own_read on wallet_mailboxes for select to authenticated using (user_id = portal_self_id());
grant select on wallet_mailboxes to authenticated;
grant select, insert, update, delete on wallet_mailboxes, wallet_mails to service_role;
