-- A board name is free to change the first day (owner's decision, 2026-12-09:
-- the arcade end screen fills five letter boxes from the profile's name, and a
-- typo should not cost a week). On top of …_create_score_boards.sql:
--
--   - For 24 hours after the athlete FIRST joins the boards, set_board_profile
--     takes a new name as often as wanted. After those 24 hours the 7-day rule
--     stands as before: a rename waits until 7 days after the last one
--     (name_changed_at, still stamped on every rename, the free ones too).
--   - The first join is remembered for good (board_first_joins, one timestamp
--     per account, gone with the account), so LEAVE BOARDS and a re-join never
--     start a new free day, and the week a rename waits after LEAVE
--     (board_holds) still holds a re-join once the first day is over.
--   - Every new name still goes through the same filter (board_name_problem:
--     shape, reserved, blocked words, taken).
--
-- Built like the score board migration: RLS on with no client policies, table
-- privileges revoked, the helper callable by no client role, every function
-- security definer with an empty search_path. Re-running it is safe.
--
-- Roll back: re-run the three functions' bodies from
-- …_create_score_boards.sql (join_boards, set_board_profile, get_board_profile),
-- then `drop function public.board_free_rename(uuid); drop table public.board_first_joins;`.

-- ── When each athlete first joined ──────────────────────────────────────────
create table if not exists public.board_first_joins (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  first_joined_at timestamptz not null default now()
);
comment on table public.board_first_joins is
  'When each athlete first joined the world boards: the free first day of renames counts from it. Kept through LEAVE BOARDS (a re-join never starts a new free day); goes with the account. Service role only.';
alter table public.board_first_joins enable row level security;
revoke all on table public.board_first_joins from public, anon, authenticated;

-- The players on the boards today joined at joined_at. A player who left with
-- something held (board_holds) first joined before they left: no free day on
-- coming back. (A player who left with nothing held left no trace to read.)
insert into public.board_first_joins (user_id, first_joined_at)
  select p.user_id, p.joined_at from public.board_players p
  on conflict (user_id) do nothing;
insert into public.board_first_joins (user_id, first_joined_at)
  select h.user_id, h.left_at - interval '24 hours' from public.board_holds h
  on conflict (user_id) do nothing;

-- ── Internal helper (no client role may call it) ────────────────────────────
-- Whether the athlete is inside the 24 hours after their first join.
create or replace function public.board_free_rename(p_uid uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.board_first_joins f
                  where f.user_id = p_uid and f.first_joined_at > pg_catalog.now() - interval '24 hours');
$$;

-- ── The profile: rename_at is null while names are free; free_until says when that ends
create or replace function public.get_board_profile()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', p.display_name, 'country', p.country, 'level', p.level, 'joined_at', p.joined_at,
                            'rename_at', case when p.name_changed_at is null or public.board_free_rename(p.user_id) then null
                                              else p.name_changed_at + interval '7 days' end,
                            'free_until', (select f.first_joined_at + interval '24 hours' from public.board_first_joins f where f.user_id = p.user_id))
    from public.board_players p
   where p.user_id = auth.uid();
$$;

-- Join with a display name (the filter: shape, reserved names, blocked words,
-- taken) and, only if the athlete turned it on, a two-letter country. As
-- before, plus: the first join is remembered (the free day counts from it),
-- and a re-join after LEAVE inside the week of a rename is refused unless the
-- first day is still running ({"reason": "too_soon", "rename_at"}).
create or replace function public.join_boards(p_name text, p_country text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid     uuid := auth.uid();
  v_name  text := coalesce(p_name, '');
  v_cc    text := nullif(upper(btrim(coalesce(p_country, ''))), '');
  v_old   public.board_players%rowtype;
  v_hold  public.board_holds%rowtype;
  problem text;
begin
  if uid is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  perform public.board_lock(uid);
  select * into v_old from public.board_players where user_id = uid;
  if found then
    return jsonb_build_object('ok', true, 'name', v_old.display_name, 'country', v_old.country, 'already', true);
  end if;
  select * into v_hold from public.board_holds where user_id = uid;
  if v_hold.name_changed_at > now() - interval '7 days' and not public.board_free_rename(uid) then
    return jsonb_build_object('ok', false, 'reason', 'too_soon', 'rename_at', v_hold.name_changed_at + interval '7 days');
  end if;
  if v_cc is not null and v_cc !~ '^[A-Z]{2}$' then
    return jsonb_build_object('ok', false, 'reason', 'country_invalid');
  end if;
  problem := public.board_name_problem(v_name, uid);
  if problem is not null then
    return jsonb_build_object('ok', false, 'reason', problem);
  end if;
  insert into public.board_players (user_id, display_name, country, hidden, blocked_until, name_changed_at)
  values (uid, v_name, v_cc, coalesce(v_hold.hidden, false), v_hold.blocked_until, v_hold.name_changed_at);
  delete from public.board_holds where user_id = uid;
  -- The first join only: a re-join keeps the first one's time.
  insert into public.board_first_joins (user_id) values (uid) on conflict (user_id) do nothing;
  return jsonb_build_object('ok', true, 'name', v_name, 'country', v_cc);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'reason', 'name_taken');
end;
$$;

-- Change my name (free for 24 hours after my first join, then once every 7
-- days) or my country (any time; null takes it off).
create or replace function public.set_board_profile(p_name text, p_country text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid     uuid := auth.uid();
  v_name  text := coalesce(p_name, '');
  v_cc    text := nullif(upper(btrim(coalesce(p_country, ''))), '');
  v_old   public.board_players%rowtype;
  problem text;
begin
  if uid is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  select * into v_old from public.board_players where user_id = uid;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_joined');
  end if;
  if v_cc is not null and v_cc !~ '^[A-Z]{2}$' then
    return jsonb_build_object('ok', false, 'reason', 'country_invalid');
  end if;
  if v_name <> v_old.display_name then
    -- After the first day: the 7-day rule, counted from the last rename.
    if v_old.name_changed_at is not null and v_old.name_changed_at > now() - interval '7 days'
       and not public.board_free_rename(uid) then
      return jsonb_build_object('ok', false, 'reason', 'too_soon', 'rename_at', v_old.name_changed_at + interval '7 days');
    end if;
    problem := public.board_name_problem(v_name, uid);
    if problem is not null then
      return jsonb_build_object('ok', false, 'reason', problem);
    end if;
    update public.board_players set display_name = v_name, name_changed_at = now(), country = v_cc where user_id = uid;
  else
    update public.board_players set country = v_cc where user_id = uid;
  end if;
  return jsonb_build_object('ok', true, 'name', v_name, 'country', v_cc);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'reason', 'name_taken');
end;
$$;

-- ── Who may call what (create or replace keeps grants; set them again anyway)
revoke all on function public.board_free_rename(uuid) from public, anon, authenticated;
revoke all on function public.get_board_profile() from public, anon, authenticated;
revoke all on function public.join_boards(text, text) from public, anon, authenticated;
revoke all on function public.set_board_profile(text, text) from public, anon, authenticated;
grant execute on function public.get_board_profile() to authenticated;
grant execute on function public.join_boards(text, text) to authenticated;
grant execute on function public.set_board_profile(text, text) to authenticated;
