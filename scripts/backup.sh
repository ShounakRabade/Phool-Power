#!/usr/bin/env bash
# Saves every record, login and uploaded file to backups/<date>/. Needs Docker (the Supabase CLI runs pg_dump in it).
# Usage: DB_URL='postgresql://...' scripts/backup.sh          (add PROJECT_REF=... to save uploaded files too)
#        LOCAL=1 scripts/backup.sh                            (the local test stack)
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
out="backups/$(date +%Y-%m-%d-%H%M)"
mkdir -p "$out"
if [ -n "${LOCAL:-}" ]; then target=(--local); else target=(--db-url "${DB_URL:?Set DB_URL to the connection string from the Supabase dashboard (Connect > Session pooler)}"); fi
npx supabase db dump "${target[@]}" --data-only --use-copy -f "$out/data.sql"
grep -q 'COPY "public"."journal_lines"' "$out/data.sql" || { echo "The dump has no ledger in it. Do not rely on it." >&2; exit 1; }
cp -r supabase/migrations "$out/migrations"
if [ -n "${LOCAL:-}" ]; then files=(--local); elif [ -n "${PROJECT_REF:-}" ]; then npx supabase link --project-ref "$PROJECT_REF" >/dev/null; files=(--linked); fi
if [ -n "${files:-}" ]; then
  for bucket in receipts products; do mkdir -p "$out/files"; npx supabase storage cp -r "ss:///$bucket" "$out/files" "${files[@]}" --experimental || echo "No files copied from $bucket"; done
else echo "Uploaded photos and receipts were not saved. Set PROJECT_REF to include them."; fi
echo "Saved to $out. It holds customer and salary details, so keep it somewhere private."
