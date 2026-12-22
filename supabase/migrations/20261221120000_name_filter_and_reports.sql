-- The score board's name filter, made stronger, and REPORT A NAME.
-- (docs/retention/SCOREBOARD-DESIGN.md, "Names: the filter and reports".)
-- On top of …_create_score_boards.sql and …_free_first_day_rename.sql, both
-- applied. Safe to run twice. Nothing the shipped app calls changes its name,
-- arguments or answer, so an app from before this keeps working.
--
-- 1. The filter. Each blocked word now says how it matches
--    (board_name_blocklist.match; null reads the old `exact` column):
--      reserved  the whole name (CPU, YOU, the house names): plain comparison
--      alone     the whole name, spelling variants included
--      word      a whole word of the name ("Big Xxx", "BigXxx", "xxx99",
--                "x.x.x"), so ordinary names that contain it are fine
--      within    anywhere inside a word of the name, and split by spaces or
--                punctuation across whole words ("xx xx")
--    Variants: digits for letters, repeated letters, ph for f, z for s, v for
--    u, vv for w, y or l for i. board_name_allow holds ordinary names and
--    phrases taken out before the words are looked for.
-- 2. Reports. report_board_name(name), signed in: one report per athlete per
--    name, ten a day. A name is hidden until a person looks when three
--    athletes, each on the boards for a day or more, reported it, or at the
--    first report when today's filter would refuse it (a name from before a
--    word was added). A name a person kept is never hidden by reports again.
--    review_board_name(name, keep) is for the dashboard (service role).

-- ── The filter's tables ─────────────────────────────────────────────────────
alter table public.board_name_blocklist add column if not exists match text
  check (match is null or match in ('reserved', 'alone', 'word', 'within'));
comment on column public.board_name_blocklist.match is
  'How the word matches: reserved, alone, word or within. Null: exact ? reserved : within.';

create table if not exists public.board_name_allow (
  -- Lower case letters; a space stands for a space or punctuation in the name.
  phrase text primary key check (phrase ~ '^[a-z]+( [a-z]+)*$' and length(phrase) between 3 and 30)
);
comment on table public.board_name_allow is
  'Display-name filter: ordinary names that contain a blocked word, taken out before the words are looked for. Service role only.';

-- ── Reports ─────────────────────────────────────────────────────────────────
create table if not exists public.board_name_reports (
  id            bigint generated always as identity primary key,
  reported_user uuid not null references auth.users (id) on delete cascade,
  reporter      uuid not null references auth.users (id) on delete cascade,
  -- The display name as it read when it was reported.
  name          text not null check (length(name) between 1 and 12),
  status        text not null default 'open' check (status in ('open', 'kept', 'removed')),
  -- Reports hid this player (not a person): only then does KEEP show them again.
  auto_hid      boolean not null default false,
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz,
  check (reporter <> reported_user)
);
comment on table public.board_name_reports is
  'Display names athletes reported, for a person to look at. Service role only; gone 180 days after review, or with either account.';
create unique index if not exists board_name_reports_once on public.board_name_reports (reporter, reported_user, lower(name));
create index if not exists board_name_reports_target on public.board_name_reports (reported_user, status);
create index if not exists board_name_reports_reporter on public.board_name_reports (reporter, created_at desc);

alter table public.board_name_allow   enable row level security;
alter table public.board_name_reports enable row level security;
revoke all on table public.board_name_allow, public.board_name_reports from public, anon, authenticated;
revoke all on sequence public.board_name_reports_id_seq from public, anon, authenticated;

-- ── The filter ──────────────────────────────────────────────────────────────
-- A word as a pattern for the ways it is spelled. p_sep is what may stand
-- between two letters ('' nothing, ' *' any, ' +' always). p_loose: any letter
-- may be doubled; else only written once or three times and more, so that a
-- short word does not match an ordinary name with a double letter.
create or replace function public.board_word_pattern(p_word text, p_sep text, p_loose boolean)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  res text := '';
  i   int := 1;
  n   int;
  c   text;
  cls text;
begin
  while i <= length(p_word) loop
    c := substr(p_word, i, 1);
    n := 1;
    while substr(p_word, i + n, 1) = c loop n := n + 1; end loop;
    cls := case c when 's' then '[sz]' when 'f' then '(?:f|ph)' when 'u' then '[uv]' when 'w' then '(?:w|vv)'
                  when 'i' then '[i1yl]' when 'l' then '[l1]' else c end;
    res := res || case when i > 1 then p_sep else '' end || cls
      || case when n = 1 and not p_loose then '(?:(?:' || p_sep || cls || '){2,})?'
              else '(?:' || p_sep || cls || '){' || (n - 1) || ',}' end;
    i := i + n;
  end loop;
  return res;
end;
$$;

-- Whether a name holds a blocked word (never the reserved names, nor the shape).
create or replace function public.board_name_offends(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  camel text := regexp_replace(coalesce(p_name, ''), '([a-z])([A-Z])', '\1 \2', 'g');
  t     text;
  a     text;
begin
  -- A number with one meaning, which no letters show.
  if regexp_replace(coalesce(p_name, ''), '[^A-Za-z0-9]', '', 'g') ~ '(^|[^0-9])1488([^0-9]|$)' then
    return true;
  end if;
  -- The name read four ways, side by side: as typed and split at its capitals
  -- (BigXxx), each with digits as letters (1 stays: i or l) and as gaps.
  select '|' || string_agg(regexp_replace(translate(lower(v), '03456789._-2', 'oeasgtbg    '), '[^a-z1|]', ' ', 'g')
                || '|' || regexp_replace(lower(v), '[^a-z]', ' ', 'g'), '|') || '|'
    into t from (select p_name as v union select camel) x;
  for a in select phrase from public.board_name_allow order by length(phrase) desc, phrase loop
    t := regexp_replace(t, replace(a, ' ', ' +'), ' ', 'g');
  end loop;
  return exists (
    select 1
      from (select b.word, coalesce(b.match, case when b.exact then 'reserved' else 'within' end) as how
              from public.board_name_blocklist b) w
     where case w.how
       when 'alone'  then t ~ ('\| *' || public.board_word_pattern(w.word, ' *', false) || ' *\|')
       when 'word'   then t ~ ('[ |](?:' || public.board_word_pattern(w.word, '', false)
                               || '|' || public.board_word_pattern(w.word, ' +', false) || ')[ |]')
       when 'within' then t ~ public.board_word_pattern(w.word, '', true)
                       or t ~ ('[ |]' || public.board_word_pattern(w.word, ' *', true) || '[ |]')
       else false end);
end;
$$;

-- Why a display name cannot be used, or null. As before, with the new filter.
create or replace function public.board_name_problem(p_name text, p_uid uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  k text := public.board_name_key(p_name);
begin
  if p_name is null or p_name !~ '^[A-Za-z0-9 ._-]{3,12}$' or p_name <> btrim(p_name) or p_name ~ '  ' or p_name !~ '[A-Za-z0-9]' then
    return 'name_invalid';
  end if;
  if exists (select 1 from public.board_name_blocklist b
             where coalesce(b.match, case when b.exact then 'reserved' else 'within' end) = 'reserved' and k = b.word)
     or public.board_name_offends(p_name) then
    return 'name_refused';
  end if;
  if exists (select 1 from public.board_players p where lower(p.display_name) = lower(p_name) and p.user_id <> p_uid) then
    return 'name_taken';
  end if;
  return null;
end;
$$;

-- ── REPORT A NAME ───────────────────────────────────────────────────────────
-- → {"ok": true} (a second report of the same name too, and nothing says
-- whether the name was hidden) or {"ok": false, "reason": "rate_limited" |
-- "own_name" | "not_found"}. It takes a name that is public on a board, never
-- a user id, and never answers with one.
create or replace function public.report_board_name(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  p   public.board_players%rowtype;
  n   int;
begin
  if uid is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  perform public.board_lock(uid);
  if (select count(*) from public.board_name_reports where reporter = uid and created_at > now() - interval '1 day') >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;
  select * into p from public.board_players where lower(display_name) = lower(btrim(coalesce(p_name, '')));
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if p.user_id = uid then
    return jsonb_build_object('ok', false, 'reason', 'own_name');
  end if;
  -- One name's reports are counted one at a time. Its own key, not the
  -- player's board_lock, so two athletes reporting each other cannot deadlock.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('board_report:' || p.user_id::text, 0));
  insert into public.board_name_reports (reported_user, reporter, name) values (p.user_id, uid, p.display_name)
  on conflict do nothing;
  if exists (select 1 from public.board_name_reports r
              where r.reported_user = p.user_id and lower(r.name) = lower(p.display_name) and r.status = 'kept') then
    return jsonb_build_object('ok', true);
  end if;
  select count(*) into n
    from public.board_name_reports r join public.board_first_joins j on j.user_id = r.reporter
   where r.reported_user = p.user_id and lower(r.name) = lower(p.display_name) and r.status = 'open'
     and j.first_joined_at <= now() - interval '1 day';
  if n >= 3 or public.board_name_offends(p.display_name) then
    update public.board_players set hidden = true where user_id = p.user_id and not hidden;
    if found then
      update public.board_name_reports set auto_hid = true
       where reported_user = p.user_id and lower(name) = lower(p.display_name) and status = 'open';
    end if;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- For the dashboard, after a person looked at a reported name. p_keep true: the
-- name is fine (shown again if reports hid it; a player a person hid stays
-- hidden). false: the player stays, or goes, off every board, also if they left
-- and join again. → how many players and open reports it settled.
create or replace function public.review_board_name(p_name text, p_keep boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  u         uuid;
  n         int;
  n_players int := 0;
  n_reports int := 0;
begin
  if p_keep is null then
    raise exception 'say true (keep the name) or false (take it off)';
  end if;
  for u in select distinct reported_user from public.board_name_reports
            where status = 'open' and lower(name) = lower(btrim(p_name)) loop
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('board_report:' || u::text, 0));
    if not p_keep then
      update public.board_players set hidden = true where user_id = u;
      if not found then
        insert into public.board_holds (user_id, hidden) values (u, true)
        on conflict (user_id) do update set hidden = true;
      end if;
    elsif exists (select 1 from public.board_name_reports
                   where reported_user = u and status = 'open' and auto_hid and lower(name) = lower(btrim(p_name))) then
      update public.board_players set hidden = false where user_id = u;
      update public.board_holds set hidden = false where user_id = u;
    end if;
    update public.board_name_reports set status = case when p_keep then 'kept' else 'removed' end, reviewed_at = now()
     where reported_user = u and status = 'open' and lower(name) = lower(btrim(p_name));
    get diagnostics n = row_count;
    n_reports := n_reports + n;
    n_players := n_players + 1;
  end loop;
  return jsonb_build_object('players', n_players, 'reports', n_reports);
end;
$$;

-- The hourly purge, as before, and reviewed reports after 180 days.
create or replace function public.purge_board_runs()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
  m int;
  k int;
begin
  delete from public.board_runs where started_at < now() - interval '2 days';
  get diagnostics n = row_count;
  delete from public.board_holds
   where not hidden
     and (blocked_until is null or blocked_until <= now())
     and (name_changed_at is null or name_changed_at <= now() - interval '7 days');
  get diagnostics m = row_count;
  delete from public.board_name_reports where status <> 'open' and reviewed_at < now() - interval '180 days';
  get diagnostics k = row_count;
  return n + m + k;
end;
$$;

-- ── Who may call what ───────────────────────────────────────────────────────
revoke all on function public.board_word_pattern(text, text, boolean) from public, anon, authenticated;
revoke all on function public.board_name_offends(text) from public, anon, authenticated;
revoke all on function public.board_name_problem(text, uuid) from public, anon, authenticated;
revoke all on function public.purge_board_runs() from public, anon, authenticated;
revoke all on function public.review_board_name(text, boolean) from public, anon, authenticated;
revoke all on function public.report_board_name(text) from public, anon, authenticated;
grant execute on function public.report_board_name(text) to authenticated;

-- ── The words ───────────────────────────────────────────────────────────────
-- Some words here were matched anywhere before and now match as whole words
-- only, because ordinary names contain them.
insert into public.board_name_blocklist (word, exact, match) values
  ('nazi', false, 'word'),
  ('nazis', false, 'word'),
  ('porn', false, 'word'),
  ('wank', false, 'word'),
  ('wanks', false, 'word'),
  ('wanking', false, 'word'),
  ('twat', false, 'word'),
  ('twats', false, 'word'),
  ('twatt', false, 'word'),
  ('twatts', false, 'word'),
  ('dyke', false, 'word'),
  ('dykes', false, 'word'),
  ('kike', false, 'word'),
  ('kikes', false, 'word'),
  ('pedo', false, 'word'),
  ('pedos', false, 'word'),
  ('paedo', false, 'word'),
  ('paedos', false, 'word'),
  ('staff', false, 'word'),
  ('rape', false, 'word'),
  ('raped', false, 'word'),
  ('rapes', false, 'word'),
  ('raper', false, 'word'),
  ('rapers', false, 'word'),
  ('raping', false, 'word'),
  ('rapey', false, 'word'),
  ('niga', false, 'word'),
  ('nigas', false, 'word'),
  ('nig', false, 'word'),
  ('nigs', false, 'word'),
  ('nigz', false, 'word'),
  ('niger', false, 'word'),
  ('nigers', false, 'word'),
  ('negro', false, 'word'),
  ('negros', false, 'word'),
  ('fag', false, 'word'),
  ('fags', false, 'word'),
  ('faget', false, 'word'),
  ('fagit', false, 'word'),
  ('gook', false, 'word'),
  ('gooks', false, 'word'),
  ('spic', false, 'word'),
  ('spics', false, 'word'),
  ('spick', false, 'word'),
  ('spicks', false, 'word'),
  ('coon', false, 'word'),
  ('coons', false, 'word'),
  ('beaner', false, 'word'),
  ('beaners', false, 'word'),
  ('jap', false, 'word'),
  ('japs', false, 'word'),
  ('paki', false, 'word'),
  ('pakis', false, 'word'),
  ('dago', false, 'word'),
  ('dagos', false, 'word'),
  ('darkie', false, 'word'),
  ('darky', false, 'word'),
  ('pikey', false, 'word'),
  ('pikeys', false, 'word'),
  ('kaffir', false, 'word'),
  ('kafir', false, 'word'),
  ('squaw', false, 'word'),
  ('tard', false, 'word'),
  ('tards', false, 'word'),
  ('libtard', false, 'word'),
  ('fgt', false, 'word'),
  ('ladyboy', false, 'word'),
  ('lesbo', false, 'word'),
  ('lesbos', false, 'word'),
  ('homo', false, 'word'),
  ('homos', false, 'word'),
  ('poof', false, 'word'),
  ('poofs', false, 'word'),
  ('poofter', false, 'word'),
  ('ass', false, 'word'),
  ('asses', false, 'word'),
  ('arse', false, 'word'),
  ('arses', false, 'word'),
  ('ahole', false, 'word'),
  ('azhole', false, 'word'),
  ('fuk', false, 'word'),
  ('fuks', false, 'word'),
  ('fuq', false, 'word'),
  ('fuqs', false, 'word'),
  ('fuked', false, 'word'),
  ('fuker', false, 'word'),
  ('fukers', false, 'word'),
  ('fukin', false, 'word'),
  ('fuking', false, 'word'),
  ('fukoff', false, 'word'),
  ('fukyou', false, 'word'),
  ('fck', false, 'word'),
  ('fcks', false, 'word'),
  ('fcked', false, 'word'),
  ('fcker', false, 'word'),
  ('fcking', false, 'word'),
  ('fckin', false, 'word'),
  ('fckoff', false, 'word'),
  ('fckyou', false, 'word'),
  ('fcku', false, 'word'),
  ('fcuk', false, 'word'),
  ('fkn', false, 'word'),
  ('fku', false, 'word'),
  ('fux', false, 'word'),
  ('fuxk', false, 'word'),
  ('kunt', false, 'word'),
  ('cnt', false, 'word'),
  ('qunt', false, 'word'),
  ('btch', false, 'word'),
  ('biotch', false, 'word'),
  ('sht', false, 'word'),
  ('shiat', false, 'word'),
  ('shiet', false, 'word'),
  ('cocks', false, 'word'),
  ('dicks', false, 'word'),
  ('cum', false, 'word'),
  ('cums', false, 'word'),
  ('cumshot', false, 'word'),
  ('jizz', false, 'word'),
  ('tits', false, 'word'),
  ('titty', false, 'word'),
  ('titties', false, 'word'),
  ('boobs', false, 'word'),
  ('boobies', false, 'word'),
  ('anal', false, 'word'),
  ('anus', false, 'word'),
  ('sperm', false, 'word'),
  ('sex', false, 'word'),
  ('horny', false, 'word'),
  ('milf', false, 'word'),
  ('milfs', false, 'word'),
  ('clit', false, 'word'),
  ('clits', false, 'word'),
  ('orgy', false, 'word'),
  ('piss', false, 'word'),
  ('pissed', false, 'word'),
  ('pissoff', false, 'word'),
  ('pisser', false, 'word'),
  ('douche', false, 'word'),
  ('skank', false, 'word'),
  ('skanks', false, 'word'),
  ('skanky', false, 'word'),
  ('thot', false, 'word'),
  ('thots', false, 'word'),
  ('hoes', false, 'word'),
  ('prick', false, 'word'),
  ('pricks', false, 'word'),
  ('bellend', false, 'word'),
  ('pusy', false, 'word'),
  ('pusi', false, 'word'),
  ('vajina', false, 'word'),
  ('cripple', false, 'word'),
  ('spastic', false, 'word'),
  ('nonce', false, 'word'),
  ('incest', false, 'word'),
  ('kys', false, 'word'),
  ('godie', false, 'word'),
  ('stfu', false, 'word'),
  ('gtfo', false, 'word'),
  ('suckme', false, 'word'),
  ('puta', false, 'word'),
  ('puto', false, 'word'),
  ('putas', false, 'word'),
  ('putos', false, 'word'),
  ('pendejo', false, 'word'),
  ('maricon', false, 'word'),
  ('cabron', false, 'word'),
  ('culero', false, 'word'),
  ('mierda', false, 'word'),
  ('salope', false, 'word'),
  ('encule', false, 'word'),
  ('scheisse', false, 'word'),
  ('fotze', false, 'word'),
  ('cazzo', false, 'word'),
  ('kurwa', false, 'word'),
  ('dick', false, 'alone'),
  ('cock', false, 'alone'),
  ('cumming', false, 'alone'),
  ('motherfuk', false, 'within'),
  ('fagot', false, 'within'),
  ('faggy', false, 'within'),
  ('pussie', false, 'within'),
  ('pussi', false, 'within'),
  ('arsehole', false, 'within'),
  ('asshat', false, 'within'),
  ('asswipe', false, 'within'),
  ('dumbass', false, 'within'),
  ('jackass', false, 'within'),
  ('fatass', false, 'within'),
  ('lardass', false, 'within'),
  ('butthole', false, 'within'),
  ('buttplug', false, 'within'),
  ('bollocks', false, 'within'),
  ('wanker', false, 'within'),
  ('dickhead', false, 'within'),
  ('dickface', false, 'within'),
  ('dickhole', false, 'within'),
  ('bigdick', false, 'within'),
  ('bigcock', false, 'within'),
  ('mydick', false, 'within'),
  ('mycock', false, 'within'),
  ('suckdick', false, 'within'),
  ('suckcock', false, 'within'),
  ('suckmy', false, 'within'),
  ('cocksuck', false, 'within'),
  ('cumslut', false, 'within'),
  ('cumdump', false, 'within'),
  ('blowjob', false, 'within'),
  ('handjob', false, 'within'),
  ('rimjob', false, 'within'),
  ('dildo', false, 'within'),
  ('hentai', false, 'within'),
  ('orgasm', false, 'within'),
  ('testicle', false, 'within'),
  ('scrotum', false, 'within'),
  ('ballsack', false, 'within'),
  ('nutsack', false, 'within'),
  ('ejaculat', false, 'within'),
  ('masturb', false, 'within'),
  ('clitoris', false, 'within'),
  ('shemale', false, 'within'),
  ('trannies', false, 'within'),
  ('biatch', false, 'within'),
  ('beotch', false, 'within'),
  ('douchebag', false, 'within'),
  ('pornhub', false, 'within'),
  ('porno', false, 'within'),
  ('pornstar', false, 'within'),
  ('rapeyou', false, 'within'),
  ('pedofil', false, 'within'),
  ('paedofil', false, 'within'),
  ('childporn', false, 'within'),
  ('bestialit', false, 'within'),
  ('necrofil', false, 'within'),
  ('gangbang', false, 'within'),
  ('gangrape', false, 'within'),
  ('siegheil', false, 'within'),
  ('swastika', false, 'within'),
  ('gestapo', false, 'within'),
  ('himmler', false, 'within'),
  ('goebbels', false, 'within'),
  ('neonazi', false, 'within'),
  ('kuklux', false, 'within'),
  ('whitepower', false, 'within'),
  ('whitepride', false, 'within'),
  ('genocide', false, 'within'),
  ('holocaust', false, 'within'),
  ('alqaeda', false, 'within'),
  ('taliban', false, 'within'),
  ('binladen', false, 'within'),
  ('terrorist', false, 'within'),
  ('towelhead', false, 'within'),
  ('raghead', false, 'within'),
  ('golliwog', false, 'within'),
  ('chingchong', false, 'within'),
  ('jigaboo', false, 'within'),
  ('mongoloid', false, 'within'),
  ('sandnig', false, 'within'),
  ('killself', false, 'within'),
  ('killurself', false, 'within'),
  ('killyoself', false, 'within'),
  ('hangyou', false, 'within'),
  ('hangurself', false, 'within')
on conflict (word) do update set exact = excluded.exact, match = excluded.match;

insert into public.board_name_allow (phrase) values
  ('van dyke'),
  ('vandyke'),
  ('dyck'),
  ('scunthorpe'),
  ('penistone'),
  ('therapist'),
  ('badminton'),
  ('chin k'),
  ('nazy'),
  ('niggli'),
  ('shittu'),
  ('shitole'),
  ('pushit'),
  ('basshit'),
  ('joshit'),
  ('harshit'),
  ('darshit'),
  ('akshit'),
  ('ikshit'),
  ('ukshit'),
  ('nishit'),
  ('rishit'),
  ('yashit'),
  ('vashit'),
  ('toshit'),
  ('yoshit'),
  ('sushit'),
  ('moshit'),
  ('hashit'),
  ('roshit'),
  ('ishita'),
  ('ashita'),
  ('eshita'),
  ('ushita'),
  ('inoshit'),
  ('keshit'),
  ('shitake'),
  ('pachinko')
on conflict (phrase) do nothing;

-- The app calls the new function through PostgREST: have it read the schema again.
notify pgrst, 'reload schema';
