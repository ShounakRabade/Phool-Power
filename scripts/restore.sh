#!/usr/bin/env bash
# Puts a backup into a NEW, empty Supabase project that already has the migrations (npx supabase db push).
# Replaces everything in that database. Refuses if the target already holds ledger entries.
# Usage: DB_URL='postgresql://...' scripts/restore.sh backups/2026-12-28-2100
set -euo pipefail
data="${1:?Give the backup folder}/data.sql"
db="${DB_URL:?Set DB_URL to the connection string of the new project}"
[ -s "$data" ] || { echo "No data.sql in $1" >&2; exit 1; }
[ "$(psql "$db" -Atc 'select count(*) from public.journal_entries')" = 0 ] || { echo "That database already has entries in it. Restore only into an empty project." >&2; exit 1; }
{
  echo 'set session_replication_role = replica;'
  psql "$db" -Atc "select 'truncate ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ', auth.users cascade;' from pg_tables where schemaname in ('public', 'private')"
  echo 'delete from storage.objects; delete from storage.buckets;'
  cat "$data"
  # file records come back with the files themselves, below
  echo 'set session_replication_role = replica; delete from storage.objects;'
} | psql "$db" -v ON_ERROR_STOP=1 --single-transaction -q -o /dev/null
psql "$db" -Atc "select 'Restored ' || (select count(*) from public.journal_entries) || ' ledger entries, ' || (select count(*) from public.sales) || ' sales and ' || (select count(*) from auth.users) || ' logins. Debits minus credits: ' || (select coalesce(sum(debit - credit), 0) from public.journal_lines)"
if [ -d "$1/files" ]; then
  echo "Now put the uploaded files back (link the new project first with: npx supabase link --project-ref NEW_REF):"
  for b in receipts products; do [ -d "$1/files/$b" ] && echo "  npx supabase storage cp -r $1/files/$b ss:/// --linked --experimental"; done
fi
