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

## Letting someone in

Only emails on a private list can have an account. The list has four kinds of seat: the two partners, the admin, and workers.

1. Put the email on the list. For a worker, or when you are already signed in as the admin: Settings, Who can sign in. The very first emails go in through Supabase, SQL Editor, in lower case:

   ```sql
   insert into private.member_access (member_id, email)
   select id, 'their-email@example.com' from public.partners where slot = 2; -- slot 1 or 2, one for each partner
   ```

2. Supabase, Authentication, Users, Add user, Create new user. Enter the same email and a password of 10 characters or more, and tick Auto Confirm User. The person should type the password themselves.
3. They sign in at the live address and can change the password under Settings, or under You for a worker.

Any other email is refused by the database, even from the Supabase dashboard. Do not commit anyone's email or password to this repository.

When someone leaves, switch them off under Settings, Who can sign in. It works at once, even on a phone that is still signed in.

## Supabase dashboard settings

These live in the dashboard, not in the migrations, so they need doing once by hand.

1. Authentication, Sign In / Providers: turn **Allow new users to sign up** off. The database already refuses strangers; this closes the door one step earlier.
2. Authentication, URL Configuration: Site URL `https://phool-power.vercel.app`, and add the redirect URL `https://phool-power.vercel.app/**`.
3. Authentication, Emails, SMTP Settings: connect an email service. Supabase's built-in sender only writes to members of the Supabase team and allows two emails an hour, so without this "Forgot password" will not reach anyone. Until then, reset a password under Authentication, Users.
4. Authentication, Sign In / Providers, Email: minimum password length 10.

## How access is protected

- `private.member_access` lists the emails. A trigger on `auth.users` refuses any other, and links an allowed one to its person.
- Row Level Security is on for every table. Only the partners and the admin can read them. A worker reads no table at all, only a few functions that leave costs out and accept today's date.
- Visitors who are not signed in have no permission on any table, view or function.
- Tables holding money or stock are read-only to the app. Changes go through functions that check who is asking, validate the input, post balanced entries and write the history.
- Plain details such as phone numbers and notes can be edited directly, column by column.
- Receipts and bouquet photos sit in private storage. The app makes links that expire.
- Supabase's advisor lists the functions a signed-in user can call. That is the design above; each one begins by checking who is asking.

## Setting up from nothing

```bash
npx supabase login
npx supabase link --project-ref <new project ref>
npx supabase db push        # runs everything in supabase/migrations
```

Then add the logins and dashboard settings above. In Vercel, import the repository, add the two variables and deploy. No build settings need changing.

The migrations create the shop's fixed facts only: the two partners and the admin, the opening date, account and category names, and the monthly rent reminder. They create no sales, stock or money.

## Releasing a change

Vercel deploys the production branch on every push. The production branch is currently `claude/project-thread-j75k2q`, the only branch in the repository. When you create `main`, change it under Vercel, Settings, Environments, Production.

1. Database change: `npx supabase migration new <name>`, write it, `npx supabase db reset` locally and run the tests.
2. `npx supabase db push`, then push the code. Never edit a migration that has already run.
3. To undo a bad release, open the previous deployment in Vercel and choose Instant Rollback. This does not undo database changes.
