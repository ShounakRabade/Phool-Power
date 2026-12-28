export type AccountOption = { id: string; name: string; kind: "cash" | "upi" | "bank" | "other"; balance: number; is_active: boolean };
export type PartnerOption = { id: string; slot: number; full_name: string; phone?: string | null; ownership_pct?: number };
export type Freshness = "fresh" | "good" | "use_soon" | "near_expiry" | "expired" | "discarded" | "used" | "stable";
export type Item = {
  id: string; name: string; category_id: string; category_name: string; category_kind: "flower" | "material"; stock_unit: string; shelf_life_days: number | null;
  low_stock_threshold: number; preferred_supplier_id: string | null; supplier_name: string | null; storage_notes: string | null; is_active: boolean;
  on_hand: number; stock_value: number; avg_cost: number | null; usable: number; expired_quantity: number; next_expiry: string | null; last_purchase_date: string | null; is_low: boolean;
};
export type Batch = {
  id: string; batch_no: string; item_id: string; item_name: string; item_kind: "flower" | "material"; stock_unit: string; supplier_name: string | null; received_on: string;
  quantity_received: number; quantity_remaining: number; quantity_wasted: number; unit_cost: number; expiry_date: string | null; days_left: number | null; freshness: Freshness; storage_notes: string | null; last_checked_on: string | null;
};
export type Size = {
  id: string; product_id: string; product_name: string; name: string; selling_price: number; category: string; image_path: string | null; is_active: boolean; product_active: boolean; sort: number;
  recipe_id: string | null; material_cost: number | null; missing_cost: boolean; can_make: number | null; recipe: { item_id: string; name: string; unit: string; quantity: number }[];
};
export type PartnerSummary = {
  id: string; slot: number; full_name: string; ownership_pct: number; contributed: number; withdrawn: number; paid_personally: number; reimbursed: number; reimbursement_due: number;
  profit_allocated: number; profit_distributed: number; capital_balance: number;
};
export type Pnl = { revenue: number; cogs: number; gross_profit: number; wastage: number; stock_differences: number; operating_expenses: number; salaries: number; cash_differences: number; total_expenses: number; net_profit: number };
export type DaySummary = {
  orders: number; sales: number; collections: { name: string; kind: string; amount: number }[]; receivables_added: number; receivables_total: number; expenses: number; purchases: number;
  consumption: number; wastage: number; payroll_paid: number; advances_paid: number; attendance: Record<string, number>; opening_cash: number; cash_in: number; cash_out: number; expected_cash: number;
};
export type Dashboard = {
  today: string; commencement: string; day: DaySummary; day_pnl: Pnl; month: Pnl; lifetime: Pnl; period: Pnl; period_orders: number;
  receivables: number; payables: number; bills: number; salaries_due: number; inventory_value: number;
  cash: { id: string; name: string; kind: string; balance: number }[];
  low_stock: { id: string; name: string; usable: number; unit: string; threshold: number }[];
  expiring: { id: string; item_id: string; name: string; batch_no: string; quantity: number; unit: string; days_left: number; freshness: Freshness }[];
  bouquets_today: number; staff: number; partners: PartnerSummary[]; daily_revenue: { date: string; revenue: number }[];
  due: { recurring_id: string; month: string; category_id: string; description: string; amount: number; due_on: string }[]; unclosed_yesterday: boolean;
};
