# Setup and deployment

## What is running where

| Part | Where |
| --- | --- |
| App | Vercel project `phool-power`, https://phool-power.vercel.app, functions in Mumbai (`bom1`) |
| Database, sign-in, files | Supabase project `phool-power` (`vjnrrdbnijhsuyyjeroq`), Mumbai |
| Code | GitHub `shounakrabade/phool-power` |

## Environment variables

Set in Vercel under Settings, Environment Variables. Both are already set for Production and Preview.

| Name | Value | Secret? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase, Project Settings, API Keys, publishable key | No. It only identifies the project. The database decides what each person may do. |

There is no service-role key anywhere. The app does not need one, so never add one.

## Adding a partner's login

Only emails on a private list can have an account, and the list has two places. To let someone in:

1. Supabase, SQL Editor, run this with their real email in lower case. Slot 1 is Atharva, slot 2 is Trinetra.

   ```sql
   insert into private.partner_access (slot, email) values (2, 'their-email@example.com');
   ```

2. Supabase, Authentication, Users, Add user, Create new user. Enter the same email and a password of 10 characters or more, and tick Auto Confirm User. The partner should type the password themselves.
3. They sign in at the live address and can change the password under Settings.

Any other email is refused by the database, even from the Supabase dashboard. Do not commit partners' emails to this repository.

To change a partner's email: update the row in `private.partner_access` first, then the user under Authentication.

## Supabase dashboard settings

These live in the dashboard, not in the migrations, so they need doing once by hand.

1. Authentication, Sign In / Providers: turn **Allow new users to sign up** off. The database already refuses strangers; this closes the door one step earlier.
2. Authentication, URL Configuration: Site URL `https://phool-power.vercel.app`, and add the redirect URL `https://phool-power.vercel.app/**`.
3. Authentication, Emails, SMTP Settings: connect an email service. Supabase's built-in sender only writes to members of the Supabase team and allows two emails an hour, so without this "Forgot password" will not reach a partner. Until then, reset a password under Authentication, Users.
4. Authentication, Sign In / Providers, Email: minimum password length 10.

## How access is protected

- `private.partner_access` lists the two emails. A trigger on `auth.users` refuses any other, and links an allowed one to its partner.
- Row Level Security is on for every table. The one test is "is this one of the two partners"; both partners see everything.
- Visitors who are not signed in have no permission on any table, view or function.
- Tables holding money or stock are read-only to the app. Changes go through functions that check the partner, validate the input, post balanced entries and write the history.
- Plain details such as phone numbers and notes can be edited directly, column by column.
- Receipts and bouquet photos sit in private storage. The app makes links that expire.
- Supabase's advisor lists the 38 functions a signed-in user can call. That is the design above; each one begins by checking for a partner.

## Setting up from nothing

```bash
npx supabase login
npx supabase link --project-ref <new project ref>
npx supabase db push        # runs everything in supabase/migrations
```

Then add the partner logins and dashboard settings above. In Vercel, import the repository, add the two variables and deploy. No build settings need changing.

The migrations create the shop's fixed facts only: the two partners, the opening date, account and category names, and the monthly rent reminder. They create no sales, stock or money.

## Releasing a change

Vercel deploys the production branch on every push. The production branch is currently `claude/project-thread-j75k2q`, the only branch in the repository. When you create `main`, change it under Vercel, Settings, Environments, Production.

1. Database change: `npx supabase migration new <name>`, write it, `npx supabase db reset` locally and run the tests.
2. `npx supabase db push`, then push the code. Never edit a migration that has already run.
3. To undo a bad release, open the previous deployment in Vercel and choose Instant Rollback. This does not undo database changes.
