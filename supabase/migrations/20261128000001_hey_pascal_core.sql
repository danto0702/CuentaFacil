-- Hey Pascal (ADR-072, docs/PLAN_HEY_PASCAL.md): one subscription per person that unlocks the Wallet and Daily
-- skills, the chat quotas of Pascal Sign and PascalPDF, and a free CuentaFacil configuration while it is paid.
-- Everything is off until system_settings.hey_pascal.enabled is true.

create table hey_plans (
  code           text primary key,
  name           text not null,
  -- COP, VAT included, integers (ADR-008).
  monthly_price  bigint not null check (monthly_price > 0),
  annual_price   bigint check (annual_price > 0),
  trial_days     integer not null default 7 check (trial_days >= 0),
  -- Monthly quotas: recording minutes, exact reminders, Pascal Sign documents, PascalPDF conversions.
  quotas         jsonb not null default '{}'::jsonb,
  active         boolean not null default true
);

insert into hey_plans (code, name, monthly_price, annual_price, trial_days, quotas) values
  ('hey_pascal', 'Hey Pascal', 19900, 199000, 7,
   '{"recording_minutes": 180, "exact_reminders": 40, "sign_documents": 10, "pdf_conversions": 10}')
on conflict (code) do nothing;

-- One subscription per person. The trial happens once; paid time is added with each approved payment.
create table hey_subscriptions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null unique references users(id) on delete cascade,
  plan_code         text not null references hey_plans(code),
  trial_started_at  timestamptz,
  trial_ends_at     timestamptz,
  -- End of the time already paid (null: never paid).
  paid_until        timestamptz,
  -- Optional card debit (owner, 2026-11-28); off unless the person turns it on.
  auto_renew        boolean not null default false,
  cancelled_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check ((trial_started_at is null) = (trial_ends_at is null))
);

-- Payments of the subscription (separate from CuentaFacil's charges, which belong to a contract).
create table hey_payments (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references users(id) on delete cascade,
  product       text not null check (product in ('month', 'year', 'recording_pack')),
  amount        bigint not null check (amount >= 0),
  status        text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  method        text check (method in ('wompi', 'cash_code', 'transfer', 'card_debit')),
  reference     text not null unique,
  provider_tx   text unique,
  created_at    timestamptz not null default now(),
  settled_at    timestamptz
);
create index hey_payments_user on hey_payments (user_id, created_at desc);

-- Monthly use of each quota (calendar month in Bogotá). `extra` holds what packs added on top of the plan.
create table hey_usage (
  user_id  uuid not null references users(id) on delete cascade,
  metric   text not null check (metric in ('recording_minutes', 'exact_reminders', 'sign_documents', 'pdf_conversions')),
  month    date not null check (extract(day from month) = 1),
  used     integer not null default 0 check (used >= 0),
  extra    integer not null default 0 check (extra >= 0),
  primary key (user_id, metric, month)
);

-- One PascalIA account (owner, 2026-11-28): the WhatsApp person, their web login and their PascalPDF /
-- Pascal Sign account (an e-mail account in pascalpdf_usuarios, a table managed by pascalia-web, so no FK).
create table hey_identities (
  user_id            uuid primary key references users(id) on delete cascade,
  email              text,
  pascalpdf_user_id  uuid unique,
  linked_at          timestamptz not null default now()
);

-- CuentaFacil: a configuration waived because the person has Hey Pascal paid.
alter table charges drop constraint charges_method_check;
alter table charges add constraint charges_method_check
  check (method in ('wompi', 'cash_code', 'free_grant', 'pilot', 'transfer', 'hey_pascal'));

insert into system_settings (key, value) values ('hey_pascal', '{"enabled": false}')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------------------------------------
-- State of a person's subscription now: 'trial', 'active' (paid), 'expired' or 'none'.
create or replace function hey_state(p_user uuid)
returns table (status text, paid boolean, ends_at timestamptz, trial_used boolean)
language sql stable security definer set search_path = public as $$
  select
    case
      when s.id is null then 'none'
      when s.paid_until > now() then 'active'
      when s.trial_ends_at > now() then 'trial'
      else 'expired'
    end,
    coalesce(s.paid_until > now(), false),
    case when s.paid_until > now() then s.paid_until when s.trial_ends_at > now() then s.trial_ends_at end,
    s.trial_started_at is not null
  from (select 1) one
  left join hey_subscriptions s on s.user_id = p_user
$$;

-- Starts the 7-day trial once per person. Returns false when the person already had one or is subscribed.
create or replace function hey_start_trial(p_user uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare days integer;
begin
  select trial_days into days from hey_plans where code = 'hey_pascal';
  insert into hey_subscriptions (user_id, plan_code, trial_started_at, trial_ends_at)
  values (p_user, 'hey_pascal', now(), now() + make_interval(days => days))
  on conflict (user_id) do nothing;
  return found;
end $$;

-- Settles an approved payment: adds a month or a year after the later of now and the paid time (a renewal
-- before the end keeps the remaining days), and waives the pending CuentaFacil configurations of the person.
create or replace function hey_settle_payment(p_reference text, p_method text, p_provider_tx text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare p hey_payments;
begin
  update hey_payments
     set status = 'paid', method = p_method, provider_tx = coalesce(p_provider_tx, provider_tx), settled_at = now()
   where reference = p_reference and status = 'pending'
  returning * into p;
  if not found then return false; end if;
  if p.product = 'recording_pack' then
    insert into hey_usage (user_id, metric, month, extra)
    values (p.user_id, 'recording_minutes', date_trunc('month', now() at time zone 'America/Bogota')::date, 120)
    on conflict (user_id, metric, month) do update set extra = hey_usage.extra + 120;
    return true;
  end if;
  insert into hey_subscriptions (user_id, plan_code, paid_until)
  values (p.user_id, 'hey_pascal', now() + case p.product when 'year' then interval '1 year' else interval '1 month' end)
  on conflict (user_id) do update
    set paid_until = greatest(coalesce(hey_subscriptions.paid_until, now()), now())
                     + case p.product when 'year' then interval '1 year' else interval '1 month' end,
        cancelled_at = null,
        updated_at = now();
  update charges set status = 'free', method = 'hey_pascal', settled_at = now()
   where user_id = p.user_id and product = 'setup' and status = 'pending';
  return true;
end $$;

-- Uses n units of a monthly quota. Returns whether it fit, and what is left. Without a trial or a paid
-- subscription nothing fits. Concurrent calls are serialized by the row lock.
create or replace function hey_use_quota(p_user uuid, p_metric text, p_n integer default 1)
returns table (ok boolean, used integer, quota integer, remaining integer)
language plpgsql security definer set search_path = public as $$
declare
  st text;
  q integer;
  m date := date_trunc('month', now() at time zone 'America/Bogota')::date;
  u hey_usage;
begin
  if p_n <= 0 then raise exception 'p_n must be positive'; end if;
  select status into st from hey_state(p_user);
  select (quotas ->> p_metric)::integer into q from hey_plans where code = 'hey_pascal';
  if q is null then raise exception 'unknown quota %', p_metric; end if;
  insert into hey_usage (user_id, metric, month) values (p_user, p_metric, m) on conflict do nothing;
  select * into u from hey_usage where user_id = p_user and metric = p_metric and month = m for update;
  if st not in ('trial', 'active') or u.used + p_n > q + u.extra then
    return query select false, u.used, q + u.extra, greatest(0, q + u.extra - u.used);
    return;
  end if;
  update hey_usage set used = hey_usage.used + p_n
   where user_id = p_user and metric = p_metric and month = m;
  return query select true, u.used + p_n, q + u.extra, q + u.extra - u.used - p_n;
end $$;

-- ---------------------------------------------------------------------------------------------------------
alter table hey_plans enable row level security;
alter table hey_subscriptions enable row level security;
alter table hey_payments enable row level security;
alter table hey_usage enable row level security;
alter table hey_identities enable row level security;
revoke all on hey_plans, hey_subscriptions, hey_payments, hey_usage, hey_identities from anon;
revoke all on function hey_state(uuid), hey_start_trial(uuid), hey_settle_payment(text, text, text),
  hey_use_quota(uuid, text, integer) from public, anon, authenticated;

-- The plan is public information for signed-in people; the rest, only the person's own rows.
create policy read_plans on hey_plans for select to authenticated using (true);
create policy superadmin_all on hey_plans for all to authenticated using (is_superadmin()) with check (is_superadmin());
create policy own_read on hey_subscriptions for select to authenticated using (user_id = current_contractor_id());
create policy superadmin_all on hey_subscriptions for all to authenticated using (is_superadmin()) with check (is_superadmin());
create policy own_read on hey_payments for select to authenticated using (user_id = current_contractor_id());
create policy superadmin_all on hey_payments for all to authenticated using (is_superadmin()) with check (is_superadmin());
create policy own_read on hey_usage for select to authenticated using (user_id = current_contractor_id());
create policy superadmin_all on hey_usage for all to authenticated using (is_superadmin()) with check (is_superadmin());
create policy own_read on hey_identities for select to authenticated using (user_id = current_contractor_id());
create policy superadmin_all on hey_identities for all to authenticated using (is_superadmin()) with check (is_superadmin());
grant execute on function hey_state(uuid), hey_start_trial(uuid), hey_settle_payment(text, text, text),
  hey_use_quota(uuid, text, integer) to service_role;
grant select, insert, update, delete on hey_plans, hey_subscriptions, hey_payments, hey_usage, hey_identities
  to service_role;
-- The portal reads the person's own rows (policies above); writes go through the worker.
grant select on hey_plans, hey_subscriptions, hey_payments, hey_usage, hey_identities to authenticated;
