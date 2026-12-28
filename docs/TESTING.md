# Testing

Results on 28 December 2026.

| Check | Where | Result |
| --- | --- | --- |
| Type check, lint, production build | Local and Vercel | Clean |
| 70 automated tests of money, stock, payroll, access rules and random trading sequences | Local database | 70 passed |
| A full trading day through the real screens: setup, purchase, recipe, sales, part payment, correction, cancellation, wastage, count, payroll, partners, transfer, closing | Local app, phone and computer sizes | 22 of 22 steps passed on each |
| All 55 screens load, fit the width and log no errors; 22 CSV downloads | Same | Passed |
| Two partners at once: cannot sell the same last flowers, five taps make one sale, 12 sales at the same moment all save | Local | Passed |
| Password reset from email to new password; used link refused | Local | Passed |
| A stranger with the public key: cannot read, write, sign up or upload | Local | Passed |
| Text contrast of every colour pairing in the palette | Calculated | Lowest 4.7:1, passes WCAG AA |
| Backup, wipe, restore, including logins and an uploaded file | Local | Ledger identical afterwards |
| Live database has the same functions, columns, constraints, indexes, access policies, triggers, views and permissions as the tested one | Live | All 8 fingerprints match |
| Live database as a signed-in partner: Home, setup, payroll and all 22 reports run; direct writes, anonymous reads and an unlisted email are refused | Live, inside a transaction that was undone | Passed |
| Live site: sign-in page opens to the public, private pages send you to sign in, security headers and app manifest are served, the server reaches Supabase | Live | Passed |

**Not tested:** signing in through a browser on the live site, because no partner account exists there yet; installing on a physical phone; Safari and Firefox (tests ran in Chromium); a formal accessibility audit.

## Run it again

Everything here uses the local database and wipes it. The scripts refuse a live address.

```bash
npx supabase start
npx supabase db reset && npx vitest run     # 70 tests, need a clean database
npm run build && npm start                  # in another window
tests/e2e/reset.sh                          # clean database plus two test logins
node tests/e2e/story.mjs                    # VIEW=desktop for computer size, SHOTS=folder for pictures
node tests/e2e/race.mjs                     # after story.mjs
node tests/e2e/reset-password.mjs
```
