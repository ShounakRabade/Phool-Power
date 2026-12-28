# Known limits

**Not included**
- No GST invoices or tax calculation. The GSTIN is stored but not used.
- No online ordering, delivery tracking, barcode scanning, WhatsApp messages or payment gateway. UPI payments are recorded by hand.
- One shop, one currency, two partners with equal rights. There is no staff login.

**Works, with conditions**
- It needs the internet. Without it, the installed app shows an offline page and saves nothing.
- Stock cost is averaged in the order purchases are typed in, not by date. When catching up on old entries, go in date order.
- A cancelled purchase is treated as money returned to whoever paid. There are no supplier credit notes.
- A month's profit is complete only after payroll is confirmed and rent recorded. The app reminds you but does not guess.
- Daily closing counts cash only.
- If you type entries into an open earlier day after closing a later one, the later day's expected cash moves. The closing page says so.
- Password reset links must be opened in the browser that asked for them, and need an email service connected (see [SETUP.md](SETUP.md)).
- Photos and receipts up to 8 MB. JPEG, PNG, WebP; receipts may also be PDF.

**Hosting**
- Supabase's free plan pauses an unused project after a week and keeps no backups.
- The Vercel account is on the Hobby plan, which is meant for personal projects. A trading business should be on Pro.
- The GitHub repository is public. It holds no passwords, emails or records, but it does show the partners' names, the split and the rent. Making it private changes nothing in the app.
