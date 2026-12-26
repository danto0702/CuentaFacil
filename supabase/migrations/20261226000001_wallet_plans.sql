-- Pascal Wallet: spending limits, recurring payments and the day each person's month starts (ADR-081).
-- A payment is «paid» when a live movement points to that due date, so undoing the movement makes it pending
-- again: there is no separate state to keep in step. Personal data: only the person reads it (no staff policy).

create table wallet_settings (
  user_id    uuid primary key references users(id) on delete cascade,
  -- 1: calendar month. Otherwise the day the person gets paid.
  start_day  smallint not null default 1 check (start_day between 1 and 28)
);

-- Limit for a category, or for all expenses when category_id is null.
create table wallet_budgets (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  category_id  uuid references wallet_categories(id) on delete cascade,
  amount       bigint not null check (amount > 0),
  created_at   timestamptz not null default now(),
  constraint wallet_budgets_one unique nulls not distinct (user_id, category_id)
);

create table wallet_recurring (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references users(id) on delete cascade,
  name          text not null check (length(name) between 1 and 60),
  -- Null: the value changes every time (electricity, water).
  amount        bigint check (amount > 0),
  category_id   uuid references wallet_categories(id) on delete set null,
  account_id    uuid references wallet_accounts(id) on delete set null,
  every_months  smallint not null default 1 check (every_months in (1, 2, 3, 6, 12)),
  -- First day of the month of the first due date that counts; skipping moves it forward.
  starts_on     date not null check (extract(day from starts_on) = 1),
  -- 31 means the last day in shorter months.
  due_day       smallint not null check (due_day between 1 and 31),
  -- Days before the due date to remind by WhatsApp; null: do not remind.
  remind_days   smallint default 1 check (remind_days between 0 and 7),
  -- Due date already reminded (one reminder for each).
  reminded_due  date,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);
create unique index wallet_recurring_name on wallet_recurring (user_id, lower(name)) where active;

alter table wallet_transactions
  add column recurring_id uuid references wallet_recurring(id) on delete set null,
  add column recurring_due date,
  add constraint wallet_transactions_recurring check (recurring_id is null or recurring_due is not null);
-- Each due date is paid once.
create unique index wallet_transactions_due on wallet_transactions (recurring_id, recurring_due)
  where recurring_id is not null and deleted_at is null;

-- Due date number k (0 is the first): same rule as dueDate in packages/shared/src/recurrence.ts.
create or replace function wallet_due(p_starts date, p_day integer, p_every integer, p_k integer)
returns date language sql immutable as $$
  select (m + least(p_day, extract(day from m + interval '1 month' - interval '1 day')::integer) - 1)::date
  from (select (p_starts + make_interval(months => p_every * p_k))::date as m) x
$$;

-- Active recurring payments with their next due date: the first one without a live payment.
create or replace function wallet_upcoming(p_user uuid)
returns table (id uuid, name text, amount bigint, category_id uuid, account_id uuid, every_months smallint,
               due_day smallint, remind_days smallint, next_due date)
language sql stable set search_path = public as $$
  select r.id, r.name, r.amount, r.category_id, r.account_id, r.every_months, r.due_day, r.remind_days, n.due
  from wallet_recurring r
  cross join lateral (
    select wallet_due(r.starts_on, r.due_day, r.every_months, k) as due
    from generate_series(0, (select count(*)::integer from wallet_transactions t
                             where t.recurring_id = r.id and t.deleted_at is null)) k
    where not exists (
      select 1 from wallet_transactions t
      where t.recurring_id = r.id and t.deleted_at is null
        and t.recurring_due = wallet_due(r.starts_on, r.due_day, r.every_months, k))
    order by k limit 1
  ) n
  where r.user_id = p_user and r.active
  order by n.due, r.name
$$;

-- «Este mes no»: the payment due on p_due does not happen; the next one counts.
create or replace function wallet_skip(p_user uuid, p_id uuid, p_due date)
returns boolean language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from wallet_upcoming(p_user) u where u.id = p_id and u.next_due = p_due) then
    return false;
  end if;
  update wallet_recurring
     set starts_on = (date_trunc('month', p_due) + make_interval(months => every_months))::date
   where id = p_id and user_id = p_user;
  return found;
end $$;

-- Payments to remind today, claimed in the same step so nobody is reminded twice of the same due date. Only for
-- people with the trial or the subscription active; more than 3 days late is not news any more.
create or replace function wallet_claim_reminders(p_today date, p_users uuid[])
returns table (user_id uuid, id uuid, name text, amount bigint, next_due date)
language sql set search_path = public as $$
  with due as (
    select r.user_id, u.id, u.name, u.amount, u.next_due
    from unnest(p_users) p(uid)
    join lateral hey_state(p.uid) h on h.status in ('trial', 'active')
    join lateral wallet_upcoming(p.uid) u on true
    join wallet_recurring r on r.id = u.id
    where u.remind_days is not null
      and p_today between u.next_due - u.remind_days and u.next_due + 3
      and r.reminded_due is distinct from u.next_due
  ), claimed as (
    update wallet_recurring w set reminded_due = due.next_due
    from due where w.id = due.id and w.reminded_due is distinct from due.next_due
    returning w.id
  )
  select due.user_id, due.id, due.name, due.amount, due.next_due
  from due join claimed on claimed.id = due.id
  order by due.next_due, due.name
$$;

do $$
declare t text;
begin
  foreach t in array array['wallet_settings', 'wallet_budgets', 'wallet_recurring'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('create policy own_all on %I for all to authenticated
                      using (user_id = portal_self_id()) with check (user_id = portal_self_id())', t);
    execute format('grant select, insert, update, delete on %I to authenticated, service_role', t);
  end loop;
end $$;
revoke all on function wallet_due(date, integer, integer, integer), wallet_upcoming(uuid),
  wallet_skip(uuid, uuid, date), wallet_claim_reminders(date, uuid[]) from public, anon, authenticated;
grant execute on function wallet_due(date, integer, integer, integer), wallet_upcoming(uuid),
  wallet_skip(uuid, uuid, date) to authenticated, service_role;
grant execute on function wallet_claim_reminders(date, uuid[]) to service_role;
