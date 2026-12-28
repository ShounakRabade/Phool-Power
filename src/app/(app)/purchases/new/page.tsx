import { notFound } from "next/navigation";
import { PurchaseForm, type PurchaseDraft } from "@/components/purchase-form";
import { accounts, must, partners, settings, shop } from "@/lib/data";
import { today } from "@/lib/format";
import type { Item } from "@/lib/types";

export const metadata = { title: "Record purchase" };
export default async function NewPurchase({ searchParams }: { searchParams: Promise<{ item?: string; edit?: string; supplier?: string }> }) {
  const q = await searchParams;
  const [db, info, accts, owners] = await Promise.all([shop(), settings(), accounts(), partners()]);
  const [items, units, suppliers] = await Promise.all([
    must<Item[]>(db.from("item_overview").select("*").eq("is_active", true).order("category_sort").order("name")),
    must<{ item_id: string; unit_name: string; factor: number }[]>(db.from("inventory_item_units").select("item_id, unit_name, factor").order("factor", { ascending: false })),
    must<{ id: string; name: string }[]>(db.from("suppliers").select("id, name").eq("is_active", true).order("name")),
  ]);
  let draft: PurchaseDraft | undefined;
  if (q.edit) {
    type Old = { id: string; purchase_no: string; status: string; purchase_date: string; supplier_id: string | null; bill_no: string | null; notes: string | null; items: { item_id: string; quantity: number; unit_name: string; unit_price: number; sort: number; batch: { expiry_date: string | null }[] }[]; payments: { amount: number; cash_account_id: string | null; partner_id: string | null; paid_on: string }[] };
    const old = await must<Old | null>(db.from("purchases").select("id, purchase_no, status, purchase_date, supplier_id, bill_no, notes, items:purchase_items(item_id, quantity, unit_name, unit_price, sort, batch:inventory_batches(expiry_date)), payments:purchase_payments(amount, cash_account_id, partner_id, paid_on)").eq("id", q.edit).maybeSingle());
    if (!old || old.status !== "active") notFound();
    draft = { id: old.id, purchase_no: old.purchase_no, date: old.purchase_date, supplier_id: old.supplier_id ?? "", bill_no: old.bill_no ?? "", notes: old.notes ?? "",
      lines: old.items.sort((a, b) => a.sort - b.sort).map((l) => ({ item_id: l.item_id, quantity: String(l.quantity), unit_name: l.unit_name, unit_price: String(l.unit_price), expiry_date: l.batch[0]?.expiry_date ?? "" })),
      payments: old.payments.map((p) => ({ amount: String(p.amount), paid_from: p.cash_account_id ? `cash:${p.cash_account_id}` : `partner:${p.partner_id}`, paid_on: p.paid_on })) };
  }
  return <PurchaseForm items={items} units={units} suppliers={suppliers} accounts={accts} partners={owners} today={today()} opened={info.commencement_date} startItem={q.item} startSupplier={q.supplier} draft={draft} />;
}
