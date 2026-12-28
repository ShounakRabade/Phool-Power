import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { admin, atharva, balance, booksAgree, bouquet, buy, capital, cash, customer, day, fails, item, one, pnl, q, rpc, signIn, stock, supplier, trinetra } from "./harness";

const sale = (lines: Record<string, unknown>[], extra: Record<string, unknown> = {}) => rpc("create_sale", { sale_date: day(1), items: lines, ...extra });
const saleRow = (id: string) => one<{ total: number; amount_paid: number; payment_status: string; cost: number; status: string; sale_no: string }>("select * from sales where id = $1", [id]);

describe("purchases and stock value", () => {
  it("moves money into stock without touching profit", async () => {
    await capital(atharva.partner);
    const rose = await item("Red rose");
    await buy(rose, 100, 10);
    expect(await stock(rose)).toEqual({ on_hand: 100, stock_value: 1000, avg_cost: 10 });
    expect(await balance("1000")).toBe(9000);
    expect((await pnl()).net_profit).toBe(0);
    await booksAgree();
  });

  it("converts bunches to stems and keeps the factor on the purchase", async () => {
    await capital(atharva.partner);
    const rose = await item("Red rose");
    await q("insert into inventory_item_units (item_id, unit_name, factor) values ($1, 'bunch', 20)", [rose]);
    await buy(rose, 3, 200, { unit_name: "bunch" });
    await q("update inventory_item_units set factor = 25 where item_id = $1", [rose]);
    expect(await stock(rose)).toEqual({ on_hand: 60, stock_value: 600, avg_cost: 10 });
    expect(await one("select unit_factor, base_quantity from purchase_items")).toEqual({ unit_factor: 20, base_quantity: 60 });
  });

  it("tracks what is owed to a supplier through part payments and refuses overpayment", async () => {
    await capital(atharva.partner);
    const rose = await item("Red rose");
    const s = await supplier();
    const id = await buy(rose, 100, 10, { supplier_id: s, payments: [{ amount: 400, cash_account_id: cash.cash }] });
    expect(await one("select owed from supplier_overview where id = $1", [s])).toEqual({ owed: 600 });
    await fails(() => rpc("pay_purchase", { purchase_id: id, amount: 601, cash_account_id: cash.cash, paid_on: day(2) }), /Only ₹600.00 is still owed/);
    await rpc("pay_purchase", { purchase_id: id, amount: 600, cash_account_id: cash.cash, paid_on: day(2) });
    expect(await one("select payment_status from purchases")).toEqual({ payment_status: "paid" });
    await booksAgree();
  });

  it("needs a supplier when anything is unpaid", async () => {
    const rose = await item("Red rose");
    await fails(() => buy(rose, 10, 10, { payments: [] }), /Choose the supplier/);
  });

  it("makes a partner-paid purchase a reimbursement, not revenue or capital", async () => {
    const rose = await item("Red rose");
    await buy(rose, 10, 10, { payments: [{ amount: 100, partner_id: trinetra.partner }] });
    expect(await balance("2200", trinetra.partner)).toBe(-100);
    expect(await balance("3000", trinetra.partner)).toBe(0);
    await booksAgree();
  });

  it("cancels an untouched purchase at average cost and refuses once stock is used", async () => {
    await capital(atharva.partner);
    const rose = await item("Red rose");
    const first = await buy(rose, 10, 10);
    const second = await buy(rose, 10, 20);
    await sale([{ kind: "custom", quantity: 1, unit_price: 500, materials: [{ item_id: rose, quantity: 10 }] }], { payments: [{ amount: 500, cash_account_id: cash.cash }] });
    await fails(() => rpc("cancel_purchase", { purchase_id: first, reason: "wrong bill", date: day(2) }), /already been used/);
    await rpc("cancel_purchase", { purchase_id: second, reason: "wrong bill", date: day(2) });
    expect(await stock(rose)).toMatchObject({ on_hand: 0, stock_value: 0 });
    expect(await balance("1000")).toBe(10000 - 100 + 500);
    await booksAgree();
  });
});

describe("sales", () => {
  async function shop() {
    await capital(atharva.partner);
    const rose = await item("Red rose");
    const wrap = await item("Kraft paper", { category: "Wrapping paper", unit: "sheet", shelf: null });
    await buy(rose, 100, 10);
    await buy(wrap, 10, 5);
    return { rose, wrap, small: await bouquet("Classic rose", 300, [[rose, 5], [wrap, 1]]) };
  }

  it("posts revenue, cost and cash, and snapshots price and cost", async () => {
    const { rose, small } = await shop();
    const id = await sale([{ kind: "bouquet", size_id: small, quantity: 2, unit_price: 300 }], { discount: 50, payments: [{ amount: 550, cash_account_id: cash.upi }] });
    expect(await saleRow(id)).toMatchObject({ total: 550, amount_paid: 550, payment_status: "paid", cost: 110 });
    expect(await stock(rose)).toMatchObject({ on_hand: 90, stock_value: 900 });
    expect(await pnl()).toMatchObject({ revenue: 550, cogs: 110, gross_profit: 440, net_profit: 440 });
    const { id: product } = await one<{ id: string }>("select id from bouquet_products");
    await rpc("save_bouquet", { id: product, name: "Renamed", sizes: [{ id: small, name: "Small", selling_price: 999, recipe: [{ item_id: rose, quantity: 50 }] }] });
    expect(await one("select product_name, list_price, unit_price, cost, net_total from sale_items")).toEqual({ product_name: "Classic rose", list_price: 300, unit_price: 300, cost: 110, net_total: 550 });
    expect(await q("select item_name, quantity from sale_item_materials order by 1")).toEqual([{ item_name: "Kraft paper", quantity: 2 }, { item_name: "Red rose", quantity: 10 }]);
    await booksAgree();
  });

  it("splits a payment across accounts", async () => {
    const { small } = await shop();
    const before = await one<{ balance: number }>("select balance from cash_accounts where kind = 'cash'");
    await sale([{ kind: "bouquet", size_id: small, quantity: 1, unit_price: 300 }], { payments: [{ amount: 100, cash_account_id: cash.cash }, { amount: 200, cash_account_id: cash.upi }] });
    expect(await q("select kind, balance from cash_accounts where kind = 'cash' or name = 'UPI Atharva' order by kind")).toEqual([{ kind: "cash", balance: before.balance + 100 }, { kind: "upi", balance: 200 }]);
  });

  it("keeps unpaid balances apart from cash and collects them later", async () => {
    const { small } = await shop();
    const lines = [{ kind: "bouquet", size_id: small, quantity: 1, unit_price: 300 }];
    await fails(() => sale(lines, { payments: [{ amount: 100, cash_account_id: cash.upi }] }), /who owes the balance/);
    const c = await customer();
    const id = await sale(lines, { customer_id: c, payments: [{ amount: 100, cash_account_id: cash.upi }] });
    expect(await saleRow(id)).toMatchObject({ payment_status: "partial" });
    expect(await balance("1100")).toBe(200);
    expect((await pnl()).revenue).toBe(300);
    await fails(() => rpc("collect_payment", { sale_id: id, amount: 201, cash_account_id: cash.upi, paid_on: day(3) }), /more than the ₹200.00 owed/);
    await rpc("collect_payment", { sale_id: id, amount: 200, cash_account_id: cash.upi, paid_on: day(3) });
    expect(await saleRow(id)).toMatchObject({ payment_status: "paid" });
    expect((await pnl()).revenue).toBe(300);
    await booksAgree();
  });

  it("refuses overpayment at the counter", async () => {
    const { small } = await shop();
    await fails(() => sale([{ kind: "bouquet", size_id: small, quantity: 1, unit_price: 300 }], { payments: [{ amount: 301, cash_account_id: cash.cash }] }), /more than/);
  });

  it("records a double-tapped sale once", async () => {
    const { rose, small } = await shop();
    const p = { request_id: randomUUID(), payments: [{ amount: 300, cash_account_id: cash.cash }] };
    const a = await sale([{ kind: "bouquet", size_id: small, quantity: 1, unit_price: 300 }], p);
    const b = await sale([{ kind: "bouquet", size_id: small, quantity: 1, unit_price: 300 }], p);
    expect(b).toBe(a);
    expect(await one("select count(*) n from sales")).toEqual({ n: 1 });
    expect((await stock(rose)).on_hand).toBe(95);
  });

  it("refuses to oversell, names every shortage across lines, and leaves nothing behind", async () => {
    const { rose, wrap, small } = await shop();
    await fails(() => sale([{ kind: "bouquet", size_id: small, quantity: 8, unit_price: 300 }, { kind: "bouquet", size_id: small, quantity: 13, unit_price: 300 }], { payments: [{ amount: 6300, cash_account_id: cash.cash }] }),
      /Kraft paper: 21 needed, 10 usable; Red rose: 105 needed, 100 usable/);
    expect((await stock(rose)).on_hand).toBe(100);
    expect((await stock(wrap)).on_hand).toBe(10);
    expect(await one("select count(*) n from sales")).toEqual({ n: 0 });
  });

  it("rolls everything back when the payment is invalid", async () => {
    const { rose, small } = await shop();
    await fails(() => sale([{ kind: "bouquet", size_id: small, quantity: 1, unit_price: 300 }], { payments: [{ amount: 300, cash_account_id: randomUUID() }] }), /Choose how the customer paid/);
    expect((await stock(rose)).on_hand).toBe(100);
    await booksAgree();
  });

  it.each([[0], [-1], ["abc"], ["NaN"], [""], ["Infinity"], [1.5]])("rejects a quantity of %s", async (quantity) => {
    const { small } = await shop();
    await fails(() => sale([{ kind: "bouquet", size_id: small, quantity, unit_price: 300 }]), /Quantity must be|whole numbers/);
  });

  it("sells custom bouquets from the materials actually used", async () => {
    const { rose, wrap } = await shop();
    const id = await sale([
      { kind: "custom", description: "Birthday box", quantity: 2, unit_price: 700, materials: [{ item_id: rose, quantity: 12 }, { item_id: wrap, quantity: 2 }] },
      { kind: "service", description: "Delivery", quantity: 1, unit_price: 80 },
    ], { payments: [{ amount: 1480, cash_account_id: cash.cash }] });
    expect(await saleRow(id)).toMatchObject({ total: 1480, cost: 260 });
    await fails(() => sale([{ kind: "custom", quantity: 1, unit_price: 700 }]), /Add the flowers and materials/);
    await booksAgree();
  });

  it("cancels on a later day with the refund on that day, and restores the same stock", async () => {
    const { rose, small } = await shop();
    const id = await sale([{ kind: "bouquet", size_id: small, quantity: 1, unit_price: 300 }], { payments: [{ amount: 300, cash_account_id: cash.upi }] });
    await fails(() => rpc("cancel_sale", { sale_id: id, reason: "", date: day(3) }), /short reason/);
    await rpc("cancel_sale", { sale_id: id, reason: "Customer changed their mind", date: day(3), refund_account_id: cash.cash });
    expect(await stock(rose)).toMatchObject({ on_hand: 100, stock_value: 1000 });
    expect((await pnl(day(1), day(1))).revenue).toBe(300);
    expect((await pnl(day(3), day(3))).revenue).toBe(-300);
    expect(await one("select balance from cash_accounts where name = 'UPI Atharva'")).toEqual({ balance: 300 });
    await fails(() => rpc("cancel_sale", { sale_id: id, reason: "again please", date: day(3) }), /already cancelled/);
    const { r } = await one<{ r: { revenue: number }[] }>("select report('sales_daily', $1, $2) r", [day(0), day(5)]);
    expect(r.map((x) => x.revenue)).toEqual([300, -300]);
    await booksAgree();
  });

  it("turns a cancelled bouquet into wastage when the flowers cannot go back", async () => {
    const { rose, small } = await shop();
    const id = await sale([{ kind: "bouquet", size_id: small, quantity: 1, unit_price: 300 }], { payments: [{ amount: 300, cash_account_id: cash.cash }] });
    await rpc("cancel_sale", { sale_id: id, reason: "Not collected", date: day(2), return_stock: false });
    expect((await stock(rose)).on_hand).toBe(95);
    expect(await pnl()).toMatchObject({ revenue: 0, cogs: 0, wastage: 55, net_profit: -55 });
    await booksAgree();
  });

  it("corrects a sale in place, keeping later collections and both versions", async () => {
    const { rose, small } = await shop();
    const c = await customer();
    const id = await sale([{ kind: "bouquet", size_id: small, quantity: 2, unit_price: 300 }], { customer_id: c });
    await rpc("collect_payment", { sale_id: id, amount: 250, cash_account_id: cash.upi, paid_on: day(4) });
    const fixed = await sale([{ kind: "bouquet", size_id: small, quantity: 1, unit_price: 300 }], { customer_id: c, replaces_id: id, payments: [{ amount: 250, cash_account_id: cash.upi, paid_on: day(4) }] });
    expect((await stock(rose)).on_hand).toBe(95);
    expect(await saleRow(fixed)).toMatchObject({ total: 300, amount_paid: 250 });
    expect((await pnl(day(1), day(1))).revenue).toBe(300);
    expect(await one("select sum(amount) n from cash_movements where txn_date = $1", [day(4)])).toEqual({ n: 250 });
    expect(await q("select action from audit_logs where table_name = 'sales' and row_id = $1", [id])).not.toHaveLength(0);
    await booksAgree();
  });

  it("allocates every paisa of an awkward discount", async () => {
    const { small, rose } = await shop();
    await sale([1, 2, 3].map(() => ({ kind: "bouquet", size_id: small, quantity: 1, unit_price: 33.33 })).concat([{ kind: "custom", quantity: 1, unit_price: 0.01, materials: [{ item_id: rose, quantity: 1 }] } as never]), { discount: 10, payments: [{ amount: 90, cash_account_id: cash.cash }] });
    expect(await one("select sum(net_total) n, min(net_total) >= 0 ok from sale_items")).toEqual({ n: 90, ok: true });
    await booksAgree();
  });
});

describe("expiry, FEFO and wastage", () => {
  it("uses the batch that expires first, not the one bought first", async () => {
    await capital(atharva.partner);
    const lily = await item("Lily", { category: "Lilies" });
    await buy(lily, 10, 10, { expiry_date: day(12) });
    await buy(lily, 10, 20, { expiry_date: day(6), purchase_date: day(1) });
    await sale([{ kind: "custom", quantity: 1, unit_price: 500, materials: [{ item_id: lily, quantity: 12 }] }], { payments: [{ amount: 500, cash_account_id: cash.cash }] });
    expect(await q("select quantity_remaining from inventory_batches order by received_on")).toEqual([{ quantity_remaining: 8 }, { quantity_remaining: 0 }]);
    // weighted average for the books: 12 of 20 stems worth 300
    expect((await pnl()).cogs).toBe(180);
    await booksAgree();
  });

  it("falls back to first-in-first-out when nothing expires", async () => {
    await capital(atharva.partner);
    const tape = await item("Tape", { category: "Tape", unit: "roll", shelf: null });
    await buy(tape, 5, 10, { purchase_date: day(1) });
    await buy(tape, 5, 10, { purchase_date: day(0) });
    await sale([{ kind: "custom", quantity: 1, unit_price: 50, materials: [{ item_id: tape, quantity: 6 }] }], { payments: [{ amount: 50, cash_account_id: cash.cash }] });
    expect(await q("select received_on, quantity_remaining from inventory_batches order by received_on")).toEqual([{ received_on: day(0), quantity_remaining: 0 }, { received_on: day(1), quantity_remaining: 4 }]);
  });

  it("will not sell expired flowers or flowers that had not arrived yet", async () => {
    await capital(atharva.partner);
    const lily = await item("Lily");
    await buy(lily, 10, 10, { expiry_date: day(2) });
    await buy(lily, 10, 10, { expiry_date: day(20), purchase_date: day(8) });
    const line = [{ kind: "custom", quantity: 1, unit_price: 50, materials: [{ item_id: lily, quantity: 11 }] }];
    await fails(() => sale(line, { sale_date: day(5) }), /11 needed, 0 usable/);
    await fails(() => sale(line, { sale_date: day(9) }), /11 needed, 10 usable/);
  });

  it("requires a freshness period for flowers", async () => {
    const lily = await item("Lily", { shelf: null });
    await fails(() => buy(lily, 1, 10), /how long the Lily will stay fresh/);
  });

  it("records wastage by batch as its own expense, and can reverse it", async () => {
    await capital(atharva.partner);
    const lily = await item("Lily");
    await buy(lily, 10, 10);
    const { id: batch } = await one<{ id: string }>("select id from inventory_batches");
    await fails(() => rpc("record_wastage", { batch_id: batch, quantity: 11, reason: "wilted", date: day(3) }), /only has 10 stem left/);
    const w = await rpc("record_wastage", { batch_id: batch, quantity: 4, reason: "wilted", date: day(3) });
    expect(await pnl()).toMatchObject({ wastage: 40, cogs: 0, net_profit: -40 });
    await rpc("record_wastage", { batch_id: batch, quantity: 6, reason: "expired", date: day(20) });
    expect(await one("select freshness from batch_overview")).toEqual({ freshness: "discarded" });
    await rpc("reverse_wastage", { wastage_id: w, reason: "Counted twice", date: day(20) });
    expect(await stock(lily)).toMatchObject({ on_hand: 4, stock_value: 40 });
    await booksAgree();
  });

  it("books stock-count differences both ways", async () => {
    await capital(atharva.partner);
    const lily = await item("Lily");
    await buy(lily, 10, 10);
    await rpc("record_stock_count", { item_id: lily, counted_quantity: 7, date: day(2), reason: "Weekly count" });
    await rpc("record_stock_count", { item_id: lily, counted_quantity: 9, date: day(3), reason: "Found behind the cooler" });
    expect(await stock(lily)).toMatchObject({ on_hand: 9, stock_value: 90 });
    expect((await pnl()).stock_differences).toBe(10);
    await booksAgree();
  });

  it("lets a freshness check move the expiry date and keeps the history", async () => {
    await capital(atharva.partner);
    const lily = await item("Lily");
    await buy(lily, 10, 10, { expiry_date: day(1) });
    const { id: batch } = await one<{ id: string }>("select id from inventory_batches");
    await rpc("record_freshness_check", { batch_id: batch, days_left: 2 });
    expect(await one("select freshness, days_left from batch_overview")).toEqual({ freshness: "use_soon", days_left: 2 });
    expect(await one("select previous_expiry from freshness_checks")).toEqual({ previous_expiry: day(1) });
  });
});

describe("expenses and partners", () => {
  const category = async (name: string) => (await one<{ id: string }>("select id from expense_categories where name = $1", [name])).id;

  it("counts a partner-paid expense once and reimburses it separately", async () => {
    await capital(atharva.partner);
    await rpc("create_expense", { expense_date: day(1), category_id: await category("Transport"), description: "Tempo", amount: 350, partner_id: trinetra.partner });
    expect(await pnl()).toMatchObject({ operating_expenses: 350, net_profit: -350 });
    const pay = (amount: number) => rpc("record_partner_transaction", { kind: "reimbursement", partner_id: trinetra.partner, amount, cash_account_id: cash.cash, date: day(2) });
    await fails(() => pay(351), /only owed ₹350.00/);
    await pay(350);
    expect(await pnl()).toMatchObject({ operating_expenses: 350, net_profit: -350 });
    expect(await one("select paid_personally, reimbursed, reimbursement_due from partner_overview where id = $1", [trinetra.partner])).toEqual({ paid_personally: 350, reimbursed: 350, reimbursement_due: 0 });
    const { id } = await one<{ id: string }>("select id from expenses");
    await fails(() => rpc("cancel_expense", { expense_id: id, reason: "duplicate", date: day(3) }), /already been reimbursed/);
    await booksAgree();
  });

  it("will not record the same month's rent twice", async () => {
    await capital(atharva.partner, 40000);
    const due = await one<{ recurring_id: string; month: string; amount: number; due_on: string }>("select * from recurring_due where month = '2026-12-01'");
    expect(due).toMatchObject({ amount: 15000, due_on: "2026-12-04" });
    const rent = async () => rpc("create_expense", { expense_date: day(0), category_id: await category("Rent"), description: "Shop rent", amount: 15000, cash_account_id: cash.cash, recurring_id: due.recurring_id, recurring_month: due.month });
    const id = await rent();
    await fails(rent, /already recorded for December 2026/);
    expect(await q("select * from recurring_due where month = '2026-12-01'")).toEqual([]);
    await rpc("cancel_expense", { expense_id: id, reason: "Paid by cheque instead", date: day(1) });
    expect(await q("select * from recurring_due where month = '2026-12-01'")).toHaveLength(1);
    await booksAgree();
  });

  it("holds an unpaid bill as a liability until it is paid", async () => {
    await capital(atharva.partner);
    const id = await rpc("create_expense", { expense_date: day(1), category_id: await category("Electricity"), description: "Meter", amount: 900, is_unpaid: true });
    expect(await balance("2300")).toBe(-900);
    expect(await balance("1000")).toBe(10000);
    await rpc("pay_expense", { expense_id: id, cash_account_id: cash.cash, paid_on: day(4) });
    expect(await balance("2300")).toBe(0);
    expect((await pnl()).operating_expenses).toBe(900);
    await booksAgree();
  });

  it("refuses salaries as a manual expense", async () => {
    await fails(async () => rpc("create_expense", { expense_date: day(1), category_id: await category("Salaries"), description: "x", amount: 1, cash_account_id: cash.cash }), /recorded from Payroll/);
  });

  it("keeps contributions out of revenue and withdrawals out of expenses", async () => {
    await capital(atharva.partner);
    await capital(trinetra.partner);
    await fails(() => capital(atharva.partner), /already recorded/);
    await rpc("record_partner_transaction", { kind: "withdrawal", partner_id: atharva.partner, amount: 4000, cash_account_id: cash.cash, date: day(2) });
    expect(await pnl()).toMatchObject({ revenue: 0, total_expenses: 0, net_profit: 0 });
    await fails(() => rpc("record_partner_transaction", { kind: "withdrawal", partner_id: atharva.partner, amount: 6000.01, cash_account_id: cash.cash, date: day(2) }), /₹6000.00 of capital left/);
  });

  it("separates profit allocated from profit paid out", async () => {
    await capital(atharva.partner);
    const rose = await item("Red rose");
    await buy(rose, 10, 10);
    await sale([{ kind: "custom", quantity: 1, unit_price: 501.01, materials: [{ item_id: rose, quantity: 10 }] }], { payments: [{ amount: 501.01, cash_account_id: cash.cash }] });
    const give = (amount: number) => rpc("record_partner_transaction", { kind: "profit_distribution", partner_id: trinetra.partner, amount, cash_account_id: cash.cash, date: day(20) });
    await fails(() => give(1), /Allocate profit first/);
    const id = await rpc("allocate_profit", { from: day(0), to: day(10) });
    expect(await q("select profit_allocated, profit_distributed from partner_overview order by slot")).toEqual([{ profit_allocated: 200.51, profit_distributed: 0 }, { profit_allocated: 200.5, profit_distributed: 0 }]);
    await fails(() => rpc("allocate_profit", { from: day(10), to: day(12) }), /already been allocated/);
    await fails(() => give(200.51), /₹200.50 of allocated profit/);
    const { t } = (await admin<{ t: string }>("select private.today()::text t"))[0];
    await rpc("record_partner_transaction", { kind: "profit_distribution", partner_id: trinetra.partner, amount: 100, cash_account_id: cash.cash, date: t });
    await fails(() => rpc("reverse_allocation", { allocation_id: id, reason: "wrong dates" }), /already been paid out/);
    expect((await pnl(day(0), t)).net_profit).toBe(401.01);
    await booksAgree();
  });

  it("never lets an account go below zero", async () => {
    await capital(atharva.partner, 100);
    const rose = await item("Red rose");
    await fails(() => buy(rose, 11, 10), /Cash does not have enough money for this \(short by ₹10.00\)/);
    await fails(() => rpc("transfer_cash", { from_account_id: cash.cash, to_account_id: cash.bank, amount: 101, date: day(1) }), /does not have enough/);
    await rpc("transfer_cash", { from_account_id: cash.cash, to_account_id: cash.bank, amount: 40, date: day(1) });
    expect(await balance("1000")).toBe(100);
    await booksAgree();
  });
});

describe("dates and daily closing", () => {
  it("accepts nothing before opening day or in the future", async () => {
    await fails(() => capital(atharva.partner, 1, cash.cash, "2026-12-03"), /opened on 4 Dec 2026/);
    await fails(() => capital(atharva.partner, 1, cash.cash, "2099-01-01"), /cannot be in the future/);
  });

  it("stores the real date, the entry time and who entered it for historical entries", async () => {
    await signIn(trinetra);
    await capital(atharva.partner);
    const row = await one<{ txn_date: string; entered_by: string; now: boolean }>("select txn_date, entered_by, entered_at = now() as now from partner_transactions");
    expect(row).toEqual({ txn_date: day(0), entered_by: trinetra.partner, now: true });
  });

  it("changes the opening date only with a reason and never past existing entries", async () => {
    await fails(() => rpc("change_commencement_date", { date: day(1), reason: "" }), /reason/);
    await capital(atharva.partner);
    await fails(() => rpc("change_commencement_date", { date: day(1), reason: "Opened later" }), /already entries from 4 Dec 2026/);
    await rpc("change_commencement_date", { date: "2026-12-01", reason: "Soft launch counted" });
    expect(await one("select old_data, new_data, reason, member_id from audit_logs where table_name = 'business_settings' and action = 'update'")).toEqual({
      old_data: { commencement_date: "2026-12-04" }, new_data: { commencement_date: "2026-12-01" }, reason: "Soft launch counted", member_id: atharva.partner });
  });

  it("closes with an explained difference, locks the day, and reopens with a reason", async () => {
    await capital(atharva.partner);
    const { r } = await one<{ r: { expected_cash: number } }>("select day_summary($1) r", [day(0)]);
    expect(r.expected_cash).toBe(10000);
    await fails(() => rpc("close_day", { date: day(0), counted_cash: 9990 }), /Explain the cash difference/);
    await fails(() => rpc("close_day", { date: day(0), counted_cash: 9990, expected_cash: 9000, explanation: "tea and snacks" }), /New entries came in/);
    const id = await rpc("close_day", { date: day(0), counted_cash: 9990, explanation: "Tea and snacks" });
    expect(await pnl()).toMatchObject({ cash_differences: 10, net_profit: -10 });
    expect(await balance("1000")).toBe(9990);
    await fails(() => rpc("record_partner_transaction", { kind: "additional_capital", partner_id: atharva.partner, amount: 5, cash_account_id: cash.cash, date: day(0) }), /is closed/);
    await fails(() => rpc("close_day", { date: day(0), counted_cash: 9990 }), /is closed/);
    await fails(() => rpc("reopen_day", { closing_id: id, reason: " " }), /reason/);
    await rpc("reopen_day", { closing_id: id, reason: "Forgot a sale" });
    expect(await balance("1000")).toBe(10000);
    await rpc("close_day", { date: day(0), counted_cash: 10000 });
    expect(await q("select status, difference from daily_closings order by closed_at, status")).toHaveLength(2);
    await booksAgree();
  });
});
