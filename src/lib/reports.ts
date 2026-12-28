export type Column = { key: string; label: string; type?: "money" | "qty" | "date" | "month" | "datetime" | "percent" | "int" | "word"; total?: boolean };
export type ReportDef = { title: string; about: string; group: "Sales" | "Stock" | "Money" | "Team" | "Partners"; columns: Column[]; undated?: boolean };

const m = (key: string, label: string, total = true): Column => ({ key, label, type: "money", total });
const c = (key: string, label: string, type?: Column["type"]): Column => ({ key, label, type });
const n = (key: string, label: string): Column => ({ key, label, type: "int", total: true });
const period = (label: string, type: Column["type"] = "date"): Column[] => [c("period", label, type), n("orders", "Sales"), m("gross_sales", "Before discount"), m("discounts", "Discounts"), m("revenue", "Revenue"), m("cogs", "Cost of goods"), m("gross_profit", "Gross profit")];

export const reports: Record<string, ReportDef> = {
  fin_pnl: { title: "Profit and loss", about: "What the shop earned and what it cost", group: "Money", columns: [c("line", "Line"), m("amount", "Amount", false)] },
  fin_expenses: { title: "Expenses by category", about: "Rent, salaries and running costs", group: "Money", columns: [c("category", "Category"), m("amount", "Amount")] },
  fin_cashflow: { title: "Cash flow", about: "Money that actually moved, by account", group: "Money", columns: [c("activity", "Activity", "word"), c("account", "Account"), m("money_in", "In"), m("money_out", "Out"), m("amount", "Net")] },
  fin_receivables: { title: "Customers who owe you", about: "Unpaid balances as of now", group: "Money", undated: true, columns: [c("date", "Date", "date"), c("sale", "Sale"), c("customer", "Customer"), c("phone", "Phone"), m("total", "Total"), m("paid", "Paid"), m("owed", "Owed"), c("days", "Days", "int")] },
  fin_payables: { title: "What you owe", about: "Suppliers and unpaid bills as of now", group: "Money", undated: true, columns: [c("date", "Date", "date"), c("reference", "Reference"), c("payee", "Owed to"), m("total", "Total"), m("paid", "Paid"), m("owed", "Owed"), c("days", "Days", "int")] },
  journal: { title: "Full journal", about: "Every double-entry line, for your accountant", group: "Money", columns: [c("entry", "Entry", "int"), c("date", "Date", "date"), c("description", "Description"), c("code", "Code"), c("account", "Account"), m("debit", "Debit"), m("credit", "Credit"), c("entered_by", "Entered by"), c("entered_at", "Entered at", "datetime")] },
  sales_daily: { title: "Sales by day", about: "Revenue, cost and profit each day", group: "Sales", columns: period("Day") },
  sales_weekly: { title: "Sales by week", about: "Weeks start on Monday", group: "Sales", columns: period("Week of") },
  sales_monthly: { title: "Sales by month", about: "Month by month since opening", group: "Sales", columns: period("Month", "month") },
  sales_product: { title: "Sales by product", about: "What sells and what earns", group: "Sales", columns: [c("product", "Product"), c("size", "Size"), { key: "quantity", label: "Sold", type: "qty", total: true }, m("revenue", "Revenue"), m("cogs", "Cost of goods"), m("gross_profit", "Gross profit"), c("margin", "Margin", "percent")] },
  sales_payment: { title: "Payments received", about: "Cash, UPI and bank collections", group: "Sales", columns: [c("account", "Paid by"), n("payments", "Payments"), m("received", "Received"), m("refunded", "Refunded"), m("amount", "Net")] },
  sales_customer: { title: "Sales by customer", about: "Your regulars and walk-ins", group: "Sales", columns: [c("customer", "Customer"), c("phone", "Phone"), n("orders", "Orders"), m("revenue", "Revenue"), m("owed", "Owed")] },
  stock_current: { title: "Stock and value", about: "What is on the shelf now, at average cost", group: "Stock", undated: true, columns: [c("category", "Category"), c("item", "Item"), c("quantity", "In stock", "qty"), c("unit", "Unit"), c("usable", "Usable", "qty"), c("expired", "Expired", "qty"), m("avg_cost", "Average cost", false), m("value", "Value"), c("last_purchase_date", "Last bought", "date"), c("supplier", "Supplier")] },
  stock_purchases: { title: "Stock purchases", about: "Every line bought", group: "Stock", columns: [c("date", "Date", "date"), c("purchase", "Purchase"), c("supplier", "Supplier"), c("item", "Item"), c("quantity", "Quantity", "qty"), c("unit", "Unit"), m("unit_price", "Unit price", false), m("value", "Total"), c("payment_status", "Payment", "word"), c("entered_at", "Entered at", "datetime")] },
  stock_consumption: { title: "Stock used in sales", about: "Flowers and materials that went into bouquets", group: "Stock", columns: [c("item", "Item"), c("quantity", "Used", "qty"), c("unit", "Unit"), m("value", "Cost")] },
  stock_movements: { title: "Stock movements", about: "Every batch movement in order", group: "Stock", columns: [c("date", "Date", "date"), c("item", "Item"), c("batch", "Batch"), c("movement", "Movement", "word"), c("quantity", "Quantity", "qty"), c("unit", "Unit"), m("value", "Value"), c("entered_by", "Entered by"), c("entered_at", "Entered at", "datetime")] },
  stock_expiry: { title: "Expiry", about: "Batches on the shelf, soonest first", group: "Stock", undated: true, columns: [c("item", "Item"), c("batch", "Batch"), c("received_on", "Bought", "date"), c("expiry_date", "Expires", "date"), c("days_left", "Days left", "int"), c("freshness", "Freshness", "word"), c("quantity", "Quantity", "qty"), c("unit", "Unit"), m("batch_cost", "Batch cost")] },
  stock_wastage: { title: "Wastage", about: "What was thrown away and why", group: "Stock", columns: [c("date", "Date", "date"), c("item", "Item"), c("batch", "Batch"), c("quantity", "Quantity", "qty"), c("unit", "Unit"), c("reason", "Reason", "word"), m("value", "Cost"), c("recorded_by", "Noticed by"), c("notes", "Note")] },
  emp_attendance: { title: "Attendance", about: "Days worked by each person", group: "Team", columns: [c("employee", "Employee"), c("role", "Role"), n("present", "Present"), n("half_day", "Half days"), n("absent", "Absent"), n("paid_leave", "Paid leave"), n("unpaid_leave", "Unpaid leave"), { key: "hours", label: "Hours", type: "qty", total: true }, { key: "shifts", label: "Shifts", type: "qty", total: true }] },
  emp_payroll: { title: "Payroll", about: "Salaries confirmed and paid, by month", group: "Team", columns: [c("month", "Month", "month"), c("employee", "Employee"), m("base", "Salary"), m("bonus", "Bonus"), m("deduction", "Deduction"), m("adjustment", "Adjustment"), m("gross", "Total cost"), m("advance_recovered", "Advance taken back"), m("net_payable", "To pay"), m("paid", "Paid"), m("owed", "Owed")] },
  emp_outstanding: { title: "Owed to and by the team", about: "Unpaid salary and advances as of now", group: "Team", undated: true, columns: [c("employee", "Employee"), m("salary_owed", "Salary owed"), m("advance_to_recover", "Advance to take back")] },
  partner_ledger: { title: "Partner ledger", about: "Every entry for each partner. Plus means the shop owes the partner more", group: "Partners", columns: [c("date", "Date", "date"), c("partner", "Partner"), c("account", "Account"), c("description", "Description"), m("amount", "Amount"), c("entered_at", "Entered at", "datetime")] },
};

export function pnlRows(p: Record<string, number>) {
  return [
    { line: "Revenue", amount: p.revenue }, { line: "Cost of goods sold", amount: -p.cogs }, { line: "Gross profit", amount: p.gross_profit },
    { line: "Operating expenses", amount: -p.operating_expenses }, { line: "Salaries", amount: -p.salaries }, { line: "Wastage", amount: -p.wastage },
    { line: "Stock count differences", amount: -p.stock_differences }, { line: "Cash count differences", amount: -p.cash_differences }, { line: "Net operating profit", amount: p.net_profit },
  ].map((r) => ({ ...r, amount: r.amount || 0 })); // -0 reads as a mistake
}
