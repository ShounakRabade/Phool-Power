# Known limits

**Not included**
- No GST invoices or tax calculation. The GSTIN is stored but not used.
- No online ordering, delivery tracking, barcode scanning, WhatsApp messages or payment gateway. UPI payments are recorded by hand.
- One shop, one currency, two partners with equal rights, one admin. A worker login can sell but never sees money beyond the sales.
- Flowers are drawn, not photographed. A design can also have a photo.

**Works, with conditions**
- Selling carries on without signal once the selling screen is open: paid sales wait on that phone and send later. Everything else needs the internet, and opening the app fresh without it shows an offline page.
- Sales waiting on a phone are only on that phone. Clearing the browser loses them. If someone else sells the last flowers first, the waiting sale is refused and has to be fixed by hand.
- A quick sale leaves the stock too high until its flowers are added.
- Hours come from taps on Today (open, break, hand over, close), so they are only as right as those taps. Partners can correct them in Shop days; nobody is checked in automatically.
- Taps on Today can be moved back to an earlier time the same day. Between midnight and closing after midnight, use the question Today asks, or Shop days.
- Sounds need the phone's media volume. An iPhone on silent plays none. The choice for sounds and petals is kept on each phone.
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
