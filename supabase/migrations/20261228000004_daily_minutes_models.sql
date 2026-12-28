-- Pascal Daily: the person's own Word model for their minutes (ADR-100). One in use and, at most, one being tried;
-- the file lives in the private bucket «minutes-models», in the person's folder, until they remove or replace it.
create table daily_minutes_models (
  id         uuid primary key,
  user_id    uuid not null references users(id) on delete cascade,
  active     boolean not null default false,
  filename   text not null,
  file_path  text not null,
  -- Which paragraph gets which part of the minutes: data, never code.
  map        jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, active)
);

-- Only the worker uses it.
alter table daily_minutes_models enable row level security;
revoke all on daily_minutes_models from anon, authenticated;
grant select, insert, update, delete on daily_minutes_models to service_role;

do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('minutes-models', 'minutes-models', false)
    on conflict (id) do nothing;
  else
    raise notice 'storage schema not available: bucket minutes-models skipped';
  end if;
end $$;
