-- Pascal Wallet (ADR-074, docs/PLAN_HEY_PASCAL.md §3): personal finances fed by voice and text.
-- Amounts are whole COP (ADR-008). Wallet is personal: the portal uses portal_self_id(), never the person a
-- gestor works for (ADR-065).

create table wallet_accounts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references users(id) on delete cascade,
  name             text not null check (length(name) between 1 and 40),
  kind             text not null check (kind in ('cash', 'bank', 'wallet', 'credit_card', 'pocket')),
  opening_balance  bigint not null default 0,
  credit_limit     bigint check (credit_limit > 0),
  is_default       boolean not null default false,
  archived         boolean not null default false,
  created_at       timestamptz not null default now()
);
create unique index wallet_accounts_name on wallet_accounts (user_id, lower(name));
create unique index wallet_accounts_default on wallet_accounts (user_id) where is_default;

create table wallet_categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  kind       text not null check (kind in ('expense', 'income')),
  name       text not null check (length(name) between 1 and 40),
  icon       text not null default '•',
  parent_id  uuid references wallet_categories(id) on delete set null,
  archived   boolean not null default false
);
create unique index wallet_categories_name on wallet_categories (user_id, kind, lower(name));

-- «Rappi → Domicilios»: learned from the person's corrections (or written in the dashboard).
create table wallet_category_rules (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  pattern      text not null check (length(pattern) between 2 and 60),
  category_id  uuid not null references wallet_categories(id) on delete cascade,
  created_at   timestamptz not null default now()
);
create unique index wallet_category_rules_pattern on wallet_category_rules (user_id, lower(pattern));

-- People money is lent to or borrowed from («Pedro»). Only the name the person gives; no contact data.
create table wallet_counterparties (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references users(id) on delete cascade,
  name     text not null check (length(name) between 1 and 60)
);
create unique index wallet_counterparties_name on wallet_counterparties (user_id, lower(name));

create table wallet_transactions (
  -- Derived from the WhatsApp message id, so a retried turn overwrites instead of duplicating (ADR-044).
  id                 uuid primary key,
  user_id            uuid not null references users(id) on delete cascade,
  kind               text not null check (kind in (
                       'expense', 'income', 'transfer', 'loan_given', 'loan_received', 'repayment_in', 'repayment_out')),
  amount             bigint not null check (amount > 0),
  account_id         uuid not null references wallet_accounts(id),
  to_account_id      uuid references wallet_accounts(id),
  category_id        uuid references wallet_categories(id) on delete set null,
  counterparty_id    uuid references wallet_counterparties(id),
  description        text not null default '' check (length(description) <= 200),
  occurred_on        date not null,
  source             text not null check (source in ('voice', 'text', 'receipt', 'statement', 'portal')),
  source_message_id  text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  -- «Deshacer»: hidden, kept for the record until the retention purge.
  deleted_at         timestamptz,
  check ((kind = 'transfer') = (to_account_id is not null)),
  check (kind not in ('loan_given', 'loan_received', 'repayment_in', 'repayment_out') or counterparty_id is not null)
);
create index wallet_transactions_user_date on wallet_transactions (user_id, occurred_on desc) where deleted_at is null;

-- ---------------------------------------------------------------------------------------------------------
-- First use: a cash account and the usual categories (idempotent).
create or replace function wallet_bootstrap(p_user uuid) returns void language sql as $$
  insert into wallet_accounts (user_id, name, kind, is_default)
  select p_user, 'Efectivo', 'cash', true
  where not exists (select 1 from wallet_accounts where user_id = p_user);
  insert into wallet_categories (user_id, kind, name, icon)
  select p_user, c.kind, c.name, c.icon
  from (values
    ('expense', 'Comida', '🍽️'), ('expense', 'Mercado', '🛒'), ('expense', 'Transporte', '🚌'),
    ('expense', 'Vivienda', '🏠'), ('expense', 'Servicios', '💡'), ('expense', 'Salud', '🩺'),
    ('expense', 'Educación', '📚'), ('expense', 'Entretenimiento', '🎬'), ('expense', 'Ropa', '👕'),
    ('expense', 'Deudas y créditos', '💳'), ('expense', 'Regalos', '🎁'), ('expense', 'Mascotas', '🐾'),
    ('expense', 'Otros gastos', '•'),
    ('income', 'Salario', '💼'), ('income', 'Honorarios', '🧾'), ('income', 'Ventas', '🏷️'),
    ('income', 'Otros ingresos', '•')
  ) as c(kind, name, icon)
  where not exists (select 1 from wallet_categories where user_id = p_user)
  on conflict do nothing;
$$;

-- Balance of each account: opening + what came in − what went out (deleted movements do not count).
create or replace function wallet_balances(p_user uuid)
returns table (account_id uuid, name text, kind text, balance bigint)
language sql stable as $$
  select a.id, a.name, a.kind,
    a.opening_balance + coalesce(sum(
      case
        when t.account_id = a.id and t.kind in ('income', 'loan_received', 'repayment_in') then t.amount
        when t.account_id = a.id and t.kind in ('expense', 'loan_given', 'repayment_out', 'transfer') then -t.amount
        when t.to_account_id = a.id and t.kind = 'transfer' then t.amount
        else 0
      end), 0)::bigint
  from wallet_accounts a
  left join wallet_transactions t
    on (t.account_id = a.id or t.to_account_id = a.id) and t.deleted_at is null
  where a.user_id = p_user and not a.archived
  group by a.id
  order by a.is_default desc, a.created_at
$$;

-- Loans by person: what they owe me (lent − paid back to me) and what I owe them (borrowed − paid back).
create or replace function wallet_loans(p_user uuid)
returns table (counterparty_id uuid, name text, owed_to_me bigint, i_owe bigint, last_on date)
language sql stable as $$
  select c.id, c.name,
    coalesce(sum(case t.kind when 'loan_given' then t.amount when 'repayment_in' then -t.amount else 0 end), 0)::bigint,
    coalesce(sum(case t.kind when 'loan_received' then t.amount when 'repayment_out' then -t.amount else 0 end), 0)::bigint,
    max(t.occurred_on)
  from wallet_counterparties c
  join wallet_transactions t on t.counterparty_id = c.id and t.deleted_at is null
  where c.user_id = p_user
  group by c.id
$$;

-- ---------------------------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['wallet_accounts', 'wallet_categories', 'wallet_category_rules', 'wallet_counterparties',
                           'wallet_transactions'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('create policy own_all on %I for all to authenticated
                      using (user_id = portal_self_id()) with check (user_id = portal_self_id())', t);
    execute format('create policy superadmin_all on %I for all to authenticated
                      using (is_superadmin()) with check (is_superadmin())', t);
    execute format('grant select, insert, update, delete on %I to authenticated, service_role', t);
  end loop;
end $$;
revoke all on function wallet_bootstrap(uuid), wallet_balances(uuid), wallet_loans(uuid) from public, anon;
grant execute on function wallet_bootstrap(uuid), wallet_balances(uuid), wallet_loans(uuid) to authenticated, service_role;
