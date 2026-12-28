import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Till, type Correcting } from "@/components/till";
import { counter, fileUrls, floor, must, shop } from "@/lib/data";
import { sequence } from "@/lib/flora";
import type { SaleCard } from "@/lib/types";

export const metadata = { title: "Sell" };

export default async function Sell({ searchParams }: { searchParams: Promise<{ edit?: string; fill?: string }> }) {
  const q = await searchParams;
  const data = await counter();
  const photos = await fileUrls("products", data.designs.map((d) => d.image_path));

  if (q.fill !== undefined) {
    const { waiting } = await must<{ waiting: SaleCard[] }>((await floor()).rpc("open_sales"));
    if (!waiting.length) redirect("/");
    const first = waiting.find((w) => w.id === q.fill);
    const queue = first ? [first, ...waiting.filter((w) => w !== first)] : waiting;
    return <Till key={queue[0].id} data={data} photos={photos} filling={queue} />;
  }
  if (!q.edit) return <Till data={data} photos={photos} />;

  if (!z.uuid().safeParse(q.edit).success) notFound();
  type Old = { id: string; sale_no: string; sale_date: string; status: string; customer_id: string | null; owed_by: string | null; discount: number; total: number; notes: string | null; needs_flowers: boolean;
    items: { id: string; kind: string; size_id: string | null; recipe_id: string | null; product_name: string; size_name: string | null; quantity: number; unit_price: number; list_price: number | null; line_total: number; sort: number; materials: { item_id: string; quantity: number }[] }[];
    payments: { amount: number; cash_account_id: string; paid_on: string }[] };
  const db = await shop();
  const old = await must<Old | null>(db.from("sales").select("id, sale_no, sale_date, status, customer_id, owed_by, discount, total, notes, needs_flowers, items:sale_items(id, kind, size_id, recipe_id, product_name, size_name, quantity, unit_price, list_price, line_total, sort, materials:sale_item_materials(item_id, quantity)), payments:sale_payments(amount, cash_account_id, paid_on)").eq("id", q.edit).maybeSingle());
  if (!old || old.status !== "active") notFound();
  const lines = [...old.items].sort((a, b) => a.sort - b.sort), quick = lines.find((l) => l.kind === "quick");
  const made = lines.filter((l) => l.kind === "bouquet" || l.kind === "custom").map((l) => {
    const mats = Object.fromEntries(l.materials.map((m) => [m.item_id, Number((m.quantity / l.quantity).toFixed(3))]));
    const design = data.designs.find((d) => d.id === l.size_id);
    // a design whose recipe has changed since is reopened with the stems that really went out
    const plain = Boolean(design && design.recipe.length === l.materials.length && design.recipe.every((r) => mats[r.item_id] === r.quantity));
    return { key: l.id, design: plain ? design!.id : null, name: l.product_name, size: l.size_name && l.size_name !== "Standard" ? l.size_name : "", mats, order: sequence(l.materials.map((m) => ({ item_id: m.item_id, quantity: m.quantity / l.quantity }))), touched: false,
      quantity: l.quantity, asked: l.list_price === null || (plain && design!.price === l.list_price) ? (plain ? "" : String(l.list_price ?? l.unit_price)) : String(l.list_price), agreed: String(l.unit_price), keep: "" };
  });
  const correcting: Correcting = {
    id: old.id, sale_no: old.sale_no, sale_date: old.sale_date, total: old.total, owed_by: old.owed_by ?? "", customer_id: old.customer_id ?? "", payments: old.payments.map((p) => ({ amount: p.amount, cash_account_id: p.cash_account_id, paid_on: p.paid_on })),
    slip: { id: old.id, at: "", bunches: made.length ? made : [{ key: "new", design: null, name: "", size: "", mats: {}, order: [], touched: false, quantity: 1, asked: "", agreed: "", keep: "" }], active: 0, quick: Boolean(quick), amount: quick ? String(quick.line_total) : "",
      extras: lines.filter((l) => l.kind === "service").map((l) => ({ key: l.id, name: l.product_name, amount: String(l.line_total) })), date: old.sale_date, notes: old.notes ?? "" },
  };
  return <Till data={data} photos={photos} correcting={correcting} />;
}
