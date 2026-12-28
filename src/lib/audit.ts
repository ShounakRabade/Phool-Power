export type AuditRow = { id: number; at: string; action: "insert" | "update" | "delete"; reason: string | null; table_name: string; row_id: string; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; partner: { full_name: string } | null };

const things: Record<string, string> = {
  sales: "Sale", sale_items: "Sale line", sale_payments: "Customer payment", purchases: "Purchase", purchase_items: "Purchase line", purchase_payments: "Supplier payment", inventory_items: "Stock item", inventory_batches: "Batch",
  inventory_item_units: "Purchase unit", inventory_categories: "Category", wastage_records: "Wastage", stock_counts: "Stock count", freshness_checks: "Freshness check", customers: "Customer", suppliers: "Supplier", employees: "Employee",
  employee_attendance: "Attendance", salary_structures: "Salary", payroll_records: "Payroll", payroll_periods: "Payroll month", salary_payments: "Salary payment", employee_advances: "Advance", expenses: "Expense", expense_categories: "Expense category", recurring_expenses: "Regular bill",
  partner_transactions: "Partner entry", profit_allocations: "Profit allocation", cash_accounts: "Account", cash_transfers: "Transfer", daily_closings: "Daily closing", business_settings: "Shop details", partners: "Partner", profiles: "Login", bouquet_products: "Bouquet", bouquet_sizes: "Bouquet size", bouquet_recipes: "Recipe", bouquet_recipe_items: "Recipe line",
};
export const thingName = (t: string) => things[t] ?? t;
const label = (k: string) => { const s = k.replace(/_id$/, "").replaceAll("_", " "); return s[0].toUpperCase() + s.slice(1); };
const show = (v: unknown) => (v === null || v === undefined || v === "" ? "empty" : v === true ? "yes" : v === false ? "no" : typeof v === "object" ? "updated" : String(v));
const isId = (v: unknown) => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(v);

export function describeChange(r: AuditRow): string {
  const thing = thingName(r.table_name);
  if (r.action === "insert") return `${thing} created`;
  if (r.action === "delete") return `${thing} removed`;
  const parts = Object.keys(r.new_data ?? {}).map((k) => { const a = r.old_data?.[k], b = r.new_data?.[k]; return isId(a) || isId(b) ? `${label(k)} changed` : `${label(k)}: ${show(a)} to ${show(b)}`; });
  return `${thing} changed. ${parts.join("; ")}`;
}
