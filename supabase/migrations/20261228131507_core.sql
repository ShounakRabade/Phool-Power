-- Phool Power core: partners, access control, settings, audit trail.
-- `private` is never exposed through the API. Everything the browser can reach lives in `public`.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- Nothing is reachable through the API unless a migration grants it explicitly.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------- partners
create table public.partners (
  id uuid primary key default gen_random_uuid(),
  slot smallint not null unique check (slot in (1, 2)),
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  phone text,
  ownership_pct numeric(5,2) not null check (ownership_pct > 0 and ownership_pct < 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.partners is 'The two owners. slot can only be 1 or 2, so a third partner cannot exist.';

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  partner_id uuid not null unique references public.partners(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Links one login to one partner. Attribution is stored against the partner, so history survives a login being recreated.';

-- Which email may hold which seat. Kept out of the API and out of the repository.
create table private.partner_access (
  slot smallint primary key references public.partners(slot),
  email text not null unique check (email = lower(trim(email)) and position('@' in email) > 1)
);
alter table private.partner_access enable row level security;

create function private.guard_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.email is not distinct from old.email then
    return new;
  end if;
  if not exists (select 1 from private.partner_access a where a.email = lower(trim(new.email))) then
    raise exception 'This email is not authorised for Phool Power' using errcode = 'PP403';
  end if;
  return new;
end $$;

create function private.link_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, partner_id)
  select new.id, p.id
  from private.partner_access a join public.partners p on p.slot = a.slot
  where a.email = lower(trim(new.email));
  return new;
end $$;

create trigger phool_guard_user before insert or update of email on auth.users
  for each row execute function private.guard_auth_user();
create trigger phool_link_user after insert on auth.users
  for each row execute function private.link_auth_user();

create function private.is_partner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()))
$$;

-- The partner making this request. Every business operation starts with this call.
create function private.actor() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  select partner_id into v from public.profiles where id = auth.uid();
  if v is null then
    raise exception 'Sign in as a Phool Power partner to do this' using errcode = 'PP403';
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------- helpers
create function private.fail(p_message text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception '%', p_message using errcode = 'PP400';
end $$;

create function private.today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Kolkata')::date
$$;

create function private.money(p text, p_label text, p_allow_zero boolean default false) returns numeric
language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  begin
    v := nullif(trim(p), '')::numeric;
  exception when others then
    raise exception '% must be a number', p_label using errcode = 'PP400';
  end;
  if v is null then raise exception '% is required', p_label using errcode = 'PP400'; end if;
  if v = 'NaN'::numeric or v > 99999999 then raise exception '% is not a valid amount', p_label using errcode = 'PP400'; end if;
  if v < 0 or (v = 0 and not p_allow_zero) then
    raise exception '% must be more than zero', p_label using errcode = 'PP400';
  end if;
  if v <> round(v, 2) then raise exception '% can have at most two decimals', p_label using errcode = 'PP400'; end if;
  return round(v, 2);
end $$;

create function private.qty(p text, p_label text) returns numeric
language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  begin
    v := nullif(trim(p), '')::numeric;
  exception when others then
    raise exception '% must be a number', p_label using errcode = 'PP400';
  end;
  if v is null or v = 'NaN'::numeric or v <= 0 or v > 9999999 then
    raise exception '% must be more than zero', p_label using errcode = 'PP400';
  end if;
  if v <> round(v, 3) then raise exception '% can have at most three decimals', p_label using errcode = 'PP400'; end if;
  return v;
end $$;

create function private.reason(p text) returns text
language plpgsql set search_path = '' as $$
begin
  if length(trim(coalesce(p, ''))) < 3 then
    raise exception 'Give a short reason so the other partner can follow what happened' using errcode = 'PP400';
  end if;
  perform set_config('app.reason', trim(p), true);
  return trim(p);
end $$;

-- 10.000 -> "10", 2.500 -> "2.5"
create function private.show_qty(q numeric) returns text
language sql immutable set search_path = '' as $$ select trim_scale(q)::text $$;

create function private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------- idempotency
-- Every form carries a request id. Replaying it returns the first result instead of posting twice.
create table private.requests (
  id uuid primary key,
  operation text not null,
  result_id uuid,
  partner_id uuid not null references public.partners(id),
  created_at timestamptz not null default now()
);
alter table private.requests enable row level security;

-- Returns null when this request is new, or the original result when it is a repeat.
create function private.claim(p jsonb, p_operation text, p_actor uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; r private.requests;
begin
  v_id := nullif(p->>'request_id', '')::uuid;
  if v_id is null then perform private.fail('Missing request id. Reload the page and try again.'); end if;
  -- One writer at a time. Two people share this shop, each write takes milliseconds, and queueing
  -- rules out deadlocks, overselling and a day being closed in the middle of a sale.
  perform pg_advisory_xact_lock(4122026);
  insert into private.requests (id, operation, partner_id) values (v_id, p_operation, p_actor)
    on conflict (id) do nothing;
  if found then return null; end if;
  select * into r from private.requests where id = v_id;
  if r.operation <> p_operation or r.result_id is null then
    perform private.fail('This form was already submitted. Reload the page to see the result.');
  end if;
  return r.result_id;
end $$;

create function private.settle(p jsonb, p_result uuid) returns uuid
language sql security definer set search_path = '' as $$
  update private.requests set result_id = p_result where id = (p->>'request_id')::uuid returning p_result
$$;

-- ---------------------------------------------------------------- settings
create table public.business_settings (
  id boolean primary key default true check (id),
  business_name text not null default 'Phool Power',
  commencement_date date not null,
  currency text not null default 'INR' check (currency = 'INR'),
  timezone text not null default 'Asia/Kolkata' check (timezone = 'Asia/Kolkata'),
  phone text,
  address text,
  gstin text,
  skipped_setup_steps text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column public.business_settings.commencement_date is 'Single source of truth for the first day of trading. Change only through change_commencement_date().';

create function private.commencement() returns date
language sql stable security definer set search_path = '' as $$
  select commencement_date from public.business_settings
$$;

-- ---------------------------------------------------------------- audit
create table public.audit_logs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  partner_id uuid references public.partners(id),
  table_name text not null,
  row_id text,
  action text not null check (action in ('insert', 'update', 'delete')),
  reason text,
  old_data jsonb,
  new_data jsonb
);
create index audit_logs_at_idx on public.audit_logs (at desc);
create index audit_logs_row_idx on public.audit_logs (table_name, row_id);
create index audit_logs_partner_idx on public.audit_logs (partner_id);

create function private.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb; n jsonb; v_row text;
  -- caches and timestamps that change as a side effect of an already-audited action
  noise text[] := array['updated_at', 'on_hand', 'stock_value', 'avg_cost', 'balance'];
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old) - noise; end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new) - noise; end if;
  v_row := coalesce(n->>'id', o->>'id');
  if tg_op = 'UPDATE' then
    if o = n then return null; end if;
    select jsonb_object_agg(k, o->k), jsonb_object_agg(k, n->k) into o, n
      from jsonb_object_keys(n) k where o->k is distinct from n->k;
  end if;
  insert into public.audit_logs (partner_id, table_name, row_id, action, reason, old_data, new_data)
  values ((select partner_id from public.profiles where id = auth.uid()), tg_table_name, v_row,
          lower(tg_op), nullif(current_setting('app.reason', true), ''), o, n);
  return null;
end $$;

create function private.block_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is permanent. Post a reversal instead of changing it.', tg_table_name using errcode = 'PP409';
end $$;
create trigger audit_logs_permanent before update or delete on public.audit_logs
  for each row execute function private.block_change();
