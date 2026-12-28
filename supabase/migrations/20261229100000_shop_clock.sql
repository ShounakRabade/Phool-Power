-- Opening and closing times, half-day turns, tea, lunch and dinner breaks, and the names people go by.

-- ---------------------------------------------------------------- names
alter table public.partners add column legal_name text check (length(trim(legal_name)) between 1 and 120);
comment on column public.partners.legal_name is 'The name on paper. full_name is what the app calls them, and each of them can change it.';
update public.partners set legal_name = full_name;
grant update (legal_name) on public.partners to authenticated;
update public.partners set full_name = case slot when 1 then 'Paddy' else 'Naga Naidu' end; -- members follow through sync_name
update public.cash_accounts set name = 'UPI Paddy' where name = 'UPI Atharva' and kind = 'upi';
update public.cash_accounts set name = 'UPI Naga Naidu', sort = 3 where name = 'UPI Trinetra' and kind = 'upi';

-- a payment button called after someone follows their new name, unless the shop has renamed it
create function private.follow_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.cash_accounts where name = 'UPI ' || new.full_name) then
    update public.cash_accounts set name = 'UPI ' || new.full_name where name = 'UPI ' || old.full_name and kind = 'upi';
  end if;
  return null;
end $$;
create trigger follow_name after update of full_name on public.members for each row when (new.full_name <> old.full_name) execute function private.follow_name();

create function public.set_my_name(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.member(); v_id uuid; v_name text := trim(coalesce(p->>'full_name', ''));
begin
  v_id := private.claim(p, 'set_my_name', v_actor);
  if v_id is not null then return v_id; end if;
  if length(v_name) not between 1 and 30 then perform private.fail('Use a name of up to 30 letters'); end if;
  if exists (select 1 from public.members where id = v_actor and role = 'admin') then perform private.fail('This login is always called Admin'); end if;
  if exists (select 1 from public.members where id <> v_actor and is_active and lower(full_name) = lower(v_name)) then perform private.fail('Someone here already goes by that name'); end if;
  update public.members set full_name = v_name where id = v_actor;
  update public.partners set full_name = v_name where id = v_actor and full_name <> v_name;
  return private.settle(p, v_actor);
end $$;

-- ---------------------------------------------------------------- usual hours, and a day with its own
alter table public.business_settings
  add column opens_at time not null default '09:00',
  add column closes_at time not null default '23:00',
  add constraint hours_in_order check (closes_at > opens_at);
grant update (opens_at, closes_at) on public.business_settings to authenticated;

alter table public.shop_days
  add column opens_at time,
  add column closes_at time,
  add column second_id uuid references public.members(id),
  add column swap_at time,
  add constraint shop_days_hours check ((opens_at is null) = (closes_at is null) and closes_at > opens_at),
  add constraint shop_days_halves check ((second_id is null) = (swap_at is null) and (second_id is null or (keeper_id is not null and second_id <> keeper_id)));
create index shop_days_second_idx on public.shop_days (second_id);
comment on column public.shop_days.second_id is 'Whoever is planned to take over at swap_at. The real handover is in shifts.';

-- Keys that are left out keep what the day already has, so planning turns never wipes special hours.
create or replace function public.set_shop_days(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; v_from date := (p->>'from')::date; v_to date := coalesce(nullif(p->>'to', '')::date, (p->>'from')::date);
  v_closed boolean := coalesce((p->>'is_closed')::boolean, false); v_keeper uuid := nullif(p->>'keeper_id', '')::uuid; v_second uuid := nullif(p->>'second_id', '')::uuid;
  v_swap time := nullif(p->>'swap_at', '')::time; v_hours boolean := p ? 'opens_at'; v_opens time := nullif(p->>'opens_at', '')::time; v_closes time := nullif(p->>'closes_at', '')::time;
begin
  v_id := private.claim(p, 'set_shop_days', v_actor);
  if v_id is not null then return v_id; end if;
  if v_from is null or v_to < v_from or v_to - v_from > 60 then perform private.fail('Choose up to two months at a time'); end if;
  if v_from < private.commencement() then perform private.fail('The shop had not opened yet'); end if;
  if v_closed then v_keeper := null; v_second := null; v_swap := null; end if;
  if v_second is not null and (v_keeper is null or v_second = v_keeper) then perform private.fail('Choose two different people to share the day'); end if;
  if (v_second is null) <> (v_swap is null) then perform private.fail('Choose who takes over, and when'); end if;
  if (v_opens is null) <> (v_closes is null) or v_closes <= v_opens then perform private.fail('The closing time has to be after the opening time'); end if;
  insert into public.shop_days as s (day, is_closed, reason, keeper_id, second_id, swap_at, opens_at, closes_at, updated_by)
    select d::date, v_closed, case when v_closed then nullif(left(trim(p->>'reason'), 120), '') end, v_keeper, v_second, v_swap, v_opens, v_closes, v_actor from generate_series(v_from, v_to, interval '1 day') d
    on conflict (day) do update set is_closed = excluded.is_closed, reason = excluded.reason, keeper_id = excluded.keeper_id, second_id = excluded.second_id, swap_at = excluded.swap_at,
      opens_at = case when v_hours then excluded.opens_at else s.opens_at end, closes_at = case when v_hours then excluded.closes_at else s.closes_at end, updated_by = excluded.updated_by;
  return private.settle(p, v_actor);
end $$;

create function private.hours_on(p_day date) returns table (opens time, closes time)
language sql stable security definer set search_path = '' as $$
  select coalesce(d.opens_at, b.opens_at), coalesce(d.closes_at, b.closes_at) from public.business_settings b left join public.shop_days d on d.day = p_day
$$;

-- ---------------------------------------------------------------- breaks
create table public.shift_breaks (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.shifts(id) on delete cascade,
  kind text not null check (kind in ('tea', 'lunch', 'dinner', 'other')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  entered_by uuid not null references public.members(id),
  check (ended_at is null or ended_at >= started_at)
);
create unique index shift_breaks_one_open on public.shift_breaks (shift_id) where ended_at is null;
create index shift_breaks_shift_idx on public.shift_breaks (shift_id);
create index shift_breaks_by_idx on public.shift_breaks (entered_by);
comment on table public.shift_breaks is 'Time away from the counter inside a shift. Hours worked are the shift less its breaks.';
alter table public.shift_breaks enable row level security;
revoke all on public.shift_breaks from anon, authenticated;
grant select on public.shift_breaks to authenticated;
create policy partners_read on public.shift_breaks for select to authenticated using ((select private.is_partner()));
create trigger audit after insert or update or delete on public.shift_breaks for each row execute function private.audit_row();

create function private.shop_day(p timestamptz) returns date language sql stable set search_path = '' as $$ select (p at time zone 'Asia/Kolkata')::date $$;
create function private.break_hours(p_shift uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(extract(epoch from coalesce(ended_at, now()) - started_at)) / 3600, 0) from public.shift_breaks where shift_id = p_shift
$$;

-- "It happened at ten past four, I only got to the phone now". Today only, and never later than this moment.
create function private.moment(p_at text) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare v timestamptz;
begin
  if coalesce(p_at, '') = '' then return now(); end if;
  v := (private.today() + p_at::time) at time zone 'Asia/Kolkata';
  if v > now() + interval '1 minute' then perform private.fail('That time has not come yet'); end if;
  return least(v, now());
end $$;

create or replace function public.set_counter(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.member(); v_id uuid; v_people uuid[]; v_at timestamptz; v_late text;
begin
  v_id := private.claim(p, 'set_counter', v_actor);
  if v_id is not null then return v_id; end if;
  perform pg_advisory_xact_lock(hashtext('phool.counter'));
  v_at := private.moment(p->>'at');
  select coalesce(array_agg(x::uuid), '{}') into v_people from jsonb_array_elements_text(coalesce(p->'member_ids', '[]')) x;
  if exists (select 1 from unnest(v_people) x where not exists (select 1 from public.members where id = x and is_active)) then perform private.fail('Choose someone who works here'); end if;
  -- a shift left open on an earlier day is not touched here: only a person knows when it really ended
  if exists (select 1 from public.shifts where ended_at is null and private.shop_day(started_at) < private.today()) then
    perform private.fail('The shop was never closed on an earlier day. Set when it closed first.');
  end if;
  -- whoever leaves cannot leave before they came, or before their last break ended
  select max(m.full_name) into v_late from public.shifts s join public.members m on m.id = s.member_id
    where s.ended_at is null and not (s.member_id = any(v_people)) and (s.started_at > v_at or exists (select 1 from public.shift_breaks b where b.shift_id = s.id and coalesce(b.ended_at, b.started_at) > v_at));
  if v_late is not null then perform private.fail(v_late || ' was still at the shop then. Choose a later time.'); end if;
  select max(m.full_name) into v_late from public.shifts s join public.members m on m.id = s.member_id
    where s.member_id = any(v_people) and s.ended_at > v_at and not exists (select 1 from public.shifts o where o.member_id = s.member_id and o.ended_at is null);
  if v_late is not null then perform private.fail(v_late || ' already has hours covering that time. Choose a later time.'); end if;
  update public.shift_breaks b set ended_at = v_at from public.shifts s where s.id = b.shift_id and b.ended_at is null and s.ended_at is null and not (s.member_id = any(v_people));
  update public.shifts set ended_at = v_at where ended_at is null and not (member_id = any(v_people));
  insert into public.shifts (member_id, started_at, entered_by) select x, v_at, v_actor from (select distinct unnest(v_people) x) y
    where not exists (select 1 from public.shifts where member_id = x and ended_at is null);
  return private.settle(p, v_actor);
end $$;

-- Starts a break with a kind, or ends the running one without.
create function public.take_break(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.member(); v_id uuid; s public.shifts; b public.shift_breaks; v_at timestamptz; v_kind text := nullif(p->>'kind', '');
begin
  v_id := private.claim(p, 'take_break', v_actor);
  if v_id is not null then return v_id; end if;
  perform pg_advisory_xact_lock(hashtext('phool.counter'));
  v_at := private.moment(p->>'at');
  select * into s from public.shifts where member_id = (p->>'member_id')::uuid and ended_at is null and private.shop_day(started_at) = private.today() for update;
  if s.id is null then perform private.fail('They are not at the counter right now'); end if;
  select * into b from public.shift_breaks where shift_id = s.id and ended_at is null;
  if v_kind is null then
    if b.id is null then perform private.fail('That break has already ended'); end if;
    if v_at < b.started_at then perform private.fail('The break started later than that'); end if;
    update public.shift_breaks set ended_at = v_at where id = b.id;
    return private.settle(p, b.id);
  end if;
  if b.id is not null then perform private.fail('They are already on a break'); end if;
  if v_at < s.started_at or exists (select 1 from public.shift_breaks where shift_id = s.id and ended_at > v_at) then perform private.fail('Choose a time after they came in and after their last break'); end if;
  insert into public.shift_breaks (shift_id, kind, started_at, entered_by) values (s.id, v_kind, v_at, v_actor) returning id into v_id;
  return private.settle(p, v_id);
end $$;

-- The morning after: the shop was never closed. Anyone at the counter can say when it was, so the day can start.
create function public.close_earlier(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.member(); v_id uuid; v_day date := (p->>'day')::date; v_at timestamptz := (v_day + (p->>'time')::time) at time zone 'Asia/Kolkata';
begin
  v_id := private.claim(p, 'close_earlier', v_actor);
  if v_id is not null then return v_id; end if;
  perform pg_advisory_xact_lock(hashtext('phool.counter'));
  if v_day is null or v_at is null or v_day >= private.today() then perform private.fail('Choose an earlier day'); end if;
  if not exists (select 1 from public.shifts where ended_at is null and private.shop_day(started_at) = v_day) then perform private.fail('That day is already closed'); end if;
  -- twenty past midnight still belongs to the day before
  if (p->>'time')::time < '05:00' then v_at := v_at + interval '1 day'; end if;
  if v_at > now() then perform private.fail('That time has not come yet'); end if;
  if exists (select 1 from public.shifts s where s.ended_at is null and private.shop_day(s.started_at) = v_day
      and (s.started_at > v_at or exists (select 1 from public.shift_breaks b where b.shift_id = s.id and coalesce(b.ended_at, b.started_at) > v_at))) then
    perform private.fail('Someone was still there after that. Choose a later time.');
  end if;
  update public.shift_breaks b set ended_at = v_at from public.shifts s where s.id = b.shift_id and b.ended_at is null and s.ended_at is null and private.shop_day(s.started_at) = v_day;
  update public.shifts set ended_at = v_at where ended_at is null and private.shop_day(started_at) = v_day;
  return private.settle(p, v_actor);
end $$;

create or replace function public.fix_shift(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; s public.shifts; v_from timestamptz; v_to timestamptz; v_member uuid; v_shift uuid := nullif(p->>'id', '')::uuid;
begin
  v_id := private.claim(p, 'fix_shift', v_actor);
  if v_id is not null then return v_id; end if;
  if v_shift is not null then
    select * into s from public.shifts where id = v_shift for update;
    if s.id is null then perform private.fail('That shift no longer exists'); end if;
    if coalesce((p->>'remove')::boolean, false) then delete from public.shifts where id = s.id; return private.settle(p, s.id); end if;
  end if;
  v_member := coalesce(s.member_id, nullif(p->>'member_id', '')::uuid);
  if not exists (select 1 from public.members where id = v_member and role <> 'admin') then perform private.fail('Choose who it was'); end if;
  v_from := ((p->>'day')::date + (p->>'from')::time) at time zone 'Asia/Kolkata';
  v_to := ((p->>'day')::date + (p->>'to')::time) at time zone 'Asia/Kolkata';
  if v_to <= v_from and (p->>'to')::time < '05:00' then v_to := v_to + interval '1 day'; end if;
  if v_to <= v_from then perform private.fail('The end time is before the start time'); end if;
  if (p->>'day')::date < private.commencement() or v_to > now() then perform private.fail('A shift has to be in the past, after the shop opened'); end if;
  if exists (select 1 from public.shifts where member_id = v_member and id is distinct from s.id and started_at < v_to and coalesce(ended_at, 'infinity') > v_from) then
    perform private.fail('They already have hours that cover part of that time');
  end if;
  if exists (select 1 from public.shift_breaks where shift_id = s.id and (started_at < v_from or coalesce(ended_at, started_at) > v_to)) then
    perform private.fail('A break falls outside those hours. Change the break first.');
  end if;
  if s.id is null then
    insert into public.shifts (member_id, started_at, ended_at, entered_by) values (v_member, v_from, v_to, v_actor) returning id into v_id;
  else
    v_id := s.id;
    update public.shift_breaks set ended_at = v_to where shift_id = s.id and ended_at is null;
    update public.shifts set started_at = v_from, ended_at = v_to where id = s.id;
  end if;
  return private.settle(p, v_id);
end $$;

create function public.fix_break(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid := nullif(p->>'id', '')::uuid; v_done uuid; s public.shifts; v_from timestamptz; v_to timestamptz; v_day date;
begin
  v_done := private.claim(p, 'fix_break', v_actor);
  if v_done is not null then return v_done; end if;
  if v_id is not null and coalesce((p->>'remove')::boolean, false) then
    delete from public.shift_breaks where id = v_id;
    return private.settle(p, v_id);
  end if;
  select * into s from public.shifts where id = coalesce((select shift_id from public.shift_breaks where id = v_id), nullif(p->>'shift_id', '')::uuid) for update;
  if s.id is null then perform private.fail('Those hours no longer exist'); end if;
  v_day := private.shop_day(s.started_at);
  v_from := (v_day + (p->>'from')::time) at time zone 'Asia/Kolkata'; v_to := (v_day + (p->>'to')::time) at time zone 'Asia/Kolkata';
  if (p->>'from')::time < '05:00' and v_from < s.started_at then v_from := v_from + interval '1 day'; end if;
  if (p->>'to')::time < '05:00' and v_to <= v_from then v_to := v_to + interval '1 day'; end if;
  if v_to <= v_from then perform private.fail('The end of the break is before its start'); end if;
  if v_from < date_trunc('minute', s.started_at) or v_to > coalesce(s.ended_at, now()) then perform private.fail('A break has to fall inside the hours they were there'); end if;
  if exists (select 1 from public.shift_breaks where shift_id = s.id and id is distinct from v_id and started_at < v_to and coalesce(ended_at, 'infinity') > v_from) then perform private.fail('There is already a break at that time'); end if;
  v_from := greatest(v_from, s.started_at);
  if v_id is null then
    insert into public.shift_breaks (shift_id, kind, started_at, ended_at, entered_by) values (s.id, coalesce(nullif(p->>'kind', ''), 'tea'), v_from, v_to, v_actor) returning id into v_id;
  else
    update public.shift_breaks set kind = coalesce(nullif(p->>'kind', ''), kind), started_at = v_from, ended_at = v_to where id = v_id;
  end if;
  return private.settle(p, v_id);
end $$;

-- ---------------------------------------------------------------- what the screens read
-- a sale belongs to whoever is actually standing there, not to someone at lunch
select private.patch('public.create_sale(jsonb)', 'order by member_id = v_actor desc, started_at desc limit 1',
  'order by member_id = v_actor desc, exists (select 1 from public.shift_breaks b where b.shift_id = shifts.id and b.ended_at is null), started_at desc limit 1');

create function private.turns(p_day date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'who', s.member_id, 'from', s.started_at, 'to', s.ended_at,
      'breaks', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'kind', b.kind, 'from', b.started_at, 'to', b.ended_at) order by b.started_at), '[]') from public.shift_breaks b where b.shift_id = s.id)) order by s.started_at), '[]')
  from public.shifts s where private.shop_day(s.started_at) = p_day
$$;
select private.patch('public.counter()', '''here'', (', '''clock'', (select jsonb_build_object(''opens'', to_char(h.opens, ''HH24:MI''), ''closes'', to_char(h.closes, ''HH24:MI'')) from private.hours_on(t) h),
    ''turns'', private.turns(t),
    ''second'', (select second_id from public.shop_days where day = t), ''swap_at'', (select to_char(swap_at, ''HH24:MI'') from public.shop_days where day = t),
    ''left_open'', (select jsonb_build_object(''day'', d, ''closes'', to_char((select closes from private.hours_on(d)), ''HH24:MI'')) from (select min(private.shop_day(started_at)) d from public.shifts where ended_at is null and private.shop_day(started_at) < t) x where d is not null),
    -- the same weekday last week, up to this minute: how today is going, from real sales only
    ''pace'', case when v_boss then (select sum(total) from public.sales where status = ''active'' and sale_date = t - 7 and sold_at <= now() - interval ''7 days'') end,
    ''here'', (');

select private.patch('public.insights(date, date)', 'round(sum(extract(epoch from h.ended_at - h.started_at)) / 3600, 1) hours', 'round(sum(extract(epoch from h.ended_at - h.started_at) / 3600 - private.break_hours(h.id)), 1) hours');
select private.patch('public.report(text, date, date)', 'round((extract(epoch from h.ended_at - h.started_at) / 3600)::numeric, 1) hours', 'round(case when h.ended_at is not null then private.break_hours(h.id) * 60 end) breaks, round((extract(epoch from h.ended_at - h.started_at) / 3600 - private.break_hours(h.id))::numeric, 1) hours');
select private.patch('public.report(text, date, date)', 'when ''emp_shifts'' then', $r$when 'shop_hours' then
    select jsonb_agg(to_jsonb(x) order by date) into v from (
      select d.day::date date, to_char(h.opens, 'HH24:MI') due_open, to_char(s.opened at time zone 'Asia/Kolkata', 'HH24:MI') opened, to_char(h.closes, 'HH24:MI') due_close, to_char(s.closed at time zone 'Asia/Kolkata', 'HH24:MI') closed,
        round((extract(epoch from s.closed - s.opened) / 3600)::numeric, 1) hours, s.people, case when p.is_closed then coalesce(p.reason, 'Closed') end note,
        (select count(*) from public.sales where status = 'active' and sale_date = d.day::date) sales
      from generate_series(f, least(p_to, private.today()), interval '1 day') d(day) cross join lateral private.hours_on(d.day::date) h left join public.shop_days p on p.day = d.day::date
      left join lateral (select min(started_at) opened, case when bool_and(ended_at is not null) then max(ended_at) end closed, string_agg(distinct m.full_name, ', ') people
        from public.shifts z join public.members m on m.id = z.member_id where private.shop_day(z.started_at) = d.day::date) s on true
      where s.opened is not null or p.is_closed) x;
  when 'emp_shifts' then$r$);

revoke all on function public.set_my_name(jsonb), public.take_break(jsonb), public.close_earlier(jsonb), public.fix_break(jsonb), private.follow_name(), private.hours_on(date), private.shop_day(timestamptz), private.break_hours(uuid), private.moment(text), private.turns(date) from public, anon, authenticated;
grant execute on function public.set_my_name(jsonb), public.take_break(jsonb), public.close_earlier(jsonb), public.fix_break(jsonb) to authenticated;
