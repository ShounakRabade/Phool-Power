import { longDate, money } from "@/lib/format";

export type AuditRow = { id: number; at: string; action: "insert" | "update" | "delete"; reason: string | null; table_name: string; row_id: string; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; partner: { full_name: string } | null };

const things: Record<string, string> = {
  sales: "Sale", sale_items: "Sale line", sale_payments: "Customer payment", purchases: "Purchase", purchase_items: "Purchase line", purchase_payments: "Supplier payment", inventory_items: "Stock item", inventory_batches: "Batch",
  inventory_item_units: "Purchase unit", inventory_categories: "Category", wastage_records: "Wastage", stock_counts: "Stock count", freshness_checks: "Freshness check", customers: "Customer", suppliers: "Supplier", employees: "Employee",
  employee_attendance: "Attendance", salary_structures: "Salary", payroll_records: "Payroll", payroll_periods: "Payroll month", salary_payments: "Salary payment", employee_advances: "Advance", expenses: "Expense", expense_categories: "Expense category", recurring_expenses: "Regular bill",
  partner_transactions: "Partner entry", profit_allocations: "Profit allocation", cash_accounts: "Account", cash_transfers: "Transfer", market_trips: "Market trip", shifts: "Shift", shift_breaks: "Break", shop_days: "Shop day", members: "Access", daily_closings: "Daily closing", business_settings: "Shop details", partners: "Partner", profiles: "Login", bouquet_products: "Bouquet", bouquet_sizes: "Bouquet size", bouquet_recipes: "Recipe", bouquet_recipe_items: "Recipe line",
};
export const thingName = (t: string) => things[t] ?? t;
const label = (k: string) => { const s = k.replace(/_id$/, "").replaceAll("_", " "); return s[0].toUpperCase() + s.slice(1); };
// totals the app recalculates by itself, and who/when/why columns that are shown beside the entry
const quiet = /((?<!opens|closes|swap)_at|_by|_reason)$|^(cost|amount_paid|payment_status|stock_returned|cancelled_on|reversed_on|paid_on|cash_account_id|partner_id|needs_flowers|sort|updated_at)$/;
const amounts = /amount|price|total|discount|subtotal|rate|cost|profit|cash/;
const show = (k: string, v: unknown) => (v === null || v === undefined || v === "" ? "empty" : v === true ? "yes" : v === false ? "no" : typeof v === "object" ? "updated" : typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? longDate(v) : typeof v === "number" && amounts.test(k) ? money(v) : String(v));
const isId = (v: unknown) => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(v);

/** What the entry is about, taken from its own saved copy: "Sale PP-1002, ₹600". */
function subject(r: AuditRow): string {
  const d = r.new_data ?? {};
  const name = [d.trip_no, d.sale_no, d.purchase_no, d.expense_no, d.full_name, d.name, d.business_date, d.attended_on, typeof d.kind === "string" ? `(${d.kind.replaceAll("_", " ")})` : null].find((v) => typeof v === "string") as string | undefined;
  const sum = [d.total, d.amount, d.net_profit].find((v) => typeof v === "number") as number | undefined;
  return [thingName(r.table_name), name && ` ${show("", name)}`, typeof d.description === "string" && d.description && !name?.includes(d.description) && `, ${d.description}`, sum !== undefined && `, ${money(sum)}`].filter(Boolean).join("");
}

/** One plain sentence, or null when only recalculated totals moved. */
export function describeChange(r: AuditRow): string | null {
  const thing = thingName(r.table_name);
  if (r.action === "insert") return `${subject(r)}${r.table_name === "daily_closings" ? "" : " added"}`;
  if (r.action === "delete") return `${thing} removed`;
  const was = r.old_data ?? {}, now = r.new_data ?? {};
  if (now.status !== undefined && now.status !== was.status) return `${thing} ${String(now.status)}`;
  const parts = Object.keys(now).filter((k) => !quiet.test(k)).map((k) => (isId(was[k]) || isId(now[k]) ? `${label(k)} changed` : `${label(k)}: ${show(k, was[k])} to ${show(k, now[k])}`));
  if (parts.length) return `${thing} changed. ${parts.join("; ")}`;
  const paid = Number(now.amount_paid) - Number(was.amount_paid);
  if (paid) return paid > 0 ? `Payment of ${money(paid)} recorded` : `Payment of ${money(-paid)} taken back`;
  return now.payment_status === "paid" ? `${thing} paid` : null;
}
