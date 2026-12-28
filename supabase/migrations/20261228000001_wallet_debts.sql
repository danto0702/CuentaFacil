-- Debts that already existed (ADR-093): what somebody owes without money moving in or out of an account now.
-- Loans and payments recorded as movements keep working; both add up in wallet_loans.
create table wallet_debts (
  id               uuid primary key,
  user_id          uuid not null references users(id) on delete cascade,
  counterparty_id  uuid not null references wallet_counterparties(id) on delete cascade,
  side             text not null check (side in ('i_owe', 'owed_to_me')),
  -- Change of what is owed: negative when the person says that the balance is lower.
  amount           bigint not null check (amount <> 0),
  on_date          date not null,
  created_at       timestamptz not null default now()
);
create index wallet_debts_counterparty on wallet_debts (counterparty_id);
create index wallet_debts_user on wallet_debts (user_id);

alter table wallet_debts enable row level security;
revoke all on wallet_debts from anon;
create policy own_all on wallet_debts for all to authenticated
  using (user_id = portal_self_id())
  with check (user_id = portal_self_id() and exists (
    select 1 from wallet_counterparties c where c.id = counterparty_id and c.user_id = portal_self_id()));
grant select, insert, update, delete on wallet_debts to authenticated, service_role;

-- The installment of a debt is a recurring payment that lowers it instead of being an expense.
alter table wallet_recurring
  add column counterparty_id uuid references wallet_counterparties(id) on delete set null;

create or replace function wallet_loans(p_user uuid)
returns table (counterparty_id uuid, name text, owed_to_me bigint, i_owe bigint, last_on date)
language sql stable as $$
  select c.id, c.name, coalesce(sum(m.mine), 0)::bigint, coalesce(sum(m.theirs), 0)::bigint, max(m.on_date)
  from wallet_counterparties c
  join lateral (
    select case t.kind when 'loan_given' then t.amount when 'repayment_in' then -t.amount else 0 end as mine,
           case t.kind when 'loan_received' then t.amount when 'repayment_out' then -t.amount else 0 end as theirs,
           t.occurred_on as on_date
    from wallet_transactions t where t.counterparty_id = c.id and t.deleted_at is null
    union all
    select case d.side when 'owed_to_me' then d.amount else 0 end,
           case d.side when 'i_owe' then d.amount else 0 end, d.on_date
    from wallet_debts d where d.counterparty_id = c.id
  ) m on true
  where c.user_id = p_user
  group by c.id
$$;

-- Same as before, without the installments of a debt already paid.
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
    and (r.counterparty_id is null
         or exists (select 1 from wallet_loans(p_user) l where l.counterparty_id = r.counterparty_id and l.i_owe > 0))
  order by n.due, r.name
$$;
