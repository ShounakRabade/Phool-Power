#!/usr/bin/env bash
# Wipes the LOCAL Supabase stack and adds two made-up partner logins for the browser test.
set -euo pipefail
cd "$(dirname "$0")/../.."
npx supabase db reset --local >/dev/null 2>&1
status=$(npx supabase status -o env 2>/dev/null)
key=$(grep -E '^(SERVICE_ROLE_KEY|SECRET_KEY)=' <<<"$status" | head -1 | cut -d'"' -f2)
docker exec -i "$(docker ps --format '{{.Names}}' | grep ^supabase_db_)" psql -U postgres -qc \
  "insert into private.partner_access (slot, email) values (1, 'one@example.com'), (2, 'two@example.com') on conflict (slot) do update set email = excluded.email"
for who in one two; do
  curl -sf --noproxy 127.0.0.1 -o /dev/null -X POST http://127.0.0.1:54321/auth/v1/admin/users -H "apikey: $key" -H "Authorization: Bearer $key" \
    -H 'content-type: application/json' -d "{\"email\":\"$who@example.com\",\"password\":\"Marigold-2026!\",\"email_confirm\":true}"
done
echo "Local stack is clean. Sign in as one@example.com or two@example.com, password Marigold-2026!"
