-- Pascal Wallet: weekly and monthly summary by WhatsApp (ADR-090). On by default; each person turns them off.
alter table wallet_settings
  add column weekly_report boolean not null default true,
  add column monthly_report boolean not null default true,
  -- First day of the week and of the person's month in which each one last went out.
  add column reported_week date,
  add column reported_month date;

-- Summaries to send today, claimed in the same step (each once). The week that ended on Sunday, on Monday or
-- Tuesday; the month that ended, in the first three days of the next one. Nothing without movements to tell.
create function wallet_claim_reports(p_today date, p_users uuid[])
returns table (user_id uuid, kind text, from_on date, to_on date)
language sql set search_path = public as $$
  with people as (
    select p.uid, s.reported_week, s.reported_month,
           coalesce(s.weekly_report, true) as weekly, coalesce(s.monthly_report, true) as monthly,
           date_trunc('week', p_today)::date as week,
           -- Start of the person's month that is running (start_day goes up to 28, so every month has it).
           date_trunc('month', p_today - (coalesce(s.start_day, 1) - 1))::date
             + (coalesce(s.start_day, 1) - 1) as month
    from (select distinct unnest(p_users) as uid) p
    join lateral hey_state(p.uid) h on h.status in ('trial', 'active')
    left join wallet_settings s on s.user_id = p.uid
  ), due as (
    select uid, 'week' as kind, week as start, week - 7 as from_on, week - 1 as to_on
    from people
    where weekly and p_today <= week + 1 and (reported_week is null or reported_week < week)
    union all
    select uid, 'month', month, (month - interval '1 month')::date, month - 1
    from people
    -- Half a month apart: choosing another first day does not send two in a row.
    where monthly and p_today <= month + 2 and (reported_month is null or reported_month < month - 15)
  ), told as (
    select d.* from due d
    where exists (select 1 from wallet_transactions t
                  where t.user_id = d.uid and t.deleted_at is null and t.kind in ('expense', 'income')
                    and t.occurred_on between d.from_on and d.to_on)
  ), claimed as (
    insert into wallet_settings as w (user_id, reported_week, reported_month)
    select uid, max(start) filter (where told.kind = 'week'), max(start) filter (where told.kind = 'month')
    from told group by uid
    on conflict on constraint wallet_settings_pkey do update
      set reported_week = coalesce(excluded.reported_week, w.reported_week),
          reported_month = coalesce(excluded.reported_month, w.reported_month)
      -- Two workers at once (a deploy): the second one finds it done.
      where (excluded.reported_week is null or w.reported_week is distinct from excluded.reported_week)
        and (excluded.reported_month is null or w.reported_month is distinct from excluded.reported_month)
    returning w.user_id
  )
  select t.uid, t.kind, t.from_on, t.to_on
  from told t join claimed c on c.user_id = t.uid
  order by t.uid, t.kind desc
$$;

revoke all on function wallet_claim_reports(date, uuid[]) from public, anon, authenticated;
grant execute on function wallet_claim_reports(date, uuid[]) to service_role;
