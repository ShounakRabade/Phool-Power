import { sequence } from "@/lib/flora";
import { paise, rupees } from "@/lib/money";
import type { CounterItem, Design } from "@/lib/types";

// One customer's order while it is being made. Kept on the phone until it is paid for, so a refresh or a second
// customer never costs anyone their work.
export type Bunch = {
  key: string;
  design: string | null; // the design it started from
  name: string; size: string;
  mats: Record<string, number>; // item id to quantity
  order: string[]; // stems in the order they were added, for the drawing
  touched: boolean; // changed since it was picked from the designs
  quantity: number;
  asked: string; // typed asking price; empty means worked out from the design or the stems
  agreed: string; // empty means the asking price
  keep: string; // name to keep it as a design under
};
export type Extra = { key: string; name: string; amount: string };
export type Slip = { id: string; at: string; bunches: Bunch[]; active: number; extras: Extra[]; amount: string; quick: boolean; date: string; notes: string };

export const newBunch = (): Bunch => ({ key: crypto.randomUUID(), design: null, name: "", size: "", mats: {}, order: [], touched: false, quantity: 1, asked: "", agreed: "", keep: "" });
export const newSlip = (quick = false): Slip => ({ id: crypto.randomUUID(), at: new Date().toISOString(), bunches: [newBunch()], active: 0, extras: [], amount: "", quick, date: "", notes: "" });
export const fromDesign = (d: Design): Bunch => ({
  ...newBunch(), design: d.id, name: d.name, size: d.size === "Standard" ? "" : d.size,
  mats: Object.fromEntries(d.recipe.map((r) => [r.item_id, r.quantity])), order: sequence(d.recipe),
});
export const isEmpty = (b: Bunch) => !Object.keys(b.mats).length;
export const slipEmpty = (s: Slip) => (s.quick ? !s.amount : s.bunches.every(isEmpty) && !s.extras.length);

/** Adds or takes stems. A design that is changed becomes a bouquet of its own. */
export function change(b: Bunch, item: CounterItem, by: number): Bunch {
  const next = Math.max(0, Number(((b.mats[item.id] ?? 0) + by).toFixed(3)));
  const mats = { ...b.mats, [item.id]: next };
  if (!next) delete mats[item.id];
  let order = [...b.order];
  const want = Math.min(60, Math.ceil(next)), have = order.filter((x) => x === item.id).length;
  if (want > have) order = [...order, ...Array<string>(want - have).fill(item.id)];
  for (let i = have; i > want; i--) order.splice(order.lastIndexOf(item.id), 1);
  return { ...b, mats, order, touched: Boolean(b.design) || b.touched };
}

type Shelf = { items: Map<string, CounterItem>; designs: Map<string, Design> };
/** What the seller asks: what they typed, else the design's price adjusted for changed stems, else the stems' counter prices. */
export function asking(b: Bunch, s: Shelf): number | null {
  if (b.asked !== "") return Number(b.asked);
  const d = b.design ? s.designs.get(b.design) : undefined;
  const was = new Map(d?.recipe.map((r) => [r.item_id, r.quantity]) ?? []);
  let sum = d ? paise(d.price) : 0, known = Boolean(d);
  for (const id of new Set([...Object.keys(b.mats), ...was.keys()])) {
    const price = s.items.get(id)?.sell_price, delta = (b.mats[id] ?? 0) - (was.get(id) ?? 0);
    if (delta && price != null) { sum += Math.round(delta * paise(price)); known = true; }
  }
  return known && sum > 0 ? rupees(sum) : null;
}
export const agreed = (b: Bunch, s: Shelf) => (b.agreed !== "" ? Number(b.agreed) : asking(b, s));
/** The lowest price worth accepting, or null when a cost is not known (or not shown to this person). */
export function floorOf(b: Bunch, s: Shelf): number | null {
  const parts = Object.entries(b.mats).map(([id, q]) => { const f = s.items.get(id)?.floor; return f == null ? null : f * q; });
  return parts.length && parts.every((p) => p !== null) ? Math.ceil(parts.reduce<number>((a, p) => a + p!, 0)) : null;
}
export function slipTotal(sl: Slip, s: Shelf): number | null {
  if (sl.quick) return sl.amount === "" ? null : Number(sl.amount);
  let sum = 0;
  for (const b of sl.bunches) { if (isEmpty(b)) continue; const p = agreed(b, s); if (p === null) return null; sum += paise(p) * b.quantity; }
  for (const e of sl.extras) sum += paise(e.amount);
  return rupees(sum);
}
export function needs(slips: Pick<Slip, "bunches" | "quick">[]): Map<string, number> {
  const n = new Map<string, number>();
  for (const s of slips) if (!s.quick) for (const b of s.bunches) for (const [id, q] of Object.entries(b.mats)) n.set(id, (n.get(id) ?? 0) + q * b.quantity);
  return n;
}
/** Names a bouquet after what is mostly in it: "Red rose and Lily". */
export function describe(b: Bunch, items: Map<string, CounterItem>): string {
  if (b.name && !b.touched) return b.name;
  const top = Object.entries(b.mats).map(([id, q]) => ({ i: items.get(id), q })).filter((x) => x.i?.kind === "flower").sort((a, z) => z.q - a.q).slice(0, 2).map((x) => x.i!.name);
  const made = top.length === 2 ? `${top[0]} and ${top[1][0].toLowerCase()}${top[1].slice(1)}` : top[0];
  return b.touched && b.name ? `${b.name}, changed` : made ?? "Custom bouquet";
}
export function saleLines(sl: Slip, s: Shelf) {
  if (sl.quick) return [{ kind: "quick" as const, quantity: 1, unit_price: Number(sl.amount) }];
  return [
    ...sl.bunches.filter((b) => !isEmpty(b)).map((b) => {
      const ask = asking(b, s), price = agreed(b, s) ?? 0;
      if (b.design && !b.touched) return { kind: "bouquet" as const, size_id: b.design, quantity: b.quantity, unit_price: price };
      return { kind: "custom" as const, description: describe(b, s.items), quantity: b.quantity, unit_price: price, list_price: ask ?? "", save_as: b.keep, materials: Object.entries(b.mats).map(([item_id, quantity]) => ({ item_id, quantity })) };
    }),
    ...sl.extras.filter((e) => Number(e.amount) > 0).map((e) => ({ kind: "service" as const, description: e.name.trim() || "Other charge", quantity: 1, unit_price: Number(e.amount) })),
  ];
}
/** Round prices a customer is likely to say, between the floor and the asking price. */
export function roundPrices(ask: number, floor: number | null): number[] {
  const step = ask <= 200 ? 10 : ask <= 600 ? 50 : ask <= 2000 ? 100 : 250;
  const out: number[] = [];
  for (let p = Math.ceil(ask / step) * step - step; p > 0 && out.length < 4; p -= step) if (p < ask && (floor === null || p >= floor)) out.push(p);
  return out;
}
