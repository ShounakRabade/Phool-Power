-- Daily closing, read models, dashboard and reports. All figures come from the ledger and stock movements.

-- +1 row on the day of sale, -1 row on the day it was cancelled, so sales reports always agree with the ledger.
create view public.sale_facts with (security_invoker = true) as
  select id as sale_id, sale_date as fact_date, 1 as sign from public.sales
  union all
  select id, cancelled_on, -1 from public.sales where status = 'cancelled';

create view public.cash_movements with (security_invoker = true) as
  select l.id, e.txn_date, l.cash_account_id, l.debit - l.credit as amount, e.kind, e.description, e.source_table, e.source_id,
         e.is_reversal, e.entered_at, e.entered_by
  from public.journal_lines l join public.journal_entries e on e.id = l.entry_id where l.cash_account_id is not null;
comment on view public.cash_movements is 'Actual money in and out. A view over the ledger, so cash flow can never disagree with it.';

create view public.batch_overview with (security_invoker = true) as
  select b.*, i.name as item_name, i.stock_unit, c.kind as item_kind, s.name as supplier_name,
    b.expiry_date - private.today() as days_left,
    case
      when b.quantity_remaining = 0 and b.quantity_wasted > 0 then 'discarded'
      when b.quantity_remaining = 0 then 'used'
      when b.expiry_date is null then 'stable'
      when b.expiry_date < private.today() then 'expired'
      when b.expiry_date - private.today() <= 1 then 'near_expiry'
      when b.expiry_date - private.today() <= 3 then 'use_soon'
      when (b.expiry_date - private.today())::numeric / nullif(b.expiry_date - b.received_on, 0) >= 0.6 then 'fresh'
      else 'good'
    end as freshness,
    (select max(f.checked_on) from public.freshness_checks f where f.batch_id = b.id) as last_checked_on
  from public.inventory_batches b
  join public.inventory_items i on i.id = b.item_id
  join public.inventory_categories c on c.id = i.category_id
  left join public.suppliers s on s.id = b.supplier_id;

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
      jsonb_agg(jsonb_build_object('item_id', i.id, 'name', i.name, 'unit', i.stock_unit, 'quantity', ri.quantity) order by i.category_kind, i.name) recipe
    from public.bouquet_recipe_items ri join public.item_overview i on i.id = ri.item_id where ri.recipe_id = r.id) m on true;

create view public.customer_overview with (security_invoker = true) as
  select c.*, coalesce(s.orders, 0) as orders, coalesce(s.spent, 0) as total_spent, round(s.spent / nullif(s.orders, 0), 2) as average_order,
    s.last_purchase, coalesce(s.owed, 0) as owed
  from public.customers c left join lateral (
    select count(*) orders, sum(total) spent, max(sale_date) last_purchase, sum(total - amount_paid) owed
    from public.sales where customer_id = c.id and status = 'active') s on true;

create view public.supplier_overview with (security_invoker = true) as
  select c.*, coalesce(s.purchases, 0) as purchases, coalesce(s.total, 0) as total_purchased, s.last_purchase, coalesce(s.owed, 0) as owed
  from public.suppliers c left join lateral (
    select count(*) purchases, sum(total) total, max(purchase_date) last_purchase, sum(total - amount_paid) owed
    from public.purchases where supplier_id = c.id and status = 'active') s on true;

create view public.recurring_due with (security_invoker = true) as
  select r.id as recurring_id, m::date as month, r.category_id, r.description, r.amount,
    greatest(m::date + (r.due_day - 1), private.commencement(), r.starts_on) as due_on
  from public.recurring_expenses r
  cross join lateral generate_series(date_trunc('month', greatest(r.starts_on, private.commencement())), date_trunc('month', least(coalesce(r.ends_on, private.today()), private.today())), interval '1 month') m
  where r.is_active and not exists (select 1 from public.expenses e where e.recurring_id = r.id and e.recurring_month = m::date and e.status = 'active');

create view public.partner_overview with (security_invoker = true) as
  select p.id, p.slot, p.full_name, p.ownership_pct,
    coalesce(sum(l.credit - l.debit) filter (where l.account_code = '3000'), 0) as contributed,
    coalesce(sum(l.debit - l.credit) filter (where l.account_code = '3100'), 0) as withdrawn,
    coalesce(sum(l.credit - l.debit) filter (where l.account_code = '2200' and e.kind <> 'reimbursement'), 0) as paid_personally,
    coalesce(sum(l.debit - l.credit) filter (where l.account_code = '2200' and e.kind = 'reimbursement'), 0) as reimbursed,
    coalesce(sum(l.credit - l.debit) filter (where l.account_code = '2200'), 0) as reimbursement_due,
    coalesce(sum(l.credit - l.debit) filter (where l.account_code = '3200' and e.kind = 'profit_allocation'), 0) as profit_allocated,
    coalesce(sum(l.debit - l.credit) filter (where l.account_code = '3200' and e.kind = 'profit_distribution'), 0) as profit_distributed,
    coalesce(sum(l.credit - l.debit) filter (where l.account_code in ('3000', '3100', '3200')), 0) as capital_balance
  from public.partners p left join public.journal_lines l on l.partner_id = p.id left join public.journal_entries e on e.id = l.entry_id
  group by p.id;

-- ---------------------------------------------------------------- P&L
create function private.pnl(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as (
    select coalesce(sum(l.credit - l.debit) filter (where account_code = '4000'), 0) revenue,
      coalesce(sum(l.debit - l.credit) filter (where account_code = '5000'), 0) cogs,
      coalesce(sum(l.debit - l.credit) filter (where account_code = '5100'), 0) wastage,
      coalesce(sum(l.debit - l.credit) filter (where account_code = '5200'), 0) stock_differences,
      coalesce(sum(l.debit - l.credit) filter (where account_code = '6000'), 0) operating_expenses,
      coalesce(sum(l.debit - l.credit) filter (where account_code = '6100'), 0) salaries,
      coalesce(sum(l.debit - l.credit) filter (where account_code = '6900'), 0) cash_differences
    from public.journal_lines l join public.journal_entries e on e.id = l.entry_id where e.txn_date between p_from and p_to)
  select to_jsonb(s) || jsonb_build_object('gross_profit', revenue - cogs,
    'total_expenses', wastage + stock_differences + operating_expenses + salaries + cash_differences,
    'net_profit', revenue - cogs - wastage - stock_differences - operating_expenses - salaries - cash_differences) from s
$$;

-- ---------------------------------------------------------------- daily closing
create function private.day_summary(p_date date) returns jsonb
language sql stable security definer set search_path = '' as $$
  with j as (select l.*, e.kind, e.txn_date from public.journal_lines l join public.journal_entries e on e.id = l.entry_id where e.txn_date = p_date),
  till as (select id from public.cash_accounts where kind = 'cash')
  select jsonb_build_object(
    'orders', (select coalesce(sum(sign), 0) from public.sale_facts where fact_date = p_date),
    'sales', (select coalesce(sum(credit - debit), 0) from j where account_code = '4000'),
    'collections', (select coalesce(jsonb_agg(jsonb_build_object('name', a.name, 'kind', a.kind, 'amount',
        (select coalesce(sum(debit - credit), 0) from j where cash_account_id = a.id and j.kind = 'sale_payment')) order by a.sort), '[]') from public.cash_accounts a where a.is_active or a.balance <> 0),
    'receivables_added', (select coalesce(sum(debit - credit), 0) from j where account_code = '1100'),
    'receivables_total', (select coalesce(sum(l.debit - l.credit), 0) from public.journal_lines l join public.journal_entries e on e.id = l.entry_id where account_code = '1100' and e.txn_date <= p_date),
    'expenses', (select coalesce(sum(debit - credit), 0) from j where account_code = '6000'),
    'purchases', (select coalesce(sum(debit - credit), 0) from j where account_code = '1200' and kind = 'purchase'),
    'consumption', (select coalesce(sum(debit - credit), 0) from j where account_code = '5000'),
    'wastage', (select coalesce(sum(debit - credit), 0) from j where account_code = '5100'),
    'payroll_paid', (select coalesce(sum(debit - credit), 0) from j where account_code = '2100' and kind = 'salary_payment'),
    'advances_paid', (select coalesce(sum(debit - credit), 0) from j where account_code = '1300' and kind = 'advance'),
    'attendance', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.employee_attendance where attended_on = p_date group by 1) x),
    'opening_cash', (select coalesce(sum(l.debit - l.credit), 0) from public.journal_lines l join public.journal_entries e on e.id = l.entry_id where l.cash_account_id in (select id from till) and e.txn_date < p_date),
    'cash_in', (select coalesce(sum(debit - credit), 0) from j where cash_account_id in (select id from till) and kind <> 'cash_difference' and debit > 0),
    'cash_out', (select coalesce(sum(credit - debit), 0) from j where cash_account_id in (select id from till) and kind <> 'cash_difference' and credit > 0),
    'expected_cash', (select coalesce(sum(l.debit - l.credit), 0) from public.journal_lines l join public.journal_entries e on e.id = l.entry_id
      where l.cash_account_id in (select id from till) and e.txn_date <= p_date and not (e.txn_date = p_date and e.kind = 'cash_difference')))
$$;

create function public.day_summary(p_date date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin perform private.actor(); return private.day_summary(p_date); end $$;

create function public.close_day(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; v_date date := (p->>'date')::date; v_counted numeric := private.money(p->>'counted_cash', 'Counted cash', true);
  s jsonb; v_expected numeric; v_diff numeric; v_till uuid;
begin
  v_id := private.claim(p, 'close_day', v_actor);
  if v_id is not null then return v_id; end if;
  perform pg_advisory_xact_lock(4122026);
  perform private.check_date(v_date);
  s := private.day_summary(v_date); v_expected := (s->>'expected_cash')::numeric; v_diff := v_counted - v_expected;
  if p ? 'expected_cash' and (p->>'expected_cash')::numeric <> v_expected then
    perform private.fail('New entries came in while you were counting. Expected cash is now ₹' || v_expected || '. Check and close again.');
  end if;
  if v_diff <> 0 and length(trim(coalesce(p->>'explanation', ''))) < 3 then perform private.fail('Explain the cash difference of ₹' || v_diff); end if;
  select id into v_till from public.cash_accounts where kind = 'cash';
  v_id := gen_random_uuid();
  perform private.post(v_date, 'cash_difference', 'Cash count ' || case when v_diff > 0 then 'over' else 'short' end, 'daily_closings', v_id,
    jsonb_build_array(jsonb_build_object('a', '1000', 'd', v_diff, 'cash', v_till), jsonb_build_object('a', '6900', 'c', v_diff)));
  insert into public.daily_closings (id, business_date, expected_cash, counted_cash, explanation, summary, closed_by)
  values (v_id, v_date, v_expected, v_counted, nullif(trim(p->>'explanation'), ''), s, v_actor);
  return private.settle(p, v_id);
end $$;

create function public.reopen_day(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; c public.daily_closings; v_reason text;
begin
  v_id := private.claim(p, 'reopen_day', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  perform pg_advisory_xact_lock(4122026);
  select * into c from public.daily_closings where id = (p->>'closing_id')::uuid for update;
  if c.id is null or c.status <> 'closed' then perform private.fail('This day is already open'); end if;
  update public.daily_closings set status = 'reopened', reopened_at = now(), reopened_by = v_actor, reopen_reason = v_reason where id = c.id;
  perform private.reverse_source('daily_closings', c.id, c.business_date);
  return private.settle(p, c.id);
end $$;

-- ---------------------------------------------------------------- dashboard
create function public.dashboard(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t date := private.today(); k date := private.commencement();
begin
  perform private.actor();
  return jsonb_build_object(
    'today', t, 'commencement', k,
    'day', private.day_summary(t),
    'day_pnl', private.pnl(t, t),
    'month', private.pnl(date_trunc('month', t)::date, t),
    'lifetime', private.pnl(k, t),
    'period', private.pnl(p_from, p_to),
    'period_orders', (select coalesce(sum(sign), 0) from public.sale_facts where fact_date between p_from and p_to),
    'receivables', private.balance('1100'), 'payables', -private.balance('2000'), 'bills', -private.balance('2300'),
    'salaries_due', -private.balance('2100'), 'inventory_value', private.balance('1200'),
    'cash', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'kind', kind, 'balance', balance) order by sort), '[]') from public.cash_accounts where is_active or balance <> 0),
    'low_stock', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'usable', usable, 'unit', stock_unit, 'threshold', low_stock_threshold) order by usable / low_stock_threshold), '[]') from public.item_overview where is_low),
    'expiring', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'item_id', item_id, 'name', item_name, 'batch_no', batch_no, 'quantity', quantity_remaining, 'unit', stock_unit, 'days_left', days_left, 'freshness', freshness) order by expiry_date, item_name), '[]')
      from public.batch_overview where quantity_remaining > 0 and days_left <= 3),
    'bouquets_today', (select coalesce(sum(f.sign * si.quantity), 0) from public.sale_facts f join public.sale_items si on si.sale_id = f.sale_id where f.fact_date = t and si.kind <> 'service'),
    'staff', (select count(*) from public.employees where is_active and joined_on <= t and (left_on is null or left_on >= t)),
    'partners', (select jsonb_agg(to_jsonb(p) order by slot) from public.partner_overview p),
    'daily_revenue', (select coalesce(jsonb_agg(jsonb_build_object('date', d::date, 'revenue', coalesce(r.v, 0)) order by d), '[]')
      from generate_series(p_from, p_to, interval '1 day') d left join (
        select e.txn_date, sum(l.credit - l.debit) v from public.journal_lines l join public.journal_entries e on e.id = l.entry_id
        where l.account_code = '4000' and e.txn_date between p_from and p_to group by 1) r on r.txn_date = d::date),
    'due', (select coalesce(jsonb_agg(to_jsonb(d) order by due_on), '[]') from public.recurring_due d),
    'unclosed_yesterday', (t - 1 >= k and not exists (select 1 from public.daily_closings where business_date = t - 1 and status = 'closed')
      and exists (select 1 from public.journal_entries where txn_date = t - 1)));
end $$;

create function public.setup_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.actor();
  return jsonb_build_object(
    'business', (select phone is not null or address is not null from public.business_settings),
    'partners', (select bool_and(phone is not null) from public.partners),
    'capital', (select count(*) = 2 from public.partner_transactions where kind = 'initial_capital' and status = 'active'),
    'recurring', exists (select 1 from public.recurring_expenses where is_active),
    'categories', exists (select 1 from public.inventory_items),
    'stock', exists (select 1 from public.purchases where status = 'active'),
    'bouquets', exists (select 1 from public.bouquet_products),
    'recipes', exists (select 1 from public.bouquet_recipes where is_current),
    'suppliers', exists (select 1 from public.suppliers),
    'employees', exists (select 1 from public.employees),
    'skipped', (select to_jsonb(skipped_setup_steps) from public.business_settings));
end $$;

-- ---------------------------------------------------------------- reports
create function public.report(p_name text, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb; f date := greatest(p_from, private.commencement());
begin
  perform private.actor();
  if p_to < p_from then perform private.fail('The end date is before the start date'); end if;
  case p_name
  when 'sales_daily', 'sales_weekly', 'sales_monthly' then
    select jsonb_agg(to_jsonb(x) order by period) into v from (
      select date_trunc(case p_name when 'sales_daily' then 'day' when 'sales_weekly' then 'week' else 'month' end, x.fact_date)::date period,
        sum(x.sign) orders, sum(x.sign * s.subtotal) gross_sales, sum(x.sign * s.discount) discounts, sum(x.sign * s.total) revenue, sum(x.sign * s.cost) cogs, sum(x.sign * (s.total - s.cost)) gross_profit
      from public.sale_facts x join public.sales s on s.id = x.sale_id where x.fact_date between f and p_to group by 1) x;
  when 'sales_product' then
    select jsonb_agg(to_jsonb(x) order by revenue desc) into v from (
      select i.product_name product, coalesce(i.size_name, '') size, sum(x.sign * i.quantity) quantity, sum(x.sign * i.net_total) revenue, sum(x.sign * i.cost) cogs,
        sum(x.sign * (i.net_total - i.cost)) gross_profit, round(100 * sum(x.sign * (i.net_total - i.cost)) / nullif(sum(x.sign * i.net_total), 0), 1) margin
      from public.sale_facts x join public.sale_items i on i.sale_id = x.sale_id where x.fact_date between f and p_to group by 1, 2 having sum(x.sign * i.quantity) <> 0) x;
  when 'sales_payment' then
    select jsonb_agg(to_jsonb(x) order by amount desc) into v from (
      select a.name account, a.kind method, count(*) filter (where not m.is_reversal) payments, sum(m.amount) filter (where m.amount > 0) received, -coalesce(sum(m.amount) filter (where m.amount < 0), 0) refunded, sum(m.amount) amount
      from public.cash_movements m join public.cash_accounts a on a.id = m.cash_account_id where m.kind = 'sale_payment' and m.txn_date between f and p_to group by a.id) x;
  when 'sales_customer' then
    select jsonb_agg(to_jsonb(x) order by revenue desc) into v from (
      select coalesce(c.full_name, 'Walk-in') customer, c.phone, sum(x.sign) orders, sum(x.sign * s.total) revenue, sum(case when x.sign = 1 and s.status = 'active' then s.total - s.amount_paid else 0 end) owed
      from public.sale_facts x join public.sales s on s.id = x.sale_id left join public.customers c on c.id = s.customer_id where x.fact_date between f and p_to group by c.id having sum(x.sign) <> 0) x;
  when 'stock_current' then
    select jsonb_agg(to_jsonb(x) order by category, item) into v from (
      select category_name category, name item, on_hand quantity, stock_unit unit, usable, expired_quantity expired, avg_cost, stock_value value, last_purchase_date, supplier_name supplier
      from public.item_overview where is_active or on_hand > 0) x;
  when 'stock_purchases' then
    select jsonb_agg(to_jsonb(x) order by date, purchase) into v from (
      select p.purchase_date date, p.purchase_no purchase, coalesce(s.name, '') supplier, i.name item, pi.quantity, pi.unit_name unit, pi.unit_price, pi.line_total value, p.payment_status, p.entered_at
      from public.purchase_items pi join public.purchases p on p.id = pi.purchase_id join public.inventory_items i on i.id = pi.item_id left join public.suppliers s on s.id = p.supplier_id
      where p.status = 'active' and p.purchase_date between f and p_to) x;
  when 'stock_consumption' then
    select jsonb_agg(to_jsonb(x) order by value desc) into v from (
      select i.name item, i.stock_unit unit, -sum(m.quantity) quantity, -sum(m.value) value from public.inventory_movements m join public.inventory_items i on i.id = m.item_id
      where m.kind = 'sale' and m.txn_date between f and p_to group by i.id having sum(m.quantity) <> 0) x;
  when 'stock_movements' then
    select jsonb_agg(to_jsonb(x) - 'id' order by id) into v from (
      select m.id, m.txn_date date, i.name item, b.batch_no batch, m.kind || case when m.is_reversal then ' (reversed)' else '' end movement, m.quantity, i.stock_unit unit, m.value, p.full_name entered_by, m.entered_at
      from public.inventory_movements m join public.inventory_items i on i.id = m.item_id join public.inventory_batches b on b.id = m.batch_id join public.partners p on p.id = m.entered_by
      where m.txn_date between f and p_to) x;
  when 'stock_expiry' then
    select jsonb_agg(to_jsonb(x) order by expiry_date, item) into v from (
      select item_name item, batch_no batch, received_on, expiry_date, days_left, freshness, quantity_remaining quantity, stock_unit unit, round(quantity_remaining * unit_cost, 2) batch_cost
      from public.batch_overview where quantity_remaining > 0 and expiry_date is not null) x;
  when 'stock_wastage' then
    select jsonb_agg(to_jsonb(x) order by date) into v from (
      select w.wasted_on date, i.name item, b.batch_no batch, w.quantity, i.stock_unit unit, w.reason, w.value, coalesce(e.full_name, p.full_name) recorded_by, w.notes
      from public.wastage_records w join public.inventory_items i on i.id = w.item_id join public.inventory_batches b on b.id = w.batch_id
      join public.partners p on p.id = w.entered_by left join public.employees e on e.id = w.employee_id where w.status = 'active' and w.wasted_on between f and p_to) x;
  when 'fin_expenses' then
    select jsonb_agg(to_jsonb(x) order by category) into v from (
      select c.name category, sum(l.debit - l.credit) amount from public.journal_lines l join public.journal_entries e on e.id = l.entry_id join public.expense_categories c on c.id = l.expense_category_id
        where l.account_code = '6000' and e.txn_date between f and p_to group by c.id having sum(l.debit - l.credit) <> 0
      union all select 'Salaries', sum(l.debit - l.credit) from public.journal_lines l join public.journal_entries e on e.id = l.entry_id where l.account_code = '6100' and e.txn_date between f and p_to having sum(l.debit - l.credit) <> 0) x;
  when 'fin_cashflow' then
    select jsonb_agg(to_jsonb(x) order by amount desc) into v from (
      select m.kind activity, a.name account, coalesce(sum(m.amount) filter (where m.amount > 0), 0) money_in, -coalesce(sum(m.amount) filter (where m.amount < 0), 0) money_out, sum(m.amount) amount
      from public.cash_movements m join public.cash_accounts a on a.id = m.cash_account_id where m.txn_date between f and p_to group by m.kind, a.id) x;
  when 'fin_receivables' then
    select jsonb_agg(to_jsonb(x) order by date) into v from (
      select s.sale_date date, s.sale_no sale, c.full_name customer, c.phone, s.total, s.amount_paid paid, s.total - s.amount_paid owed, private.today() - s.sale_date days
      from public.sales s left join public.customers c on c.id = s.customer_id where s.status = 'active' and s.amount_paid < s.total) x;
  when 'fin_payables' then
    select jsonb_agg(to_jsonb(x) order by date) into v from (
      select p.purchase_date date, p.purchase_no reference, s.name payee, p.total, p.amount_paid paid, p.total - p.amount_paid owed, private.today() - p.purchase_date days
        from public.purchases p left join public.suppliers s on s.id = p.supplier_id where p.status = 'active' and p.amount_paid < p.total
      union all select expense_date, expense_no, description, amount, 0, amount, private.today() - expense_date from public.expenses where status = 'active' and payment_status = 'unpaid') x;
  when 'emp_attendance' then
    select jsonb_agg(to_jsonb(x) order by employee) into v from (
      select e.full_name employee, e.role, count(*) filter (where a.status = 'present') present, count(*) filter (where a.status = 'half_day') half_day, count(*) filter (where a.status = 'absent') absent,
        count(*) filter (where a.status = 'paid_leave') paid_leave, count(*) filter (where a.status = 'unpaid_leave') unpaid_leave, coalesce(sum(a.hours), 0) hours, coalesce(sum(a.shifts), 0) shifts
      from public.employee_attendance a join public.employees e on e.id = a.employee_id where a.attended_on between f and p_to group by e.id) x;
  when 'emp_payroll' then
    select jsonb_agg(to_jsonb(x) order by month, employee) into v from (
      select pp.month, e.full_name employee, r.base_amount base, r.bonus, r.deduction, r.adjustment, r.gross, r.advance_recovered, r.net_payable, r.amount_paid paid, r.net_payable - r.amount_paid owed
      from public.payroll_records r join public.payroll_periods pp on pp.id = r.period_id join public.employees e on e.id = r.employee_id
      where r.status = 'active' and pp.month between date_trunc('month', p_from) and p_to) x;
  when 'emp_outstanding' then
    select jsonb_agg(to_jsonb(x) order by employee) into v from (
      select e.id employee_id, e.full_name employee, -private.balance('2100', null, e.id) salary_owed, private.balance('1300', null, e.id) advance_to_recover from public.employees e) x
      where salary_owed <> 0 or advance_to_recover <> 0;
  when 'partner_ledger' then
    select jsonb_agg(to_jsonb(x) - 'n' order by date, n) into v from (
      select e.entry_no n, e.txn_date date, p.full_name partner, a.name account, e.description, l.credit - l.debit amount, e.entered_at
      from public.journal_lines l join public.journal_entries e on e.id = l.entry_id join public.partners p on p.id = l.partner_id join public.ledger_accounts a on a.code = l.account_code
      where e.txn_date between f and p_to) x;
  when 'fin_pnl' then v := private.pnl(f, p_to);
  when 'journal' then
    select jsonb_agg(to_jsonb(x) order by entry, line) into v from (
      select e.entry_no entry, l.id line, e.txn_date date, e.description, a.code, a.name account, l.debit, l.credit, p.full_name entered_by, e.entered_at
      from public.journal_lines l join public.journal_entries e on e.id = l.entry_id join public.ledger_accounts a on a.code = l.account_code join public.partners p on p.id = e.entered_by
      where e.txn_date between f and p_to) x;
  else perform private.fail('Unknown report');
  end case;
  return coalesce(v, '[]');
end $$;

-- Proves the books agree with every sub-ledger. Shown in Settings; used by the test suite.
create function public.integrity_check() returns table (check_name text, ledger numeric, records numeric, ok boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.actor();
  return query select c.n, c.a, c.b, c.a = c.b from (
    select 'Debits equal credits' n, coalesce(sum(debit), 0) a, coalesce(sum(credit), 0) b from public.journal_lines
    union all select 'Stock value', private.balance('1200'), coalesce((select sum(stock_value) from public.inventory_items), 0)
    union all select 'Stock value from movements', private.balance('1200'), coalesce((select sum(value) from public.inventory_movements), 0)
    union all select 'Stock quantity by batch', coalesce((select sum(on_hand) from public.inventory_items), 0), coalesce((select sum(quantity_remaining) from public.inventory_batches), 0)
    union all select 'Customer balances', private.balance('1100'), coalesce((select sum(total - amount_paid) from public.sales where status = 'active'), 0)
    union all select 'Supplier balances', -private.balance('2000'), coalesce((select sum(total - amount_paid) from public.purchases where status = 'active'), 0)
    union all select 'Unpaid bills', -private.balance('2300'), coalesce((select sum(amount) from public.expenses where status = 'active' and payment_status = 'unpaid'), 0)
    union all select 'Salaries owed', -private.balance('2100'), coalesce((select sum(net_payable - amount_paid) from public.payroll_records where status = 'active'), 0)
    union all select 'Cash and bank', private.balance('1000'), coalesce((select sum(balance) from public.cash_accounts), 0)
    union all select 'Revenue', -private.balance('4000'), coalesce((select sum(total) from public.sales where status = 'active'), 0)
    union all select 'Cost of goods sold', private.balance('5000'), coalesce((select sum(cost) from public.sales where status = 'active'), 0)
    union all select 'Wastage', private.balance('5100'), coalesce((select sum(value) from public.wastage_records where status = 'active'), 0)
  ) c;
end $$;
