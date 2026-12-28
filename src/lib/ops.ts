import { z } from "zod";

// One schema per thing a partner can do. Used for instant feedback in the form and again on the server.
// The database checks every rule a third time, inside the transaction.

const id = z.uuid("Choose an option");
const optId = z.union([id, z.literal("")]).optional();
const text = (label: string, max = 200) => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const optText = (max = 1000) => z.string().trim().max(max, "This is too long").optional();
const date = z.iso.date("Choose a date");
const optDate = z.union([date, z.literal("")]).optional();
const month = z.string().regex(/^\d{4}-\d{2}-01$/);
const number = (label: string) =>
  z.union([z.string(), z.number()]).refine((v) => String(v).trim() !== "" && Number.isFinite(Number(v)), `${label} must be a number`);
const amount = (label = "Amount") =>
  number(label).refine((v) => Number(v) > 0, `${label} must be more than zero`).refine((v) => /^\d+(\.\d{1,2})?$/.test(String(v).trim()), `${label} can have at most two decimals`);
const amount0 = (label = "Amount") =>
  number(label).refine((v) => Number(v) >= 0, `${label} cannot be negative`).refine((v) => /^\d+(\.\d{1,2})?$/.test(String(v).trim()), `${label} can have at most two decimals`);
const optAmount = (label: string) => z.union([z.literal(""), amount0(label)]).optional();
const quantity = (label = "Quantity") => number(label).refine((v) => Number(v) > 0, `${label} must be more than zero`);
const reason = z.string().trim().min(3, "Give a short reason").max(500);
const request = { request_id: z.uuid() };
const paidFrom = { cash_account_id: optId, partner_id: optId };
const paidOnce = <T extends z.ZodType>(s: T) =>
  s.refine((v) => { const x = v as { cash_account_id?: string; partner_id?: string }; return Boolean(x.cash_account_id) !== Boolean(x.partner_id); }, { path: ["paid_from"], message: "Choose who paid" });

const payment = z.object({ amount: amount("Payment"), ...paidFrom, paid_on: optDate });
const bought = z.object({ item_id: id, quantity: quantity(), unit_name: text("Unit", 30), unit_price: amount0("Unit price"), expiry_date: optDate, storage_notes: optText(300) });
const time = z.string().regex(/^\d{2}:\d{2}$/, "Choose a time");
const optTime = z.union([time, z.literal("")]).optional();
const breakKind = z.enum(["tea", "lunch", "dinner", "other"], "Choose what kind of break");
const material = z.object({ item_id: id, quantity: quantity() });

export const rpcOps = {
  create_sale: z.object({
    ...request, sale_date: date, customer_id: optId, discount: optAmount("Discount"), notes: optText(), replaces_id: optId,
    owed_by: optText(120), sold_at: z.iso.datetime({ offset: true }).optional(),
    items: z.array(z.object({
      kind: z.enum(["bouquet", "custom", "service", "quick"]), list_price: optAmount("Asking price"), save_as: optText(120), size_id: optId, description: optText(120), quantity: quantity(), unit_price: amount0("Price"),
      materials: z.array(material).optional(),
    })).min(1, "Add at least one bouquet").max(50),
    payments: z.array(payment).max(6),
  }),
  collect_payment: z.object({ ...request, sale_id: id, amount: amount(), cash_account_id: id, paid_on: date }),
  cancel_sale: z.object({ ...request, sale_id: id, reason, date, return_stock: z.boolean(), refund_account_id: optId }),
  update_sale_details: z.object({ sale_id: id, customer_id: optId, owed_by: optText(120), notes: optText() }),
  add_sale_flowers: z.object({ ...request, sale_id: id, size_id: optId, materials: z.array(material).optional(), description: optText(120), list_price: optAmount("Asking price"), save_as: optText(120), no_flowers: z.boolean().optional() }),
  set_counter: z.object({ ...request, member_ids: z.array(id).max(10), at: optTime }),
  take_break: z.object({ ...request, member_id: id, kind: z.union([breakKind, z.literal("")]), at: optTime }),
  close_earlier: z.object({ ...request, day: date, time }),
  fix_break: z.object({ ...request, id: optId, shift_id: optId, kind: breakKind.optional(), from: optTime, to: optTime, remove: z.boolean().optional() }).refine((v) => v.remove || (v.from && v.to), { path: ["to"], message: "Set when the break started and ended" }),
  set_my_name: z.object({ ...request, full_name: text("Name", 30) }),
  fix_shift: z.object({ ...request, id: optId, member_id: optId, day: date, from: time, to: time, remove: z.boolean().optional() }).refine((v) => v.remove || v.from < v.to || v.to < "05:00", { path: ["to"], message: "The end is before the start" }),
  set_shop_days: z.object({ ...request, from: date, to: optDate, is_closed: z.union([z.boolean(), z.stringbool()]), reason: optText(120), keeper_id: optId, second_id: optId, swap_at: optTime, opens_at: optTime, closes_at: optTime }),
  save_member: z.object({ ...request, id: optId, full_name: text("Name", 120), email: z.union([z.literal(""), z.email("Check the email address")]), is_active: z.boolean().optional() }),
  record_trip: z.object({
    ...request, trip_date: date, member_id: id, place: text("Market", 120), distance_km: z.union([z.literal(""), number("Distance").refine((v) => Number(v) > 0 && Number(v) < 5000, "Check the distance")]).optional(), notes: optText(300),
    purchases: z.array(z.object({ supplier_id: optId, bill_no: optText(60), items: z.array(bought).min(1).max(60), payments: z.array(payment).max(6) })).max(10),
    travel: z.array(z.object({ category_id: id, description: optText(200), amount: amount(), ...paidFrom, is_unpaid: z.boolean().optional() })).max(5),
  }).refine((v) => v.purchases.length + v.travel.length > 0, { message: "Add what you bought, or what the trip cost" }),
  cancel_trip: z.object({ ...request, trip_id: id, reason, date }),
  create_purchase: z.object({
    ...request, purchase_date: date, supplier_id: optId, bill_no: optText(60), notes: optText(), replaces_id: optId,
    items: z.array(bought).min(1, "Add at least one item").max(60),
    payments: z.array(payment).max(6),
  }),
  pay_purchase: paidOnce(z.object({ ...request, purchase_id: id, amount: amount(), ...paidFrom, paid_on: date })),
  cancel_purchase: z.object({ ...request, purchase_id: id, reason, date }),
  record_wastage: z.object({ ...request, batch_id: id, quantity: quantity(), reason: z.enum(["expired", "damaged", "wilted", "unsold", "quality", "other"], "Choose a reason"), date, employee_id: optId, notes: optText(300) })
    .refine((v) => v.reason !== "other" || v.notes, { path: ["notes"], message: "Say why it was discarded" }),
  reverse_wastage: z.object({ ...request, wastage_id: id, reason, date }),
  record_stock_count: z.object({ ...request, item_id: id, counted_quantity: number("Counted quantity").refine((v) => Number(v) >= 0, "This cannot be negative"), date, reason, expiry_date: optDate }),
  record_freshness_check: z.object({ ...request, batch_id: id, days_left: number("Days left").refine((v) => Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 60, "Enter 0 to 60 days"), notes: optText(300) }),
  save_bouquet: z.object({
    ...request, id: optId, name: text("Name", 120), description: optText(), category: text("Category", 60), image_path: optText(300), is_active: z.boolean(),
    sizes: z.array(z.object({ id: optId, name: text("Size name", 60), selling_price: amount0("Selling price"), recipe: z.array(material) })).min(1, "Add at least one size").max(12),
  }),
  create_expense: z.object({
    ...request, expense_date: date, category_id: id, description: text("Description"), amount: amount(), ...paidFrom, is_unpaid: z.boolean().optional(),
    receipt_path: optText(300), recurring_id: optId, recurring_month: z.union([month, z.literal("")]).optional(),
  }).refine((v) => v.is_unpaid || Boolean(v.cash_account_id) !== Boolean(v.partner_id), { path: ["paid_from"], message: "Choose who paid" }),
  pay_expense: paidOnce(z.object({ ...request, expense_id: id, ...paidFrom, paid_on: date })),
  cancel_expense: z.object({ ...request, expense_id: id, reason, date }),
  update_expense_details: z.object({ expense_id: id, description: text("Description"), receipt_path: optText(300) }),
  record_partner_transaction: z.object({
    ...request, kind: z.enum(["initial_capital", "additional_capital", "withdrawal", "reimbursement", "profit_distribution"]), partner_id: id, amount: amount(), cash_account_id: id, date, notes: optText(300),
  }),
  reverse_partner_transaction: z.object({ ...request, transaction_id: id, reason, date }),
  allocate_profit: z.object({ ...request, from: date, to: date, expected_profit: z.number().optional() }),
  reverse_allocation: z.object({ ...request, allocation_id: id, reason }),
  transfer_cash: z.object({ ...request, from_account_id: id, to_account_id: id, amount: amount(), date, notes: optText(300) })
    .refine((v) => v.from_account_id !== v.to_account_id, { path: ["to_account_id"], message: "Choose a different account" }),
  change_commencement_date: z.object({ date, reason }),
  save_employee: z.object({
    ...request, id: optId, full_name: text("Name", 120), phone: optText(30), role: text("Role", 60), joined_on: date, left_on: optDate, is_active: z.boolean(), notes: optText(),
    basis: z.enum(["monthly", "daily", "hourly", "per_shift", "custom"]), rate: optAmount("Rate"), effective_from: optDate,
  }).refine((v) => v.basis === "custom" || Number(v.rate) > 0, { path: ["rate"], message: "Enter the salary rate" }),
  mark_attendance: z.object({
    date,
    rows: z.array(z.object({
      employee_id: id, status: z.enum(["present", "absent", "half_day", "paid_leave", "unpaid_leave"]),
      hours: z.union([z.literal(""), number("Hours").refine((v) => Number(v) >= 0 && Number(v) <= 24, "Hours must be 0 to 24")]).optional(),
      shifts: z.union([z.literal(""), number("Shifts").refine((v) => Number(v) >= 0 && Number(v) <= 4, "Shifts must be 0 to 4")]).optional(), notes: optText(300),
    })).min(1),
  }),
  confirm_payroll: z.object({
    ...request, employee_id: id, month, base_amount: optAmount("Salary"), bonus: optAmount("Bonus"), deduction: optAmount("Deduction"),
    adjustment: z.union([z.literal(""), number("Adjustment")]).optional(), advance_recovered: optAmount("Advance recovered"), notes: optText(300),
  }),
  reverse_payroll: z.object({ ...request, record_id: id, reason }),
  pay_salary: paidOnce(z.object({ ...request, record_id: id, amount: amount(), ...paidFrom, paid_on: date })),
  reverse_salary_payment: z.object({ ...request, payment_id: id, reason, date }),
  give_advance: paidOnce(z.object({ ...request, employee_id: id, amount: amount(), ...paidFrom, date, notes: optText(300) })),
  reverse_advance: z.object({ ...request, advance_id: id, reason, date }),
  close_day: z.object({ ...request, date, counted_cash: amount0("Counted cash"), expected_cash: z.number(), explanation: optText(500) })
    .refine((v) => Number(v.counted_cash) === v.expected_cash || (v.explanation ?? "").length >= 3, { path: ["explanation"], message: "Explain the difference" }),
  reopen_day: z.object({ ...request, closing_id: id, reason }),
} as const;

// Plain records: written straight to their table under Row Level Security.
const optInt = z.union([z.literal(""), number("Days").refine((v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 365, "Enter 1 to 365 days")]).optional();
export const recordOps = {
  customers: z.object({ full_name: text("Name", 120), notes: optText() }),
  suppliers: z.object({ name: text("Name", 120), phone: optText(30), address: optText(), notes: optText(), is_active: z.boolean().optional() }),
  inventory_categories: z.object({ name: text("Name", 60), kind: z.enum(["flower", "material"]).optional() }),
  inventory_items: z.object({ category_id: id, name: text("Name", 120), stock_unit: text("Stock unit", 30), shelf_life_days: optInt, low_stock_threshold: z.union([z.literal(""), number("Low stock level").refine((v) => Number(v) >= 0, "This cannot be negative")]).optional(), preferred_supplier_id: optId, look: optText(30), tint: optText(30), sell_price: optAmount("Counter price"), storage_notes: optText(300), is_active: z.boolean().optional() }),
  inventory_item_units: z.object({ item_id: id, unit_name: text("Unit", 30), factor: quantity("Quantity per unit") }),
  cash_accounts: z.object({ name: text("Name", 60), kind: z.enum(["upi", "bank", "other"]).optional(), at_counter: z.boolean().optional(), is_active: z.boolean().optional() }),
  expense_categories: z.object({ name: text("Name", 60), is_active: z.boolean().optional() }),
  recurring_expenses: z.object({ category_id: id, description: text("Description"), amount: amount(), starts_on: optDate, ends_on: optDate, due_day: number("Due day").refine((v) => Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 28, "Choose a day from 1 to 28"), is_active: z.boolean().optional() }),
  business_settings: z.object({ business_name: text("Business name", 120).optional(), phone: optText(30), address: optText(), gstin: optText(20), min_margin_pct: number("Margin").refine((v) => Number(v) >= 0 && Number(v) <= 90, "Use 0 to 90").optional(), opens_at: time.optional(), closes_at: time.optional(), skipped_setup_steps: z.array(z.string().max(30)).max(20).optional() }).refine((v) => !v.opens_at || !v.closes_at || v.opens_at < v.closes_at, { path: ["closes_at"], message: "Closing has to be after opening" }),
  partners: z.object({ full_name: text("Name", 30), legal_name: optText(120), phone: optText(30) }),
} as const;

export type RpcOp = keyof typeof rpcOps;
export type RecordOp = keyof typeof recordOps;
export type Op = RpcOp | `save:${RecordOp}`;
export type Result = { ok: true; id: string | null } | { ok: false; message: string; offline?: boolean; fields?: Record<string, string> };

export function check(op: Op, values: unknown): { ok: true; data: Record<string, unknown> } | Extract<Result, { ok: false }> {
  const schema = (op.startsWith("save:") ? recordOps[op.slice(5) as RecordOp] : rpcOps[op as RpcOp]) as z.ZodType | undefined;
  if (!schema) return { ok: false, message: "Unknown action" };
  const r = schema.safeParse(values);
  if (r.success) return { ok: true, data: r.data as Record<string, unknown> };
  const fields: Record<string, string> = {};
  for (const i of r.error.issues) fields[i.path.join(".")] ??= i.message;
  return { ok: false, message: Object.values(fields)[0] ?? "Check the form", fields };
}
