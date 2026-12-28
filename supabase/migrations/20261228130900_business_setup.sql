-- Facts given by the partners. No transactions are created here: capital, rent and stock are entered by them in the app.
insert into public.business_settings (commencement_date) values ('2026-12-04');

insert into public.partners (slot, full_name, ownership_pct) values
  (1, 'Atharva Pandharpurkar', 50), (2, 'Trinetra Hadalgiri', 50);

insert into public.cash_accounts (name, kind, sort) values
  ('Cash', 'cash', 1), ('UPI', 'upi', 2), ('Bank', 'bank', 3), ('Other', 'other', 4);

insert into public.expense_categories (name, is_payroll, sort) values
  ('Rent', false, 1), ('Salaries', true, 2), ('Electricity', false, 3), ('Transport', false, 4), ('Delivery', false, 5),
  ('Marketing', false, 6), ('Maintenance', false, 7), ('Miscellaneous', false, 99);

insert into public.recurring_expenses (category_id, description, amount, starts_on, due_day)
  select id, 'Shop rent', 15000, '2026-12-04', 4 from public.expense_categories where name = 'Rent';

insert into public.inventory_categories (name, kind, sort) values
  ('Roses', 'flower', 1), ('Gerberas', 'flower', 2), ('Carnations', 'flower', 3), ('Lilies', 'flower', 4), ('Orchids', 'flower', 5),
  ('Chrysanthemums', 'flower', 6), ('Baby''s breath', 'flower', 7), ('Sunflowers', 'flower', 8), ('Seasonal flowers', 'flower', 9), ('Custom flowers', 'flower', 10),
  ('Wrapping paper', 'material', 20), ('Ribbons', 'material', 21), ('Cellophane', 'material', 22), ('Floral foam', 'material', 23), ('Tape', 'material', 24),
  ('Cards', 'material', 25), ('Packaging', 'material', 26), ('Other consumables', 'material', 27);
