-- Pascal Daily (ADR-092): agenda, tasks and lists, with repetition and reminders. Personal data: only the person
-- reads it (no staff policy), like Wallet.
create table daily_items (
  id             uuid primary key,
  user_id        uuid not null references users(id) on delete cascade,
  kind           text not null check (kind in ('event', 'task')),
  title          text not null check (char_length(title) between 1 and 200),
  -- «mercado», «trabajo»: only tasks.
  list           text check (char_length(list) between 1 and 40),
  -- First (or only) day; null: a task without a date. Times are of America/Bogota.
  on_date        date,
  at_time        time,
  place          text check (char_length(place) <= 120),
  -- Subset of RRULE (packages/shared/src/rrule.ts). Days are worked out in code from on_date.
  repeat         text check (char_length(repeat) <= 200),
  -- Days of a repeated item already done or cancelled.
  closed         date[] not null default '{}',
  -- Minutes before at_time; null: no exact reminder.
  remind_before  integer check (remind_before between 0 and 20160),
  -- Next exact reminder. Taking it is a conditional update, so each one goes out once.
  remind_at      timestamptz,
  status         text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint daily_items_time check (at_time is null or on_date is not null),
  constraint daily_items_repeat check (repeat is null or on_date is not null),
  constraint daily_items_event check (kind = 'task' or (on_date is not null and list is null))
);
create index daily_items_user on daily_items (user_id, status, on_date);
create index daily_items_remind on daily_items (remind_at) where status = 'open' and remind_at is not null;

create table daily_settings (
  user_id     uuid primary key references users(id) on delete cascade,
  -- Morning summary with the day.
  summary     boolean not null default true,
  summary_on  date
);

-- People whose morning summary is still to go out today, claimed in the same step.
create function daily_claim_summaries(p_today date, p_users uuid[])
returns setof uuid language sql set search_path = public as $$
  insert into daily_settings as s (user_id, summary_on)
  select distinct u.id, p_today
  from unnest(p_users) u(id)
  join lateral hey_state(u.id) h on h.status in ('trial', 'active')
  where exists (select 1 from daily_items i where i.user_id = u.id and i.status = 'open'
                  -- What was written down today does not need a summary today.
                  and i.created_at < p_today::timestamp at time zone 'America/Bogota')
  on conflict (user_id) do update set summary_on = p_today
    where s.summary and s.summary_on is distinct from p_today
  returning s.user_id
$$;

do $$
declare t text;
begin
  foreach t in array array['daily_items', 'daily_settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('create policy own_all on %I for all to authenticated
                      using (user_id = portal_self_id()) with check (user_id = portal_self_id())', t);
    execute format('grant select, insert, update, delete on %I to authenticated, service_role', t);
  end loop;
end $$;
revoke all on function daily_claim_summaries(date, uuid[]) from public, anon, authenticated;
grant execute on function daily_claim_summaries(date, uuid[]) to service_role;
