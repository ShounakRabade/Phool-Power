-- The counter: quick sales, asking and agreed prices, saved designs, who is in the shop, closed days, market trips.

-- ---------------------------------------------------------------- how money arrives
alter table public.cash_accounts add column at_counter boolean not null default true;
comment on column public.cash_accounts.at_counter is 'Offered as a one-tap payment button when selling.';
update public.cash_accounts set at_counter = false where kind in ('bank', 'other');
update public.cash_accounts set name = 'UPI Atharva' where name = 'UPI' and kind = 'upi';
insert into public.cash_accounts (name, kind, sort) values ('UPI Sarwate', 'upi', 2) on conflict (name) do nothing;
update public.cash_accounts set sort = case kind when 'cash' then 1 when 'upi' then sort when 'bank' then 8 else 9 end;
grant update (at_counter) on public.cash_accounts to authenticated;

insert into public.expense_categories (name, sort) values ('Fuel', 4) on conflict (name) do nothing;

-- ---------------------------------------------------------------- how stock looks, and what one stem sells for
alter table public.inventory_items
  add column look text check (look ~ '^[a-z_]{2,30}$'),
  add column tint text check (tint ~ '^[a-z_]{2,30}$'),
  add column sell_price numeric(14,2) check (sell_price >= 0);
comment on column public.inventory_items.look is 'Which drawing stands for this item. Empty means the app picks one from the name.';
comment on column public.inventory_items.sell_price is 'What the counter asks for one stock unit in a custom bouquet. Only a starting point for bargaining.';
grant insert (look, tint, sell_price), update (look, tint, sell_price) on public.inventory_items to authenticated;

alter table public.business_settings add column min_margin_pct numeric(5,2) not null default 0 check (min_margin_pct between 0 and 90);
comment on column public.business_settings.min_margin_pct is 'The till warns below cost plus this margin. Zero warns only below cost.';
grant update (min_margin_pct) on public.business_settings to authenticated;

drop view public.size_overview; drop view public.item_overview;
create view public.item_overview with (security_invoker = true) as
  select i.*, c.name as category_name, c.kind as category_kind, c.sort as category_sort, s.name as supplier_name,
    x.last_purchase_date, coalesce(b.usable, 0) as usable, coalesce(b.expired, 0) as expired_quantity, b.next_expiry,
    i.is_active and i.low_stock_threshold > 0 and coalesce(b.usable, 0) <= i.low_stock_threshold as is_low
  from public.inventory_items i
  join public.inventory_categories c on c.id = i.category_id
  left join public.suppliers s on s.id = i.preferred_supplier_id
  left join lateral (select max(p.purchase_date) last_purchase_date from public.purchase_items pi join public.purchases p on p.id = pi.purchase_id
    where pi.item_id = i.id and p.status = 'active') x on true
  left join lateral (select sum(quantity_remaining) filter (where expiry_date is null or expiry_date >= private.today()) usable,
      sum(quantity_remaining) filter (where expiry_date < private.today()) expired,
      min(expiry_date) filter (where expiry_date >= private.today()) next_expiry
    from public.inventory_batches where item_id = i.id and quantity_remaining > 0) b on true;

create view public.size_overview with (security_invoker = true) as
  select z.*, p.name as product_name, p.category, p.image_path, p.is_active as product_active, r.id as recipe_id, r.version as recipe_version,
    m.cost as material_cost, coalesce(m.missing_cost, false) as missing_cost, m.can_make, coalesce(m.recipe, '[]') as recipe
  from public.bouquet_sizes z
  join public.bouquet_products p on p.id = z.product_id
  left join public.bouquet_recipes r on r.size_id = z.id and r.is_current
  left join lateral (
    select round(sum(ri.quantity * i.avg_cost), 2) cost, bool_or(i.avg_cost is null) missing_cost, min(floor(i.usable / ri.quantity)) can_make,
      jsonb_agg(jsonb_build_object('item_id', i.id, 'name', i.name, 'unit', i.stock_unit, 'look', i.look, 'tint', i.tint, 'category', i.category_name, 'kind', i.category_kind, 'quantity', ri.quantity) order by i.category_kind, i.name) recipe
    from public.bouquet_recipe_items ri join public.item_overview i on i.id = ri.item_id where ri.recipe_id = r.id) m on true;

revoke all on public.item_overview, public.size_overview from anon, authenticated;
grant select on public.item_overview, public.size_overview to authenticated;

-- ---------------------------------------------------------------- who is in the shop
create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  entered_by uuid not null references public.members(id),
  check (ended_at is null or ended_at >= started_at)
);
create unique index shifts_one_open on public.shifts (member_id) where ended_at is null;
create index shifts_started_idx on public.shifts (started_at);
create index shifts_member_idx on public.shifts (member_id);
create index shifts_by_idx on public.shifts (entered_by);

create table public.shop_days (
  day date primary key,
  is_closed boolean not null default false,
  reason text,
  keeper_id uuid references public.members(id),
  updated_by uuid not null references public.members(id),
  updated_at timestamptz not null default now(),
  check (not is_closed or keeper_id is null)
);
create index shop_days_keeper_idx on public.shop_days (keeper_id);
create index shop_days_by_idx on public.shop_days (updated_by);
comment on table public.shop_days is 'The plan: whose turn it is, and the days the shop stays shut. What actually happened is in shifts.';

-- ---------------------------------------------------------------- market trips
create sequence public.trip_no_seq start 1;
create table public.market_trips (
  id uuid primary key default gen_random_uuid(),
  trip_no text not null unique default 'MT-' || lpad(nextval('public.trip_no_seq')::text, 3, '0'),
  trip_date date not null,
  member_id uuid not null references public.members(id),
  place text not null check (length(trim(place)) between 1 and 120),
  distance_km numeric(7,1) check (distance_km > 0),
  notes text,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  cancel_reason text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.members(id)
);
create index market_trips_date_idx on public.market_trips (trip_date);
create index market_trips_member_idx on public.market_trips (member_id);
create index market_trips_by_idx on public.market_trips (entered_by);
alter table public.purchases add column trip_id uuid references public.market_trips(id);
alter table public.expenses add column trip_id uuid references public.market_trips(id);
create index purchases_trip_idx on public.purchases (trip_id) where trip_id is not null;
create index expenses_trip_idx on public.expenses (trip_id) where trip_id is not null;

create view public.trip_overview with (security_invoker = true) as
  select t.*, m.full_name as went,
    coalesce((select sum(total) from public.purchases where trip_id = t.id and status = 'active'), 0) as goods,
    coalesce((select sum(amount) from public.expenses where trip_id = t.id and status = 'active'), 0) as travel
  from public.market_trips t join public.members m on m.id = t.member_id;

-- a corrected purchase stays part of its trip
select private.patch('public.create_purchase(jsonb)', 'total, replaces_id, entered_by)', 'total, replaces_id, entered_by, trip_id)');
select private.patch('public.create_purchase(jsonb)', 'v_total, v_old, v_actor)', 'v_total, v_old, v_actor, coalesce(nullif(p->>''trip_id'', '''')::uuid, old_h.trip_id))');

create function public.record_trip(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; v_date date := (p->>'trip_date')::date; v_trip uuid; v_place text := trim(coalesce(p->>'place', '')); x jsonb; v_expense uuid;
begin
  v_id := private.claim(p, 'record_trip', v_actor);
  if v_id is not null then return v_id; end if;
  perform private.check_date(v_date);
  if v_place = '' then perform private.fail('Write which market it was'); end if;
  if not exists (select 1 from public.members where id = nullif(p->>'member_id', '')::uuid) then perform private.fail('Choose who went'); end if;
  if jsonb_array_length(coalesce(p->'purchases', '[]')) = 0 and jsonb_array_length(coalesce(p->'travel', '[]')) = 0 then
    perform private.fail('Add what you bought, or what the trip cost');
  end if;
  insert into public.market_trips (trip_date, member_id, place, distance_km, notes, entered_by)
  values (v_date, (p->>'member_id')::uuid, v_place, nullif(p->>'distance_km', '')::numeric, nullif(trim(p->>'notes'), ''), v_actor) returning id into v_trip;
  for x in select * from jsonb_array_elements(coalesce(p->'purchases', '[]')) loop
    perform public.create_purchase(x || jsonb_build_object('request_id', gen_random_uuid(), 'purchase_date', v_date, 'trip_id', v_trip, 'replaces_id', ''));
  end loop;
  for x in select * from jsonb_array_elements(coalesce(p->'travel', '[]')) loop
    v_expense := public.create_expense(x || jsonb_build_object('request_id', gen_random_uuid(), 'expense_date', v_date,
      'description', coalesce(nullif(trim(x->>'description'), ''), 'Trip to ' || v_place)));
    update public.expenses set trip_id = v_trip where id = v_expense;
  end loop;
  return private.settle(p, v_trip);
end $$;

create function public.cancel_trip(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; t public.market_trips; r record; v_reason text;
begin
  v_id := private.claim(p, 'cancel_trip', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  select * into t from public.market_trips where id = (p->>'trip_id')::uuid for update;
  if t.id is null or t.status <> 'active' then perform private.fail('This trip is already cancelled'); end if;
  for r in select id from public.purchases where trip_id = t.id and status = 'active' loop
    perform public.cancel_purchase(jsonb_build_object('request_id', gen_random_uuid(), 'purchase_id', r.id, 'reason', v_reason, 'date', p->>'date'));
  end loop;
  for r in select id from public.expenses where trip_id = t.id and status = 'active' loop
    perform public.cancel_expense(jsonb_build_object('request_id', gen_random_uuid(), 'expense_id', r.id, 'reason', v_reason, 'date', p->>'date'));
  end loop;
  update public.market_trips set status = 'cancelled', cancel_reason = v_reason where id = t.id;
  return private.settle(p, t.id);
end $$;

-- ---------------------------------------------------------------- selling
alter table public.sales
  add column owed_by text check (length(owed_by) <= 120),
  add column needs_flowers boolean not null default false,
  add column sold_at timestamptz,
  add column served_by uuid references public.members(id);
create index sales_served_idx on public.sales (served_by);
create index sales_waiting_idx on public.sales (sale_date) where needs_flowers;
comment on column public.sales.owed_by is 'Whoever still has to pay, in the seller''s own words. Nobody is asked for a phone number.';
comment on column public.sales.needs_flowers is 'Logged by amount only during a rush. The flowers still have to come off the shelf.';
comment on column public.sales.sold_at is 'When it was sold, for busy hours. Empty for sales added on a later day.';
alter table public.sale_items drop constraint sale_items_kind_check,
  add constraint sale_items_kind_check check (kind in ('bouquet', 'custom', 'service', 'quick'));
comment on column public.sale_items.list_price is 'The asking price. unit_price is what the customer agreed to.';

create function private.save_design(p_name text, p_price text, p_materials jsonb, p_actor uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_product uuid; v_size uuid; v_recipe uuid;
begin
  if exists (select 1 from public.bouquet_products where lower(name) = lower(p_name)) then
    perform private.fail('There is already a design called ' || p_name || '. Give this one another name.');
  end if;
  insert into public.bouquet_products (name) values (p_name) returning id into v_product;
  insert into public.bouquet_sizes (product_id, name, selling_price, sort) values (v_product, 'Standard', private.money(p_price, 'Asking price', true), 1) returning id into v_size;
  insert into public.bouquet_recipes (size_id, version, created_by) values (v_size, 1, p_actor) returning id into v_recipe;
  insert into public.bouquet_recipe_items (recipe_id, item_id, quantity)
    select v_recipe, (m->>'item_id')::uuid, sum(private.qty(m->>'quantity', 'Quantity')) from jsonb_array_elements(p_materials) m group by 1, 2;
  return v_size;
end $$;

create or replace function public.create_sale(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.member(); v_worker boolean := not private.is_partner(); v_id uuid; v_date date := (p->>'sale_date')::date; v_old uuid := nullif(p->>'replaces_id', '')::uuid; old_h public.sales;
  v_customer uuid := nullif(p->>'customer_id', '')::uuid; v_discount numeric := private.money(coalesce(nullif(p->>'discount', ''), '0'), 'Discount', true);
  l jsonb; r record; v_size uuid; v_size_name text; v_product text; v_list numeric; v_qty numeric; v_price numeric; v_line numeric; v_subtotal numeric := 0; v_total numeric; v_line_id uuid; v_recipe uuid;
  v_cost numeric := 0; v_line_cost numeric; v_net_left numeric; n int := 0; v_count int; v_no text; pay jsonb; v_short text; v_value numeric; v_kind text; v_owed_by text := nullif(left(trim(p->>'owed_by'), 120), '');
  v_sold timestamptz := nullif(p->>'sold_at', '')::timestamptz; v_served uuid;
begin
  v_id := private.claim(p, 'create_sale', v_actor);
  if v_id is not null then return v_id; end if;
  perform private.check_date(v_date);
  if v_worker and v_date <> private.today() then perform private.fail('Only the partners can add a sale for another day'); end if;
  -- the moment it was sold, which is earlier than now when the phone was offline
  if (v_sold at time zone 'Asia/Kolkata')::date is distinct from v_date or v_sold > now() + interval '5 minutes' then
    v_sold := case when v_date = private.today() then now() end;
  end if;
  -- credit goes to the seller if they are at the counter, otherwise to whoever is
  select member_id into v_served from public.shifts where ended_at is null and (started_at at time zone 'Asia/Kolkata')::date = v_date
    order by member_id = v_actor desc, started_at desc limit 1;
  v_count := jsonb_array_length(coalesce(p->'items', '[]'));
  if v_count = 0 then perform private.fail('Add at least one bouquet'); end if;

  if v_old is not null then
    select * into old_h from public.sales where id = v_old;
    if v_worker and (old_h.entered_by <> v_actor or old_h.sale_date <> private.today()) then perform private.fail('Only the partners can correct this sale'); end if;
    v_sold := old_h.sold_at; v_served := old_h.served_by;
    perform set_config('app.defer_cash', 'on', true);
    perform set_config('app.reason', 'Corrected', true);
    -- corrected on the original date, so the mistaken version disappears from that day entirely
    perform private.do_cancel_sale(v_old, 'Corrected and re-entered', old_h.sale_date, true, null, true);
  end if;

  for l in select * from jsonb_array_elements(p->'items') loop
    v_subtotal := v_subtotal + round(private.qty(l->>'quantity', 'Quantity') * private.money(l->>'unit_price', 'Price', true), 2);
  end loop;
  if v_discount > v_subtotal then perform private.fail('The discount is more than the sale'); end if;
  v_total := v_subtotal - v_discount;
  insert into public.sales (sale_date, customer_id, subtotal, discount, total, notes, replaces_id, entered_by, owed_by, sold_at, served_by)
  values (v_date, v_customer, v_subtotal, v_discount, v_total, nullif(trim(p->>'notes'), ''), v_old, v_actor, v_owed_by, v_sold, coalesce(v_served, v_actor))
  returning id, sale_no into v_id, v_no;

  v_net_left := v_total;

  for l in select * from jsonb_array_elements(p->'items') loop
    n := n + 1; v_kind := l->>'kind';
    if v_kind = 'custom' and length(trim(coalesce(l->>'save_as', ''))) > 0 then
      -- "keep this design": the bouquet joins the catalogue at the asking price and is sold from there
      v_size := private.save_design(trim(l->>'save_as'), coalesce(nullif(l->>'list_price', ''), l->>'unit_price'), l->'materials', v_actor);
      v_kind := 'bouquet'; l := l || jsonb_build_object('size_id', v_size);
    end if;
    v_qty := private.qty(l->>'quantity', 'Quantity'); v_price := private.money(l->>'unit_price', 'Price', true);
    v_line := round(v_qty * v_price, 2); v_recipe := null; v_size := null; v_size_name := null; v_product := null; v_list := null;
    if v_kind = 'bouquet' then
      select z.id, z.name, z.selling_price, b.name into v_size, v_size_name, v_list, v_product
        from public.bouquet_sizes z join public.bouquet_products b on b.id = z.product_id where z.id = nullif(l->>'size_id', '')::uuid;
      if v_size is null then perform private.fail('Choose a bouquet and size on every line'); end if;
      if v_qty <> trunc(v_qty) then perform private.fail('Bouquets are sold in whole numbers'); end if;
      select id into v_recipe from public.bouquet_recipes where size_id = v_size and is_current;
      if v_recipe is null then perform private.fail(v_product || ' (' || v_size_name || ') has no recipe yet. Add one, or sell it as a custom bouquet.'); end if;
    elsif v_kind = 'custom' then
      if jsonb_array_length(coalesce(l->'materials', '[]')) = 0 then perform private.fail('Add the flowers and materials used in the custom bouquet'); end if;
      if coalesce(l->>'list_price', '') <> '' then v_list := private.money(l->>'list_price', 'Asking price', true); end if;
    elsif v_kind = 'quick' then
      update public.sales set needs_flowers = true where id = v_id;
    elsif v_kind is distinct from 'service' then perform private.fail('Unknown sale line');
    end if;
    v_value := case when n = v_count then v_net_left when v_subtotal = 0 then 0 else least(v_net_left, round(v_total * v_line / v_subtotal, 2)) end;
    v_net_left := v_net_left - v_value;
    insert into public.sale_items (sale_id, kind, size_id, recipe_id, product_name, size_name, quantity, list_price, unit_price, line_total, net_total, sort)
    values (v_id, v_kind, v_size, v_recipe,
      coalesce(v_product, nullif(trim(l->>'description'), ''), case v_kind when 'custom' then 'Custom bouquet' when 'quick' then 'Quick sale' else 'Other charge' end),
      v_size_name, v_qty, v_list, v_price, v_line, v_value, n)
    returning id into v_line_id;
    if v_kind = 'bouquet' then
      insert into public.sale_item_materials (sale_item_id, item_id, item_name, unit, quantity)
        select v_line_id, i.id, i.name, i.stock_unit, x.quantity * v_qty
        from public.bouquet_recipe_items x join public.inventory_items i on i.id = x.item_id where x.recipe_id = v_recipe;
    elsif v_kind = 'custom' then
      insert into public.sale_item_materials (sale_item_id, item_id, item_name, unit, quantity)
        select v_line_id, i.id, i.name, i.stock_unit, sum(private.qty(m->>'quantity', 'Material quantity')) * v_qty
        from jsonb_array_elements(l->'materials') m join public.inventory_items i on i.id = nullif(m->>'item_id', '')::uuid
        group by i.id, i.name, i.stock_unit;
    end if;
  end loop;

  -- lock everything in a fixed order, then report every shortage at once
  perform 1 from public.inventory_items where id in (
    select m.item_id from public.sale_item_materials m join public.sale_items li on li.id = m.sale_item_id where li.sale_id = v_id) order by id for update;
  select string_agg(i.name || ': ' || private.show_qty(x.q) || ' needed, ' || private.show_qty(private.usable(i.id, v_date)) || ' usable', '; ' order by i.name)
    into v_short
    from (select m.item_id, sum(m.quantity) q from public.sale_item_materials m join public.sale_items li on li.id = m.sale_item_id where li.sale_id = v_id group by 1) x
    join public.inventory_items i on i.id = x.item_id
    where x.q > private.usable(i.id, v_date);
  if v_short is not null then perform private.fail('Not enough stock. ' || v_short || '.'); end if;

  for r in select m.* from public.sale_item_materials m join public.sale_items li on li.id = m.sale_item_id
           where li.sale_id = v_id order by m.item_id, li.sort
  loop
    v_value := private.stock_out(r.item_id, r.quantity, v_date, 'sale', 'sales', v_id, null, false, false, r.sale_item_id);
    update public.sale_item_materials set cost = v_value where id = r.id;
    update public.sale_items set cost = cost + v_value where id = r.sale_item_id;
    v_cost := v_cost + v_value;
  end loop;
  update public.sales set cost = v_cost where id = v_id;

  perform private.post(v_date, 'sale', 'Sale ' || v_no, 'sales', v_id, jsonb_build_array(
    jsonb_build_object('a', '1100', 'd', v_total), jsonb_build_object('a', '4000', 'c', v_total),
    jsonb_build_object('a', '5000', 'd', v_cost), jsonb_build_object('a', '1200', 'c', v_cost)));
  for pay in select * from jsonb_array_elements(coalesce(p->'payments', '[]')) loop
    perform private.add_sale_payment(v_id, pay, coalesce(nullif(pay->>'paid_on', '')::date, v_date));
  end loop;
  if v_customer is null and v_owed_by is null and exists (select 1 from public.sales where id = v_id and amount_paid < total) then
    perform private.fail('Write who owes the balance, in any words you will recognise');
  end if;
  perform set_config('app.defer_cash', '', true);
  perform private.check_cash();
  return private.settle(p, v_id);
end $$;


-- Puts the flowers onto a sale that was logged by amount only. Money and price stay exactly as they were.
create function public.add_sale_flowers(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.member(); v_id uuid; h public.sales; li public.sale_items; v_date date; r record; v_value numeric; v_cost numeric := 0; v_short text;
  v_size uuid := nullif(p->>'size_id', '')::uuid; v_none boolean := coalesce((p->>'no_flowers')::boolean, false); v_materials jsonb := coalesce(p->'materials', '[]');
begin
  v_id := private.claim(p, 'add_sale_flowers', v_actor);
  if v_id is not null then return v_id; end if;
  select * into h from public.sales where id = (p->>'sale_id')::uuid for update;
  if h.id is null or h.status <> 'active' then perform private.fail('This sale is no longer open'); end if;
  if not h.needs_flowers then perform private.fail(h.sale_no || ' already has its flowers'); end if;
  select * into li from public.sale_items where sale_id = h.id and kind = 'quick' order by sort limit 1 for update;
  if v_none then
    update public.sale_items set kind = 'service', product_name = coalesce(nullif(trim(p->>'description'), ''), 'Other charge') where id = li.id;
  else
    -- the day may have been counted and closed by the time someone gets to this
    v_date := case when exists (select 1 from public.daily_closings where business_date = h.sale_date and status = 'closed') then private.today() else h.sale_date end;
    perform private.check_date(v_date);
    if length(trim(coalesce(p->>'save_as', ''))) > 0 then v_size := private.save_design(trim(p->>'save_as'), coalesce(nullif(p->>'list_price', ''), li.unit_price::text), v_materials, v_actor); end if;
    if v_size is not null then
      insert into public.sale_item_materials (sale_item_id, item_id, item_name, unit, quantity)
        select li.id, i.id, i.name, i.stock_unit, x.quantity from public.bouquet_recipes c join public.bouquet_recipe_items x on x.recipe_id = c.id
        join public.inventory_items i on i.id = x.item_id where c.size_id = v_size and c.is_current;
      if not found then perform private.fail('That design has no recipe yet'); end if;
      update public.sale_items s set kind = 'bouquet', size_id = z.id, recipe_id = c.id, product_name = b.name, size_name = z.name, list_price = z.selling_price
        from public.bouquet_sizes z join public.bouquet_products b on b.id = z.product_id join public.bouquet_recipes c on c.size_id = z.id and c.is_current
        where s.id = li.id and z.id = v_size;
    else
      if jsonb_array_length(v_materials) = 0 then perform private.fail('Add the flowers that went out'); end if;
      insert into public.sale_item_materials (sale_item_id, item_id, item_name, unit, quantity)
        select li.id, i.id, i.name, i.stock_unit, sum(private.qty(m->>'quantity', 'Quantity'))
        from jsonb_array_elements(v_materials) m join public.inventory_items i on i.id = nullif(m->>'item_id', '')::uuid group by i.id;
      update public.sale_items set kind = 'custom', product_name = coalesce(nullif(trim(p->>'description'), ''), 'Custom bouquet'),
        list_price = nullif(p->>'list_price', '')::numeric where id = li.id;
    end if;
    select string_agg(i.name || ': ' || private.show_qty(m.quantity) || ' needed, ' || private.show_qty(private.usable(i.id, v_date)) || ' usable', '; ' order by i.name) into v_short
      from public.sale_item_materials m join public.inventory_items i on i.id = m.item_id where m.sale_item_id = li.id and m.quantity > private.usable(i.id, v_date);
    if v_short is not null then perform private.fail('Not enough stock. ' || v_short || '.'); end if;
    for r in select * from public.sale_item_materials where sale_item_id = li.id order by item_id loop
      v_value := private.stock_out(r.item_id, r.quantity, v_date, 'sale', 'sales', h.id, null, false, false, li.id);
      update public.sale_item_materials set cost = v_value where id = r.id;
      v_cost := v_cost + v_value;
    end loop;
    update public.sale_items set cost = v_cost where id = li.id;
    update public.sales set cost = cost + v_cost where id = h.id;
    perform private.post(v_date, 'sale', 'Flowers for ' || h.sale_no, 'sales', h.id, jsonb_build_array(
      jsonb_build_object('a', '5000', 'd', v_cost), jsonb_build_object('a', '1200', 'c', v_cost)));
  end if;
  update public.sales set needs_flowers = exists (select 1 from public.sale_items where sale_id = h.id and kind = 'quick') where id = h.id;
  return private.settle(p, h.id);
end $$;

-- a worker may take back their own sale on the day they made it
select private.patch('public.cancel_sale(jsonb)', 'private.actor()', 'private.member()');
select private.patch('public.cancel_sale(jsonb)', 'v_id := (p->>''sale_id'')::uuid;', 'v_id := (p->>''sale_id'')::uuid;
  if not private.is_partner() and not exists (select 1 from public.sales where id = v_id and entered_by = v_actor and sale_date = private.today() and (p->>''date'')::date = private.today()) then
    perform private.fail(''Only the partners can cancel this sale'');
  end if;');
select private.patch('public.record_wastage(jsonb)', 'if p->>''reason'' = ''other''', 'if not private.is_partner() and (p->>''date'')::date <> private.today() then perform private.fail(''Only the partners can record an earlier day''); end if;
  if p->>''reason'' = ''other''');
select private.patch('public.collect_payment(jsonb)', 'v_id := (p->>''sale_id'')::uuid;', 'v_id := (p->>''sale_id'')::uuid;
  if not private.is_partner() and (p->>''paid_on'')::date <> private.today() then perform private.fail(''Only the partners can record an earlier day''); end if;');

create or replace function public.update_sale_details(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare h public.sales; v_customer uuid := nullif(p->>'customer_id', '')::uuid; v_owed_by text := nullif(left(trim(p->>'owed_by'), 120), '');
begin
  perform private.actor();
  select * into h from public.sales where id = (p->>'sale_id')::uuid for update;
  if h.id is null or h.status <> 'active' then perform private.fail('This sale can no longer be changed'); end if;
  if v_customer is null and v_owed_by is null and h.amount_paid < h.total then perform private.fail('This sale still has a balance, so write who owes it'); end if;
  update public.sales set customer_id = v_customer, owed_by = v_owed_by, notes = nullif(trim(p->>'notes'), '') where id = h.id;
  return h.id;
end $$;

-- ---------------------------------------------------------------- shifts and days
create function public.set_counter(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.member(); v_id uuid; v_people uuid[];
begin
  v_id := private.claim(p, 'set_counter', v_actor);
  if v_id is not null then return v_id; end if;
  select coalesce(array_agg(x::uuid), '{}') into v_people from jsonb_array_elements_text(coalesce(p->'member_ids', '[]')) x;
  if exists (select 1 from unnest(v_people) x where not exists (select 1 from public.members where id = x and is_active)) then perform private.fail('Choose someone who works here'); end if;
  -- a shift left open on an earlier day is not touched here: only a person knows when it really ended
  if exists (select 1 from public.shifts where ended_at is null and member_id = any(v_people) and (started_at at time zone 'Asia/Kolkata')::date < private.today()) then
    perform private.fail('An earlier shift was never ended. Set when it ended from Shop days first.');
  end if;
  update public.shifts set ended_at = now() where ended_at is null and not (member_id = any(v_people)) and (started_at at time zone 'Asia/Kolkata')::date = private.today();
  insert into public.shifts (member_id, entered_by) select x, v_actor from unnest(v_people) x
    where not exists (select 1 from public.shifts where member_id = x and ended_at is null);
  return private.settle(p, v_actor);
end $$;

create function public.fix_shift(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; s public.shifts; v_from timestamptz; v_to timestamptz;
begin
  v_id := private.claim(p, 'fix_shift', v_actor);
  if v_id is not null then return v_id; end if;
  v_from := ((p->>'day') || ' ' || (p->>'from'))::timestamp at time zone 'Asia/Kolkata';
  v_to := ((p->>'day') || ' ' || (p->>'to'))::timestamp at time zone 'Asia/Kolkata';
  if (p->>'day')::date < private.commencement() or v_to > now() then perform private.fail('A shift has to be in the past, after the shop opened'); end if;
  if v_to <= v_from then perform private.fail('The end time is before the start time'); end if;
  if nullif(p->>'id', '') is null then
    insert into public.shifts (member_id, started_at, ended_at, entered_by) values ((p->>'member_id')::uuid, v_from, v_to, v_actor) returning id into v_id;
  else
    update public.shifts set started_at = v_from, ended_at = v_to where id = (p->>'id')::uuid returning id into v_id;
    if v_id is null then perform private.fail('That shift no longer exists'); end if;
  end if;
  return private.settle(p, v_id);
end $$;

create function public.set_shop_days(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; v_from date := (p->>'from')::date; v_to date := coalesce(nullif(p->>'to', '')::date, (p->>'from')::date);
  v_closed boolean := coalesce((p->>'is_closed')::boolean, false); v_keeper uuid := nullif(p->>'keeper_id', '')::uuid;
begin
  v_id := private.claim(p, 'set_shop_days', v_actor);
  if v_id is not null then return v_id; end if;
  if v_from is null or v_to < v_from or v_to - v_from > 60 then perform private.fail('Choose up to two months at a time'); end if;
  if v_from < private.commencement() then perform private.fail('The shop had not opened yet'); end if;
  if v_closed then v_keeper := null; end if;
  insert into public.shop_days (day, is_closed, reason, keeper_id, updated_by)
    select d::date, v_closed, case when v_closed then nullif(left(trim(p->>'reason'), 120), '') end, v_keeper, v_actor from generate_series(v_from, v_to, interval '1 day') d
    on conflict (day) do update set is_closed = excluded.is_closed, reason = excluded.reason, keeper_id = excluded.keeper_id, updated_by = excluded.updated_by;
  return private.settle(p, v_actor);
end $$;

-- ---------------------------------------------------------------- what the counter needs, in one read. Costs are left out for a worker.
create function private.stems(p_line uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('item_id', i.id, 'name', i.name, 'look', i.look, 'tint', i.tint, 'category', c.name, 'kind', c.kind, 'unit', m.unit, 'quantity', m.quantity) order by c.kind, c.sort, i.name), '[]')
  from public.sale_item_materials m join public.inventory_items i on i.id = m.item_id join public.inventory_categories c on c.id = i.category_id where m.sale_item_id = p_line
$$;

create function public.counter() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me uuid := private.member(); v_boss boolean := private.is_partner(); t date := private.today(); v_margin numeric := (select min_margin_pct from public.business_settings);
begin
  return jsonb_build_object(
    'me', v_me, 'boss', v_boss, 'today', t, 'opened', private.commencement(), 'margin', v_margin,
    'closed', (select coalesce(reason, 'Closed today') from public.shop_days where day = t and is_closed),
    'keeper', (select keeper_id from public.shop_days where day = t),
    'people', (select jsonb_agg(jsonb_build_object('id', id, 'name', full_name, 'role', role) order by array_position(array['partner', 'worker', 'admin'], role), created_at, full_name) from public.members where is_active),
    'here', (select coalesce(jsonb_agg(jsonb_build_object('id', member_id, 'since', started_at) order by started_at), '[]') from public.shifts where ended_at is null and (started_at at time zone 'Asia/Kolkata')::date = t),
    'accounts', (select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'kind', kind, 'at_counter', at_counter) order by sort, name) from public.cash_accounts where is_active),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'category', i.category_name, 'kind', i.category_kind, 'look', i.look, 'tint', i.tint, 'unit', i.stock_unit,
        'usable', i.usable, 'on_hand', i.on_hand, 'low', i.is_low, 'threshold', i.low_stock_threshold, 'sell_price', i.sell_price,
        'cost', case when v_boss then i.avg_cost end, 'value', case when v_boss then i.stock_value end,
        -- a worker sees a floor only once a margin is set, because without one the floor is the cost
        'floor', case when v_boss or v_margin > 0 then round(i.avg_cost * (1 + v_margin / 100), 2) end,
        'batches', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'no', b.batch_no, 'left', b.quantity_remaining, 'got', b.quantity_received, 'days', b.days_left, 'freshness', b.freshness, 'received', b.received_on, 'checked', b.last_checked_on)
            order by b.expiry_date nulls last, b.received_on), '[]') from public.batch_overview b where b.item_id = i.id and b.quantity_remaining > 0))
      order by i.category_sort, i.name), '[]') from public.item_overview i where i.is_active or i.on_hand > 0),
    'designs', (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'product_id', z.product_id, 'name', z.product_name, 'size', z.name, 'price', z.selling_price, 'category', z.category, 'image_path', z.image_path,
        'can_make', z.can_make, 'recipe', z.recipe, 'sold', coalesce(s.n, 0)) order by coalesce(s.n, 0) desc, z.product_name, z.sort), '[]')
      from public.size_overview z left join (select li.size_id, sum(li.quantity) n from public.sale_items li join public.sales h on h.id = li.sale_id where h.status = 'active' and h.sale_date > t - 30 group by 1) s on s.size_id = z.id
      where z.is_active and z.product_active and z.recipe_id is not null),
    'sold', (select jsonb_build_object('count', count(*), 'total', coalesce(sum(total), 0)) from public.sales where status = 'active' and sale_date = t),
    'waiting', (select count(*) from public.sales where needs_flowers and status = 'active'),
    'owed', (select count(*) from public.sales where status = 'active' and amount_paid < total));
end $$;

create function private.sale_cards(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'sale_no', s.sale_no, 'date', s.sale_date, 'sold_at', s.sold_at, 'total', s.total, 'owed', s.total - s.amount_paid, 'status', s.status,
      'owed_by', coalesce(c.full_name, s.owed_by), 'needs_flowers', s.needs_flowers, 'by', m.full_name, 'by_id', s.entered_by, 'discount', s.discount, 'late', (s.entered_at at time zone 'Asia/Kolkata')::date <> s.sale_date,
      'paid_by', (select coalesce(jsonb_agg(distinct a.name), '[]') from public.sale_payments y join public.cash_accounts a on a.id = y.cash_account_id where y.sale_id = s.id and not y.is_reversed),
      'lines', (select jsonb_agg(jsonb_build_object('name', l.product_name, 'size', l.size_name, 'kind', l.kind, 'quantity', l.quantity, 'asked', l.list_price, 'price', l.unit_price, 'stems', private.stems(l.id)) order by l.sort) from public.sale_items l where l.sale_id = s.id))
    order by s.sale_date desc, coalesce(s.sold_at, s.entered_at) desc, s.sale_no desc), '[]')
  from public.sales s left join public.customers c on c.id = s.customer_id left join public.members m on m.id = coalesce(s.served_by, s.entered_by)
  where s.id = any(p_ids)
$$;

-- The day's bouquets. A worker sees today; the partners can look at any day.
create function public.shelf(p_date date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.member();
  if not private.is_partner() and p_date <> private.today() then perform private.fail('Only the partners can look at other days'); end if;
  return private.sale_cards(array(select id from public.sales where sale_date = p_date and status = 'active' order by entered_at desc limit 300));
end $$;

-- Sales that still need something: money, or the flowers that went out.
create function public.open_sales() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.member();
  return jsonb_build_object(
    'owed', private.sale_cards(array(select id from public.sales where status = 'active' and amount_paid < total order by sale_date limit 300)),
    'waiting', private.sale_cards(array(select id from public.sales where status = 'active' and needs_flowers order by sale_date limit 300)));
end $$;

-- ---------------------------------------------------------------- the overall picture
create function public.insights(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare f date := greatest(p_from, private.commencement()); u date := least(p_to, private.today());
begin
  perform private.actor();
  return jsonb_build_object(
    'pnl', private.pnl(f, u),
    'expenses', (select coalesce(jsonb_agg(to_jsonb(x) order by amount desc), '[]') from (
      select c.name, sum(l.debit - l.credit) amount from public.journal_lines l join public.journal_entries e on e.id = l.entry_id join public.expense_categories c on c.id = l.expense_category_id
      where l.account_code = '6000' and e.txn_date between f and u group by c.id having sum(l.debit - l.credit) <> 0) x),
    'flowers', (select coalesce(jsonb_agg(to_jsonb(x) order by quantity desc), '[]') from (
      select i.id, i.name, i.look, i.tint, c.name category, c.kind, i.stock_unit unit, -sum(v.quantity) quantity, -sum(v.value) cost
      from public.inventory_movements v join public.inventory_items i on i.id = v.item_id join public.inventory_categories c on c.id = i.category_id
      where v.kind = 'sale' and v.txn_date between f and u and c.kind = 'flower' group by i.id, c.id having sum(v.quantity) < 0) x),
    'wasted', (select coalesce(jsonb_agg(to_jsonb(x) order by cost desc), '[]') from (
      select i.id, i.name, i.look, i.tint, c.name category, c.kind, i.stock_unit unit, sum(w.quantity) quantity, sum(w.value) cost
      from public.wastage_records w join public.inventory_items i on i.id = w.item_id join public.inventory_categories c on c.id = i.category_id
      where w.status = 'active' and w.wasted_on between f and u group by i.id, c.id) x),
    'designs', (select coalesce(jsonb_agg(to_jsonb(x) order by revenue desc), '[]') from (
      select l.product_name || case when coalesce(l.size_name, 'Standard') = 'Standard' then '' else ', ' || l.size_name end as name, sum(l.quantity) quantity, sum(l.net_total) revenue, sum(l.net_total - l.cost) profit,
        private.stems((array_agg(l.id order by s.entered_at desc))[1]) stems
      from public.sale_items l join public.sales s on s.id = l.sale_id where s.status = 'active' and s.sale_date between f and u and l.kind in ('bouquet', 'custom') group by 1) x),
    'bargain', (select to_jsonb(x) from (
      select count(*) lines, count(*) filter (where l.net_total < l.list_price * l.quantity) lowered, coalesce(sum(l.list_price * l.quantity), 0) asked, coalesce(sum(l.net_total), 0) got
      from public.sale_items l join public.sales s on s.id = l.sale_id where s.status = 'active' and s.sale_date between f and u and l.kind in ('bouquet', 'custom') and l.list_price > 0) x),
    'people', (select coalesce(jsonb_agg(to_jsonb(x) order by revenue desc), '[]') from (
      select m.id, m.full_name as name, count(*) sales, sum(s.total) revenue,
        coalesce(sum((select sum(l.list_price * l.quantity - l.net_total) from public.sale_items l where l.sale_id = s.id and l.kind in ('bouquet', 'custom') and l.list_price > 0)), 0) given_away
      from public.sales s join public.members m on m.id = coalesce(s.served_by, s.entered_by) where s.status = 'active' and s.sale_date between f and u group by m.id) x),
    'shifts', (select coalesce(jsonb_agg(to_jsonb(x) order by hours desc), '[]') from (
      select m.id, m.full_name as name, count(distinct (h.started_at at time zone 'Asia/Kolkata')::date) days, round(sum(extract(epoch from h.ended_at - h.started_at)) / 3600, 1) hours
      from public.shifts h join public.members m on m.id = h.member_id where h.ended_at is not null and (h.started_at at time zone 'Asia/Kolkata')::date between f and u group by m.id) x),
    'hours', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
      select extract(isodow from s.sold_at at time zone 'Asia/Kolkata')::int as weekday, extract(hour from s.sold_at at time zone 'Asia/Kolkata')::int as hour, count(*) sales, sum(s.total) revenue
      from public.sales s where s.status = 'active' and s.sold_at is not null and s.sale_date between f and u group by 1, 2) x),
    'collected', (select coalesce(jsonb_agg(to_jsonb(x) order by amount desc), '[]') from (
      select a.name, a.kind, sum(v.amount) amount from public.cash_movements v join public.cash_accounts a on a.id = v.cash_account_id
      where v.kind = 'sale_payment' and v.txn_date between f and u group by a.id having sum(v.amount) <> 0) x),
    'trips', (select to_jsonb(x) from (select count(*) trips, coalesce(sum(goods), 0) goods, coalesce(sum(travel), 0) travel, coalesce(sum(distance_km), 0) km
      from public.trip_overview where status = 'active' and trip_date between f and u) x),
    'days', (select to_jsonb(x) from (select (u - f + 1) as days, (select count(*) from public.shop_days where is_closed and day between f and u) closed,
      (select count(distinct sale_date) from public.sales where status = 'active' and sale_date between f and u) sold_on, (select count(*) from public.sales where status = 'active' and sale_date between f and u) sales) x));
end $$;

select private.patch('public.report(text, date, date)', 'c.full_name customer, c.phone, s.total', 'coalesce(c.full_name, s.owed_by) customer, s.total');
select private.patch('public.report(text, date, date)', 'coalesce(c.full_name, ''Walk-in'') customer, c.phone, sum', 'coalesce(c.full_name, ''Walk-in'') customer, sum');
select private.patch('public.report(text, date, date)', 'when ''fin_pnl'' then', $r$when 'sales_bargain' then
    select jsonb_agg(to_jsonb(x) order by date, sale) into v from (
      select s.sale_date date, s.sale_no sale, l.product_name || coalesce(', ' || l.size_name, '') bouquet, l.quantity, l.list_price * l.quantity asked, l.net_total agreed, l.list_price * l.quantity - l.net_total given_away,
        l.cost, l.net_total - l.cost gross_profit, m.full_name sold_by
      from public.sale_items l join public.sales s on s.id = l.sale_id join public.members m on m.id = coalesce(s.served_by, s.entered_by)
      where s.status = 'active' and s.sale_date between f and p_to and l.kind in ('bouquet', 'custom') and l.list_price is not null) x;
  when 'stock_trips' then
    select jsonb_agg(to_jsonb(x) order by date, trip) into v from (
      select trip_date date, trip_no trip, place, went, distance_km, goods, travel, goods + travel total, round(100 * travel / nullif(goods, 0), 1) travel_pct
      from public.trip_overview where status = 'active' and trip_date between f and p_to) x;
  when 'emp_shifts' then
    select jsonb_agg(to_jsonb(x) order by date, started) into v from (
      select (h.started_at at time zone 'Asia/Kolkata')::date date, m.full_name person, to_char(h.started_at at time zone 'Asia/Kolkata', 'HH24:MI') started, to_char(h.ended_at at time zone 'Asia/Kolkata', 'HH24:MI') ended,
        round((extract(epoch from h.ended_at - h.started_at) / 3600)::numeric, 1) hours
      from public.shifts h join public.members m on m.id = h.member_id where (h.started_at at time zone 'Asia/Kolkata')::date between f and p_to) x;
  when 'fin_pnl' then$r$);

-- ---------------------------------------------------------------- access
do $$
declare t text;
begin
  foreach t in array array['shifts', 'shop_days', 'market_trips'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy partners_read on public.%I for select to authenticated using ((select private.is_partner()))', t);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit_row()', t);
  end loop;
end $$;
create trigger touch before update on public.shop_days for each row execute function private.touch();
revoke all on public.trip_overview from anon, authenticated;
grant select on public.trip_overview to authenticated;
revoke all on sequence public.trip_no_seq from anon, authenticated;
revoke all on function private.save_design(text, text, jsonb, uuid), private.stems(uuid), private.sale_cards(uuid[]),
  public.record_trip(jsonb), public.cancel_trip(jsonb), public.add_sale_flowers(jsonb), public.set_counter(jsonb), public.fix_shift(jsonb), public.set_shop_days(jsonb),
  public.counter(), public.shelf(date), public.open_sales(), public.insights(date, date) from public, anon, authenticated;
grant execute on function
  public.record_trip(jsonb), public.cancel_trip(jsonb), public.add_sale_flowers(jsonb), public.set_counter(jsonb), public.fix_shift(jsonb), public.set_shop_days(jsonb),
  public.counter(), public.shelf(date), public.open_sales(), public.insights(date, date) to authenticated;
