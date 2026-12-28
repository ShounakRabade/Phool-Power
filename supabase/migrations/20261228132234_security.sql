-- Row Level Security, grants, audit and timestamp triggers, file storage.

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy partners_read on public.%I for select to authenticated using ((select private.is_partner()))', t);
  end loop;
  for t in select viewname from pg_views where schemaname = 'public' loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  -- updated_at
  for t in select table_name from information_schema.columns c where table_schema = 'public' and column_name = 'updated_at'
           and exists (select 1 from pg_tables p where p.schemaname = 'public' and p.tablename = c.table_name) loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch()', t);
  end loop;
  -- audit trail on everything except the append-only ledgers, which are their own record
  for t in select tablename from pg_tables where schemaname = 'public'
           and tablename not in ('audit_logs', 'journal_entries', 'journal_lines', 'inventory_movements', 'ledger_accounts', 'sale_item_materials') loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit_row()', t);
  end loop;
end $$;

revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_partner(), private.today(), private.commencement() to authenticated;
grant execute on function
  public.create_purchase(jsonb), public.pay_purchase(jsonb), public.cancel_purchase(jsonb),
  public.record_wastage(jsonb), public.reverse_wastage(jsonb), public.record_stock_count(jsonb), public.record_freshness_check(jsonb),
  public.save_bouquet(jsonb), public.create_sale(jsonb), public.collect_payment(jsonb), public.cancel_sale(jsonb), public.update_sale_details(jsonb),
  public.create_expense(jsonb), public.pay_expense(jsonb), public.cancel_expense(jsonb), public.update_expense_details(jsonb),
  public.record_partner_transaction(jsonb), public.reverse_partner_transaction(jsonb), public.allocate_profit(jsonb), public.reverse_allocation(jsonb),
  public.transfer_cash(jsonb), public.change_commencement_date(jsonb),
  public.save_employee(jsonb), public.mark_attendance(jsonb), public.payroll_sheet(date), public.confirm_payroll(jsonb), public.reverse_payroll(jsonb),
  public.pay_salary(jsonb), public.reverse_salary_payment(jsonb), public.give_advance(jsonb), public.reverse_advance(jsonb),
  public.day_summary(date), public.close_day(jsonb), public.reopen_day(jsonb),
  public.dashboard(date, date), public.setup_status(), public.report(text, date, date), public.integrity_check()
to authenticated;

-- Plain records with no financial effect can be edited directly, column by column.
-- Anything touching money or stock has no insert/update grant at all: only the functions above can write it.
grant insert (full_name, phone, email, address, birthday, notes), update (full_name, phone, email, address, birthday, notes) on public.customers to authenticated;
grant insert (name, phone, address, notes), update (name, phone, address, notes, is_active) on public.suppliers to authenticated;
grant insert (name, kind, sort), update (name, sort) on public.inventory_categories to authenticated;
grant insert (category_id, name, stock_unit, shelf_life_days, low_stock_threshold, preferred_supplier_id, storage_notes),
  update (category_id, name, stock_unit, shelf_life_days, low_stock_threshold, preferred_supplier_id, storage_notes, is_active) on public.inventory_items to authenticated;
grant insert (item_id, unit_name, factor), update (unit_name, factor), delete on public.inventory_item_units to authenticated;
grant insert (name, kind, sort), update (name, is_active) on public.cash_accounts to authenticated;
grant insert (name, sort), update (name, is_active) on public.expense_categories to authenticated;
grant insert (category_id, description, amount, starts_on, ends_on, due_day), update (category_id, description, amount, ends_on, due_day, is_active) on public.recurring_expenses to authenticated;
grant update (business_name, phone, address, gstin, skipped_setup_steps) on public.business_settings to authenticated;
grant update (full_name, phone) on public.partners to authenticated;

do $$
declare t text;
begin
  foreach t in array array['customers', 'suppliers', 'inventory_categories', 'inventory_items', 'inventory_item_units', 'cash_accounts', 'expense_categories', 'recurring_expenses'] loop
    execute format('create policy partners_insert on public.%I for insert to authenticated with check ((select private.is_partner()))', t);
  end loop;
  foreach t in array array['customers', 'suppliers', 'inventory_categories', 'inventory_items', 'inventory_item_units', 'cash_accounts', 'expense_categories', 'recurring_expenses', 'business_settings', 'partners'] loop
    execute format('create policy partners_update on public.%I for update to authenticated using ((select private.is_partner())) with check ((select private.is_partner()))', t);
  end loop;
  create policy partners_delete on public.inventory_item_units for delete to authenticated using ((select private.is_partner()));
end $$;

-- Private buckets: receipts and bouquet photos, readable only by the two partners.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('receipts', 'receipts', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('products', 'products', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy phool_files_read on storage.objects for select to authenticated using (bucket_id in ('receipts', 'products') and (select private.is_partner()));
create policy phool_files_add on storage.objects for insert to authenticated with check (bucket_id in ('receipts', 'products') and (select private.is_partner()));
