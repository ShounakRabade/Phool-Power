"use client";

import { X } from "lucide-react";
import { NumberInput, SearchSelect } from "@/components/form";
import { withUnit } from "@/lib/format";
import type { Item } from "@/lib/types";

export type Material = { item_id: string; quantity: string };
type Pickable = Pick<Item, "id" | "name" | "stock_unit" | "usable" | "category_name">;

export const itemOptions = (items: Pickable[], stock?: boolean) => items.map((i) => ({ value: i.id, label: i.name, group: i.category_name, hint: stock ? withUnit(i.usable, i.stock_unit) : i.stock_unit }));

/** A list of stock items with quantities: recipes and custom bouquets. */
export function MaterialPicker({ items, value, onChange, showStock }: { items: Pickable[]; value: Material[]; onChange: (m: Material[]) => void; showStock?: boolean }) {
  const left = items.filter((i) => !value.some((m) => m.item_id === i.id));
  return (
    <div>
      <ul className="space-y-2">
        {value.map((m, n) => {
          const item = items.find((i) => i.id === m.item_id);
          return (
            <li key={m.item_id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{item?.name ?? "Archived item"}{showStock && item && <span className="block text-sm font-normal text-soft">{withUnit(item.usable, item.stock_unit)} usable</span>}</span>
              <NumberInput aria-label={`Quantity of ${item?.name}`} value={m.quantity} suffix={item?.stock_unit} onChange={(v) => onChange(value.map((x, i) => (i === n ? { ...x, quantity: v } : x)))} className="w-32 shrink-0" />
              <button type="button" aria-label={`Remove ${item?.name}`} onClick={() => onChange(value.filter((_, i) => i !== n))} className="flex size-9 shrink-0 items-center justify-center text-soft hover:text-burgundy"><X className="size-4" /></button>
            </li>
          );
        })}
      </ul>
      <div className={value.length ? "mt-3" : undefined}>
        <SearchSelect value="" onChange={(id) => id && onChange([...value, { item_id: id, quantity: "1" }])} options={itemOptions(left, showStock)} placeholder={value.length ? "Add another flower or material" : "Add a flower or material"} />
      </div>
    </div>
  );
}
