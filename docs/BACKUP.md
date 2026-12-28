# Backup and recovery

**On Supabase's free plan there are no automatic backups, and a project that nobody uses for a week is paused.** The Pro plan ($25 a month when this was written) keeps seven daily backups and does not pause. Until you are on it, take the backup below every week.

## Save everything

Needs this repository, Node and Docker on a computer.

1. Supabase dashboard, Connect, Session pooler. Copy the connection string and put the database password in it.
2. Run:

   ```bash
   npx supabase login
   DB_URL='postgresql://...' PROJECT_REF=vjnrrdbnijhsuyyjeroq scripts/backup.sh
   ```

This writes `backups/<date>/` with all records, logins, receipts and photos. The folder contains customer phone numbers and salaries. Keep it somewhere private; git ignores it.

As a lighter habit, open Reports each month and download the Full journal as a CSV. It holds every accounting entry, but it cannot rebuild the app on its own.

## Bring it back

Always restore into a new project, never over the live one. The script refuses a database that already has entries.

1. Create a new Supabase project in Mumbai.
2. `npx supabase link --project-ref <new ref>` and `npx supabase db push`.
3. `DB_URL='<new connection string>' scripts/restore.sh backups/<date>` (needs `psql`). It prints how many entries, sales and logins came back.
4. Run the two commands it prints to put receipts and photos back.
5. Repeat the dashboard settings in [SETUP.md](SETUP.md).
6. In Vercel, change the two environment variables to the new project and redeploy.
7. Sign in, open Settings and check "Do the books agree?" says yes.

This was rehearsed on 28 December 2026 against a local copy with a day of test trading: the ledger came back identical, the login worked and an uploaded receipt opened. It has not been rehearsed against the live project.

## Smaller accidents

| What happened | What to do |
| --- | --- |
| Wrong sale, purchase, expense or payment | Correct or cancel it in the app. Nothing is ever erased, and both versions stay in the history. |
| A day was closed too early | Daily closing, Reopen this day |
| "Project paused" on Supabase | Open the project in the dashboard and choose Restore |
| Forgotten password and no reset email | Supabase, Authentication, Users, choose the person, set a new password |
| Bad app release | Vercel, previous deployment, Instant Rollback |
