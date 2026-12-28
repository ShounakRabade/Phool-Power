-- The second UPI account belongs to Trinetra.
update public.cash_accounts set name = 'UPI Trinetra' where name = 'UPI Sarwate' and kind = 'upi';
