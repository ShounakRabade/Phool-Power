import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, expect } from "vitest";

// Runs against the local Supabase database only. Every test is one transaction that is rolled back.
const url = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Database tests only run against a local database");
pg.types.setTypeParser(1700, Number);
pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1082, (v) => v);

export let db: pg.Client;
export const atharva = { user: randomUUID(), partner: "" };
export const trinetra = { user: randomUUID(), partner: "" };
export const boss = { user: randomUUID(), partner: "" };
export const worker = { user: randomUUID(), partner: "" };
export const cash: Record<string, string> = {};

export const day = (n: number) => new Date(Date.UTC(2026, 11, 4 + n)).toISOString().slice(0, 10);

export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query(sql, params)).rows as T[];
}
export async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T> {
  return (await q<T>(sql, params))[0];
}
/** Superuser query, for arranging and inspecting data the API roles cannot reach. */
export async function admin<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const role = (await db.query("select current_user")).rows[0].current_user;
  await db.query("reset role");
  try {
    return await q<T>(sql, params);
  } finally {
    // after an error the savepoint rollback in fails() restores the role instead
    await db.query(`set local role ${role}`).catch(() => {});
  }
}
export async function signIn(who: { user: string } | null) {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claims', $1, true)", [who ? JSON.stringify({ sub: who.user, role: "authenticated" }) : ""]);
  await db.query(`set local role ${who ? "authenticated" : "anon"}`);
}
export async function rpc<T = string>(fn: string, p: Record<string, unknown> = {}): Promise<T> {
  const body = { request_id: randomUUID(), ...p };
  return (await one<{ r: T }>(`select public.${fn}($1::jsonb) r`, [JSON.stringify(body)])).r;
}
/** Expects a failure, and that nothing it did survives. */
export async function fails(run: () => Promise<unknown>, message: RegExp) {
  await db.query("savepoint attempt");
  let error: Error | undefined;
  try {
    await run();
    await db.query("set constraints all immediate");
  } catch (e) {
    error = e as Error;
  }
  await db.query("rollback to savepoint attempt");
  expect(error?.message ?? "no error was raised").toMatch(message);
}
export async function booksAgree() {
  await db.query("set constraints all immediate");
  await db.query("set constraints all deferred");
  const rows = await q<{ check_name: string; ok: boolean; ledger: number; records: number }>("select * from public.integrity_check()");
  expect(rows.filter((r) => !r.ok)).toEqual([]);
  const [neg] = await admin("select count(*)::int n from inventory_items i where on_hand <> (select coalesce(sum(quantity_remaining),0) from inventory_batches where item_id = i.id)");
  expect(neg).toEqual({ n: 0 });
}
export const balance = async (account: string, partner: string | null = null) =>
  (await admin<{ b: number }>("select private.balance($1, $2) b", [account, partner]))[0].b;
export const pnl = async (from = day(0), to = day(24)) =>
  (await one<{ r: Record<string, number> }>("select public.report('fin_pnl', $1, $2) r", [from, to])).r;

export async function item(name: string, opts: { category?: string; unit?: string; shelf?: number | null; low?: number } = {}) {
  const id = randomUUID();
  await admin(
    `insert into inventory_items (id, category_id, name, stock_unit, shelf_life_days, low_stock_threshold)
     values ($1, (select id from inventory_categories where name = $2), $3, $4, $5, $6)`,
    [id, opts.category ?? "Roses", name, opts.unit ?? "stem", opts.shelf === undefined ? 10 : opts.shelf, opts.low ?? 0],
  );
  return id;
}
export async function supplier(name = "Dadar flower market") {
  return (await one<{ id: string }>("insert into suppliers (name) values ($1) returning id", [name])).id;
}
export async function customer(name = "Meera") {
  return (await one<{ id: string }>("insert into customers (full_name) values ($1) returning id", [name])).id;
}
export const capital = (partner: string, amount = 10000, account = cash.cash, date = day(0)) =>
  rpc("record_partner_transaction", { kind: "initial_capital", partner_id: partner, amount, cash_account_id: account, date });
export const buy = (item_id: string, quantity: number, unit_price: number, opts: Record<string, unknown> = {}) => {
  const { expiry_date, unit_name, ...rest } = opts;
  return rpc("create_purchase", {
    purchase_date: day(0),
    items: [{ item_id, quantity, unit_price, expiry_date, unit_name }],
    payments: [{ amount: quantity * unit_price, cash_account_id: cash.cash }],
    ...rest,
  });
};
export async function bouquet(name: string, price: number, recipe: [string, number][]) {
  await rpc("save_bouquet", { name, sizes: [{ name: "Small", selling_price: price, recipe: recipe.map(([item_id, quantity]) => ({ item_id, quantity })) }] });
  return (await one<{ id: string }>("select z.id from bouquet_sizes z join bouquet_products p on p.id = z.product_id where p.name = $1", [name])).id;
}
export const stock = (id: string) =>
  one<{ on_hand: number; stock_value: number; avg_cost: number }>("select on_hand, stock_value, avg_cost from inventory_items where id = $1", [id]);

beforeAll(async () => {
  db = new pg.Client(url);
  await db.connect();
});
afterAll(() => db.end());
beforeEach(async () => {
  await db.query("begin");
  await db.query("delete from auth.users; delete from private.member_access; delete from members where role = 'worker'"); // whatever the browser test left behind
  await db.query("insert into members (full_name, role) values ('Helper', 'worker')");
  await db.query("insert into private.member_access select id, case role when 'worker' then 'worker@test.local' when 'admin' then 'admin@test.local' else (select case slot when 1 then 'one' else 'two' end || '@test.local' from partners p where p.id = m.id) end from members m");
  for (const [who, email] of [[atharva, "one@test.local"], [trinetra, "two@test.local"], [boss, "admin@test.local"], [worker, "worker@test.local"]] as const) {
    await db.query("insert into auth.users (id, email) values ($1, $2)", [who.user, email]);
    who.partner = (await db.query("select member_id from profiles where id = $1", [who.user])).rows[0].member_id;
  }
  for (const a of (await db.query("select id, kind from cash_accounts order by sort desc, name desc")).rows) cash[a.kind] = a.id;
  await signIn(atharva);
});
afterEach(() => db.query("rollback"));
