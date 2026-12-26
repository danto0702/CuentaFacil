-- Pascal Wallet: monthly reminder to set money aside for a goal (ADR-083).
alter table wallet_goals
  -- Day of the month (31: the last day in shorter months); null: do not remind.
  add column remind_day smallint check (remind_day between 1 and 31),
  -- Last day the reminder went out. Choosing a day writes the day before, so a day already past waits for the
  -- next month and today's still goes out.
  add column reminded_on date;

drop function wallet_goal_list(uuid);
create function wallet_goal_list(p_user uuid)
returns table (id uuid, name text, target bigint, target_date date, saved bigint, remind_day smallint)
language sql stable set search_path = public as $$
  select g.id, g.name, g.target, g.target_date,
         coalesce((select sum(m.amount) from wallet_goal_moves m where m.goal_id = g.id), 0)::bigint, g.remind_day
  from wallet_goals g
  where g.user_id = p_user and g.active
  order by g.created_at, g.name
$$;

-- Goals to remind today, claimed in the same step (once a month). Not when the goal is met, when the person set
-- money aside for it in the last week, or without the trial or the subscription.
create function wallet_claim_goal_reminders(p_today date, p_users uuid[])
returns table (user_id uuid, id uuid, name text, target bigint, target_date date, saved bigint)
language sql set search_path = public as $$
  with due as (
    select p.uid, l.*, wallet_due(date_trunc('month', p_today)::date, l.remind_day, 1, 0) as day
    from unnest(p_users) p(uid)
    join lateral hey_state(p.uid) h on h.status in ('trial', 'active')
    join lateral wallet_goal_list(p.uid) l on l.remind_day is not null and l.saved < l.target
  ), claimed as (
    update wallet_goals g set reminded_on = p_today
    from due d
    where g.id = d.id and p_today between d.day and d.day + 2
      and (g.reminded_on is null or g.reminded_on < d.day)
      and not exists (select 1 from wallet_goal_moves m
                      where m.goal_id = g.id and m.amount > 0 and m.created_at >= p_today - 7)
    returning g.id
  )
  select d.uid, d.id, d.name, d.target, d.target_date, d.saved
  from due d join claimed c on c.id = d.id
  order by d.name
$$;

revoke all on function wallet_goal_list(uuid), wallet_claim_goal_reminders(date, uuid[])
  from public, anon, authenticated;
grant execute on function wallet_goal_list(uuid) to authenticated, service_role;
grant execute on function wallet_claim_goal_reminders(date, uuid[]) to service_role;
