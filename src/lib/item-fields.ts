import type { FieldSpec, Option } from "@/components/form";
import { stockUnits } from "@/lib/fields";

export const itemFields = (categories: { id: string; name: string; kind: string }[], suppliers: { id: string; name: string }[]): FieldSpec[] => [
  { name: "name", label: "Name", hint: "Be specific: “Red rose, long stem”" },
  { name: "category_id", label: "Category", type: "select", options: categories.map((c): Option => ({ value: c.id, label: c.name })) },
  { name: "stock_unit", label: "Counted in", type: "select", options: stockUnits, half: true },
  { name: "low_stock_threshold", label: "Warn me at", type: "number", optional: true, half: true },
  { name: "shelf_life_days", label: "Stays fresh for", type: "number", unit: "days", optional: true, hint: "Fills in the expiry date on each purchase. Leave empty for things that keep." },
  { name: "preferred_supplier_id", label: "Usual supplier", type: "search", optional: true, options: suppliers.map((s) => ({ value: s.id, label: s.name })) },
  { name: "storage_notes", label: "Storage notes", type: "textarea", optional: true },
];
