-- Four seats instead of two: the partners, the admin, and anyone the shop hires.
-- A partner is still an owner with a capital account. A member is anyone who may sign in.
--   partner, admin   everything
--   worker           the counter only: sell, collect, look after flowers, take a shift. No costs, profit, salaries or partner money.

create table public.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  role text not null check (role in ('partner', 'admin', 'worker')),
  partner_id uuid unique references public.partners(id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((role = 'partner') = (partner_id is not null)),
  check (partner_id is null or partner_id = id),
  check (role <> 'partner' or is_active)
);
comment on table public.members is 'Everyone who can sign in. A partner keeps the same id here as in partners, so existing history still points at the right person.';
insert into public.members (id, full_name, role, partner_id) select id, full_name, 'partner', id from public.partners;
insert into public.members (full_name, role) values ('Shounak', 'admin');

create table private.member_access (
  member_id uuid primary key references public.members(id),
  email text not null unique check (email = lower(trim(email)) and position('@' in email) > 1)
);
alter table private.member_access enable row level security;
comment on table private.member_access is 'Which email holds which seat. Never exposed through the API except to the partners and the admin.';
insert into private.member_access select p.id, a.email from private.partner_access a join public.partners p on p.slot = a.slot;

-- Who did what now points at members. Whose money it was still points at partners.
do $$
declare c record;
begin
  for c in
    select k.conname, k.conrelid::regclass::text as tab, a.attname as col
    from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f' and k.confrelid = 'public.partners'::regclass
      and (a.attname in ('entered_by', 'closed_by', 'reopened_by', 'created_by') or k.conrelid in ('public.audit_logs'::regclass, 'private.requests'::regclass))
  loop
    execute format('alter table %s drop constraint %I', c.tab, c.conname);
    execute format('alter table %s add constraint %I foreign key (%I) references public.members(id)', c.tab, c.conname, c.col);
  end loop;
end $$;
alter table public.audit_logs rename column partner_id to member_id;
alter table private.requests rename column partner_id to member_id;
alter index public.audit_logs_partner_idx rename to audit_logs_member_idx;

alter table public.profiles add column member_id uuid unique references public.members(id);

-- Rewrites an existing function in place and refuses to continue if the text it expects is not there.
create function private.patch(p_function regprocedure, p_find text, p_replace text) returns void
language plpgsql set search_path = '' as $$
declare v text := pg_get_functiondef(p_function);
begin
  if position(p_find in v) = 0 then raise exception 'patch: % does not contain %', p_function, p_find; end if;
  execute replace(v, p_find, p_replace);
end $$;

select private.patch('private.audit_row()', 'insert into public.audit_logs (partner_id,', 'insert into public.audit_logs (member_id,');
select private.patch('private.audit_row()', 'select partner_id from public.profiles', 'select member_id from public.profiles');
-- the audit trigger fires on this very update, so it had to learn the new names first
update public.profiles set member_id = partner_id;
alter table public.profiles alter column member_id set not null, drop column partner_id;
comment on table public.profiles is 'Links one login to one member. Attribution is stored against the member, so history survives a login being recreated.';

create or replace function private.guard_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.email is not distinct from old.email then
    return new;
  end if;
  if not exists (select 1 from private.member_access a join public.members m on m.id = a.member_id
                 where a.email = lower(trim(new.email)) and m.is_active) then
    raise exception 'This email is not authorised for Phool Power' using errcode = 'PP403';
  end if;
  return new;
end $$;

create or replace function private.link_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, member_id)
  select new.id, a.member_id from private.member_access a where a.email = lower(trim(new.email));
  return new;
end $$;
drop table private.partner_access;

-- Runs the books: a partner or the admin. The name is kept because every existing policy calls it.
create or replace function private.is_partner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.members m on m.id = p.member_id
                 where p.id = (select auth.uid()) and m.is_active and m.role in ('partner', 'admin'))
$$;
create function private.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.members m on m.id = p.member_id
                 where p.id = (select auth.uid()) and m.is_active)
$$;

-- Anyone who works the counter.
create function private.member() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  select m.id into v from public.profiles p join public.members m on m.id = p.member_id where p.id = auth.uid() and m.is_active;
  if v is null then raise exception 'Sign in to Phool Power to do this' using errcode = 'PP403'; end if;
  return v;
end $$;
-- A partner or the admin. Every operation that is not counter work starts with this call.
create or replace function private.actor() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_partner() then
    raise exception 'Only the partners and the admin can do this' using errcode = 'PP403';
  end if;
  return private.member();
end $$;

select private.patch('private.claim(jsonb, text, uuid)', '(id, operation, partner_id)', '(id, operation, member_id)');
select private.patch('private.reason(text)', 'so the other partner can follow', 'so the others can follow');
-- shared building blocks run for everyone; the operation that calls them decides who is allowed in
select private.patch(f::regprocedure, 'private.actor()', 'private.member()') from unnest(array[
  'private.post(date, text, text, text, uuid, jsonb, boolean)', 'private.stock_in(uuid, numeric, numeric, date, text, text, uuid, boolean, uuid)',
  'private.stock_out(uuid, numeric, date, text, text, uuid, uuid, boolean, boolean, uuid)', 'private.add_sale_payment(uuid, jsonb, date)',
  'private.do_waste(uuid, numeric, text, date, uuid, text)', 'public.record_wastage(jsonb)', 'public.record_freshness_check(jsonb)', 'public.collect_payment(jsonb)']) f;
select private.patch('public.report(text, date, date)', 'public.partners p on p.id = ' || x || '.entered_by', 'public.members p on p.id = ' || x || '.entered_by') from unnest(array['m', 'w', 'e']) x;

-- A partner renamed in one place is renamed in both.
create function private.sync_partner_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.members set full_name = new.full_name where id = new.id and full_name <> new.full_name;
  return null;
end $$;
create trigger sync_name after update of full_name on public.partners for each row execute function private.sync_partner_name();

alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;
grant select on public.members to authenticated;
create policy partners_read on public.members for select to authenticated using ((select private.is_partner()));
create trigger touch before update on public.members for each row execute function private.touch();
create trigger audit after insert or update or delete on public.members for each row execute function private.audit_row();
create policy phool_products_counter on storage.objects for select to authenticated using (bucket_id = 'products' and (select private.is_member()));

-- ---------------------------------------------------------------- who is signed in, and who may sign in
create function public.whoami() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'full_name', m.full_name, 'role', m.role, 'partner_id', m.partner_id)
  from public.profiles p join public.members m on m.id = p.member_id where p.id = auth.uid() and m.is_active
$$;

create function public.member_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.actor();
  return (select jsonb_agg(jsonb_build_object('id', m.id, 'full_name', m.full_name, 'role', m.role, 'is_active', m.is_active, 'email', a.email,
      'has_login', p.id is not null, 'last_seen', u.last_sign_in_at)
      order by array_position(array['partner', 'admin', 'worker'], m.role), m.created_at, m.full_name)
    from public.members m left join private.member_access a on a.member_id = m.id
    left join public.profiles p on p.member_id = m.id left join auth.users u on u.id = p.id);
end $$;

create function public.save_member(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; m public.members; v_role text; v_member uuid := nullif(p->>'id', '')::uuid;
  v_name text := trim(coalesce(p->>'full_name', '')); v_email text := lower(trim(coalesce(p->>'email', ''))); v_active boolean := coalesce((p->>'is_active')::boolean, true);
begin
  v_id := private.claim(p, 'save_member', v_actor);
  if v_id is not null then return v_id; end if;
  if v_name = '' then perform private.fail('Enter a name'); end if;
  if v_email <> '' and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform private.fail('Check the email address'); end if;
  if v_member is null then
    -- partners and the admin are fixed; the only person who can be added is a worker
    insert into public.members (full_name, role) values (v_name, 'worker') returning * into m;
  else
    select * into m from public.members where id = v_member for update;
    if m.id is null then perform private.fail('That person no longer exists'); end if;
    select role into v_role from public.members where id = v_actor;
    if v_role <> 'admin' and m.role <> 'worker' and m.id <> v_actor then perform private.fail('Only the admin can change someone else''s access'); end if;
    if not v_active and m.id = v_actor then perform private.fail('You cannot switch off your own access'); end if;
    if not v_active and m.role = 'partner' then perform private.fail('A partner''s access cannot be switched off'); end if;
    update public.members set full_name = v_name, is_active = v_active where id = m.id;
    update public.partners set full_name = v_name where id = m.partner_id and full_name <> v_name;
  end if;
  if exists (select 1 from private.member_access where email = v_email and member_id <> m.id) then perform private.fail('Someone else already uses that email'); end if;
  if v_email is distinct from coalesce((select email from private.member_access where member_id = m.id), '') then
    if m.id = v_actor then perform private.fail('Ask another person to change your own email, so you cannot lock yourself out'); end if;
    -- the old login stops working the moment the email changes
    delete from public.profiles where member_id = m.id;
    delete from private.member_access where member_id = m.id;
    if v_email <> '' then
      insert into private.member_access values (m.id, v_email);
      insert into public.profiles (id, member_id) select u.id, m.id from auth.users u where lower(u.email) = v_email on conflict do nothing;
    end if;
  end if;
  return private.settle(p, m.id);
end $$;

revoke all on function public.whoami(), public.member_list(), public.save_member(jsonb), private.is_member(), private.member(), private.patch(regprocedure, text, text), private.sync_partner_name() from public, anon, authenticated;
grant execute on function public.whoami(), public.member_list(), public.save_member(jsonb), private.is_member() to authenticated;
