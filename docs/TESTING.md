# Testing

Results on 29 December 2026.

| Check | Where | Result |
| --- | --- | --- |
| Type check, lint, production build | Local and Vercel | Clean |
| 98 automated tests of money, stock, trips, turns, opening hours, breaks, bargaining, payroll, access rules and random trading sequences | Local database | 98 passed |
| A full trading day through the real screens: setup, market trip, a design, selling, undo, bargaining, three customers at once, selling with the signal cut, filling in flowers, split payment and balance, correcting, cancelling, freshness, waste, count, opening with the shutter, breaks, handovers, earlier times, dragging the hours ring, changing a name, switching sounds off, shutting for the night, turns, payroll, rent, partners, closing, plus the ? help, the guide, the day log, a half-finished trip coming back after a restart, and drawers | Local app, phone and computer sizes | 38 of 38 steps passed on each |
| All 65 screens load, fit the width and log no errors; 26 CSV downloads | Same | Passed |
| Worker: sells and sees only today, every office page and table refused, no costs in what the till receives. Admin: everything, shown only as "Admin", with no name or email, and never offered for a trip, a turn or the counter. Switching a worker off works at once | Local, screens and API | Passed |
| Two people at once: cannot sell the same last flowers, five taps make one sale, 12 sales at the same moment all save | Local | Passed |
| Password reset from email to new password; used link refused | Local | Passed |
| Every button, page and topic named in the guide exists in the app | tests/guide.mjs | Passed |
| Drawers, dropdowns, date boxes and the top bar drawn by Safari's own engine (WebKit), and at iPhone sizes from 360 px wide with the notch and home bar areas | Pictures looked at by eye | Looked right |
| A stranger with the public key: cannot read, write, sign up or upload | Local | Passed |
| Chart colours told apart with colour blindness | Calculated | Passed |
| Backup, wipe, restore, including logins and an uploaded file | Local, version 1 | Ledger identical afterwards |
| Live database has the same functions, columns, constraints, indexes, access policies, triggers, views and permissions as the tested one | Live | Same, apart from Windows line endings inside 30 functions, which change nothing |
| Live database as a signed-in partner: the till, open sales, Insights, six reports and the check that the books agree | Live, inside a transaction that was undone | Passed |
| Live site: version 2 is served, the sign-in page opens, private pages send you to sign in | Live | Passed |

**Not tested:** signing in through a browser on the live site, because the passwords belong to the people who use it; installing on a physical phone, a real iPhone included; the full trading day in Safari or Firefox (it ran in Chromium); a formal accessibility audit.

## Run it again

Everything here uses the local database and wipes it. The scripts refuse a live address.

```bash
npx supabase start
npx supabase db reset && npx vitest run     # 91 tests
npm run build && npm start                  # in another window
tests/e2e/reset.sh                          # clean database plus four test logins
node tests/e2e/story.mjs                    # VIEW=desktop for computer size, SHOTS=folder for pictures
node tests/guide.mjs                        # needs nothing running
node tests/e2e/race.mjs                     # after story.mjs
node tests/e2e/roles.mjs                    # after story.mjs
node tests/e2e/reset-password.mjs           # last: it changes a password
```
