import { expect, it } from "vitest";
import { atharva, booksAgree, bouquet, buy, capital, cash, customer, day, db, item, pnl, q, rpc, supplier, trinetra } from "./harness";

// A deterministic month of messy trading. Whatever succeeds or fails, every sub-ledger must still match the books.
it("keeps the books in agreement through 400 random operations", async () => {
  let seed = 20261204;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <T,>(xs: T[]) => xs[int(0, xs.length - 1)];
  await capital(atharva.partner, 50000);
  await capital(trinetra.partner, 50000, cash.upi);
  const items = [await item("Rose"), await item("Lily", { shelf: 4 }), await item("Ribbon", { category: "Ribbons", unit: "piece", shelf: null })];
  const sizes = [await bouquet("A", 299.99, [[items[0], 5], [items[2], 1]]), await bouquet("B", 777.77, [[items[0], 3], [items[1], 2.5]])];
  const [c, s] = [await customer(), await supplier()];
  const { id: transport } = (await q<{ id: string }>("select id from expense_categories where name = 'Transport'"))[0];
  const accounts = [cash.cash, cash.upi];
  const outcomes = { ok: 0, refused: 0 };
  const ids = async (sql: string) => (await q<{ id: string }>(sql)).map((r) => r.id);
  const ops: (() => Promise<unknown>)[] = [
    () => buy(pick(items), int(1, 60), int(1, 2500) / 100, { purchase_date: day(int(0, 20)), supplier_id: s, payments: rnd() < 0.5 ? [] : [{ amount: 1, partner_id: trinetra.partner }] }),
    () => rpc("create_sale", { sale_date: day(int(0, 24)), customer_id: c, discount: int(0, 5000) / 100, items: [{ kind: "bouquet", size_id: pick(sizes), quantity: int(1, 3), unit_price: int(100, 90000) / 100 }, { kind: "custom", quantity: 1, unit_price: 99.95, materials: [{ item_id: pick(items), quantity: int(1, 40) / 4 }] }], payments: rnd() < 0.4 ? [] : [{ amount: int(1, 9000) / 100, cash_account_id: pick(accounts) }] }),
    async () => rpc("cancel_sale", { sale_id: pick(await ids("select id from sales where status = 'active'")), reason: "random", date: day(24), return_stock: rnd() < 0.5 }),
    async () => rpc("cancel_purchase", { purchase_id: pick(await ids("select id from purchases where status = 'active'")), reason: "random", date: day(24) }),
    async () => rpc("record_wastage", { batch_id: pick(await ids("select id from inventory_batches where quantity_remaining > 0")), quantity: int(1, 10), reason: "wilted", date: day(int(10, 24)) }),
    async () => rpc("reverse_wastage", { wastage_id: pick(await ids("select id from wastage_records where status = 'active'")), reason: "random", date: day(24) }),
    () => rpc("record_stock_count", { item_id: pick(items), counted_quantity: int(0, 80), reason: "random", date: day(24) }),
    async () => rpc("collect_payment", { sale_id: pick(await ids("select id from sales where status = 'active' and amount_paid < total")), amount: int(1, 20000) / 100, cash_account_id: pick(accounts), paid_on: day(24) }),
    async () => rpc("pay_purchase", { purchase_id: pick(await ids("select id from purchases where status = 'active' and amount_paid < total")), amount: int(1, 20000) / 100, cash_account_id: pick(accounts), paid_on: day(24) }),
    () => rpc("create_expense", { expense_date: day(int(0, 24)), category_id: transport, description: "random", amount: int(1, 9999) / 100, partner_id: atharva.partner }),
  ];
  for (let n = 0; n < 400; n++) {
    await db.query("savepoint op");
    try {
      await pick(ops)();
      outcomes.ok++;
    } catch (e) {
      // only refusals written for people are acceptable; anything else is a bug
      const code = (e as { code?: string }).code;
      if (code !== "PP400") throw e;
      outcomes.refused++;
      await db.query("rollback to savepoint op");
    }
    if (n % 40 === 0) await booksAgree();
  }
  await booksAgree();
  const p = await pnl();
  expect(Math.round((p.gross_profit - p.total_expenses - p.net_profit) * 100)).toBe(0);
  expect(outcomes.ok).toBeGreaterThan(150);
}, 120_000);
