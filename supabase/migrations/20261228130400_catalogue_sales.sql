-- Customers, bouquet recipes, and the point of sale.

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  phone text, email text, address text, birthday date, notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index customers_phone_idx on public.customers (phone) where phone is not null;

create table public.bouquet_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  description text,
  category text not null default 'Bouquets',
  image_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index bouquet_products_name_idx on public.bouquet_products (lower(name));

create table public.bouquet_sizes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.bouquet_products(id),
  name text not null check (length(trim(name)) between 1 and 60),
  selling_price numeric(14,2) not null check (selling_price >= 0),
  is_active boolean not null default true,
  sort smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, name)
);

-- Recipes are versioned: editing one adds a new version and past sales keep pointing at the old one.
create table public.bouquet_recipes (
  id uuid primary key default gen_random_uuid(),
  size_id uuid not null references public.bouquet_sizes(id),
  version int not null,
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid not null references public.partners(id),
  unique (size_id, version)
);
create unique index bouquet_recipes_current_idx on public.bouquet_recipes (size_id) where is_current;
create index bouquet_recipes_by_idx on public.bouquet_recipes (created_by);

create table public.bouquet_recipe_items (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.bouquet_recipes(id),
  item_id uuid not null references public.inventory_items(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unique (recipe_id, item_id)
);
create index bouquet_recipe_items_item_idx on public.bouquet_recipe_items (item_id);

create sequence public.sale_no_seq start 1001;
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  sale_no text not null unique default 'PP-' || nextval('public.sale_no_seq'),
  sale_date date not null,
  customer_id uuid references public.customers(id),
  subtotal numeric(14,2) not null check (subtotal >= 0),
  discount numeric(14,2) not null default 0,
  total numeric(14,2) not null check (total >= 0),
  amount_paid numeric(14,2) not null default 0,
  cost numeric(14,2) not null default 0 check (cost >= 0),
  payment_status text generated always as (
    case when amount_paid >= total then 'paid' when amount_paid > 0 then 'partial' else 'pending' end) stored,
  notes text,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  cancelled_on date, cancel_reason text, stock_returned boolean,
  replaces_id uuid references public.sales(id),
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  updated_at timestamptz not null default now(),
  check (discount between 0 and subtotal),
  check (total = subtotal - discount),
  check (amount_paid between 0 and total),
  check (status = 'active' or (cancelled_on is not null and cancel_reason is not null))
);
create index sales_date_idx on public.sales (sale_date desc);
create index sales_customer_idx on public.sales (customer_id);
create index sales_cancelled_idx on public.sales (cancelled_on) where cancelled_on is not null;
create index sales_by_idx on public.sales (entered_by);
create index sales_replaces_idx on public.sales (replaces_id);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id),
  kind text not null check (kind in ('bouquet', 'custom', 'service')),
  size_id uuid references public.bouquet_sizes(id),
  recipe_id uuid references public.bouquet_recipes(id),
  product_name text not null,
  size_name text,
  quantity numeric(14,3) not null check (quantity > 0),
  list_price numeric(14,2),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  line_total numeric(14,2) not null check (line_total >= 0),
  net_total numeric(14,2) not null check (net_total >= 0),
  cost numeric(14,2) not null default 0 check (cost >= 0),
  sort smallint not null default 0,
  check ((kind = 'bouquet') = (size_id is not null))
);
create index sale_items_sale_idx on public.sale_items (sale_id);
create index sale_items_size_idx on public.sale_items (size_id);
create index sale_items_recipe_idx on public.sale_items (recipe_id);
comment on table public.sale_items is 'Names, prices and cost are copied at the time of sale so catalogue edits never rewrite history.';

create table public.sale_item_materials (
  id uuid primary key default gen_random_uuid(),
  sale_item_id uuid not null references public.sale_items(id),
  item_id uuid not null references public.inventory_items(id),
  item_name text not null, unit text not null,
  quantity numeric(14,3) not null check (quantity > 0),
  cost numeric(14,2) not null default 0 check (cost >= 0)
);
create index sale_item_materials_line_idx on public.sale_item_materials (sale_item_id);
create index sale_item_materials_item_idx on public.sale_item_materials (item_id);
alter table public.inventory_movements add foreign key (sale_item_id) references public.sale_items(id);
create index inventory_movements_sale_item_idx on public.inventory_movements (sale_item_id) where sale_item_id is not null;

create table public.sale_payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id),
  paid_on date not null,
  amount numeric(14,2) not null check (amount > 0),
  cash_account_id uuid not null references public.cash_accounts(id),
  is_reversed boolean not null default false,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id)
);
create index sale_payments_sale_idx on public.sale_payments (sale_id);
create index sale_payments_date_idx on public.sale_payments (paid_on);
create index sale_payments_cash_idx on public.sale_payments (cash_account_id);
create index sale_payments_by_idx on public.sale_payments (entered_by);

-- ---------------------------------------------------------------- catalogue
create function public.save_bouquet(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.actor(); v_id uuid; v_product uuid := nullif(p->>'id', '')::uuid; s jsonb; v_size uuid; v_keep uuid[] := '{}';
  v_recipe public.bouquet_recipes; v_new jsonb; v_old jsonb; v_recipe_id uuid; n int := 0;
begin
  v_id := private.claim(p, 'save_bouquet', v_actor);
  if v_id is not null then return v_id; end if;
  if length(trim(coalesce(p->>'name', ''))) = 0 then perform private.fail('Give the bouquet a name'); end if;
  if jsonb_array_length(coalesce(p->'sizes', '[]')) = 0 then perform private.fail('Add at least one size'); end if;
  if exists (select 1 from public.bouquet_products where lower(name) = lower(trim(p->>'name')) and id is distinct from v_product) then
    perform private.fail('There is already a bouquet called ' || trim(p->>'name'));
  end if;
  if v_product is null then
    insert into public.bouquet_products (name, description, category, image_path, is_active)
    values (trim(p->>'name'), nullif(trim(p->>'description'), ''), coalesce(nullif(trim(p->>'category'), ''), 'Bouquets'),
            nullif(p->>'image_path', ''), coalesce((p->>'is_active')::boolean, true)) returning id into v_product;
  else
    update public.bouquet_products set name = trim(p->>'name'), description = nullif(trim(p->>'description'), ''),
      category = coalesce(nullif(trim(p->>'category'), ''), 'Bouquets'), image_path = nullif(p->>'image_path', ''),
      is_active = coalesce((p->>'is_active')::boolean, true) where id = v_product;
    if not found then perform private.fail('That bouquet no longer exists'); end if;
  end if;

  for s in select * from jsonb_array_elements(p->'sizes') loop
    n := n + 1;
    if length(trim(coalesce(s->>'name', ''))) = 0 then perform private.fail('Name every size'); end if;
    v_size := nullif(s->>'id', '')::uuid;
    if v_size is null then
      -- a size that was removed earlier comes back rather than clashing on its name
      insert into public.bouquet_sizes (product_id, name, selling_price, sort)
      values (v_product, trim(s->>'name'), private.money(s->>'selling_price', 'Selling price', true), n)
      on conflict (product_id, name) do update set selling_price = excluded.selling_price, sort = excluded.sort, is_active = true
      returning id into v_size;
      if v_size = any(v_keep) then perform private.fail('Two sizes are both called ' || trim(s->>'name')); end if;
    else
      update public.bouquet_sizes set name = trim(s->>'name'), selling_price = private.money(s->>'selling_price', 'Selling price', true),
        sort = n, is_active = true where id = v_size and product_id = v_product;
      if not found then perform private.fail('One of the sizes no longer exists. Reload and try again.'); end if;
    end if;
    v_keep := v_keep || v_size;

    select jsonb_object_agg(item, q) into v_new from (
      select r->>'item_id' item, sum(private.qty(r->>'quantity', 'Recipe quantity')) q
      from jsonb_array_elements(coalesce(s->'recipe', '[]')) r group by 1) x;
    select * into v_recipe from public.bouquet_recipes where size_id = v_size and is_current;
    select jsonb_object_agg(item_id::text, quantity) into v_old from public.bouquet_recipe_items where recipe_id = v_recipe.id;
    if v_new is distinct from v_old then
      update public.bouquet_recipes set is_current = false where id = v_recipe.id;
      if v_new is not null then
        insert into public.bouquet_recipes (size_id, version, created_by)
        values (v_size, coalesce((select max(version) from public.bouquet_recipes where size_id = v_size), 0) + 1, v_actor) returning id into v_recipe_id;
        insert into public.bouquet_recipe_items (recipe_id, item_id, quantity)
        select v_recipe_id, k::uuid, v::numeric from jsonb_each_text(v_new) x(k, v);
      end if;
    end if;
  end loop;
  update public.bouquet_sizes set is_active = false where product_id = v_product and is_active and not (id = any(v_keep));
  return private.settle(p, v_product);
end $$;

-- ---------------------------------------------------------------- selling
create function private.add_sale_payment(p_sale uuid, p_pay jsonb, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare h public.sales; v_amount numeric := private.money(p_pay->>'amount', 'Payment'); v_cash uuid := nullif(p_pay->>'cash_account_id', '')::uuid;
begin
  select * into h from public.sales where id = p_sale for update;
  if h.id is null or h.status <> 'active' then perform private.fail('This sale is not open for payment'); end if;
  if p_date < h.sale_date then perform private.fail('The payment cannot be dated before the sale'); end if;
  if v_amount > h.total - h.amount_paid then
    perform private.fail('The payment is more than the ₹' || (h.total - h.amount_paid) || ' owed on ' || h.sale_no);
  end if;
  if not exists (select 1 from public.cash_accounts where id = v_cash and is_active) then perform private.fail('Choose how the customer paid'); end if;
  insert into public.sale_payments (sale_id, paid_on, amount, cash_account_id, entered_by)
  values (p_sale, p_date, v_amount, v_cash, private.actor());
  update public.sales set amount_paid = amount_paid + v_amount where id = p_sale;
  perform private.post(p_date, 'sale_payment', 'Received for ' || h.sale_no, 'sales', p_sale,
    jsonb_build_array(jsonb_build_object('a', '1000', 'd', v_amount, 'cash', v_cash), jsonb_build_object('a', '1100', 'c', v_amount)));
end $$;

create function private.do_cancel_sale(p_id uuid, p_reason text, p_date date, p_return_stock boolean, p_refund uuid, p_correcting boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare h public.sales; m record;
begin
  select * into h from public.sales where id = p_id for update;
  if h.id is null then perform private.fail('Sale not found'); end if;
  if h.status <> 'active' then perform private.fail(h.sale_no || ' is already cancelled'); end if;
  if p_date < h.sale_date then perform private.fail('The cancellation cannot be dated before the sale'); end if;
  perform private.check_date(p_date);
  perform private.restore_stock('sales', p_id, p_date);
  perform private.reverse_source('sales', p_id, case when not p_correcting then p_date end, p_refund);
  update public.sale_payments set is_reversed = true where sale_id = p_id;
  update public.sales set status = 'cancelled', amount_paid = 0, cancelled_on = p_date, cancel_reason = p_reason, stock_returned = p_return_stock where id = p_id;
  if not p_return_stock then
    for m in select batch_id, -sum(quantity) q from public.inventory_movements
             where source_table = 'sales' and source_id = p_id and not is_reversal group by batch_id order by batch_id
    loop
      perform private.do_waste(m.batch_id, m.q, 'other', p_date, null, 'From cancelled sale ' || h.sale_no);
    end loop;
  end if;
end $$;

create function public.create_sale(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.actor(); v_id uuid; v_date date := (p->>'sale_date')::date; v_old uuid := nullif(p->>'replaces_id', '')::uuid; old_h public.sales;
  v_customer uuid := nullif(p->>'customer_id', '')::uuid; v_discount numeric := private.money(coalesce(nullif(p->>'discount', ''), '0'), 'Discount', true);
  l jsonb; r record; v_size uuid; v_size_name text; v_product text; v_list numeric; v_qty numeric; v_price numeric; v_line numeric; v_subtotal numeric := 0; v_total numeric; v_line_id uuid; v_recipe uuid;
  v_cost numeric := 0; v_line_cost numeric; v_net_left numeric; n int := 0; v_count int; v_no text; pay jsonb; v_short text; v_value numeric; v_kind text;
begin
  v_id := private.claim(p, 'create_sale', v_actor);
  if v_id is not null then return v_id; end if;
  perform private.check_date(v_date);
  v_count := jsonb_array_length(coalesce(p->'items', '[]'));
  if v_count = 0 then perform private.fail('Add at least one bouquet'); end if;

  if v_old is not null then
    select * into old_h from public.sales where id = v_old;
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
  insert into public.sales (sale_date, customer_id, subtotal, discount, total, notes, replaces_id, entered_by)
  values (v_date, v_customer, v_subtotal, v_discount, v_total, nullif(trim(p->>'notes'), ''), v_old, v_actor)
  returning id, sale_no into v_id, v_no;

  v_net_left := v_total;

  for l in select * from jsonb_array_elements(p->'items') loop
    n := n + 1; v_kind := l->>'kind';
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
    elsif v_kind is distinct from 'service' then perform private.fail('Unknown sale line');
    end if;
    v_value := case when n = v_count then v_net_left when v_subtotal = 0 then 0 else least(v_net_left, round(v_total * v_line / v_subtotal, 2)) end;
    v_net_left := v_net_left - v_value;
    insert into public.sale_items (sale_id, kind, size_id, recipe_id, product_name, size_name, quantity, list_price, unit_price, line_total, net_total, sort)
    values (v_id, v_kind, v_size, v_recipe,
      coalesce(v_product, nullif(trim(l->>'description'), ''), case v_kind when 'custom' then 'Custom bouquet' else 'Other charge' end),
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
  select string_agg(i.name || ' needs ' || private.show_qty(x.q) || ', ' || private.show_qty(private.usable(i.id, v_date)) || ' ' || i.stock_unit || ' usable', '; ' order by i.name)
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
  if v_customer is null and exists (select 1 from public.sales where id = v_id and amount_paid < total) then
    perform private.fail('Add the customer so you know who owes the balance');
  end if;
  perform set_config('app.defer_cash', '', true);
  perform private.check_cash();
  return private.settle(p, v_id);
end $$;

create function public.collect_payment(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid;
begin
  v_id := private.claim(p, 'collect_payment', v_actor);
  if v_id is not null then return v_id; end if;
  v_id := (p->>'sale_id')::uuid;
  perform private.add_sale_payment(v_id, p, (p->>'paid_on')::date);
  return private.settle(p, v_id);
end $$;

create function public.cancel_sale(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid;
begin
  v_id := private.claim(p, 'cancel_sale', v_actor);
  if v_id is not null then return v_id; end if;
  v_id := (p->>'sale_id')::uuid;
  perform private.do_cancel_sale(v_id, private.reason(p->>'reason'), (p->>'date')::date,
    coalesce((p->>'return_stock')::boolean, true), nullif(p->>'refund_account_id', '')::uuid);
  return private.settle(p, v_id);
end $$;

create function public.update_sale_details(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare h public.sales; v_customer uuid := nullif(p->>'customer_id', '')::uuid;
begin
  perform private.actor();
  select * into h from public.sales where id = (p->>'sale_id')::uuid for update;
  if h.id is null or h.status <> 'active' then perform private.fail('This sale can no longer be changed'); end if;
  if v_customer is null and h.amount_paid < h.total then perform private.fail('This sale still has a balance, so it needs a customer'); end if;
  update public.sales set customer_id = v_customer, notes = nullif(trim(p->>'notes'), '') where id = h.id;
  return h.id;
end $$;
