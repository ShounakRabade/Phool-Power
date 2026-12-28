import { notFound } from "next/navigation";
import { Till, type Draft } from "@/components/till";
import { accounts, fileUrls, must, settings, shop } from "@/lib/data";
import { today } from "@/lib/format";
import type { Item, Size } from "@/lib/types";

export const metadata = { title: "New sale" };

export default async function NewSale({ searchParams }: { searchParams: Promise<{ edit?: string; customer?: string }> }) {
  const q = await searchParams;
  const [db, info, accts] = await Promise.all([shop(), settings(), accounts()]);
  const [sizes, items, customers] = await Promise.all([
    must<Size[]>(db.from("size_overview").select("*").eq("is_active", true).eq("product_active", true).order("category").order("product_name").order("sort")),
    must<Item[]>(db.from("item_overview").select("*").eq("is_active", true).order("category_sort").order("name")),
    must<{ id: string; full_name: string; phone: string | null }[]>(db.from("customers").select("id, full_name, phone").order("full_name")),
  ]);
  let draft: Draft | undefined;
  if (q.edit) {
    type Old = { id: string; sale_no: string; sale_date: string; status: string; customer_id: string | null; discount: number; notes: string | null;
      items: { kind: "bouquet" | "custom" | "service"; size_id: string | null; product_name: string; size_name: string | null; quantity: number; unit_price: number; sort: number; materials: { item_id: string; quantity: number }[] }[];
      payments: { amount: number; cash_account_id: string; paid_on: string }[] };
    const old = await must<Old | null>(db.from("sales").select("id, sale_no, sale_date, status, customer_id, discount, notes, items:sale_items(kind, size_id, product_name, size_name, quantity, unit_price, sort, materials:sale_item_materials(item_id, quantity)), payments:sale_payments(amount, cash_account_id, paid_on)").eq("id", q.edit).maybeSingle());
    if (!old || old.status !== "active") notFound();
    draft = {
      id: old.id, sale_no: old.sale_no, sale_date: old.sale_date, customer_id: old.customer_id ?? "", discount: old.discount ? String(old.discount) : "", notes: old.notes ?? "",
      lines: old.items.sort((a, b) => a.sort - b.sort).map((i) => ({
        kind: i.kind, size_id: i.size_id ?? "", name: i.product_name, size: i.size_name ?? "", quantity: String(i.quantity), unit_price: String(i.unit_price),
        materials: i.kind === "custom" ? i.materials.map((m) => ({ item_id: m.item_id, quantity: String(Number((m.quantity / i.quantity).toFixed(3))) })) : [],
        recipe: i.kind === "bouquet" ? (sizes.find((s) => s.id === i.size_id)?.recipe ?? []) : [],
      })),
      payments: old.payments.map((p) => ({ amount: String(p.amount), cash_account_id: p.cash_account_id, paid_on: p.paid_on })),
    };
  }
  const photos = await fileUrls("products", sizes.map((s) => s.image_path));
  return <Till sizes={sizes} items={items} customers={customers} accounts={accts.filter((a) => a.is_active)} photos={photos} today={today()} opened={info.commencement_date} draft={draft} customer={q.customer} />;
}
