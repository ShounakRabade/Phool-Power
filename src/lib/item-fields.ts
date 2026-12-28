import type { FieldSpec, Option } from "@/components/form";
import { stockUnits } from "@/lib/fields";
import { looks, tints } from "@/lib/flora";

export const itemFields = (categories: { id: string; name: string; kind: string }[], suppliers: { id: string; name: string }[]): FieldSpec[] => [
  { name: "name", label: "Name", hint: "Be specific: “Red rose, long stem”" },
  { name: "category_id", label: "Category", type: "select", options: categories.map((c): Option => ({ value: c.id, label: c.name })) },
  { name: "stock_unit", label: "Counted in", type: "select", options: stockUnits, half: true },
  { name: "sell_price", label: "Counter price for one", type: "money", optional: true, half: true },
  { name: "low_stock_threshold", more: true, label: "Warn me at", type: "number", optional: true },
  { name: "shelf_life_days", label: "Stays fresh for", type: "number", unit: "days", optional: true, hint: "Leave empty for paper, ribbon and other things that keep." },
  { name: "preferred_supplier_id", more: true, label: "Usual supplier", type: "search", optional: true, options: suppliers.map((s) => ({ value: s.id, label: s.name })) },
  { name: "look", more: true, label: "Drawn as", type: "select", optional: true, half: true, options: [{ value: "", label: "Choose from the name" }, ...Object.entries(looks).map(([value, label]) => ({ value, label }))] },
  { name: "tint", more: true, label: "Colour", type: "select", optional: true, half: true, options: [{ value: "", label: "Choose from the name" }, ...Object.entries(tints).map(([value, t]) => ({ value, label: t.label }))] },
  { name: "storage_notes", more: true, label: "Storage notes", type: "textarea", optional: true },
];
