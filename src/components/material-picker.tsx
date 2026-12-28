"use client";

import clsx from "clsx";
import { Minus } from "lucide-react";
import { useState } from "react";
import { Bouquet } from "@/components/bouquet";
import { Head } from "@/components/flora";
import { NumberInput } from "@/components/form";
import { appearance, sequence } from "@/lib/flora";
import { qty, withUnit } from "@/lib/format";
import type { Item } from "@/lib/types";

export type Material = { item_id: string; quantity: string };
type Pickable = Pick<Item, "id" | "name" | "stock_unit" | "usable" | "category_name">;
export const itemOptions = (items: Pickable[], stock?: boolean) => items.map((i) => ({ value: i.id, label: i.name, group: i.category_name, hint: stock ? withUnit(i.usable, i.stock_unit) : i.stock_unit }));

/** Build a design by tapping flowers and watching it grow. Amounts can also be typed, for half metres of ribbon. */
export function StemBuilder({ items, value, onChange }: { items: Item[]; value: Material[]; onChange: (m: Material[]) => void }) {
  const [pane, setPane] = useState<"flower" | "material">("flower");
  const by = new Map(items.map((i) => [i.id, i]));
  const stems = value.flatMap((m) => { const i = by.get(m.item_id), quantity = Number(m.quantity); return i && quantity > 0 ? [{ item_id: i.id, quantity, name: i.name, category: i.category_name, kind: i.category_kind, look: i.look, tint: i.tint }] : []; });
  const put = (id: string, n: number) => onChange(n <= 0 ? value.filter((m) => m.item_id !== id) : value.some((m) => m.item_id === id) ? value.map((m) => (m.item_id === id ? { ...m, quantity: String(Number(n.toFixed(3))) } : m)) : [...value, { item_id: id, quantity: String(n) }]);
  return (
    <div className="grid gap-4 sm:grid-cols-[13rem_1fr]">
      <div className="flex h-60 items-center justify-center rounded-lg bg-wine p-3 text-blush sm:h-auto sm:min-h-72">{stems.length ? <Bouquet stems={stems} order={sequence(stems)} live className="h-full max-h-72" /> : "Tap a flower to begin"}</div>
      <div className="min-w-0">
        <div className="mb-2 flex gap-1" role="group" aria-label="What to add">{([["flower", "Flowers"], ["material", "Wraps"]] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={pane === k} onClick={() => setPane(k)} className={clsx("press min-h-10 rounded-md px-3.5 font-semibold", pane === k ? "bg-ink text-white" : "text-soft hover:bg-mist")}>{t}</button>)}</div>
        <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))]">
          {items.filter((i) => i.category_kind === pane).map((i) => {
            const n = Number(value.find((m) => m.item_id === i.id)?.quantity ?? 0);
            return (
              <li key={i.id} className={clsx("relative overflow-hidden rounded-md border", n ? "border-rani" : "border-line")}>
                <button type="button" aria-label={`Add ${i.name}`} onClick={() => put(i.id, n + 1)} className="press flex w-full flex-col items-center px-1 pb-1.5 pt-2"><Head {...appearance({ ...i, category: i.category_name, kind: i.category_kind })} className="size-11" /><span className="mt-1 line-clamp-2 min-h-8 text-center text-xs font-semibold leading-tight">{i.name}</span></button>
                {n > 0 && <span className="flex items-center justify-between bg-rani text-white"><button type="button" aria-label={`One ${i.name} fewer`} onClick={() => put(i.id, n - 1)} className="flex h-9 flex-1 items-center justify-center"><Minus className="size-4" /></button><span className="flex-1 text-center font-bold">{qty(n)}</span></span>}
              </li>
            );
          })}
        </ul>
        {!items.some((i) => i.category_kind === pane) && <p className="py-4 text-soft">Add {pane === "flower" ? "flowers" : "paper and ribbon"} on the Stock page first.</p>}
        {value.length > 0 && <details className="mt-3"><summary className="min-h-9 cursor-pointer text-sm font-semibold text-soft">Type exact amounts</summary><ul className="mt-1 space-y-2">{value.map((m) => { const i = by.get(m.item_id); return <li key={m.item_id} className="flex items-center gap-2"><span className="min-w-0 flex-1">{i?.name ?? "Archived item"}</span><NumberInput aria-label={`Quantity of ${i?.name}`} suffix={i?.stock_unit} className="w-32 shrink-0" value={m.quantity} onChange={(v) => onChange(value.map((x) => (x.item_id === m.item_id ? { ...x, quantity: v } : x)))} /></li>; })}</ul></details>}
      </div>
    </div>
  );
}
