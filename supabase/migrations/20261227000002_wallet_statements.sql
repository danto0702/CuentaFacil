-- Pascal Wallet: bank and card statements (ADR-089). The file is never kept: only the rows read from it, for
-- 30 days, to confirm, settle doubts and undo. Only the worker reads this table.
create table wallet_statements (
  id          uuid primary key,
  user_id     uuid not null references users(id) on delete cascade,
  -- To recognize the same file sent again.
  sha256      text not null,
  account_id  uuid references wallet_accounts(id) on delete set null,
  status      text not null check (status in ('pending', 'done', 'discarded', 'undone')),
  reading     jsonb not null,
  -- Movements it created and rows still to settle with the person.
  result      jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index wallet_statements_sha on wallet_statements (user_id, sha256);
create index wallet_statements_created on wallet_statements (created_at);

alter table wallet_statements enable row level security;
revoke all on wallet_statements from anon, authenticated;
grant select, insert, update, delete on wallet_statements to service_role;
