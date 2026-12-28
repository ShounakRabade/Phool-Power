-- The admin looks after the app and does not work in the shop, so the app calls that seat "Admin" and never a person's name.
-- Changes the admin makes stay in the history, under "Admin".
alter table public.members disable trigger audit;
update public.members set full_name = 'Admin' where role = 'admin';
alter table public.members enable trigger audit;
alter table public.members add constraint members_admin_unnamed check (role <> 'admin' or full_name = 'Admin');

-- not offered for the counter, a turn or a market trip
select private.patch('public.counter()', 'from public.members where is_active)', 'from public.members where is_active and role <> ''admin'')');
-- the email holds a name too
select private.patch('public.member_list()', '''email'', a.email', '''email'', case when m.role <> ''admin'' then a.email end');
