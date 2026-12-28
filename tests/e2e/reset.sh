#!/usr/bin/env bash
# Wipes the LOCAL Supabase stack and adds four made-up logins (two partners, the admin, a worker) for the browser test.
set -euo pipefail
cd "$(dirname "$0")/../.."
npx supabase db reset --local >/dev/null 2>&1
status=$(npx supabase status -o env 2>/dev/null)
key=$(grep -E '^(SERVICE_ROLE_KEY|SECRET_KEY)=' <<<"$status" | head -1 | cut -d'"' -f2)
docker exec -i "$(docker ps --format '{{.Names}}' | grep ^supabase_db_)" psql -U postgres -qc \
  "insert into members (full_name, role) values ('Sunil', 'worker');
   insert into private.member_access select m.id, case m.role when 'partner' then (select case slot when 1 then 'one' else 'two' end from partners p where p.id = m.id) else m.role end || '@example.com' from members m"
for who in one two admin worker; do
  curl -sf --noproxy 127.0.0.1 -o /dev/null -X POST http://127.0.0.1:54321/auth/v1/admin/users -H "apikey: $key" -H "Authorization: Bearer $key" \
    -H 'content-type: application/json' -d "{\"email\":\"$who@example.com\",\"password\":\"Marigold-2026!\",\"email_confirm\":true}"
done
echo "Local stack is clean. Sign in as one@, two@, admin@ or worker@example.com, password Marigold-2026!"
