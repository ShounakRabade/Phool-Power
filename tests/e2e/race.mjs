// Both partners at once, over the real API: overselling, double taps, and what a stolen public key can reach.
// Run after story.mjs, against the same local stack.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
if (existsSync(".env.local")) for (const l of readFileSync(".env.local", "utf8").split("\n")) { const [k, ...v] = l.split("="); if (v.length) process.env[k] ??= v.join("=").replaceAll('"', "").trim(); }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Local stack only");
const client = () => createClient(url, key, { auth: { persistSession: false } });
const login = async (email) => { const c = client(); const { error } = await c.auth.signInWithPassword({ email, password: "Marigold-2026!" }); assert(!error, error?.message); return c; };
const [one, two] = await Promise.all(["one@example.com", "two@example.com"].map(login));
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const rows = async (q) => { const { data, error } = await q; assert(!error, error?.message); return data; };
const [upi] = await rows(one.from("cash_accounts").select("id").eq("kind", "upi").limit(1));
const stock = async () => (await rows(one.from("item_overview").select("id, usable").eq("name", "Red rose")))[0];
const start = await stock();
const sale = (n) => ({ request_id: randomUUID(), sale_date: today, items: [{ kind: "custom", description: "Race", quantity: 1, unit_price: 100, materials: [{ item_id: start.id, quantity: n }] }], payments: [{ amount: 100, cash_account_id: upi.id }] });
const sell = (c, p) => c.rpc("create_sale", { p });

const most = Math.floor(start.usable / 2) + 1; // two of these cannot both fit
const pair = await Promise.all([sell(one, sale(most)), sell(two, sale(most))]);
assert.equal(pair.filter((r) => !r.error).length, 1, "exactly one of two competing sales goes through");
assert.match(pair.find((r) => r.error).error.message, /stock|enough|left/i);
assert.equal((await stock()).usable, start.usable - most);
console.log("ok two partners cannot sell the same last flowers:", pair.find((r) => r.error).error.message);

const same = sale(1);
const taps = await Promise.all(Array.from({ length: 5 }, () => sell(one, same)));
assert.equal(new Set(taps.filter((r) => !r.error).map((r) => JSON.stringify(r.data))).size, 1);
assert.equal((await stock()).usable, start.usable - most - 1);
console.log("ok five taps on a payment button make one sale");

const mixed = await Promise.all(Array.from({ length: 12 }, (_, i) => sell(i % 2 ? one : two, sale(1))));
for (const m of new Set(mixed.filter((r) => r.error).map((r) => `${r.error.code} ${r.error.message}`))) console.log("  refused:", m);
const went = mixed.filter((r) => !r.error).length;
assert.equal(went, 12, "nobody is refused while there is stock");
assert.equal((await stock()).usable, start.usable - most - 1 - went);
assert((await rows(one.rpc("integrity_check"))).every((c) => c.ok));
console.log(`ok ${went} of 12 simultaneous sales saved, and the books agree`);

const anon = client();
for (const t of ["sales", "customers", "partners", "audit_logs", "journal_lines", "business_settings", "partner_overview"]) { const { data, error } = await anon.from(t).select("*").limit(1); assert(error || data.length === 0, `anonymous can read ${t}`); }
assert((await sell(anon, sale(1))).error); assert((await anon.rpc("dashboard", { p_from: today, p_to: today })).error);
for (const [t, row] of [["sales", { total: 1 }], ["sale_payments", { amount: 1 }], ["journal_lines", { debit: 1 }], ["daily_closings", { counted_cash: 1 }]]) {
  const { data, error } = await one.from(t).update(row).not("id", "is", null).select(); assert(error || data.length === 0, `a partner can edit ${t} directly`);
  const gone = await one.from(t).delete().not("id", "is", null).select(); assert(gone.error || gone.data.length === 0, `a partner can delete ${t}`);
}
assert((await one.from("audit_logs").delete().gt("id", 0).select()).error);
const { error: up } = await anon.auth.signUp({ email: `x${Date.now()}@example.com`, password: "Marigold-2026!" }); assert(up);
const f = await anon.storage.from("receipts").upload(`${randomUUID()}.png`, new Blob(["x"], { type: "image/png" })); assert(f.error);
console.log("ok strangers read nothing, cannot register or upload; partners cannot edit records behind the app's back");
process.exit(0);
