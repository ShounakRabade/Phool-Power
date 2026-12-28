# Phool Power

The till and working book for a two-partner flower shop: bouquets drawn as you build them, bargaining, rush-hour selling that works without signal, stock by batch, market trips, opening hours, turns and breaks at the counter, expenses, payroll, partner money, daily closing and reports. It runs in the browser and installs on a phone like an app.

Live at https://phool-power.vercel.app (invited people only, there is no registration).

| Read this | For |
| --- | --- |
| [Partner guide](docs/PARTNER_GUIDE.md) | First day: signing in, putting it on your phone, setting up the shop |
| [User manual](docs/MANUAL.md) | How to do each job |
| [How the money works](docs/FINANCE.md) | What counts as profit, how stock is valued, every accounting entry |
| [Setup and deployment](docs/SETUP.md) | Accounts, environment variables, database, access rules, releasing changes |
| [Backup and recovery](docs/BACKUP.md) | Saving and restoring everything |
| [Testing](docs/TESTING.md) | What was checked, with results, and how to run it again |
| [Known limits](docs/LIMITS.md) | What it does not do |

## Run it on your computer

Needs Node 22 or later and Docker.

```bash
npm install
npx supabase start          # prints a local URL and publishable key
cp .env.example .env.local  # paste those two values in
tests/e2e/reset.sh          # wipes the LOCAL database and adds four test logins
npm run dev                 # http://127.0.0.1:3000
```

## How it is built

- Next.js and TypeScript, Tailwind, Supabase (Postgres, sign-in, file storage), hosted on Vercel in Mumbai.
- Every amount comes from one double-entry ledger in Postgres. Screens never add up money themselves.
- Money and stock can only be changed by database functions in `supabase/migrations`. The browser has no permission to write those tables, so a bug in a screen cannot corrupt the books.
- The flowers are drawings in `src/components/flora.tsx`; `src/components/bouquet.tsx` arranges them from the stems in a sale or recipe.
- `src/components/till.tsx` is the selling screen and `src/components/outbox.tsx` keeps paid sales on the phone until the database has them.
- `src/app` holds the screens, `src/lib/ops.ts` the list of things a person can do, `tests` the checks.
