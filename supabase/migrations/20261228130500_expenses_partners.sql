-- Operating expenses, recurring bills, partner money, transfers between accounts.

create table public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.expense_categories(id),
  description text not null check (length(trim(description)) > 0),
  amount numeric(14,2) not null check (amount > 0),
  starts_on date not null,
  ends_on date check (ends_on is null or ends_on >= starts_on),
  due_day smallint not null default 1 check (due_day between 1 and 28),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recurring_expenses_category_idx on public.recurring_expenses (category_id);

create sequence public.expense_no_seq start 1001;
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_no text not null unique default 'EX-' || nextval('public.expense_no_seq'),
  expense_date date not null,
  category_id uuid not null references public.expense_categories(id),
  description text not null check (length(trim(description)) > 0),
  amount numeric(14,2) not null check (amount > 0),
  payment_status text not null check (payment_status in ('paid', 'unpaid')),
  paid_on date,
  cash_account_id uuid references public.cash_accounts(id),
  partner_id uuid references public.partners(id),
  receipt_path text,
  recurring_id uuid references public.recurring_expenses(id),
  recurring_month date check (recurring_month = date_trunc('month', recurring_month)),
  status text not null default 'active' check (status in ('active', 'cancelled')),
  cancelled_on date, cancel_reason text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  updated_at timestamptz not null default now(),
  check ((recurring_id is null) = (recurring_month is null)),
  check (payment_status = 'unpaid' or (paid_on is not null and (cash_account_id is null) <> (partner_id is null)))
);
-- The same month's rent cannot be recorded twice.
create unique index expenses_recurring_once on public.expenses (recurring_id, recurring_month) where status = 'active';
create index expenses_date_idx on public.expenses (expense_date desc);
create index expenses_category_idx on public.expenses (category_id);
create index expenses_cash_idx on public.expenses (cash_account_id);
create index expenses_partner_idx on public.expenses (partner_id);
create index expenses_by_idx on public.expenses (entered_by);

create function private.settle_expense(p_id uuid, p jsonb, p_date date) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.expenses;
begin
  select * into e from public.expenses where id = p_id for update;
  if e.id is null or e.status <> 'active' or e.payment_status <> 'unpaid' then perform private.fail('This bill is not waiting for payment'); end if;
  if p_date < e.expense_date then perform private.fail('The payment cannot be dated before the expense'); end if;
  perform private.post(p_date, 'expense_payment', 'Paid ' || e.expense_no || ' ' || e.description, 'expenses', p_id,
    jsonb_build_array(jsonb_build_object('a', '2300', 'd', e.amount), private.paid_from(p, e.amount)));
  update public.expenses set payment_status = 'paid', paid_on = p_date,
    cash_account_id = nullif(p->>'cash_account_id', '')::uuid, partner_id = nullif(p->>'partner_id', '')::uuid where id = p_id;
end $$;

create function public.create_expense(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; v_amount numeric := private.money(p->>'amount', 'Amount'); v_date date := (p->>'expense_date')::date;
  c public.expense_categories; v_no text; v_month date := nullif(p->>'recurring_month', '')::date;
begin
  v_id := private.claim(p, 'create_expense', v_actor);
  if v_id is not null then return v_id; end if;
  perform private.check_date(v_date);
  select * into c from public.expense_categories where id = nullif(p->>'category_id', '')::uuid;
  if c.id is null then perform private.fail('Choose a category'); end if;
  if c.is_payroll then perform private.fail('Salaries are recorded from Payroll so they are never counted twice'); end if;
  if length(trim(coalesce(p->>'description', ''))) = 0 then perform private.fail('Add a short description'); end if;
  if v_month is not null and exists (select 1 from public.expenses where recurring_id = (p->>'recurring_id')::uuid and recurring_month = v_month and status = 'active') then
    perform private.fail('This bill is already recorded for ' || to_char(v_month, 'FMMonth YYYY'));
  end if;
  insert into public.expenses (expense_date, category_id, description, amount, payment_status, receipt_path, recurring_id, recurring_month, entered_by)
  values (v_date, c.id, trim(p->>'description'), v_amount, 'unpaid', nullif(p->>'receipt_path', ''), nullif(p->>'recurring_id', '')::uuid, v_month, v_actor)
  returning id, expense_no into v_id, v_no;
  -- cost is recognised once here; who paid is a separate entry below
  perform private.post(v_date, 'expense', c.name || ': ' || trim(p->>'description'), 'expenses', v_id, jsonb_build_array(
    jsonb_build_object('a', '6000', 'd', v_amount, 'category', c.id), jsonb_build_object('a', '2300', 'c', v_amount)));
  if not coalesce((p->>'is_unpaid')::boolean, false) then perform private.settle_expense(v_id, p, v_date); end if;
  return private.settle(p, v_id);
end $$;

create function public.pay_expense(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid;
begin
  v_id := private.claim(p, 'pay_expense', v_actor);
  if v_id is not null then return v_id; end if;
  v_id := (p->>'expense_id')::uuid;
  perform private.settle_expense(v_id, p, (p->>'paid_on')::date);
  return private.settle(p, v_id);
end $$;

create function public.cancel_expense(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; e public.expenses; v_reason text; v_date date := (p->>'date')::date;
begin
  v_id := private.claim(p, 'cancel_expense', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  select * into e from public.expenses where id = (p->>'expense_id')::uuid for update;
  if e.id is null or e.status <> 'active' then perform private.fail('This expense is already cancelled'); end if;
  perform private.reverse_source('expenses', e.id, v_date);
  update public.expenses set status = 'cancelled', cancelled_on = v_date, cancel_reason = v_reason where id = e.id;
  return private.settle(p, e.id);
end $$;

create function public.update_expense_details(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p->>'expense_id')::uuid;
begin
  perform private.actor();
  if length(trim(coalesce(p->>'description', ''))) = 0 then perform private.fail('Add a short description'); end if;
  update public.expenses set description = trim(p->>'description'), receipt_path = coalesce(nullif(p->>'receipt_path', ''), receipt_path)
    where id = v_id and status = 'active';
  if not found then perform private.fail('This expense can no longer be changed'); end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------- partners
create table public.profit_allocations (
  id uuid primary key default gen_random_uuid(),
  period_start date not null, period_end date not null,
  net_profit numeric(14,2) not null check (net_profit <> 0),
  allocated_on date not null,
  status text not null default 'active' check (status in ('active', 'reversed')),
  reversed_on date, reversal_reason text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  check (period_end >= period_start)
);
create index profit_allocations_by_idx on public.profit_allocations (entered_by);
create extension if not exists btree_gist with schema extensions;
-- No day's profit can be allocated twice.
alter table public.profit_allocations add constraint profit_allocations_no_overlap
  exclude using gist (daterange(period_start, period_end, '[]') with &&) where (status = 'active');

create table public.partner_transactions (
  id uuid primary key default gen_random_uuid(),
  txn_date date not null,
  partner_id uuid not null references public.partners(id),
  kind text not null check (kind in ('initial_capital', 'additional_capital', 'withdrawal', 'reimbursement', 'profit_allocation', 'profit_distribution')),
  amount numeric(14,2) not null check (amount <> 0 and (amount > 0 or kind = 'profit_allocation')),
  cash_account_id uuid references public.cash_accounts(id),
  allocation_id uuid references public.profit_allocations(id),
  notes text,
  status text not null default 'active' check (status in ('active', 'reversed')),
  reversed_on date, reversal_reason text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  check ((kind = 'profit_allocation') = (allocation_id is not null)),
  check ((kind = 'profit_allocation') = (cash_account_id is null))
);
create unique index partner_transactions_initial_once on public.partner_transactions (partner_id) where kind = 'initial_capital' and status = 'active';
create index partner_transactions_partner_idx on public.partner_transactions (partner_id, txn_date);
create index partner_transactions_allocation_idx on public.partner_transactions (allocation_id);
create index partner_transactions_cash_idx on public.partner_transactions (cash_account_id);
create index partner_transactions_by_idx on public.partner_transactions (entered_by);

create view public.partner_contributions with (security_invoker = true) as
  select id, txn_date, partner_id, kind, amount, cash_account_id, notes, entered_at, entered_by
  from public.partner_transactions where kind in ('initial_capital', 'additional_capital') and status = 'active';

create function public.record_partner_transaction(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.actor(); v_id uuid; v_kind text := p->>'kind'; v_partner uuid := nullif(p->>'partner_id', '')::uuid; v_name text;
  v_amount numeric := private.money(p->>'amount', 'Amount'); v_date date := (p->>'date')::date; v_cash uuid := nullif(p->>'cash_account_id', '')::uuid;
  v_limit numeric; v_account text; v_in boolean;
begin
  v_id := private.claim(p, 'record_partner_transaction', v_actor);
  if v_id is not null then return v_id; end if;
  select full_name into v_name from public.partners where id = v_partner for update;
  if v_name is null then perform private.fail('Choose a partner'); end if;
  if v_cash is null then perform private.fail('Choose which account the money moved through'); end if;
  case v_kind
    when 'initial_capital' then v_account := '3000'; v_in := true;
      if exists (select 1 from public.partner_transactions where partner_id = v_partner and kind = v_kind and status = 'active') then
        perform private.fail(v_name || '''s initial capital is already recorded. Use an additional contribution.');
      end if;
    when 'additional_capital' then v_account := '3000'; v_in := true;
    when 'withdrawal' then v_account := '3100'; v_in := false;
      v_limit := -private.balance('3000', v_partner) - private.balance('3100', v_partner);
      if v_amount > v_limit then perform private.fail(v_name || ' has ₹' || v_limit || ' of capital left to withdraw. To pay out profit, allocate it and record a distribution.'); end if;
    when 'reimbursement' then v_account := '2200'; v_in := false;
      v_limit := -private.balance('2200', v_partner);
      if v_amount > v_limit then perform private.fail(v_name || ' is only owed ₹' || v_limit); end if;
    when 'profit_distribution' then v_account := '3200'; v_in := false;
      v_limit := -private.balance('3200', v_partner);
      if v_amount > v_limit then perform private.fail(v_name || ' has ₹' || v_limit || ' of allocated profit to pay out. Allocate profit first.'); end if;
    else perform private.fail('Choose what kind of entry this is');
  end case;
  insert into public.partner_transactions (txn_date, partner_id, kind, amount, cash_account_id, notes, entered_by)
  values (v_date, v_partner, v_kind, v_amount, v_cash, nullif(trim(p->>'notes'), ''), v_actor) returning id into v_id;
  perform private.post(v_date, v_kind, initcap(replace(v_kind, '_', ' ')) || ': ' || v_name, 'partner_transactions', v_id,
    case when v_in then jsonb_build_array(jsonb_build_object('a', '1000', 'd', v_amount, 'cash', v_cash), jsonb_build_object('a', v_account, 'c', v_amount, 'partner', v_partner))
    else jsonb_build_array(jsonb_build_object('a', v_account, 'd', v_amount, 'partner', v_partner), jsonb_build_object('a', '1000', 'c', v_amount, 'cash', v_cash)) end);
  return private.settle(p, v_id);
end $$;

create function public.reverse_partner_transaction(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; t public.partner_transactions; v_reason text; v_date date := (p->>'date')::date;
begin
  v_id := private.claim(p, 'reverse_partner_transaction', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  select * into t from public.partner_transactions where id = (p->>'transaction_id')::uuid for update;
  if t.id is null or t.status <> 'active' then perform private.fail('This entry is already reversed'); end if;
  if t.kind = 'profit_allocation' then perform private.fail('Reverse the whole profit allocation instead'); end if;
  perform private.reverse_source('partner_transactions', t.id, v_date);
  if private.balance('3000', t.partner_id) + private.balance('3100', t.partner_id) > 0 then
    perform private.fail('The partner has already withdrawn against this capital');
  end if;
  update public.partner_transactions set status = 'reversed', reversed_on = v_date, reversal_reason = v_reason where id = t.id;
  return private.settle(p, t.id);
end $$;

-- Net operating profit for a period, straight from the ledger.
create function private.net_profit(p_from date, p_to date) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(l.credit - l.debit), 0) from public.journal_lines l
  join public.journal_entries e on e.id = l.entry_id join public.ledger_accounts a on a.code = l.account_code
  where a.kind in ('income', 'expense') and e.txn_date between p_from and p_to
$$;

create function public.allocate_profit(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; v_from date := (p->>'from')::date; v_to date := (p->>'to')::date; v_net numeric; v_first numeric; v_share numeric;
  t record; v_txn uuid;
begin
  v_id := private.claim(p, 'allocate_profit', v_actor);
  if v_id is not null then return v_id; end if;
  if v_from is null or v_to is null or v_to < v_from then perform private.fail('Choose the period to allocate'); end if;
  if v_from < private.commencement() then v_from := private.commencement(); end if;
  if v_to > private.today() then perform private.fail('Profit can only be allocated for days that have happened'); end if;
  if exists (select 1 from public.profit_allocations where status = 'active' and daterange(period_start, period_end, '[]') && daterange(v_from, v_to, '[]')) then
    perform private.fail('Some of these days have already been allocated');
  end if;
  v_net := private.net_profit(v_from, v_to);
  if v_net = 0 then perform private.fail('There is no profit or loss in this period'); end if;
  if p ? 'expected_profit' and (p->>'expected_profit')::numeric <> v_net then
    perform private.fail('The profit changed to ₹' || v_net || ' while you were looking. Check it and try again.');
  end if;
  insert into public.profit_allocations (period_start, period_end, net_profit, allocated_on, entered_by)
  values (v_from, v_to, v_net, private.today(), v_actor) returning id into v_id;
  select round(v_net * ownership_pct / 100, 2) into v_first from public.partners where slot = 1;
  for t in select * from public.partners order by slot loop
    v_share := case when t.slot = 1 then v_first else v_net - v_first end;
    continue when v_share = 0;
    insert into public.partner_transactions (txn_date, partner_id, kind, amount, allocation_id, entered_by)
    values (private.today(), t.id, 'profit_allocation', v_share, v_id, v_actor) returning id into v_txn;
    perform private.post(private.today(), 'profit_allocation', 'Profit share: ' || t.full_name, 'profit_allocations', v_id,
      jsonb_build_array(jsonb_build_object('a', '3300', 'd', v_share), jsonb_build_object('a', '3200', 'c', v_share, 'partner', t.id)));
  end loop;
  return private.settle(p, v_id);
end $$;

create function public.reverse_allocation(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; a public.profit_allocations; v_reason text;
begin
  v_id := private.claim(p, 'reverse_allocation', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  select * into a from public.profit_allocations where id = (p->>'allocation_id')::uuid for update;
  if a.id is null or a.status <> 'active' then perform private.fail('This allocation is already reversed'); end if;
  perform private.reverse_source('profit_allocations', a.id, private.today());
  if a.net_profit > 0 and exists (select 1 from public.partners where private.balance('3200', id) > 0) then
    perform private.fail('Some of this profit has already been paid out. Reverse the distribution first.');
  end if;
  update public.partner_transactions set status = 'reversed', reversed_on = private.today(), reversal_reason = v_reason where allocation_id = a.id;
  update public.profit_allocations set status = 'reversed', reversed_on = private.today(), reversal_reason = v_reason where id = a.id;
  return private.settle(p, a.id);
end $$;

create function public.transfer_cash(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; v_amount numeric := private.money(p->>'amount', 'Amount');
  v_from uuid := nullif(p->>'from_account_id', '')::uuid; v_to uuid := nullif(p->>'to_account_id', '')::uuid; v_date date := (p->>'date')::date;
begin
  v_id := private.claim(p, 'transfer_cash', v_actor);
  if v_id is not null then return v_id; end if;
  if v_from is null or v_to is null or v_from = v_to then perform private.fail('Choose two different accounts'); end if;
  insert into public.cash_transfers (transfer_date, from_account_id, to_account_id, amount, notes, entered_by)
  values (v_date, v_from, v_to, v_amount, nullif(trim(p->>'notes'), ''), v_actor) returning id into v_id;
  perform private.post(v_date, 'transfer', 'Moved between accounts', 'cash_transfers', v_id, jsonb_build_array(
    jsonb_build_object('a', '1000', 'd', v_amount, 'cash', v_to), jsonb_build_object('a', '1000', 'c', v_amount, 'cash', v_from)));
  return private.settle(p, v_id);
end $$;

create function public.change_commencement_date(p jsonb) returns date
language plpgsql security definer set search_path = '' as $$
declare v_new date := (p->>'date')::date; v_first date;
begin
  perform private.actor(); perform private.reason(p->>'reason');
  perform pg_advisory_xact_lock(4122026);
  if v_new is null or v_new > private.today() then perform private.fail('The opening date cannot be in the future'); end if;
  select min(d) into v_first from (
    select min(txn_date) d from public.journal_entries union all select min(sale_date) from public.sales
    union all select min(purchase_date) from public.purchases union all select min(attended_on) from public.employee_attendance
    union all select min(business_date) from public.daily_closings) x;
  if v_first < v_new then perform private.fail('There are already entries from ' || to_char(v_first, 'FMDD Mon YYYY') || ', so the opening date cannot be later than that'); end if;
  update public.business_settings set commencement_date = v_new where id;
  return v_new;
end $$;
