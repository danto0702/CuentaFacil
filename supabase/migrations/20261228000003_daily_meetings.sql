-- Pascal Daily: minutes of recorded meetings (ADR-099). The recording lives in the private bucket «recordings», in
-- the person's folder: 3 days without the consent, 30 days otherwise. The transcript and the minutes, 24 months.
create table daily_meetings (
  id           uuid primary key,
  user_id      uuid not null references users(id) on delete cascade,
  -- waiting: for the consent; queued: being transcribed; draft: for the person to approve.
  status       text not null check (status in ('waiting', 'queued', 'draft', 'approved', 'failed')),
  minutes_long integer not null check (minutes_long between 1 and 180),
  recorded_on  date not null,
  mime         text not null,
  -- Null: already deleted.
  audio_path   text,
  transcript   text,
  minutes      jsonb,
  tasked       boolean not null default false,
  attempts     integer not null default 0,
  claimed_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint daily_meetings_minutes check (status not in ('draft', 'approved') or minutes is not null)
);
create index daily_meetings_user on daily_meetings (user_id, created_at desc);
create index daily_meetings_queue on daily_meetings (created_at) where status = 'queued';

alter table daily_meetings enable row level security;
revoke all on daily_meetings from anon, authenticated;
create policy own_read on daily_meetings for select to authenticated using (user_id = portal_self_id());
grant select on daily_meetings to authenticated;
grant select, insert, update, delete on daily_meetings to service_role;

-- One recording to transcribe. One that was taken and not finished (the worker stopped) is taken again.
create function daily_claim_meeting()
returns setof daily_meetings language sql set search_path = public as $$
  update daily_meetings set claimed_at = now(), attempts = attempts + 1
  where id = (
    select id from daily_meetings
    where status = 'queued' and (claimed_at is null or claimed_at < now() - interval '30 minutes')
    order by created_at limit 1 for update skip locked)
  returning *
$$;

-- Minutes of a recording that could not be used go back to the month.
create function hey_return_quota(p_user uuid, p_metric text, p_n integer)
returns void language plpgsql set search_path = public as $$
begin
  if p_n <= 0 then raise exception 'p_n must be positive'; end if;
  update hey_usage set used = greatest(0, used - p_n)
  where user_id = p_user and metric = p_metric
    and month = date_trunc('month', now() at time zone 'America/Bogota')::date;
end $$;

revoke all on function daily_claim_meeting(), hey_return_quota(uuid, text, integer) from public, anon, authenticated;
grant execute on function daily_claim_meeting(), hey_return_quota(uuid, text, integer) to service_role;

do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('recordings', 'recordings', false)
    on conflict (id) do nothing;
  else
    raise notice 'storage schema not available: bucket recordings skipped';
  end if;
end $$;
