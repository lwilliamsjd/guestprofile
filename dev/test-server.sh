#!/bin/bash
# Serves a throwaway copy of both apps wired to a fake, in-browser database, so changes
# can be clicked through (or tested with Playwright) without touching the live data.
#   ./dev/test-server.sh            -> http://localhost:8770/crm/?u=u1  and  /profiles/?u=u1
# Sales Dashboard: /dashboard/?u=u1
# ?u=u1 Logan (admin), ?u=u2 Freddie (full access), ?u=u3 a client (Profiles only).
# Seed data with: localStorage.setItem("fakedb", JSON.stringify({ meisters: [...], guests: [...], inquiries: [...] }))
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${TMPDIR:-/tmp}/grc-test"
rm -rf "$OUT" && mkdir -p "$OUT"
cp -r "$ROOT/crm" "$ROOT/profiles" "$ROOT/dashboard" "$ROOT/index.html" "$OUT/"
# drop the ?v= cache stamps so every file loads fresh
find "$OUT" -name "*.js" -exec sed -i -E 's#(\.js)\?v=[0-9]+"#\1"#g' {} +
sed -i -E 's#\?v=[0-9]+"#"#g' "$OUT/crm/index.html" "$OUT/profiles/index.html" "$OUT/dashboard/index.html"
cp "$ROOT/dev/fake-supabase.js" "$OUT/crm/js/supabase-client.js"
cp "$ROOT/dev/fake-supabase.js" "$OUT/profiles/js/supabase-client.js"
cp "$ROOT/dev/fake-supabase.js" "$OUT/dashboard/js/supabase-client.js"
echo "Test copy at $OUT, serving on http://localhost:8770 (Ctrl+C to stop)"
cd "$OUT" && python3 -m http.server 8770
