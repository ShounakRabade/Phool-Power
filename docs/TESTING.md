# Testing

Results on 28 December 2026.

| Check | Where | Result |
| --- | --- | --- |
| Type check, lint, production build | Local and Vercel | Clean |
| 90 automated tests of money, stock, trips, turns, bargaining, payroll, access rules and random trading sequences | Local database | 90 passed |
| A full trading day through the real screens: setup, market trip, a design, selling, undo, bargaining, three customers at once, selling with the signal cut, filling in flowers, split payment and balance, correcting, cancelling, freshness, waste, count, turns, payroll, rent, partners, closing | Local app, phone and computer sizes | 28 of 28 steps passed on each |
| All 61 screens load, fit the width and log no errors; 25 CSV downloads | Same | Passed |
| Worker: sells and sees only today, every office page and table refused, no costs in what the till receives. Admin: everything. Switching a worker off works at once | Local, screens and API | Passed |
| Two people at once: cannot sell the same last flowers, five taps make one sale, 12 sales at the same moment all save | Local | Passed |
| Password reset from email to new password; used link refused | Local | Passed |
| A stranger with the public key: cannot read, write, sign up or upload | Local | Passed |
| Chart colours told apart with colour blindness | Calculated | Passed |
| Backup, wipe, restore, including logins and an uploaded file | Local, version 1 | Ledger identical afterwards |
@@LIVE@@

**Not tested:** signing in through a browser on the live site, because the passwords belong to the people who use it; installing on a physical phone; Safari and Firefox (tests ran in Chromium); a formal accessibility audit.

## Run it again

Everything here uses the local database and wipes it. The scripts refuse a live address.

```bash
npx supabase start
npx supabase db reset && npx vitest run     # 90 tests
npm run build && npm start                  # in another window
tests/e2e/reset.sh                          # clean database plus four test logins
node tests/e2e/story.mjs                    # VIEW=desktop for computer size, SHOTS=folder for pictures
node tests/e2e/race.mjs                     # after story.mjs
node tests/e2e/roles.mjs                    # after story.mjs
node tests/e2e/reset-password.mjs           # last: it changes a password
```
