import type { Stem as Drawn } from "@/lib/flora";

export type Stem = Drawn & { unit: string };
export type AccountOption = { id: string; name: string; kind: "cash" | "upi" | "bank" | "other"; balance: number; is_active: boolean; at_counter: boolean };
export type PartnerOption = { id: string; slot: number; full_name: string; legal_name?: string | null; phone?: string | null; ownership_pct?: number };
export type Freshness = "fresh" | "good" | "use_soon" | "near_expiry" | "expired" | "discarded" | "used" | "stable";
export type Item = {
  id: string; name: string; category_id: string; category_name: string; category_kind: "flower" | "material"; stock_unit: string; shelf_life_days: number | null;
  low_stock_threshold: number; preferred_supplier_id: string | null; supplier_name: string | null; storage_notes: string | null; is_active: boolean;
  on_hand: number; stock_value: number; avg_cost: number | null; usable: number; expired_quantity: number; look: string | null; tint: string | null; sell_price: number | null; next_expiry: string | null; last_purchase_date: string | null; is_low: boolean;
};
export type Batch = {
  id: string; batch_no: string; item_id: string; item_name: string; item_kind: "flower" | "material"; stock_unit: string; supplier_name: string | null; received_on: string;
  quantity_received: number; quantity_remaining: number; quantity_wasted: number; unit_cost: number; expiry_date: string | null; days_left: number | null; freshness: Freshness; storage_notes: string | null; last_checked_on: string | null;
};
export type Size = {
  id: string; product_id: string; product_name: string; name: string; selling_price: number; category: string; image_path: string | null; is_active: boolean; product_active: boolean; sort: number;
  recipe_id: string | null; material_cost: number | null; missing_cost: boolean; can_make: number | null; recipe: Stem[];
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

/** Usual opening and closing, as "09:00". */
export type Hours = { opens: string; closes: string };
export type BreakKind = "tea" | "lunch" | "dinner" | "other";
export type Pause = { id: string; kind: BreakKind; from: string; to: string | null };
/** One stretch at the counter. Hours worked are the stretch less its breaks. */
export type Turn = { id: string; who: string; from: string; to: string | null; breaks: Pause[] };

// ---- the counter, as the database hands it over in one read
export type Person = { id: string; name: string; role: "partner" | "admin" | "worker" };
export type CounterBatch = { id: string; no: string; left: number; got: number; days: number | null; freshness: Freshness; received: string; checked: string | null };
export type CounterItem = {
  id: string; name: string; category: string; kind: "flower" | "material"; look: string | null; tint: string | null; unit: string; usable: number; on_hand: number; low: boolean; threshold: number;
  sell_price: number | null; cost: number | null; value: number | null; floor: number | null; batches: CounterBatch[];
};
export type Design = { id: string; product_id: string; name: string; size: string; price: number; category: string; image_path: string | null; can_make: number | null; recipe: Stem[]; sold: number };
export type Counter = {
  me: string; boss: boolean; today: string; opened: string; margin: number; closed: string | null; keeper: string | null; people: Person[]; here: { id: string; since: string }[];
  clock: Hours; turns: Turn[]; second: string | null; swap_at: string | null; left_open: { day: string; closes: string } | null; pace: number | null;
  accounts: { id: string; name: string; kind: AccountOption["kind"]; at_counter: boolean }[]; items: CounterItem[]; designs: Design[]; sold: { count: number; total: number }; waiting: number; owed: number;
};
export type SaleCard = {
  id: string; sale_no: string; date: string; sold_at: string | null; total: number; owed: number; status: string; owed_by: string | null; needs_flowers: boolean; by: string; by_id: string; discount: number; late: boolean; paid_by: string[];
  lines: { name: string; size: string | null; kind: "bouquet" | "custom" | "service" | "quick"; quantity: number; asked: number | null; price: number; stems: Stem[] }[];
};
export type Insights = {
  pnl: Pnl; expenses: { name: string; amount: number }[];
  flowers: (Look & { quantity: number; cost: number })[]; wasted: (Look & { quantity: number; cost: number })[];
  designs: { name: string; quantity: number; revenue: number; profit: number; stems: Stem[] }[];
  bargain: { lines: number; lowered: number; asked: number; got: number }; people: { id: string; name: string; sales: number; revenue: number; given_away: number }[];
  shifts: { id: string; name: string; days: number; hours: number }[]; hours: { weekday: number; hour: number; sales: number; revenue: number }[];
  collected: { name: string; kind: string; amount: number }[]; trips: { trips: number; goods: number; travel: number; km: number }; days: { days: number; closed: number; sold_on: number; sales: number };
};
type Look = { id: string; name: string; look: string | null; tint: string | null; category: string; kind: "flower" | "material"; unit: string };
