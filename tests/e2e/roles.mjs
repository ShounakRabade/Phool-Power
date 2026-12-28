// What the worker and the admin can reach, through the screens and straight at the API. Run after story.mjs.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createClient } from "@supabase/supabase-js";
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright"); } catch { return createRequire("/")("playwright"); } })();
if (existsSync(".env.local")) for (const l of readFileSync(".env.local", "utf8").split("\n")) { const [k, ...v] = l.split("="); if (v.length) process.env[k] ??= v.join("=").replaceAll('"', "").trim(); }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, base = "http://127.0.0.1:3000", password = "Marigold-2026!";
if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("Local stack only");
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const browser = await chromium.launch();
const problems = [];
async function enter(who) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "en-IN" }), page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("console", (m) => m.type() === "error" && problems.push(`${who} ${page.url()} ${m.text()}`)); page.on("pageerror", (e) => problems.push(`${who} ${page.url()} ${e.message}`));
  await page.goto(`${base}/login`); await page.getByLabel("Email").fill(`${who}@example.com`); await page.getByLabel("Password").fill(password); await page.getByRole("button", { name: "Sign in" }).click(); await page.waitForURL(`${base}/`); await page.waitForLoadState("networkidle");
  return page;
}
const text = (page) => page.locator("body").innerText();

const w = await enter("worker");
const open = await w.locator("a[href^='/']").evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute("href").split("?")[0]))]);
assert(!open.some((h) => /money|partners|expenses|purchases|settings|reports|trips|payroll/.test(h)), `the worker is offered ${open}`);
await w.goto(`${base}/sales/new`); await w.waitForLoadState("networkidle"); await w.getByRole("button", { name: /^Six roses/ }).first().click(); await w.getByRole("button", { name: "Paid by Cash" }).click(); await w.getByText("₹250 saved. Cash").waitFor();
await w.waitForFunction(() => !Object.entries(localStorage).some(([k, v]) => k.startsWith("pp-outbox") && v !== "[]"), null, { timeout: 15000 });
await w.goto(`${base}/`); await w.getByRole("button", { name: /^Six roses, ₹250/ }).first().click(); await w.getByRole("dialog").getByRole("button", { name: "Cancel sale" }).waitFor(); assert.equal(await w.getByRole("dialog").getByRole("link", { name: "Correct" }).count(), 0);
await w.goto(`${base}/inventory`); await w.locator("main li button").filter({ hasText: "Red rose" }).click(); await w.getByRole("dialog").waitFor(); assert(!/Bought at/.test(await text(w)), "the worker sees what flowers cost");
for (const path of ["/money", "/partners", "/expenses", "/purchases", "/trips", "/closing", "/reports/fin_pnl", "/settings", "/setup", "/sales", "/employees", "/payroll", "/bouquets", "/customers", "/settings/history", "/log"]) { await w.goto(base + path); await w.waitForLoadState("networkidle"); assert.equal(new URL(w.url()).pathname, "/", `the worker can open ${path}`); }
await w.goto(`${base}/guide`); await w.waitForLoadState("networkidle"); assert.equal(new URL(w.url()).pathname, "/guide"); assert(!/Pay a salary|Partner|market trip/i.test(await text(w)), "the worker's guide covers partner screens");
const csv = await w.request.get(`${base}/reports/fin_pnl/csv?from=2026-12-04&to=${today}`); assert(!/csv/.test(csv.headers()["content-type"] ?? ""), "the worker can download reports");
await w.goto(`${base}/`); await w.waitForLoadState("networkidle"); await w.getByRole("button", { name: "Break", exact: true }).click(); await w.getByRole("button", { name: "Tea", exact: true }).click(); await w.getByRole("button", { name: "Back from tea" }).click(); await w.getByText("Welcome back").waitFor(); assert(!/ahead of last|behind last/.test(await text(w)), "the worker sees how the shop is doing");
await w.goto(`${base}/more`); await w.getByRole("button", { name: /Sign out/ }).last().click(); await w.waitForURL(/login/);
console.log("ok the worker sells, sees the shelf and their own sales, and nothing else opens");

const api = createClient(url, key, { auth: { persistSession: false } }); assert(!(await api.auth.signInWithPassword({ email: "worker@example.com", password })).error);
for (const t of ["purchases", "expenses", "partners", "partner_overview", "journal_lines", "sale_overview", "inventory_batches", "item_overview", "employees", "payroll_items", "business_settings", "market_trips", "shift_breaks", "audit_logs", "members", "customers"]) { const { data, error } = await api.from(t).select("*").limit(1); assert(error || data.length === 0, `the worker can read ${t}`); }
for (const [f, a] of [["dashboard", { p_from: today, p_to: today }], ["insights", { p_from: today, p_to: today }], ["record_expense", { p: {} }], ["record_trip", { p: {} }], ["save_member", { p: { request_id: randomUUID() } }], ["member_list", {}], ["close_day", { p: {} }], ["integrity_check", {}], ["fix_shift", { p: { request_id: randomUUID() } }], ["fix_break", { p: { request_id: randomUUID() } }], ["set_shop_days", { p: { request_id: randomUUID(), from: today } }]]) assert((await api.rpc(f, a)).error, `the worker can call ${f}`);
const { data: c, error } = await api.rpc("counter"); assert(!error, error?.message); assert(!/"(cost|value|floor)": ?[0-9]/.test(JSON.stringify(c)), "the till tells the worker what flowers cost");
assert.equal(c.pace, null);
console.log("ok the same holds straight at the API, costs included");

const a = await enter("admin");
for (const path of ["/", "/money", "/partners", "/settings", "/settings/history", "/days", "/closing", "/log", "/guide"]) { await a.goto(base + path); await a.waitForLoadState("networkidle"); assert.equal(new URL(a.url()).pathname, path); assert(!/Something went wrong/.test(await text(a))); }
await a.goto(`${base}/settings`); assert.match(await text(a), /worker@example\.com/);
for (const path of ["/", "/more", "/settings", "/days", "/trips/new", "/log", "/guide"]) { await a.goto(base + path); await a.waitForLoadState("networkidle"); assert(!/admin@example/.test(await text(a)), `${path} shows the admin's email`); }
await a.goto(`${base}/trips/new`); await a.waitForLoadState("networkidle"); await a.locator("main button[aria-pressed]").filter({ hasText: "Red rose" }).click(); await a.getByText("Who went?").waitFor(); assert.equal(await a.getByRole("button", { name: "Admin", exact: true }).count(), 0, "the admin is offered for a market trip");
await a.goto(`${base}/`); await a.waitForLoadState("networkidle"); await a.getByRole("button", { name: "Someone else" }).click(); await a.getByRole("dialog").getByRole("button", { name: "Paddy", exact: true }).waitFor(); assert.equal(await a.getByRole("dialog").getByRole("button", { name: "Admin", exact: true }).count(), 0, "the admin is offered the counter");
console.log("ok the admin opens everything");

// switching a worker off ends their access at once, even with a session still open
const boss = createClient(url, key, { auth: { persistSession: false } }); await boss.auth.signInWithPassword({ email: "admin@example.com", password });
const list = (await boss.rpc("member_list")).data, sunil = list.find((m) => m.role === "worker"); assert(sunil);
const flip = async (is_active) => { const r = await boss.rpc("save_member", { p: { request_id: randomUUID(), ...sunil, is_active } }); assert(!r.error, r.error?.message); };
await flip(false); assert((await api.rpc("counter")).error, "a switched-off worker can still use the till"); await flip(true); assert(!(await api.rpc("counter")).error);
console.log("ok switching a worker off works immediately");
await browser.close();
if (problems.length) { console.error([...new Set(problems)].join("\n")); process.exit(1); }
process.exit(0);
