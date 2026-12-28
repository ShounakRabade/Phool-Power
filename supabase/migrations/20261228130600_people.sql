-- Attendance, payroll, advances. Salary cost is recognised when payroll is confirmed, never when it is paid.

create table public.salary_structures (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id),
  basis text not null check (basis in ('monthly', 'daily', 'hourly', 'per_shift', 'custom')),
  rate numeric(14,2) not null check (rate >= 0),
  effective_from date not null,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid not null references public.partners(id),
  unique (employee_id, effective_from)
);
create index salary_structures_by_idx on public.salary_structures (created_by);

create table public.employee_attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id),
  attended_on date not null,
  status text not null check (status in ('present', 'absent', 'half_day', 'paid_leave', 'unpaid_leave')),
  hours numeric(5,2) check (hours between 0 and 24),
  shifts numeric(4,2) check (shifts between 0 and 4),
  notes text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  updated_at timestamptz not null default now(),
  unique (employee_id, attended_on)
);
create index employee_attendance_date_idx on public.employee_attendance (attended_on);
create index employee_attendance_by_idx on public.employee_attendance (entered_by);

create table public.payroll_periods (
  id uuid primary key default gen_random_uuid(),
  month date not null unique check (month = date_trunc('month', month)),
  created_at timestamptz not null default now()
);

create table public.payroll_records (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.payroll_periods(id),
  employee_id uuid not null references public.employees(id),
  posted_on date not null,
  breakdown jsonb not null,
  base_amount numeric(14,2) not null check (base_amount >= 0),
  bonus numeric(14,2) not null default 0 check (bonus >= 0),
  deduction numeric(14,2) not null default 0 check (deduction >= 0),
  adjustment numeric(14,2) not null default 0,
  gross numeric(14,2) generated always as (base_amount + bonus - deduction + adjustment) stored,
  advance_recovered numeric(14,2) not null default 0 check (advance_recovered >= 0),
  net_payable numeric(14,2) generated always as (base_amount + bonus - deduction + adjustment - advance_recovered) stored,
  amount_paid numeric(14,2) not null default 0,
  notes text,
  status text not null default 'active' check (status in ('active', 'reversed')),
  reversed_on date, reversal_reason text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  check (base_amount + bonus - deduction + adjustment - advance_recovered >= 0),
  check (amount_paid between 0 and base_amount + bonus - deduction + adjustment - advance_recovered)
);
create unique index payroll_records_once on public.payroll_records (period_id, employee_id) where status = 'active';
create index payroll_records_employee_idx on public.payroll_records (employee_id);
create index payroll_records_by_idx on public.payroll_records (entered_by);

create table public.salary_payments (
  id uuid primary key default gen_random_uuid(),
  payroll_record_id uuid not null references public.payroll_records(id),
  employee_id uuid not null references public.employees(id),
  paid_on date not null,
  amount numeric(14,2) not null check (amount > 0),
  cash_account_id uuid references public.cash_accounts(id),
  partner_id uuid references public.partners(id),
  status text not null default 'active' check (status in ('active', 'reversed')),
  reversed_on date, reversal_reason text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  check ((cash_account_id is null) <> (partner_id is null))
);
create index salary_payments_record_idx on public.salary_payments (payroll_record_id);
create index salary_payments_employee_idx on public.salary_payments (employee_id);
create index salary_payments_cash_idx on public.salary_payments (cash_account_id);
create index salary_payments_partner_idx on public.salary_payments (partner_id);
create index salary_payments_by_idx on public.salary_payments (entered_by);

create table public.employee_advances (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id),
  given_on date not null,
  amount numeric(14,2) not null check (amount > 0),
  cash_account_id uuid references public.cash_accounts(id),
  partner_id uuid references public.partners(id),
  notes text,
  status text not null default 'active' check (status in ('active', 'reversed')),
  reversed_on date, reversal_reason text,
  entered_at timestamptz not null default now(),
  entered_by uuid not null references public.partners(id),
  check ((cash_account_id is null) <> (partner_id is null))
);
create index employee_advances_employee_idx on public.employee_advances (employee_id);
create index employee_advances_cash_idx on public.employee_advances (cash_account_id);
create index employee_advances_partner_idx on public.employee_advances (partner_id);
create index employee_advances_by_idx on public.employee_advances (entered_by);

create function public.save_employee(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; e uuid := nullif(p->>'id', '')::uuid; cur public.salary_structures; v_from date;
  v_joined date := (p->>'joined_on')::date; v_rate numeric := private.money(coalesce(nullif(p->>'rate', ''), '0'), 'Salary rate', true);
begin
  v_id := private.claim(p, 'save_employee', v_actor);
  if v_id is not null then return v_id; end if;
  if length(trim(coalesce(p->>'full_name', ''))) = 0 then perform private.fail('Enter the employee''s name'); end if;
  if v_joined is null then perform private.fail('Enter the joining date'); end if;
  if v_rate = 0 and p->>'basis' <> 'custom' then perform private.fail('Enter the salary rate'); end if;
  if e is null then
    insert into public.employees (full_name, phone, role, joined_on, left_on, is_active, notes)
    values (trim(p->>'full_name'), nullif(trim(p->>'phone'), ''), coalesce(nullif(trim(p->>'role'), ''), 'Other'), v_joined,
      nullif(p->>'left_on', '')::date, coalesce((p->>'is_active')::boolean, true), nullif(trim(p->>'notes'), '')) returning id into e;
  else
    update public.employees set full_name = trim(p->>'full_name'), phone = nullif(trim(p->>'phone'), ''), role = coalesce(nullif(trim(p->>'role'), ''), 'Other'),
      joined_on = v_joined, left_on = nullif(p->>'left_on', '')::date, is_active = coalesce((p->>'is_active')::boolean, true), notes = nullif(trim(p->>'notes'), '') where id = e;
  end if;
  select * into cur from public.salary_structures where employee_id = e order by effective_from desc limit 1;
  if cur.id is null or cur.basis <> p->>'basis' or cur.rate <> v_rate then
    v_from := case when cur.id is null then v_joined else coalesce(nullif(p->>'effective_from', '')::date, private.today()) end;
    if exists (select 1 from public.payroll_records r join public.payroll_periods pp on pp.id = r.period_id
               where r.employee_id = e and r.status = 'active' and pp.month >= date_trunc('month', v_from)) then
      perform private.fail('Payroll is already confirmed for ' || to_char(v_from, 'FMMonth') || '. Start the new salary next month, or reverse that payroll first.');
    end if;
    insert into public.salary_structures (employee_id, basis, rate, effective_from, created_by) values (e, p->>'basis', v_rate, v_from, v_actor)
      on conflict (employee_id, effective_from) do update set basis = excluded.basis, rate = excluded.rate;
  end if;
  return private.settle(p, e);
end $$;

create function private.payroll_done(p_employee uuid, p_date date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.payroll_records r join public.payroll_periods pp on pp.id = r.period_id
    where r.employee_id = p_employee and r.status = 'active' and pp.month = date_trunc('month', p_date))
$$;

create function public.mark_attendance(p jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_date date := (p->>'date')::date; r jsonb; e public.employees; n int := 0; old public.employee_attendance;
begin
  perform pg_advisory_xact_lock(4122026);
  perform private.check_date(v_date);
  for r in select * from jsonb_array_elements(p->'rows') loop
    select * into e from public.employees where id = (r->>'employee_id')::uuid;
    if e.id is null then perform private.fail('Employee not found'); end if;
    if v_date < e.joined_on or v_date > coalesce(e.left_on, v_date) then perform private.fail(e.full_name || ' was not working here on that date'); end if;
    select * into old from public.employee_attendance where employee_id = e.id and attended_on = v_date;
    continue when old.id is not null and old.status = r->>'status' and old.hours is not distinct from nullif(r->>'hours', '')::numeric
      and old.shifts is not distinct from nullif(r->>'shifts', '')::numeric and old.notes is not distinct from nullif(trim(r->>'notes'), '');
    if private.payroll_done(e.id, v_date) then perform private.fail('Payroll for ' || e.full_name || ' is already confirmed for that month. Reverse it before changing attendance.'); end if;
    insert into public.employee_attendance (employee_id, attended_on, status, hours, shifts, notes, entered_by)
    values (e.id, v_date, r->>'status', nullif(r->>'hours', '')::numeric, nullif(r->>'shifts', '')::numeric, nullif(trim(r->>'notes'), ''), v_actor)
    on conflict (employee_id, attended_on) do update set status = excluded.status, hours = excluded.hours, shifts = excluded.shifts, notes = excluded.notes,
      entered_by = excluded.entered_by, entered_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

-- Day-by-day salary, so a mid-month raise or joining date is always handled.
-- Monthly: rate / days in the month for each day employed; absent and unpaid leave earn nothing, half days earn half.
--          Days with no attendance mark count as paid (weekly offs).
-- Daily:   rate for present and paid leave, half for half days. Hourly: rate x hours. Per shift: rate x shifts.
create function private.salary_calc(p_employee uuid, p_month date) returns jsonb
language sql stable security definer set search_path = '' as $$
  with e as (select * from public.employees where id = p_employee),
  days as (
    select d::date d, a.status, a.hours, a.shifts, s.basis, s.rate, extract(day from (p_month + interval '1 month - 1 day'))::numeric dim
    from e cross join lateral generate_series(greatest(p_month, e.joined_on, private.commencement()), least((p_month + interval '1 month - 1 day')::date, e.left_on), interval '1 day') d
    left join public.employee_attendance a on a.employee_id = e.id and a.attended_on = d::date
    left join lateral (select basis, rate from public.salary_structures where employee_id = e.id
      order by (effective_from <= d::date) desc, case when effective_from <= d::date then effective_from end desc nulls last, effective_from limit 1) s on true
  )
  select jsonb_build_object(
    'basis', (select basis from days order by d desc limit 1), 'rate', (select rate from days order by d desc limit 1),
    'days_employed', count(*), 'days_in_month', max(dim),
    'present', count(*) filter (where status = 'present'), 'half_day', count(*) filter (where status = 'half_day'),
    'absent', count(*) filter (where status = 'absent'), 'paid_leave', count(*) filter (where status = 'paid_leave'),
    'unpaid_leave', count(*) filter (where status = 'unpaid_leave'), 'unmarked', count(*) filter (where status is null and d <= private.today()),
    'hours', coalesce(sum(hours), 0), 'shifts', coalesce(sum(shifts), 0),
    'base', coalesce(round(sum(case basis
      when 'monthly' then rate / dim * case when status in ('absent', 'unpaid_leave') then 0 when status = 'half_day' then 0.5 else 1 end
      when 'daily' then rate * case when status in ('present', 'paid_leave') then 1 when status = 'half_day' then 0.5 else 0 end
      when 'hourly' then rate * coalesce(hours, 0)
      when 'per_shift' then rate * coalesce(shifts, 0)
      else 0 end), 2), 0))
  from days
$$;

create function public.payroll_sheet(p_month date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m date := date_trunc('month', p_month)::date;
begin
  perform private.actor();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'employee_id', e.id, 'full_name', e.full_name, 'role', e.role, 'calc', private.salary_calc(e.id, m),
      'advance_outstanding', private.balance('1300', null, e.id),
      'record', (select to_jsonb(r) from public.payroll_records r join public.payroll_periods pp on pp.id = r.period_id
                 where pp.month = m and r.employee_id = e.id and r.status = 'active')) order by e.full_name)
    from public.employees e
    where e.joined_on < m + interval '1 month' and (e.left_on is null or e.left_on >= m)
      and (e.is_active or e.left_on is not null or exists (select 1 from public.payroll_records r join public.payroll_periods pp on pp.id = r.period_id where pp.month = m and r.employee_id = e.id))), '[]');
end $$;

create function public.confirm_payroll(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.actor(); v_id uuid; m date := date_trunc('month', (p->>'month')::date)::date; e public.employees; c jsonb; v_base numeric; v_period uuid; v_post date;
  v_bonus numeric := private.money(coalesce(nullif(p->>'bonus', ''), '0'), 'Bonus', true); v_ded numeric := private.money(coalesce(nullif(p->>'deduction', ''), '0'), 'Deduction', true);
  v_adj numeric := round(coalesce(nullif(p->>'adjustment', '')::numeric, 0), 2); v_adv numeric := private.money(coalesce(nullif(p->>'advance_recovered', ''), '0'), 'Advance recovered', true);
  v_gross numeric; r public.payroll_records;
begin
  v_id := private.claim(p, 'confirm_payroll', v_actor);
  if v_id is not null then return v_id; end if;
  select * into e from public.employees where id = (p->>'employee_id')::uuid for update;
  if e.id is null then perform private.fail('Employee not found'); end if;
  if m > private.today() then perform private.fail('That month has not started'); end if;
  if private.payroll_done(e.id, m) then perform private.fail('Payroll for ' || e.full_name || ' is already confirmed for ' || to_char(m, 'FMMonth YYYY')); end if;
  c := private.salary_calc(e.id, m);
  if c->>'basis' is null then perform private.fail(e.full_name || ' has no working days or salary in that month'); end if;
  v_base := case when c->>'basis' = 'custom' then private.money(p->>'base_amount', 'Salary', true) else (c->>'base')::numeric end;
  v_gross := v_base + v_bonus - v_ded + v_adj;
  if v_adj = 'NaN' or v_gross <= 0 then perform private.fail('The salary works out to zero or less. Check attendance and deductions.'); end if;
  if v_adv > private.balance('1300', null, e.id) then perform private.fail('Only ₹' || private.balance('1300', null, e.id) || ' of advance is still to be recovered'); end if;
  if v_adv > v_gross then perform private.fail('The advance recovered is more than the salary'); end if;
  insert into public.payroll_periods (month) values (m) on conflict (month) do nothing;
  select id into v_period from public.payroll_periods where month = m;
  v_post := least((m + interval '1 month - 1 day')::date, private.today());
  -- a closed month end must not block payroll; the cost then lands on the first open day after it
  while v_post < private.today() and exists (select 1 from public.daily_closings where business_date = v_post and status = 'closed') loop v_post := v_post + 1; end loop;
  insert into public.payroll_records (period_id, employee_id, posted_on, breakdown, base_amount, bonus, deduction, adjustment, advance_recovered, notes, entered_by)
  values (v_period, e.id, v_post, c, v_base, v_bonus, v_ded, v_adj, v_adv, nullif(trim(p->>'notes'), ''), v_actor) returning * into r;
  perform private.post(v_post, 'payroll', 'Salary ' || to_char(m, 'FMMon YYYY') || ': ' || e.full_name, 'payroll_records', r.id, jsonb_build_array(
    jsonb_build_object('a', '6100', 'd', v_gross, 'employee', e.id), jsonb_build_object('a', '2100', 'c', v_gross, 'employee', e.id)));
  perform private.post(v_post, 'advance_recovery', 'Advance recovered: ' || e.full_name, 'payroll_records', r.id, jsonb_build_array(
    jsonb_build_object('a', '2100', 'd', v_adv, 'employee', e.id), jsonb_build_object('a', '1300', 'c', v_adv, 'employee', e.id)));
  return private.settle(p, r.id);
end $$;

create function public.reverse_payroll(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; r public.payroll_records; v_reason text;
begin
  v_id := private.claim(p, 'reverse_payroll', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  select * into r from public.payroll_records where id = (p->>'record_id')::uuid for update;
  if r.id is null or r.status <> 'active' then perform private.fail('This payroll is already reversed'); end if;
  if r.amount_paid > 0 then perform private.fail('Salary has already been paid against this. Reverse the payment first.'); end if;
  -- same date as the original so the month's profit is corrected, not split across two months
  perform private.reverse_source('payroll_records', r.id, r.posted_on);
  update public.payroll_records set status = 'reversed', reversed_on = r.posted_on, reversal_reason = v_reason where id = r.id;
  return private.settle(p, r.id);
end $$;

create function public.pay_salary(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; r public.payroll_records; v_amount numeric := private.money(p->>'amount', 'Amount'); v_date date := (p->>'paid_on')::date; v_name text;
begin
  v_id := private.claim(p, 'pay_salary', v_actor);
  if v_id is not null then return v_id; end if;
  select * into r from public.payroll_records where id = (p->>'record_id')::uuid for update;
  if r.id is null or r.status <> 'active' then perform private.fail('Confirm the payroll before paying it'); end if;
  if v_amount > r.net_payable - r.amount_paid then perform private.fail('Only ₹' || (r.net_payable - r.amount_paid) || ' is still owed'); end if;
  if v_date < r.posted_on then perform private.fail('The payment cannot be dated before the payroll (' || to_char(r.posted_on, 'FMDD Mon') || '). To pay early, record an advance.'); end if;
  select full_name into v_name from public.employees where id = r.employee_id;
  insert into public.salary_payments (payroll_record_id, employee_id, paid_on, amount, cash_account_id, partner_id, entered_by)
  values (r.id, r.employee_id, v_date, v_amount, nullif(p->>'cash_account_id', '')::uuid, nullif(p->>'partner_id', '')::uuid, v_actor) returning id into v_id;
  update public.payroll_records set amount_paid = amount_paid + v_amount where id = r.id;
  perform private.post(v_date, 'salary_payment', 'Salary paid: ' || v_name, 'salary_payments', v_id,
    jsonb_build_array(jsonb_build_object('a', '2100', 'd', v_amount, 'employee', r.employee_id), private.paid_from(p, v_amount)));
  return private.settle(p, v_id);
end $$;

create function public.reverse_salary_payment(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; s public.salary_payments; v_reason text; v_date date := (p->>'date')::date;
begin
  v_id := private.claim(p, 'reverse_salary_payment', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  select * into s from public.salary_payments where id = (p->>'payment_id')::uuid for update;
  if s.id is null or s.status <> 'active' then perform private.fail('This payment is already reversed'); end if;
  perform private.reverse_source('salary_payments', s.id, v_date);
  update public.payroll_records set amount_paid = amount_paid - s.amount where id = s.payroll_record_id;
  update public.salary_payments set status = 'reversed', reversed_on = v_date, reversal_reason = v_reason where id = s.id;
  return private.settle(p, s.id);
end $$;

create function public.give_advance(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; v_amount numeric := private.money(p->>'amount', 'Amount'); v_date date := (p->>'date')::date; e public.employees;
begin
  v_id := private.claim(p, 'give_advance', v_actor);
  if v_id is not null then return v_id; end if;
  select * into e from public.employees where id = nullif(p->>'employee_id', '')::uuid;
  if e.id is null then perform private.fail('Choose an employee'); end if;
  insert into public.employee_advances (employee_id, given_on, amount, cash_account_id, partner_id, notes, entered_by)
  values (e.id, v_date, v_amount, nullif(p->>'cash_account_id', '')::uuid, nullif(p->>'partner_id', '')::uuid, nullif(trim(p->>'notes'), ''), v_actor) returning id into v_id;
  perform private.post(v_date, 'advance', 'Advance to ' || e.full_name, 'employee_advances', v_id,
    jsonb_build_array(jsonb_build_object('a', '1300', 'd', v_amount, 'employee', e.id), private.paid_from(p, v_amount)));
  return private.settle(p, v_id);
end $$;

create function public.reverse_advance(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.actor(); v_id uuid; a public.employee_advances; v_reason text; v_date date := (p->>'date')::date;
begin
  v_id := private.claim(p, 'reverse_advance', v_actor);
  if v_id is not null then return v_id; end if;
  v_reason := private.reason(p->>'reason');
  select * into a from public.employee_advances where id = (p->>'advance_id')::uuid for update;
  if a.id is null or a.status <> 'active' then perform private.fail('This advance is already reversed'); end if;
  perform private.reverse_source('employee_advances', a.id, v_date);
  if private.balance('1300', null, a.employee_id) < 0 then perform private.fail('This advance has already been recovered from salary'); end if;
  update public.employee_advances set status = 'reversed', reversed_on = v_date, reversal_reason = v_reason where id = a.id;
  return private.settle(p, a.id);
end $$;
