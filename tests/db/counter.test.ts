import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { admin, atharva, booksAgree, boss, bouquet, buy, capital, cash, day, fails, item, one, pnl, q, rpc, signIn, stock, trinetra, worker } from "./harness";

type Counter = { people: { role: string }[]; boss: boolean; items: { id: string; usable: number; cost: number | null; floor: number | null; value: number | null }[]; designs: { name: string; recipe: unknown[] }[]; here: { id: string }[]; waiting: number; owed: number; accounts: { name: string; at_counter: boolean }[]; closed: string | null };
type Card = { id: string; total: number; owed: number; owed_by: string | null; needs_flowers: boolean; by: string; lines: { name: string; kind: string; asked: number | null; price: number; stems: { name: string; quantity: number }[] }[] };
const counter = async () => (await one<{ r: Counter }>("select counter() r")).r;
const open = async () => (await one<{ r: { owed: Card[]; waiting: Card[] } }>("select open_sales() r")).r;
const now = async () => (await one<{ d: string }>("select private.today() d")).d;

async function stocked() {
  await capital(atharva.partner);
  const rose = await item("Red rose", { shelf: 300 });
  await buy(rose, 100, 10);
  return rose;
}
const quick = async (amount: number, extra: Record<string, unknown> = {}) =>
  rpc("create_sale", { sale_date: await now(), items: [{ kind: "quick", quantity: 1, unit_price: amount }], payments: [{ amount, cash_account_id: cash.cash }], ...extra });

describe("four kinds of access", () => {
  it("gives the admin the books without a share of them", async () => {
    await signIn(boss);
    await capital(atharva.partner);
    expect(await q("select id from partner_overview")).toHaveLength(2);
    expect(await one("select entered_by from partner_transactions")).toEqual({ entered_by: boss.partner });
    await fails(() => capital(boss.partner), /./);
  });
  it("lets a worker sell and look after flowers, and nothing else", async () => {
    const rose = await stocked();
    await bouquet("Classic", 250, [[rose, 5]]);
    const t = await now();
    const [size] = await q<{ id: string }>("select id from bouquet_sizes");
    const [batch] = await q<{ id: string }>("select id from inventory_batches");
    await signIn(worker);
    await rpc("create_sale", { sale_date: t, items: [{ kind: "bouquet", size_id: size.id, quantity: 1, unit_price: 200 }], payments: [{ amount: 200, cash_account_id: cash.cash }] });
    await rpc("record_wastage", { batch_id: batch.id, quantity: 2, reason: "wilted", date: t });
    await rpc("record_freshness_check", { batch_id: batch.id, days_left: 4 });
    const cards = (await one<{ r: Card[] }>("select shelf($1) r", [t])).r;
    expect(cards[0]).toMatchObject({ total: 200, by: "Helper", lines: [{ asked: 250, price: 200, stems: [{ name: "Red rose", quantity: 5 }] }] });
    // every table and view is empty to a worker, whatever the browser asks for
    const names = await admin<{ n: string }>("select tablename n from pg_tables where schemaname = 'public' union select viewname from pg_views where schemaname = 'public'");
    for (const { n } of names) expect(await q(`select * from public.${n}`), n).toEqual([]);
    const allowed = ["add_sale_flowers", "cancel_sale", "collect_payment", "create_sale", "record_freshness_check", "record_wastage", "set_counter", "set_my_name", "take_break", "close_earlier"];
    const fns = await admin<{ n: string }>("select proname n from pg_proc where pronamespace = 'public'::regnamespace and pg_get_function_identity_arguments(oid) = 'p jsonb' and has_function_privilege('authenticated', oid, 'execute')");
    expect(fns.length).toBeGreaterThan(35);
    for (const { n } of fns) if (!allowed.includes(n)) await fails(() => rpc(n, { date: t }), /Only the partners/);
    for (const sql of ["dashboard('2026-12-04', '2026-12-05')", "insights('2026-12-04', '2026-12-05')", "report('journal', '2026-12-04', '2026-12-05')", "integrity_check()", "day_summary('2026-12-04')", "member_list()", "setup_status()", "payroll_sheet('2026-12-01')", "shelf('2026-12-04')"])
      await fails(() => q(`select ${sql}`), /Only the partners/);
    await fails(() => q("insert into customers (full_name) values ('x')"), /row-level security/);
    await signIn(atharva);
    await booksAgree();
  });
  it("never sends a worker a cost, and a floor only once a margin is set", async () => {
    await stocked();
    expect((await counter()).items[0]).toMatchObject({ cost: 10, floor: 10, value: 1000 });
    await signIn(worker);
    expect((await counter()).items[0]).toMatchObject({ usable: 100, cost: null, floor: null, value: null });
    expect(JSON.stringify(await counter())).not.toMatch(/material_cost|avg_cost/);
    await signIn(atharva);
    await q("update business_settings set min_margin_pct = 50 where id");
    await signIn(worker);
    expect((await counter()).items[0]).toMatchObject({ cost: null, floor: 15 });
  });
  it("keeps a worker to today and to their own sales", async () => {
    const id = (await stocked(), await quick(300));
    await signIn(worker);
    const t = await now();
    await fails(() => rpc("create_sale", { sale_date: day(1), items: [{ kind: "quick", quantity: 1, unit_price: 10 }], payments: [{ amount: 10, cash_account_id: cash.cash }] }), /another day/);
    await fails(() => rpc("cancel_sale", { sale_id: id, reason: "typing mistake", date: t }), /Only the partners/);
    const mine = await quick(120);
    await rpc("cancel_sale", { sale_id: mine, reason: "typing mistake", date: t });
  });
  it("adds a worker, and shuts the door the moment access is switched off or the email changes", async () => {
    const id = await rpc("save_member", { full_name: "Asha", email: "Asha@Test.local" });
    const user = { user: randomUUID() };
    await admin("insert into auth.users (id, email) values ($1, 'asha@test.local')", [user.user]);
    await signIn(user);
    expect((await one<{ r: { role: string } }>("select whoami() r")).r.role).toBe("worker");
    await signIn(atharva);
    await rpc("save_member", { id, full_name: "Asha", email: "asha@test.local", is_active: false });
    await signIn(user);
    expect((await one<{ r: unknown }>("select whoami() r")).r).toBeNull();
    await fails(() => q("select counter()"), /Sign in/);
    await signIn(atharva);
    await rpc("save_member", { id, full_name: "Asha", email: "asha.new@test.local", is_active: true });
    await signIn(user);
    await fails(() => q("select counter()"), /Sign in/);
  });

  it("never names the admin", async () => {
    await signIn(atharva);
    expect((await counter()).people.map((p) => p.role)).not.toContain("admin");
    const row = (await one<{ r: { role: string; full_name: string; email: string | null }[] }>("select member_list() r")).r.find((m) => m.role === "admin");
    expect(row).toMatchObject({ full_name: "Admin", email: null });
    await fails(() => admin("update members set full_name = 'Someone' where role = 'admin'"), /members_admin_unnamed/);
  });

  it("lets only the admin touch another manager's access", async () => {
    await fails(() => rpc("save_member", { id: trinetra.partner, full_name: "T", email: "x@test.local" }), /Only the admin/);
    await fails(() => rpc("save_member", { id: atharva.partner, full_name: "A", email: "x@test.local" }), /lock yourself out/);
    await signIn(boss);
    await fails(() => rpc("save_member", { id: boss.partner, full_name: "S", email: "admin@test.local", is_active: false }), /your own access/);
    await fails(() => rpc("save_member", { id: trinetra.partner, full_name: "T", email: "two@test.local", is_active: false }), /cannot be switched off/);
    await rpc("save_member", { id: trinetra.partner, full_name: "Trinetra H", email: "two@test.local" });
    expect(await one("select full_name from partners where id = $1", [trinetra.partner])).toEqual({ full_name: "Trinetra H" });
  });
});

describe("selling in a rush", () => {
  it("logs an amount now and takes the flowers off the shelf later, with the money untouched", async () => {
    const rose = await stocked();
    const id = await quick(500);
    expect(await stock(rose)).toMatchObject({ on_hand: 100 });
    expect((await counter()).waiting).toBe(1);
    expect((await open()).waiting[0]).toMatchObject({ id, total: 500, needs_flowers: true });
    await signIn(worker);
    await fails(() => rpc("add_sale_flowers", { sale_id: id, materials: [{ item_id: rose, quantity: 500 }] }), /Not enough stock/);
    await rpc("add_sale_flowers", { sale_id: id, description: "Rose bunch", materials: [{ item_id: rose, quantity: 12 }] });
    await fails(() => rpc("add_sale_flowers", { sale_id: id, materials: [{ item_id: rose, quantity: 1 }] }), /already has its flowers/);
    await signIn(atharva);
    expect(await stock(rose)).toMatchObject({ on_hand: 88, stock_value: 880 });
    expect(await one("select total, cost, needs_flowers from sales where id = $1", [id])).toEqual({ total: 500, cost: 120, needs_flowers: false });
    expect(await pnl(day(0), await now())).toMatchObject({ revenue: 500, cogs: 120, gross_profit: 380 });
    await booksAgree();
    await rpc("cancel_sale", { sale_id: id, reason: "customer returned it", date: await now() });
    expect(await stock(rose)).toMatchObject({ on_hand: 100, stock_value: 1000 });
    expect(await pnl(day(0), await now())).toMatchObject({ revenue: 0, cogs: 0 });
    await booksAgree();
  });
  it("still fills in flowers after the day was closed, on the next open day", async () => {
    const rose = await stocked();
    const id = await quick(500, { sale_date: day(2) });
    const { r } = await one<{ r: { expected_cash: number } }>("select day_summary($1) r", [day(2)]);
    await rpc("close_day", { date: day(2), counted_cash: r.expected_cash });
    await rpc("add_sale_flowers", { sale_id: id, materials: [{ item_id: rose, quantity: 3 }] });
    expect((await one<{ d: string }>("select max(txn_date) d from journal_entries where source_id = $1", [id])).d).toBe(await now());
    await booksAgree();
  });
  it("can mark a quick sale as having no flowers", async () => {
    await stocked();
    const id = await quick(80);
    await rpc("add_sale_flowers", { sale_id: id, no_flowers: true, description: "Delivery" });
    expect(await q("select kind, product_name from sale_items where sale_id = $1", [id])).toEqual([{ kind: "service", product_name: "Delivery" }]);
    await booksAgree();
  });
  it("saves a retried sale once, however often the phone resends it", async () => {
    await stocked();
    const request_id = randomUUID();
    const a = await quick(150, { request_id }), b = await quick(150, { request_id });
    expect(a).toBe(b);
    expect(await q("select id from sales")).toHaveLength(1);
  });
  it("keeps the time of sale from an offline phone, and ignores an impossible one", async () => {
    await stocked();
    const at = (await one<{ s: Date }>("select date_trunc('second', greatest(now() - interval '20 minutes', private.today()::timestamp at time zone 'Asia/Kolkata')) s")).s;
    const a = await quick(10, { sold_at: at.toISOString() });
    expect((await one<{ s: Date }>("select sold_at s from sales where id = $1", [a])).s.toISOString()).toBe(at.toISOString());
    const b = await quick(10, { sale_date: day(1), sold_at: new Date().toISOString() });
    expect(await one("select sold_at from sales where id = $1", [b])).toEqual({ sold_at: null });
  });
});

describe("bargaining, designs and paying later", () => {
  it("keeps the asking price next to the agreed one", async () => {
    const rose = await stocked();
    const t = await now();
    await bouquet("Classic", 300, [[rose, 5]]);
    const [size] = await q<{ id: string }>("select id from bouquet_sizes");
    await rpc("create_sale", { sale_date: t, discount: 0, items: [
      { kind: "bouquet", size_id: size.id, quantity: 2, unit_price: 250 },
      { kind: "custom", quantity: 1, unit_price: 180, list_price: 200, description: "By hand", materials: [{ item_id: rose, quantity: 4 }] }], payments: [{ amount: 680, cash_account_id: cash.cash }] });
    const { r } = await one<{ r: { bargain: Record<string, number>; people: { given_away: number }[]; flowers: { quantity: number }[] } }>("select insights($1, $2) r", [day(0), t]);
    expect(r.bargain).toEqual({ lines: 2, lowered: 2, asked: 800, got: 680 });
    expect(r.people[0].given_away).toBe(120);
    expect(r.flowers[0].quantity).toBe(14);
    const rows = (await one<{ r: { given_away: number }[] }>("select report('sales_bargain', $1, $2) r", [day(0), t])).r;
    expect(rows.reduce((s, x) => s + x.given_away, 0)).toBe(120);
  });
  it("turns a bouquet made for a customer into a design in the same tap", async () => {
    const rose = await stocked();
    const t = await now();
    const line = { kind: "custom", quantity: 1, unit_price: 220, list_price: 260, save_as: "Evening rose", materials: [{ item_id: rose, quantity: 6 }] };
    await signIn(worker);
    await rpc("create_sale", { sale_date: t, items: [line], payments: [{ amount: 220, cash_account_id: cash.cash }] });
    await fails(() => rpc("create_sale", { sale_date: t, items: [{ ...line, save_as: "evening ROSE" }], payments: [{ amount: 220, cash_account_id: cash.cash }] }), /already a design called/);
    expect((await counter()).designs).toMatchObject([{ name: "Evening rose", price: 260, sold: 1, can_make: 15 }]);
    await signIn(atharva);
    expect(await one("select kind, list_price, unit_price from sale_items")).toEqual({ kind: "bouquet", list_price: 260, unit_price: 220 });
    await booksAgree();
  });
  it("needs only a few words to know who still owes money", async () => {
    await stocked();
    await fails(() => quick(400, { payments: [] }), /who owes the balance/);
    const id = await quick(400, { payments: [{ amount: 100, cash_account_id: cash.cash }], owed_by: "Tall man, blue scooter" });
    expect((await open()).owed[0]).toMatchObject({ id, owed: 300, owed_by: "Tall man, blue scooter" });
    await rpc("collect_payment", { sale_id: id, amount: 300, cash_account_id: cash.cash, paid_on: await now() });
    expect((await open()).owed).toEqual([]);
  });
  it("offers cash and both UPI names at the counter", async () => {
    expect((await counter()).accounts.filter((a) => a.at_counter).map((a) => a.name)).toEqual(["Cash", "UPI Paddy", "UPI Naga Naidu"]);
  });
});

describe("turns, closed days and market trips", () => {
  it("hands the counter over, and credits a sale to whoever is standing there", async () => {
    await stocked();
    await rpc("set_counter", { member_ids: [trinetra.partner] });
    const id = await quick(100);
    expect(await one("select entered_by, served_by from sales where id = $1", [id])).toEqual({ entered_by: atharva.partner, served_by: trinetra.partner });
    await rpc("set_counter", { member_ids: [atharva.partner] });
    expect((await counter()).here.map((h) => h.id)).toEqual([atharva.partner]);
    expect(await q("select id from shifts where ended_at is not null")).toHaveLength(1);
    await rpc("set_counter", { member_ids: [] });
    expect((await counter()).here).toEqual([]);
  });
  it("asks when a forgotten shift ended instead of guessing", async () => {
    await admin("insert into shifts (member_id, started_at, entered_by) values ($1, '2026-12-05T10:00:00+05:30', $1)", [atharva.partner]);
    await fails(() => rpc("set_counter", { member_ids: [atharva.partner] }), /never closed/);
    const [s] = await q<{ id: string }>("select id from shifts");
    await rpc("fix_shift", { id: s.id, day: "2026-12-05", from: "10:00", to: "18:30" });
    const { r } = await one<{ r: { shifts: unknown[] } }>("select insights('2026-12-04', '2026-12-06') r");
    expect(r.shifts).toMatchObject([{ days: 1, hours: 8.5 }]);
    await fails(() => rpc("fix_shift", { id: s.id, day: "2026-12-05", from: "10:00", to: "09:00" }), /before the start/);
  });
  it("marks closed days and whose turn it is", async () => {
    const t = await now();
    await rpc("set_shop_days", { from: t, is_closed: true, reason: "Festival" });
    expect((await counter()).closed).toBe("Festival");
    await rpc("set_shop_days", { from: t, is_closed: false, keeper_id: trinetra.partner });
    expect(await counter()).toMatchObject({ closed: null, keeper: trinetra.partner });
  });
  it("records a market trip as stock plus fuel, and takes both back together", async () => {
    await capital(atharva.partner);
    const rose = await item("Red rose");
    const [fuel] = await q<{ id: string }>("select id from expense_categories where name = 'Fuel'");
    const trip = await rpc("record_trip", { trip_date: day(1), member_id: atharva.partner, place: "Flower market", distance_km: 24,
      purchases: [{ items: [{ item_id: rose, quantity: 50, unit_price: 8 }], payments: [{ amount: 400, cash_account_id: cash.cash }] }],
      travel: [{ category_id: fuel.id, amount: 180, partner_id: atharva.partner }] });
    expect(await one("select goods, travel, went from trip_overview")).toEqual({ goods: 400, travel: 180, went: "Paddy" });
    expect(await stock(rose)).toMatchObject({ on_hand: 50, avg_cost: 8 });
    expect(await pnl()).toMatchObject({ operating_expenses: 180 });
    expect((await one<{ d: number }>("select reimbursement_due d from partner_overview where slot = 1")).d).toBe(180);
    const [p] = await q<{ id: string }>("select id from purchases");
    await rpc("create_purchase", { replaces_id: p.id, purchase_date: day(1), items: [{ item_id: rose, quantity: 40, unit_price: 10 }], payments: [{ amount: 400, cash_account_id: cash.cash }] });
    expect(await one("select goods from trip_overview")).toEqual({ goods: 400 });
    await booksAgree();
    await rpc("cancel_trip", { trip_id: trip, reason: "entered twice", date: day(1) });
    expect(await stock(rose)).toMatchObject({ on_hand: 0 });
    expect(await pnl()).toMatchObject({ operating_expenses: 0 });
    await booksAgree();
  });
  it("leaves nothing behind when part of a trip fails", async () => {
    await capital(atharva.partner);
    const rose = await item("Red rose");
    await fails(() => rpc("record_trip", { trip_date: day(1), member_id: atharva.partner, place: "Market", purchases: [{ items: [{ item_id: rose, quantity: 1, unit_price: 5 }], payments: [{ amount: 5, cash_account_id: cash.cash }] }], travel: [{ category_id: randomUUID(), amount: 5, cash_account_id: cash.cash }] }), /Choose a category/);
    expect(await q("select id from market_trips")).toEqual([]);
    expect(await stock(rose)).toMatchObject({ on_hand: 0 });
  });
});

describe("the shop clock", () => {
  const at = async (member: string, day: string, from: string, to: string | null) =>
    (await admin<{ id: string }>("insert into shifts (member_id, started_at, ended_at, entered_by) values ($1, ($2 || 'T' || $3 || '+05:30')::timestamptz, ($2 || 'T' || $4 || '+05:30')::timestamptz, $1) returning id", [member, day, from, to]))[0].id;
  type Clock = { clock: { opens: string; closes: string }; turns: { who: string; to: string | null; breaks: { kind: string; to: string | null }[] }[]; left_open: { day: string; closes: string } | null; here: { id: string }[] };
  const clock = async () => (await one<{ r: Clock }>("select counter() r")).r;

  it("opens at nine and closes at eleven until someone changes it, or one day differs", async () => {
    expect((await clock()).clock).toEqual({ opens: "09:00", closes: "23:00" });
    await q("update business_settings set opens_at = '10:00', closes_at = '22:30' where id");
    expect((await clock()).clock).toEqual({ opens: "10:00", closes: "22:30" });
    const t = await now();
    await rpc("set_shop_days", { from: t, opens_at: "07:00", closes_at: "20:00" });
    await rpc("set_shop_days", { from: t, keeper_id: trinetra.partner, second_id: atharva.partner, swap_at: "15:30" });
    expect(await clock()).toMatchObject({ clock: { opens: "07:00", closes: "20:00" }, keeper: trinetra.partner, second: atharva.partner, swap_at: "15:30" });
    await rpc("set_shop_days", { from: t, opens_at: "", closes_at: "" });
    expect((await clock()).clock).toEqual({ opens: "10:00", closes: "22:30" });
    await fails(() => rpc("set_shop_days", { from: t, opens_at: "20:00", closes_at: "09:00" }), /after the opening/);
    await fails(() => rpc("set_shop_days", { from: t, keeper_id: atharva.partner, second_id: atharva.partner, swap_at: "15:00" }), /two different people/);
    await fails(() => q("update business_settings set opens_at = '23:30' where id"), /hours_in_order/);
  });
  it("keeps breaks out of the hours worked", async () => {
    const id = await at(atharva.partner, "2026-12-05", "09:00", "17:00");
    await rpc("fix_break", { shift_id: id, kind: "lunch", from: "13:00", to: "13:45" });
    const tea = await rpc("fix_break", { shift_id: id, kind: "tea", from: "16:00", to: "16:15" });
    const hours = async () => (await one<{ r: { shifts: { hours: number }[] } }>("select insights('2026-12-04', '2026-12-06') r")).r.shifts[0].hours;
    expect(await hours()).toBe(7);
    expect((await one<{ r: unknown[] }>("select report('emp_shifts', '2026-12-04', '2026-12-06') r")).r).toMatchObject([{ person: "Paddy", breaks: 60, hours: 7 }]);
    expect((await one<{ r: unknown[] }>("select report('shop_hours', '2026-12-04', '2026-12-06') r")).r).toMatchObject([{ opened: "09:00", closed: "17:00", due_open: "09:00", due_close: "23:00", hours: 8, people: "Paddy" }]);
    await fails(() => rpc("fix_break", { shift_id: id, kind: "tea", from: "13:30", to: "14:00" }), /already a break/);
    await fails(() => rpc("fix_break", { shift_id: id, kind: "tea", from: "16:50", to: "17:10" }), /inside the hours/);
    await fails(() => rpc("fix_shift", { id, day: "2026-12-05", from: "09:00", to: "15:00" }), /break falls outside/);
    await rpc("fix_break", { id: tea, remove: true });
    expect(await hours()).toBe(7.3);
  });
  it("starts and ends a break, and ends it when they leave", async () => {
    await fails(() => rpc("take_break", { member_id: atharva.partner, kind: "tea" }), /not at the counter/);
    await signIn(worker);
    await rpc("set_counter", { member_ids: [atharva.partner] });
    await rpc("take_break", { member_id: atharva.partner, kind: "tea" });
    expect((await clock()).turns).toMatchObject([{ who: atharva.partner, to: null, breaks: [{ kind: "tea", to: null }] }]);
    await fails(() => rpc("take_break", { member_id: atharva.partner, kind: "lunch" }), /already on a break/);
    await rpc("take_break", { member_id: atharva.partner, kind: "" });
    await fails(() => rpc("take_break", { member_id: atharva.partner, kind: "" }), /already ended/);
    await rpc("take_break", { member_id: atharva.partner, kind: "dinner" });
    await rpc("set_counter", { member_ids: [trinetra.partner] });
    const { turns, here } = await clock();
    expect(here).toMatchObject([{ id: trinetra.partner }]);
    expect(turns.flatMap((t) => t.breaks).every((b) => b.to)).toBe(true);
  });
  it("credits a sale to whoever is not at lunch", async () => {
    await stocked();
    await rpc("set_counter", { member_ids: [trinetra.partner, worker.partner] });
    await rpc("take_break", { member_id: trinetra.partner, kind: "lunch" });
    await quick(100);
    expect(await one("select served_by from sales")).toEqual({ served_by: worker.partner });
  });
  it("lets the morning say when last night ended, past midnight too", async () => {
    await at(atharva.partner, "2026-12-05", "18:00", null);
    expect((await clock()).left_open).toEqual({ day: "2026-12-05", closes: "23:00" });
    await signIn(worker);
    await fails(() => rpc("set_counter", { member_ids: [worker.partner] }), /never closed/);
    await fails(() => rpc("close_earlier", { day: "2026-12-05", time: "17:00" }), /later time/);
    await rpc("close_earlier", { day: "2026-12-05", time: "00:20" });
    expect(await admin("select extract(epoch from ended_at - started_at) / 60 mins from shifts")).toMatchObject([{ mins: 380 }]);
    expect((await clock()).left_open).toBeNull();
    await rpc("set_counter", { member_ids: [worker.partner] });
  });
  it("refuses hours that overlap, and a time that has not come", async () => {
    await at(atharva.partner, "2026-12-05", "09:00", "13:00");
    await fails(() => rpc("fix_shift", { member_id: atharva.partner, day: "2026-12-05", from: "12:00", to: "15:00" }), /already have hours/);
    const id = await rpc("fix_shift", { member_id: trinetra.partner, day: "2026-12-05", from: "12:00", to: "15:00" });
    await rpc("fix_shift", { id, remove: true });
    expect(await q("select id from shifts")).toHaveLength(1);
    const [{ m }] = await admin<{ m: string }>("select to_char((now() at time zone 'Asia/Kolkata') + interval '10 minutes', 'HH24:MI') m");
    if (m > "00:10") await fails(() => rpc("set_counter", { member_ids: [atharva.partner], at: m }), /not come yet/);
  });
  it("lets each person choose their own name, and the UPI button follows", async () => {
    expect(await one("select full_name, legal_name from partners where id = $1", [atharva.partner])).toEqual({ full_name: "Paddy", legal_name: "Atharva Pandharpurkar" });
    await rpc("set_my_name", { full_name: "Captain" });
    expect(await one("select full_name from members where id = $1", [atharva.partner])).toEqual({ full_name: "Captain" });
    expect(await q("select id from cash_accounts where name = 'UPI Captain'")).toHaveLength(1);
    await fails(() => rpc("set_my_name", { full_name: "naga naidu" }), /already goes by/);
    await signIn(boss);
    await fails(() => rpc("set_my_name", { full_name: "Someone" }), /always called Admin/);
    await signIn(worker);
    await rpc("set_my_name", { full_name: "Sunny" });
  });
});
