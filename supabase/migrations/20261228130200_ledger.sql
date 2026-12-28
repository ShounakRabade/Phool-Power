-- Double-entry ledger. Every rupee figure in the app is a sum over journal_lines.

create table public.cash_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 60),
  kind text not null check (kind in ('cash', 'upi', 'bank', 'other')),
  balance numeric(14,2) not null default 0,
  is_active boolean not null default true,
  sort smallint not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One till, so the daily count always has exactly one book balance to match.
create unique index cash_accounts_one_till on public.cash_accounts (kind) where kind = 'cash';
comment on column public.cash_accounts.balance is 'Maintained by private.post() from journal_lines; never written directly.';

create table public.ledger_accounts (
  code text primary key,
  name text not null,
  kind text not null check (kind in ('asset', 'liability', 'equity', 'income', 'expense')),
  created_at timestamptz not null default now()
);
insert into public.ledger_accounts (code, name, kind) values
  ('1000', 'Cash and bank', 'asset'),
  ('1100', 'Customer receivables', 'asset'),
  ('1200', 'Inventory', 'asset'),
  ('1300', 'Employee advances', 'asset'),
  ('2000', 'Supplier payables', 'liability'),
  ('2100', 'Salaries payable', 'liability'),
  ('2200', 'Partner reimbursements due', 'liability'),
  ('2300', 'Unpaid bills', 'liability'),
  ('3000', 'Partner capital', 'equity'),
  ('3100', 'Partner withdrawals', 'equity'),
  ('3200', 'Allocated profit owed to partners', 'equity'),
  ('3300', 'Profit appropriation', 'equity'),
  ('4000', 'Sales revenue', 'income'),
  ('5000', 'Cost of goods sold', 'expense'),
  ('5100', 'Wastage', 'expense'),
  ('5200', 'Stock count differences', 'expense'),
  ('6000', 'Operating expenses', 'expense'),
  ('6100', 'Salaries', 'expense'),
  ('6900', 'Cash over or short', 'expense');

create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_payroll boolean not null default false,
  is_active boolean not null default true,
  sort smallint not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column public.expense_categories.is_payroll is 'Salary cost comes only from payroll, so manual expenses cannot use this category.';

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  phone text,
  role text not null,
  joined_on date not null,
  left_on date check (left_on is null or left_on >= joined_on),
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  entry_no bigint generated always as identity unique,
  txn_date date not null,
  kind text not null,
  description text not null,
  source_table text not null,
  source_id uuid not null,
  is_reversal boolean not null default false,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id)
);
create index journal_entries_date_idx on public.journal_entries (txn_date);
create index journal_entries_source_idx on public.journal_entries (source_table, source_id);
create index journal_entries_by_idx on public.journal_entries (entered_by);

create table public.journal_lines (
  id bigint generated always as identity primary key,
  entry_id uuid not null references public.journal_entries(id),
  account_code text not null references public.ledger_accounts(code),
  debit numeric(14,2) not null default 0 check (debit >= 0),
  credit numeric(14,2) not null default 0 check (credit >= 0),
  cash_account_id uuid references public.cash_accounts(id),
  partner_id uuid references public.partners(id),
  employee_id uuid references public.employees(id),
  expense_category_id uuid references public.expense_categories(id),
  check ((debit = 0) <> (credit = 0)),
  check ((account_code = '1000') = (cash_account_id is not null)),
  check ((account_code in ('2200', '3000', '3100', '3200')) = (partner_id is not null)),
  check ((account_code in ('1300', '2100')) <= (employee_id is not null)),
  check ((account_code = '6000') = (expense_category_id is not null))
);
create index journal_lines_entry_idx on public.journal_lines (entry_id);
create index journal_lines_account_idx on public.journal_lines (account_code);
create index journal_lines_cash_idx on public.journal_lines (cash_account_id) where cash_account_id is not null;
create index journal_lines_partner_idx on public.journal_lines (partner_id) where partner_id is not null;
create index journal_lines_employee_idx on public.journal_lines (employee_id) where employee_id is not null;
create index journal_lines_category_idx on public.journal_lines (expense_category_id) where expense_category_id is not null;

create trigger journal_entries_permanent before update or delete on public.journal_entries
  for each row execute function private.block_change();
create trigger journal_lines_permanent before update or delete on public.journal_lines
  for each row execute function private.block_change();

-- Safety nets that hold even if a future function forgets to check.
create function private.assert_balanced() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select sum(debit) - sum(credit) from public.journal_lines where entry_id = new.entry_id) <> 0 then
    raise exception 'Journal entry does not balance' using errcode = 'PP500';
  end if;
  return null;
end $$;
create constraint trigger journal_lines_balanced after insert on public.journal_lines
  deferrable initially deferred for each row execute function private.assert_balanced();

create function private.assert_cash() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a public.cash_accounts;
begin
  select * into a from public.cash_accounts where id = new.id;
  if a.balance < 0 then
    raise exception '% would go below zero', a.name using errcode = 'PP400';
  end if;
  return null;
end $$;
create constraint trigger cash_accounts_not_negative after insert or update of balance on public.cash_accounts
  deferrable initially deferred for each row execute function private.assert_cash();

-- ---------------------------------------------------------------- daily closing
create table public.daily_closings (
  id uuid primary key default gen_random_uuid(),
  business_date date not null,
  status text not null default 'closed' check (status in ('closed', 'reopened')),
  expected_cash numeric(14,2) not null,
  counted_cash numeric(14,2) not null check (counted_cash >= 0),
  difference numeric(14,2) generated always as (counted_cash - expected_cash) stored,
  explanation text,
  summary jsonb not null,
  closed_at timestamptz not null default now(),
  closed_by uuid not null references public.partners(id),
  reopened_at timestamptz,
  reopened_by uuid references public.partners(id),
  reopen_reason text,
  check (counted_cash = expected_cash or length(trim(coalesce(explanation, ''))) >= 3),
  check (status = 'closed' or (reopened_at is not null and reopened_by is not null and length(trim(reopen_reason)) >= 3))
);
create unique index daily_closings_one_open on public.daily_closings (business_date) where status = 'closed';
create index daily_closings_date_idx on public.daily_closings (business_date);
create index daily_closings_by_idx on public.daily_closings (closed_by);
create index daily_closings_reopened_by_idx on public.daily_closings (reopened_by);

-- Rejects dates before trading began, in the future, or on a closed day.
create function private.check_date(p_date date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- shared: many postings at once; close_day() takes it exclusively
  perform pg_advisory_xact_lock_shared(4122026);
  if p_date is null then perform private.fail('Choose a date'); end if;
  if p_date < private.commencement() then
    perform private.fail('Phool Power opened on ' || to_char(private.commencement(), 'FMDD Mon YYYY') || '. Nothing can be dated before that.');
  end if;
  if p_date > private.today() then perform private.fail('The date cannot be in the future'); end if;
  if exists (select 1 from public.daily_closings where business_date = p_date and status = 'closed') then
    perform private.fail(to_char(p_date, 'FMDD Mon YYYY') || ' is closed. Reopen it from Daily closing first.');
  end if;
end $$;

create function private.check_cash() returns void
language plpgsql security definer set search_path = '' as $$
declare a record;
begin
  for a in select name, balance from public.cash_accounts where balance < 0 loop
    perform private.fail(a.name || ' does not have enough money for this (short by ₹' || to_char(-a.balance, 'FM99,99,99,990.00')
      || '). Record the missing money in first, or choose another account.');
  end loop;
  for a in select p.full_name name from public.journal_lines l join public.partners p on p.id = l.partner_id
           where l.account_code = '2200' group by p.id having sum(l.credit - l.debit) < 0 loop
    perform private.fail(a.name || ' has already been reimbursed for this. Reverse the reimbursement first.');
  end loop;
end $$;

-- The only way anything enters the ledger.
-- p_lines: [{a: account, d: debit, c: credit, cash, partner, employee, category}]
create function private.post(
  p_date date, p_kind text, p_description text, p_table text, p_id uuid, p_lines jsonb,
  p_is_reversal boolean default false
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.actor(); v_entry uuid; l record; v_d numeric; v_c numeric; v_net numeric;
begin
  perform private.check_date(p_date);
  for l in select * from jsonb_to_recordset(p_lines)
      as x(a text, d numeric, c numeric, cash uuid, partner uuid, employee uuid, category uuid)
      order by cash nulls last  -- consistent lock order
  loop
    v_net := coalesce(l.d, 0) - coalesce(l.c, 0);
    continue when v_net = 0;
    v_d := greatest(v_net, 0); v_c := greatest(-v_net, 0);
    if v_entry is null then
      insert into public.journal_entries (txn_date, kind, description, source_table, source_id, is_reversal, entered_by)
      values (p_date, p_kind, p_description, p_table, p_id, p_is_reversal, v_actor) returning id into v_entry;
    end if;
    if l.a = '1000' and not exists (select 1 from public.cash_accounts where id = l.cash) then
      perform private.fail('Choose which account the money moved through');
    end if;
    insert into public.journal_lines (entry_id, account_code, debit, credit, cash_account_id, partner_id, employee_id, expense_category_id)
    values (v_entry, l.a, v_d, v_c, l.cash, l.partner, l.employee, l.category);
    if l.cash is not null then
      update public.cash_accounts set balance = balance + v_net where id = l.cash;
    end if;
  end loop;
  if v_entry is not null and (select sum(debit) <> sum(credit) from public.journal_lines where entry_id = v_entry) then
    raise exception 'Journal entry does not balance: % %', p_kind, p_lines using errcode = 'PP500';
  end if;
  if coalesce(current_setting('app.defer_cash', true), '') <> 'on' then perform private.check_cash(); end if;
  return v_entry;
end $$;

-- Mirrors every entry already posted for a record, so a cancellation always nets to exactly zero.
-- p_date null reverses each entry on its own original date (used when correcting a mistake).
-- p_cash_override sends refunds through a different account than the money originally came in by.
create function private.reverse_source(p_table text, p_id uuid, p_date date, p_cash_override uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare e record;
begin
  for e in select * from public.journal_entries
           where source_table = p_table and source_id = p_id and not is_reversal order by entry_no
  loop
    if p_date < e.txn_date then
      perform private.fail('The cancellation date cannot be before ' || to_char(e.txn_date, 'FMDD Mon YYYY'));
    end if;
    perform private.post(coalesce(p_date, e.txn_date), e.kind, 'Reversal: ' || e.description, p_table, p_id, (
      select jsonb_agg(jsonb_build_object('a', account_code, 'd', credit, 'c', debit,
        'cash', case when cash_account_id is not null then coalesce(p_cash_override, cash_account_id) end,
        'partner', partner_id, 'employee', employee_id, 'category', expense_category_id))
      from public.journal_lines where entry_id = e.id), true);
  end loop;
end $$;

create function private.balance(p_account text, p_partner uuid default null, p_employee uuid default null) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(debit - credit), 0) from public.journal_lines
  where account_code = p_account
    and (p_partner is null or partner_id = p_partner)
    and (p_employee is null or employee_id = p_employee)
$$;

-- Money that left either a business account or a partner's own pocket.
-- Returns the credit line; partner-paid amounts become a reimbursement owed to them.
create function private.paid_from(p jsonb, p_amount numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_cash uuid := nullif(p->>'cash_account_id', '')::uuid; v_partner uuid := nullif(p->>'partner_id', '')::uuid;
begin
  if (v_cash is null) = (v_partner is null) then
    perform private.fail('Choose who paid: a business account or a partner');
  end if;
  if v_cash is not null then return jsonb_build_object('a', '1000', 'c', p_amount, 'cash', v_cash); end if;
  return jsonb_build_object('a', '2200', 'c', p_amount, 'partner', v_partner);
end $$;

create table public.cash_transfers (
  id uuid primary key default gen_random_uuid(),
  transfer_date date not null,
  from_account_id uuid not null references public.cash_accounts(id),
  to_account_id uuid not null references public.cash_accounts(id),
  amount numeric(14,2) not null check (amount > 0),
  notes text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  check (from_account_id <> to_account_id)
);
create index cash_transfers_from_idx on public.cash_transfers (from_account_id);
create index cash_transfers_to_idx on public.cash_transfers (to_account_id);
create index cash_transfers_by_idx on public.cash_transfers (entered_by);
