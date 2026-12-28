import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { FormButton } from "@/components/form";
import { History } from "@/components/history";
import { button, Figures, Notice, PageHeader, PaymentTag, Rows, Section } from "@/components/ui";
import { accounts, must, partners, shop } from "@/lib/data";
import { dateField, paidFromField, reasonField } from "@/lib/fields";
import { dateTime, dayOf, longDate, money, qty, shortDate, today, withUnit } from "@/lib/format";

export const metadata = { title: "Purchase" };
type P = {
  id: string; purchase_no: string; purchase_date: string; total: number; amount_paid: number; payment_status: string; status: string; bill_no: string | null; notes: string | null; entered_at: string; cancelled_on: string | null; cancel_reason: string | null; replaces_id: string | null;
  supplier: { id: string; name: string } | null; by: { full_name: string };
  items: { id: string; quantity: number; unit_name: string; unit_factor: number; base_quantity: number; unit_price: number; line_total: number; sort: number; item: { id: string; name: string; stock_unit: string }; batch: { batch_no: string; quantity_received: number; quantity_remaining: number; expiry_date: string | null }[] }[];
  payments: { id: string; paid_on: string; amount: number; is_reversed: boolean; account: { name: string } | null; partner: { full_name: string } | null }[];
};
export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [db, accts, owners] = await Promise.all([shop(), accounts(), partners()]);
  const p = await must<P | null>(db.from("purchases").select("*, supplier:suppliers(id, name), by:members!entered_by(full_name), items:purchase_items(*, item:inventory_items(id, name, stock_unit), batch:inventory_batches(batch_no, quantity_received, quantity_remaining, expiry_date)), payments:purchase_payments(id, paid_on, amount, is_reversed, account:cash_accounts(name), partner:partners!partner_id(full_name))").eq("id", id).maybeSingle());
  if (!p) notFound();
  const newer = await must<{ id: string; purchase_no: string } | null>(db.from("purchases").select("id, purchase_no").eq("replaces_id", id).maybeSingle());
  const t = today(), live = p.status === "active", owed = p.total - p.amount_paid;
  const untouched = p.items.every((i) => i.batch.every((b) => b.quantity_remaining === b.quantity_received));
  return (
    <>
      <PageHeader title={money(p.total)} back={{ href: "/purchases", label: "Purchases" }} note={<span className="flex flex-wrap items-center gap-2">{p.purchase_no}, {longDate(p.purchase_date)}{p.supplier && <>, <Link className={button("link")} href={`/suppliers/${p.supplier.id}`}>{p.supplier.name}</Link></>} <PaymentTag status={p.payment_status} cancelled={!live} /></span>}>
        {live && owed > 0 && <FormButton label="Pay supplier" title="Pay supplier" description={`${money(owed)} is still owed.`} op="pay_purchase" submit="Record payment" success="Payment recorded" extra={{ purchase_id: id }} initial={{ amount: String(owed), paid_on: t }} fields={[{ name: "amount", label: "Amount", type: "money" }, paidFromField(accts, owners), dateField("paid_on", "Date paid", p.purchase_date, t)]} />}
        {live && untouched && <><Link href={`/purchases/new?edit=${id}`} className={button("quiet")}>Correct purchase</Link>
          <FormButton tone="danger" label="Cancel purchase" title={`Cancel ${p.purchase_no}`} description={`The stock comes off the shelf${p.amount_paid > 0 ? " and payments are shown as returned" : ""}.`} op="cancel_purchase" danger submit="Cancel this purchase" success="Purchase cancelled" extra={{ purchase_id: id }} initial={{ date: t }} fields={[reasonField, dateField("date", "Date cancelled", p.purchase_date, t)]} /></>}
      </PageHeader>
      {!live && <div className="mb-6"><Notice tone="bad" action={newer ? <Link className={button("quiet")} href={`/purchases/${newer.id}`}>Open {newer.purchase_no}</Link> : undefined}>Cancelled on {longDate(p.cancelled_on)}. {p.cancel_reason}.</Notice></div>}
      {live && !untouched && <p className="mb-6 max-w-prose text-soft">Some of this stock has been used, so the purchase can no longer be changed. Use a stock count to fix quantities.</p>}
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Items">
          <Rows rows={p.items.sort((a, b) => a.sort - b.sort).map((i) => ({ key: i.id, href: `/inventory/${i.item.id}`, title: i.item.name, value: money(i.line_total), sub: `${money(i.unit_price)} per ${i.unit_name}`,
            meta: `${withUnit(i.quantity, i.unit_name)}${i.unit_factor !== 1 ? ` (${withUnit(i.base_quantity, i.item.stock_unit)})` : ""}. ${i.batch.map((b) => `Batch ${b.batch_no}, ${qty(b.quantity_remaining)} left${b.expiry_date ? `, fresh until ${shortDate(b.expiry_date)}` : ""}`).join(". ")}` }))} />
        </Section>
        <div>
          <Section title="Payments">
            <Rows empty={<p className="panel px-4 py-4 text-soft">Nothing paid yet.</p>} rows={p.payments.map((x) => ({ key: x.id, title: x.account?.name ?? `${x.partner?.full_name}, own money`, meta: shortDate(x.paid_on), value: money(x.amount), sub: x.is_reversed ? "Returned" : undefined, faded: x.is_reversed }))} />
          </Section>
          <Section title="Details"><Figures items={[...(live ? [{ label: "Still owed", value: money(owed) }] : []), { label: "Bill number", value: p.bill_no ?? "Not added" }, { label: "Purchase date", value: longDate(p.purchase_date) }, { label: "Entered", value: dateTime(p.entered_at), note: dayOf(p.entered_at) !== p.purchase_date ? "Added after the day it happened" : undefined }, { label: "Entered by", value: p.by.full_name }]} />{p.notes && <p className="mt-3">{p.notes}</p>}</Section>
          <History table="purchases" id={id} />
        </div>
      </div>
    </>
  );
}
