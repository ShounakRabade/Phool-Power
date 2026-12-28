-- Stock is valued at weighted average cost and physically issued first-expiry-first-out from batches.

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  phone text, address text, notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind text not null check (kind in ('flower', 'material')),
  sort smallint not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.inventory_categories(id),
  name text not null check (length(trim(name)) between 1 and 120),
  stock_unit text not null check (length(trim(stock_unit)) between 1 and 30),
  shelf_life_days smallint check (shelf_life_days between 1 and 365),
  low_stock_threshold numeric(14,3) not null default 0 check (low_stock_threshold >= 0),
  preferred_supplier_id uuid references public.suppliers(id),
  storage_notes text,
  is_active boolean not null default true,
  on_hand numeric(14,3) not null default 0 check (on_hand >= 0),
  stock_value numeric(14,2) not null default 0 check (stock_value >= 0),
  avg_cost numeric(14,4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (on_hand > 0 or stock_value = 0)
);
create unique index inventory_items_name_idx on public.inventory_items (lower(name));
create index inventory_items_category_idx on public.inventory_items (category_id);
create index inventory_items_supplier_idx on public.inventory_items (preferred_supplier_id);
comment on column public.inventory_items.avg_cost is 'Weighted average per stock unit; keeps its last value when stock runs out so recipes can still be costed.';

-- "1 bunch = 20 stems". The factor is copied onto each purchase line, so changing it never rewrites history.
create table public.inventory_item_units (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  unit_name text not null check (length(trim(unit_name)) between 1 and 30),
  factor numeric(14,3) not null check (factor > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (item_id, unit_name)
);

create sequence public.purchase_no_seq start 1001;
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  purchase_no text not null unique default 'PO-' || nextval('public.purchase_no_seq'),
  supplier_id uuid references public.suppliers(id),
  purchase_date date not null,
  bill_no text,
  notes text,
  total numeric(14,2) not null check (total >= 0),
  amount_paid numeric(14,2) not null default 0,
  payment_status text generated always as (
    case when amount_paid >= total then 'paid' when amount_paid > 0 then 'partial' else 'unpaid' end) stored,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  cancelled_on date, cancel_reason text,
  replaces_id uuid references public.purchases(id),
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  check (amount_paid between 0 and total),
  check (status = 'active' or (cancelled_on is not null and cancel_reason is not null))
);
create index purchases_date_idx on public.purchases (purchase_date);
create index purchases_supplier_idx on public.purchases (supplier_id);
create index purchases_by_idx on public.purchases (entered_by);
create index purchases_replaces_idx on public.purchases (replaces_id);

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id),
  item_id uuid not null references public.inventory_items(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_name text not null,
  unit_factor numeric(14,3) not null check (unit_factor > 0),
  base_quantity numeric(14,3) not null check (base_quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  line_total numeric(14,2) not null check (line_total >= 0),
  sort smallint not null default 0
);
create index purchase_items_purchase_idx on public.purchase_items (purchase_id);
create index purchase_items_item_idx on public.purchase_items (item_id);

create table public.purchase_payments (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id),
  paid_on date not null,
  amount numeric(14,2) not null check (amount > 0),
  cash_account_id uuid references public.cash_accounts(id),
  partner_id uuid references public.partners(id),
  is_reversed boolean not null default false,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  check ((cash_account_id is null) <> (partner_id is null))
);
create index purchase_payments_purchase_idx on public.purchase_payments (purchase_id);
create index purchase_payments_cash_idx on public.purchase_payments (cash_account_id);
create index purchase_payments_partner_idx on public.purchase_payments (partner_id);
create index purchase_payments_by_idx on public.purchase_payments (entered_by);

create sequence public.batch_no_seq start 1;
create table public.inventory_batches (
  id uuid primary key default gen_random_uuid(),
  batch_no text not null unique default 'B' || lpad(nextval('public.batch_no_seq')::text, 4, '0'),
  item_id uuid not null references public.inventory_items(id),
  purchase_item_id uuid references public.purchase_items(id),
  supplier_id uuid references public.suppliers(id),
  received_on date not null,
  quantity_received numeric(14,3) not null check (quantity_received > 0),
  quantity_remaining numeric(14,3) not null default 0,
  quantity_wasted numeric(14,3) not null default 0 check (quantity_wasted >= 0),
  unit_cost numeric(14,4) not null check (unit_cost >= 0),
  freshness_days smallint check (freshness_days between 0 and 365),
  expiry_date date,
  storage_notes text,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  check (quantity_remaining between 0 and quantity_received),
  check (expiry_date is null or expiry_date >= received_on)
);
create index inventory_batches_fefo_idx on public.inventory_batches (item_id, expiry_date, received_on) where quantity_remaining > 0;
create index inventory_batches_item_idx on public.inventory_batches (item_id);
create index inventory_batches_purchase_item_idx on public.inventory_batches (purchase_item_id);
create index inventory_batches_supplier_idx on public.inventory_batches (supplier_id);

create table public.inventory_movements (
  id bigint generated always as identity primary key,
  item_id uuid not null references public.inventory_items(id),
  batch_id uuid not null references public.inventory_batches(id),
  kind text not null check (kind in ('purchase', 'sale', 'wastage', 'count')),
  is_reversal boolean not null default false,
  quantity numeric(14,3) not null check (quantity <> 0),
  value numeric(14,2) not null,
  batch_unit_cost numeric(14,4) not null,
  txn_date date not null,
  source_table text not null,
  source_id uuid not null,
  sale_item_id uuid,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id)
);
create index inventory_movements_item_idx on public.inventory_movements (item_id, id desc);
create index inventory_movements_batch_idx on public.inventory_movements (batch_id);
create index inventory_movements_source_idx on public.inventory_movements (source_table, source_id);
create index inventory_movements_date_idx on public.inventory_movements (txn_date);
create index inventory_movements_by_idx on public.inventory_movements (entered_by);
create trigger inventory_movements_permanent before update or delete on public.inventory_movements
  for each row execute function private.block_change();

create table public.wastage_records (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.inventory_batches(id),
  item_id uuid not null references public.inventory_items(id),
  quantity numeric(14,3) not null check (quantity > 0),
  value numeric(14,2) not null check (value >= 0),
  reason text not null check (reason in ('expired', 'damaged', 'wilted', 'unsold', 'quality', 'other')),
  wasted_on date not null,
  employee_id uuid references public.employees(id),
  notes text,
  status text not null default 'active' check (status in ('active', 'reversed')),
  reversed_on date, reversal_reason text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  check (reason <> 'other' or length(trim(coalesce(notes, ''))) > 0)
);
create index wastage_records_batch_idx on public.wastage_records (batch_id);
create index wastage_records_item_idx on public.wastage_records (item_id);
create index wastage_records_date_idx on public.wastage_records (wasted_on);
create index wastage_records_employee_idx on public.wastage_records (employee_id);
create index wastage_records_by_idx on public.wastage_records (entered_by);

create table public.stock_counts (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id),
  counted_on date not null,
  book_quantity numeric(14,3) not null,
  counted_quantity numeric(14,3) not null check (counted_quantity >= 0),
  reason text not null,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id)
);
create index stock_counts_item_idx on public.stock_counts (item_id);
create index stock_counts_by_idx on public.stock_counts (entered_by);

create table public.freshness_checks (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.inventory_batches(id),
  checked_on date not null,
  previous_expiry date,
  new_expiry date not null,
  notes text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id)
);
create index freshness_checks_batch_idx on public.freshness_checks (batch_id);
create index freshness_checks_date_idx on public.freshness_checks (checked_on);
create index freshness_checks_by_idx on public.freshness_checks (entered_by);

create function private.guard_item_unit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.stock_unit <> old.stock_unit and exists (select 1 from public.inventory_movements where item_id = new.id) then
    perform private.fail('The stock unit cannot change once stock has moved. Add a purchase unit instead.');
  end if;
  return new;
end $$;
create trigger inventory_items_unit before update of stock_unit on public.inventory_items
  for each row execute function private.guard_item_unit();

-- ---------------------------------------------------------------- stock primitives
create function private.stock_in(p_batch uuid, p_qty numeric, p_value numeric, p_date date, p_kind text,
  p_table text, p_id uuid, p_is_reversal boolean default false, p_sale_item uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.inventory_batches;
begin
  select * into b from public.inventory_batches where id = p_batch;
  perform 1 from public.inventory_items where id = b.item_id for update;
  update public.inventory_batches set quantity_remaining = quantity_remaining + p_qty where id = p_batch;
  update public.inventory_items set on_hand = on_hand + p_qty, stock_value = stock_value + p_value,
    avg_cost = round((stock_value + p_value) / (on_hand + p_qty), 4) where id = b.item_id;
  insert into public.inventory_movements (item_id, batch_id, kind, is_reversal, quantity, value, batch_unit_cost, txn_date, source_table, source_id, sale_item_id, entered_by)
  values (b.item_id, p_batch, p_kind, p_is_reversal, p_qty, p_value, b.unit_cost, p_date, p_table, p_id, p_sale_item, private.actor());
end $$;

-- What can physically go into a bouquet on a given day.
create function private.usable(p_item uuid, p_date date) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(quantity_remaining), 0) from public.inventory_batches
  where item_id = p_item and quantity_remaining > 0 and received_on <= p_date
    and (expiry_date is null or expiry_date >= p_date)
$$;

-- Removes stock and returns its weighted-average value. FEFO, then FIFO for stock with no expiry.
create function private.stock_out(p_item uuid, p_qty numeric, p_date date, p_kind text, p_table text, p_id uuid,
  p_batch uuid default null, p_allow_expired boolean default false, p_is_reversal boolean default false, p_sale_item uuid default null) returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  i public.inventory_items; b record; v_left numeric := p_qty; v_take numeric; v_total numeric; v_value numeric; v_value_left numeric;
begin
  select * into i from public.inventory_items where id = p_item for update;
  if i.id is null then perform private.fail('That stock item no longer exists'); end if;
  if i.on_hand < p_qty then
    perform private.fail('Not enough stock: ' || i.name || ' needs ' || private.show_qty(p_qty) || ' ' || i.stock_unit || ', only ' || private.show_qty(i.on_hand) || ' left');
  end if;
  v_total := case when p_qty = i.on_hand then i.stock_value else round(i.stock_value * p_qty / i.on_hand, 2) end;
  v_value_left := v_total;
  for b in
    select * from public.inventory_batches
    where item_id = p_item and quantity_remaining > 0
      and (p_batch is null or id = p_batch)
      and (p_batch is not null or received_on <= p_date)
      and (p_allow_expired or expiry_date is null or expiry_date >= p_date)
    order by expiry_date nulls last, received_on, created_at, id
    for update
  loop
    exit when v_left = 0;
    v_take := least(v_left, b.quantity_remaining);
    v_left := v_left - v_take;
    v_value := case when v_left = 0 then v_value_left else round(v_total * v_take / p_qty, 2) end;
    v_value_left := v_value_left - v_value;
    update public.inventory_batches set quantity_remaining = quantity_remaining - v_take where id = b.id;
    insert into public.inventory_movements (item_id, batch_id, kind, is_reversal, quantity, value, batch_unit_cost, txn_date, source_table, source_id, sale_item_id, entered_by)
    values (p_item, b.id, p_kind, p_is_reversal, -v_take, -v_value, b.unit_cost, p_date, p_table, p_id, p_sale_item, private.actor());
  end loop;
  if v_left > 0 then
    perform private.fail('Not enough usable stock: ' || i.name || ' is short by ' || private.show_qty(v_left) || ' ' || i.stock_unit
      || '. The rest is past its expiry date or arrived later.');
  end if;
  update public.inventory_items set on_hand = on_hand - p_qty, stock_value = stock_value - v_total,
    avg_cost = case when on_hand - p_qty > 0 then round((stock_value - v_total) / (on_hand - p_qty), 4) else avg_cost end
    where id = p_item;
  return v_total;
end $$;

-- Puts back exactly what a record took out, into the same batches at the same value.
create function private.restore_stock(p_table text, p_id uuid, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  for m in select * from public.inventory_movements
           where source_table = p_table and source_id = p_id and not is_reversal order by item_id, id
  loop
    perform private.stock_in(m.batch_id, -m.quantity, -m.value, p_date, m.kind, p_table, p_id, true, m.sale_item_id);
  end loop;
end $$;

-- ---------------------------------------------------------------- purchases
create function private.add_purchase_payment(p_purchase uuid, p_pay jsonb, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare h public.purchases; v_amount numeric := private.money(p_pay->>'amount', 'Payment');
begin
  select * into h from public.purchases where id = p_purchase for update;
  if h.id is null or h.status <> 'active' then perform private.fail('This purchase is not open for payment'); end if;
  if p_date < h.purchase_date then perform private.fail('The payment cannot be dated before the purchase'); end if;
  if v_amount > h.total - h.amount_paid then
    perform private.fail('Only ₹' || (h.total - h.amount_paid) || ' is still owed on ' || h.purchase_no);
  end if;
  insert into public.purchase_payments (purchase_id, paid_on, amount, cash_account_id, partner_id, entered_by)
  values (p_purchase, p_date, v_amount, nullif(p_pay->>'cash_account_id', '')::uuid, nullif(p_pay->>'partner_id', '')::uuid, private.actor());
  update public.purchases set amount_paid = amount_paid + v_amount where id = p_purchase;
  perform private.post(p_date, 'purchase_payment', 'Paid for ' || h.purchase_no, 'purchases', p_purchase,
    jsonb_build_array(jsonb_build_object('a', '2000', 'd', v_amount), private.paid_from(p_pay, v_amount)));
end $$;

create function private.do_cancel_purchase(p_id uuid, p_reason text, p_date date, p_correcting boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare h public.purchases; b record; v_out numeric := 0;
begin
  select * into h from public.purchases where id = p_id for update;
  if h.id is null then perform private.fail('Purchase not found'); end if;
  if h.status <> 'active' then perform private.fail(h.purchase_no || ' is already cancelled'); end if;
  for b in select ba.*, i.name from public.inventory_batches ba
           join public.purchase_items pi on pi.id = ba.purchase_item_id
           join public.inventory_items i on i.id = ba.item_id
           where pi.purchase_id = p_id order by ba.item_id, ba.id
  loop
    if b.quantity_remaining <> b.quantity_received then
      perform private.fail('Some of the ' || b.name || ' from ' || h.purchase_no || ' has already been used. Correct it with a stock count instead.');
    end if;
    v_out := v_out + private.stock_out(b.item_id, b.quantity_received, p_date, 'purchase', 'purchases', p_id, b.id, true, true);
  end loop;
  perform private.reverse_source('purchases', p_id, case when not p_correcting then p_date end);
  -- stock leaves at the running average; the gap to the billed cost is a stock difference, not lost
  perform private.post(p_date, 'stock_count', 'Average cost difference on cancelled ' || h.purchase_no, 'purchases', p_id,
    jsonb_build_array(jsonb_build_object('a', '1200', 'd', h.total - v_out), jsonb_build_object('a', '5200', 'c', h.total - v_out)), true);
  update public.purchase_payments set is_reversed = true where purchase_id = p_id;
  update public.purchases set status = 'cancelled', amount_paid = 0, cancelled_on = p_date, cancel_reason = p_reason where id = p_id;
end $$;

create function public.create_purchase(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.actor(); v_id uuid; v_old uuid := nullif(p->>'replaces_id', '')::uuid;
  v_date date := (p->>'purchase_date')::date; v_total numeric := 0; v_supplier uuid := nullif(p->>'supplier_id', '')::uuid;
  l jsonb; i public.inventory_items; v_factor numeric; v_qty numeric; v_price numeric; v_line numeric; v_line_id uuid; v_batch uuid;
  v_days smallint; v_expiry date; n int := 0; v_flower boolean; old_h public.purchases; pay jsonb;
begin
  v_id := private.claim(p, 'create_purchase', v_actor);
  if v_id is not null then return v_id; end if;
  perform private.check_date(v_date);
  if jsonb_array_length(coalesce(p->'items', '[]')) = 0 then perform private.fail('Add at least one item'); end if;

  if v_old is not null then
    select * into old_h from public.purchases where id = v_old;
    perform set_config('app.defer_cash', 'on', true);
    perform set_config('app.reason', 'Corrected', true);
    perform private.do_cancel_purchase(v_old, 'Corrected and re-entered', old_h.purchase_date, true);
  end if;

  for l in select * from jsonb_array_elements(p->'items') loop
    v_total := v_total + round(private.qty(l->>'quantity', 'Quantity') * private.money(l->>'unit_price', 'Unit price', true), 2);
  end loop;
  insert into public.purchases (supplier_id, purchase_date, bill_no, notes, total, replaces_id, entered_by)
  values (v_supplier, v_date, nullif(trim(p->>'bill_no'), ''), nullif(trim(p->>'notes'), ''), v_total, v_old, v_actor)
  returning id into v_id;

  -- ordered by item so two purchases saving together cannot deadlock
  for l in select x.value from jsonb_array_elements(p->'items') with ordinality x(value, ord) order by x.value->>'item_id', x.ord loop
    n := n + 1;
    select * into i from public.inventory_items where id = (l->>'item_id')::uuid for update;
    if i.id is null then perform private.fail('Choose a stock item on every line'); end if;
    v_qty := private.qty(l->>'quantity', 'Quantity'); v_price := private.money(l->>'unit_price', 'Unit price', true);
    if coalesce(nullif(l->>'unit_name', ''), i.stock_unit) = i.stock_unit then v_factor := 1;
    else
      select factor into v_factor from public.inventory_item_units where item_id = i.id and unit_name = l->>'unit_name';
      if v_factor is null then perform private.fail('Set how many ' || i.stock_unit || ' are in one ' || (l->>'unit_name') || ' of ' || i.name); end if;
    end if;
    v_line := round(v_qty * v_price, 2);
    insert into public.purchase_items (purchase_id, item_id, quantity, unit_name, unit_factor, base_quantity, unit_price, line_total, sort)
    values (v_id, i.id, v_qty, coalesce(nullif(l->>'unit_name', ''), i.stock_unit), v_factor, round(v_qty * v_factor, 3), v_price, v_line, n)
    returning id into v_line_id;

    select kind = 'flower' into v_flower from public.inventory_categories where id = i.category_id;
    v_expiry := nullif(l->>'expiry_date', '')::date;
    if v_expiry is null and i.shelf_life_days is not null then v_expiry := v_date + i.shelf_life_days; end if;
    if v_flower and v_expiry is null then perform private.fail('Enter how long the ' || i.name || ' will stay fresh'); end if;
    if v_expiry < v_date then perform private.fail('The expiry date for ' || i.name || ' is before the purchase date'); end if;
    v_days := v_expiry - v_date;
    insert into public.inventory_batches (item_id, purchase_item_id, supplier_id, received_on, quantity_received, unit_cost, freshness_days, expiry_date, storage_notes)
    values (i.id, v_line_id, v_supplier, v_date, round(v_qty * v_factor, 3), round(v_line / (v_qty * v_factor), 4), v_days, v_expiry,
            coalesce(nullif(trim(l->>'storage_notes'), ''), i.storage_notes))
    returning id into v_batch;
    perform private.stock_in(v_batch, round(v_qty * v_factor, 3), v_line, v_date, 'purchase', 'purchases', v_id);
  end loop;

  perform private.post(v_date, 'purchase', 'Stock purchase ' || purchase_no, 'purchases', v_id,
    jsonb_build_array(jsonb_build_object('a', '1200', 'd', v_total), jsonb_build_object('a', '2000', 'c', v_total)))
    from public.purchases where id = v_id;
  for pay in select * from jsonb_array_elements(coalesce(p->'payments', '[]')) loop
    perform private.add_purchase_payment(v_id, pay, coalesce(nullif(pay->>'paid_on', '')::date, v_date));
  end loop;
  if v_supplier is null and exists (select 1 from public.purchases where id = v_id and amount_paid < total) then
    perform private.fail('Choose the supplier so the unpaid balance has somewhere to go');
  end if;

  perform set_config('app.defer_cash', '', true);
  perform private.check_cash();
  return private.settle(p, v_id);
end $$;

create function public.pay_purchase(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid;
begin
  v_id := private.claim(p, 'pay_purchase', v_actor);
  if v_id is not null then return v_id; end if;
  v_id := (p->>'purchase_id')::uuid;
  perform private.add_purchase_payment(v_id, p, (p->>'paid_on')::date);
  return private.settle(p, v_id);
end $$;

create function public.cancel_purchase(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid;
begin
  v_id := private.claim(p, 'cancel_purchase', v_actor);
  if v_id is not null then return v_id; end if;
  v_id := (p->>'purchase_id')::uuid;
  perform private.do_cancel_purchase(v_id, private.reason(p->>'reason'), (p->>'date')::date);
  return private.settle(p, v_id);
end $$;

-- ---------------------------------------------------------------- wastage, counts, freshness
create function private.do_waste(p_batch uuid, p_qty numeric, p_reason text, p_date date, p_employee uuid, p_notes text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare b public.inventory_batches; v_id uuid := gen_random_uuid(); v_value numeric; v_name text; v_unit text;
begin
  select * into b from public.inventory_batches where id = p_batch;
  if b.id is null then perform private.fail('Choose which batch was discarded'); end if;
  select name, stock_unit into v_name, v_unit from public.inventory_items where id = b.item_id for update;
  select * into b from public.inventory_batches where id = p_batch for update;
  if p_date < b.received_on then perform private.fail('This batch only arrived on ' || to_char(b.received_on, 'FMDD Mon YYYY')); end if;
  if p_qty > b.quantity_remaining then
    perform private.fail('Batch ' || b.batch_no || ' only has ' || private.show_qty(b.quantity_remaining) || ' ' || v_unit || ' left');
  end if;
  v_value := private.stock_out(b.item_id, p_qty, p_date, 'wastage', 'wastage_records', v_id, p_batch, true);
  insert into public.wastage_records (id, batch_id, item_id, quantity, value, reason, wasted_on, employee_id, notes, entered_by)
  values (v_id, p_batch, b.item_id, p_qty, v_value, p_reason, p_date, p_employee, nullif(trim(p_notes), ''), private.actor());
  update public.inventory_batches set quantity_wasted = quantity_wasted + p_qty where id = p_batch;
  -- check the date even when the stock was free and posts no value
  perform private.check_date(p_date);
  perform private.post(p_date, 'wastage', 'Discarded ' || private.show_qty(p_qty) || ' ' || v_unit || ' ' || v_name, 'wastage_records', v_id,
    jsonb_build_array(jsonb_build_object('a', '5100', 'd', v_value), jsonb_build_object('a', '1200', 'c', v_value)));
  return v_id;
end $$;

create function public.record_wastage(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid;
begin
  v_id := private.claim(p, 'record_wastage', v_actor);
  if v_id is not null then return v_id; end if;
  if p->>'reason' = 'other' and length(trim(coalesce(p->>'notes', ''))) = 0 then perform private.fail('Add a note saying why it was discarded'); end if;
  v_id := private.do_waste((p->>'batch_id')::uuid, private.qty(p->>'quantity', 'Quantity'), p->>'reason', (p->>'date')::date,
    nullif(p->>'employee_id', '')::uuid, p->>'notes');
  return private.settle(p, v_id);
end $$;

create function public.reverse_wastage(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; w public.wastage_records; v_date date := (p->>'date')::date; v_reason text;
begin
  v_id := private.claim(p, 'reverse_wastage', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  select * into w from public.wastage_records where id = (p->>'wastage_id')::uuid for update;
  if w.id is null or w.status <> 'active' then perform private.fail('This wastage entry is already reversed'); end if;
  if v_date < w.wasted_on then perform private.fail('The reversal cannot be dated before the wastage'); end if;
  perform private.check_date(v_date);
  perform private.restore_stock('wastage_records', w.id, v_date);
  perform private.reverse_source('wastage_records', w.id, v_date);
  update public.inventory_batches set quantity_wasted = quantity_wasted - w.quantity where id = w.batch_id;
  update public.wastage_records set status = 'reversed', reversed_on = v_date, reversal_reason = v_reason where id = w.id;
  return private.settle(p, w.id);
end $$;

create function public.record_stock_count(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.actor(); v_id uuid; i public.inventory_items; v_reason text; v_diff numeric; v_value numeric; v_batch uuid;
  v_counted numeric := round((p->>'counted_quantity')::numeric, 3); v_date date := (p->>'date')::date; v_expiry date := nullif(p->>'expiry_date', '')::date;
begin
  v_id := private.claim(p, 'record_stock_count', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  if v_counted is null or v_counted = 'NaN' or v_counted < 0 or v_counted > 9999999 then perform private.fail('Enter the quantity you counted'); end if;
  perform private.check_date(v_date);
  select * into i from public.inventory_items where id = (p->>'item_id')::uuid for update;
  if i.id is null then perform private.fail('Choose a stock item'); end if;
  v_diff := v_counted - i.on_hand;
  if v_diff = 0 then perform private.fail('The count matches the books, so there is nothing to adjust'); end if;
  insert into public.stock_counts (item_id, counted_on, book_quantity, counted_quantity, reason, entered_by)
  values (i.id, v_date, i.on_hand, v_counted, v_reason, v_actor) returning id into v_id;
  if v_diff < 0 then
    v_value := -private.stock_out(i.id, -v_diff, v_date, 'count', 'stock_counts', v_id, null, true);
  else
    if i.avg_cost is null then perform private.fail('Record ' || i.name || ' as a purchase first, so its cost is known'); end if;
    if v_expiry is null and i.shelf_life_days is not null then v_expiry := v_date + i.shelf_life_days; end if;
    v_value := round(v_diff * i.avg_cost, 2);
    insert into public.inventory_batches (item_id, received_on, quantity_received, unit_cost, freshness_days, expiry_date, storage_notes)
    values (i.id, v_date, v_diff, i.avg_cost, v_expiry - v_date, v_expiry, 'Found in stock count') returning id into v_batch;
    perform private.stock_in(v_batch, v_diff, v_value, v_date, 'count', 'stock_counts', v_id);
  end if;
  perform private.post(v_date, 'stock_count', 'Stock count: ' || i.name, 'stock_counts', v_id,
    jsonb_build_array(jsonb_build_object('a', '1200', 'd', v_value), jsonb_build_object('a', '5200', 'c', v_value)));
  return private.settle(p, v_id);
end $$;

create function public.record_freshness_check(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; b public.inventory_batches; v_days int := (p->>'days_left')::int; v_expiry date;
begin
  v_id := private.claim(p, 'record_freshness_check', v_actor);
  if v_id is not null then return v_id; end if;
  select * into b from public.inventory_batches where id = (p->>'batch_id')::uuid for update;
  if b.id is null or b.quantity_remaining = 0 then perform private.fail('This batch is already used up'); end if;
  if v_days is null or v_days not between 0 and 60 then perform private.fail('Enter how many more days it will last (0 to 60)'); end if;
  v_expiry := private.today() + v_days;
  insert into public.freshness_checks (batch_id, checked_on, previous_expiry, new_expiry, notes, entered_by)
  values (b.id, private.today(), b.expiry_date, v_expiry, nullif(trim(p->>'notes'), ''), v_actor) returning id into v_id;
  update public.inventory_batches set expiry_date = v_expiry where id = b.id;
  return private.settle(p, v_id);
end $$;
