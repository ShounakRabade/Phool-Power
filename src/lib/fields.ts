import type { FieldSpec, Option } from "@/components/form";
import { called } from "@/lib/format";
import type { AccountOption, PartnerOption } from "@/lib/types";

// Field definitions shared by several pages, so the same question is always asked the same way.
export const accountOptions = (a: AccountOption[]): Option[] => a.filter((x) => x.is_active).map((x) => ({ value: x.id, label: x.name }));

export const paidFromField = (a: AccountOption[], p: PartnerOption[], o: { unpaid?: string; name?: string } = {}): FieldSpec => ({
  name: "paid_from", label: o.name ?? "Paid from", type: "select",
  hint: "If a partner used their own money, choose their name. The shop will owe it back to them.",
  options: [
    ...a.filter((x) => x.is_active).map((x) => ({ value: `cash:${x.id}`, label: `Shop ${x.kind === "cash" ? "cash" : x.name}` })),
    ...p.map((x) => ({ value: `partner:${x.id}`, label: `${called(x.full_name)}'s own money` })),
    ...(o.unpaid ? [{ value: "unpaid:", label: o.unpaid }] : []),
  ],
});
export const reasonField: FieldSpec = { name: "reason", label: "Reason", type: "textarea", hint: "Kept in the history." };
export const dateField = (name: string, label: string, min: string, max: string, half?: boolean): FieldSpec => ({ name, label, type: "date", min, max, half });

export const customerFields: FieldSpec[] = [
  { name: "full_name", label: "Name", hint: "Any name you will recognise: “Office on the corner”" }, { name: "notes", label: "Notes", type: "textarea", optional: true, hint: "What they usually buy, how they like to pay" },
];
export const supplierFields: FieldSpec[] = [
  { name: "name", label: "Name" }, { name: "phone", label: "Phone", type: "tel", optional: true }, { name: "address", label: "Address or market", type: "textarea", optional: true }, { name: "notes", label: "Notes", type: "textarea", optional: true },
];
export const wastageReasons: Option[] = [
  { value: "wilted", label: "Wilted" }, { value: "expired", label: "Expired" }, { value: "damaged", label: "Damaged" }, { value: "unsold", label: "Unsold" }, { value: "quality", label: "Quality issue" }, { value: "other", label: "Other" },
];
export const roles: Option[] = ["Florist", "Shop assistant", "Delivery", "Other"].map((r) => ({ value: r, label: r }));
export const bases: Option[] = [
  { value: "monthly", label: "Monthly salary" }, { value: "daily", label: "Per day worked" }, { value: "hourly", label: "Per hour" }, { value: "per_shift", label: "Per shift" }, { value: "custom", label: "Decided each month" },
];
export const stockUnits: Option[] = ["stem", "bunch", "pack", "piece", "sheet", "roll", "kg", "metre", "box"].map((u) => ({ value: u, label: u }));
export const strings = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "boolean" ? v : v == null ? "" : String(v)])) as Record<string, string | boolean>;
