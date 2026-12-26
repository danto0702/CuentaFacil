-- Pascal Wallet: savings goals (ADR-082). Saving for a goal sets money aside: it is not an expense and does not
-- change any account. What is saved is the sum of its moves, never below zero. Only the person reads it.

create table wallet_goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  name         text not null check (length(name) between 1 and 60),
  target       bigint not null check (target > 0),
  target_date  date,
  -- False: finished or removed; what it had set aside is free again.
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);
create unique index wallet_goals_name on wallet_goals (user_id, lower(name)) where active;

create table wallet_goal_moves (
  id          uuid primary key,
  user_id     uuid not null references users(id) on delete cascade,
  goal_id     uuid not null references wallet_goals(id) on delete cascade,
  -- Positive: set aside. Negative: taken out.
  amount      bigint not null check (amount <> 0),
  created_at  timestamptz not null default now()
);
create index wallet_goal_moves_goal on wallet_goal_moves (goal_id);

create or replace function wallet_goal_list(p_user uuid)
returns table (id uuid, name text, target bigint, target_date date, saved bigint)
language sql stable set search_path = public as $$
  select g.id, g.name, g.target, g.target_date,
         coalesce((select sum(m.amount) from wallet_goal_moves m where m.goal_id = g.id), 0)::bigint
  from wallet_goals g
  where g.user_id = p_user and g.active
  order by g.created_at, g.name
$$;

-- Sets aside (or takes out) and returns what the goal has now; null when the goal is gone or there is not that
-- much to take out. The same p_id twice (a button tapped again) counts once.
create or replace function wallet_goal_move(p_user uuid, p_goal uuid, p_id uuid, p_amount bigint)
returns bigint language plpgsql set search_path = public as $$
declare v_saved bigint;
begin
  perform 1 from wallet_goals where id = p_goal and user_id = p_user and active for update;
  if not found then return null; end if;
  select coalesce(sum(amount), 0) into v_saved from wallet_goal_moves where goal_id = p_goal;
  if exists (select 1 from wallet_goal_moves where id = p_id) then return v_saved; end if;
  if v_saved + p_amount < 0 then return null; end if;
  insert into wallet_goal_moves (id, user_id, goal_id, amount) values (p_id, p_user, p_goal, p_amount);
  return v_saved + p_amount;
end $$;

-- Undo: false when it is gone or the money was already taken out.
create or replace function wallet_goal_undo(p_user uuid, p_id uuid)
returns boolean language plpgsql set search_path = public as $$
declare v_goal uuid; v_amount bigint;
begin
  select goal_id into v_goal from wallet_goal_moves where id = p_id and user_id = p_user;
  if v_goal is null then return false; end if;
  perform 1 from wallet_goals where id = v_goal for update;
  select amount into v_amount from wallet_goal_moves where id = p_id;
  if v_amount is null
     or (select sum(amount) from wallet_goal_moves where goal_id = v_goal) - v_amount < 0 then
    return false;
  end if;
  delete from wallet_goal_moves where id = p_id;
  return true;
end $$;

do $$
declare t text;
begin
  foreach t in array array['wallet_goals', 'wallet_goal_moves'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated, service_role', t);
  end loop;
end $$;
create policy own_all on wallet_goals for all to authenticated
  using (user_id = portal_self_id()) with check (user_id = portal_self_id());
create policy own_all on wallet_goal_moves for all to authenticated
  using (user_id = portal_self_id())
  with check (user_id = portal_self_id()
              and exists (select 1 from wallet_goals g where g.id = goal_id and g.user_id = portal_self_id()));
revoke all on function wallet_goal_list(uuid), wallet_goal_move(uuid, uuid, uuid, bigint),
  wallet_goal_undo(uuid, uuid) from public, anon;
grant execute on function wallet_goal_list(uuid), wallet_goal_move(uuid, uuid, uuid, bigint),
  wallet_goal_undo(uuid, uuid) to authenticated, service_role;
