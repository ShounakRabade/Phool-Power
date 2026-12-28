import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Bouquet } from "@/components/bouquet";
import { FormButton } from "@/components/form";
import { History } from "@/components/history";
import { button, Figures, Notice, PageHeader, PaymentTag, Rows, Section } from "@/components/ui";
import { accounts, must, shop } from "@/lib/data";
import { accountOptions, dateField, reasonField } from "@/lib/fields";
import { dateTime, dayOf, longDate, money, qty, shortDate, today, withUnit } from "@/lib/format";

export const metadata = { title: "Sale" };
type Sale = {
  id: string; sale_no: string; sale_date: string; subtotal: number; discount: number; total: number; amount_paid: number; cost: number; payment_status: string; status: string; notes: string | null; replaces_id: string | null;
  cancelled_on: string | null; cancel_reason: string | null; stock_returned: boolean | null; entered_at: string; by: { full_name: string }; customer_id: string | null; customer: { id: string; full_name: string } | null; owed_by: string | null; needs_flowers: boolean; sold_at: string | null; server: { full_name: string } | null;
  items: { id: string; kind: string; product_name: string; size_name: string | null; quantity: number; unit_price: number; list_price: number | null; line_total: number; net_total: number; cost: number; sort: number; materials: { item_id: string; item_name: string; unit: string; quantity: number; cost: number; item: { name: string; look: string | null; tint: string | null; category: { name: string; kind: string } } }[] }[];
  payments: { id: string; paid_on: string; amount: number; is_reversed: boolean; account: { name: string }; by: { full_name: string } }[];
};

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [db, accts] = await Promise.all([shop(), accounts()]);
  const s = await must<Sale | null>(db.from("sales").select("*, by:members!entered_by(full_name), server:members!served_by(full_name), customer:customers(id, full_name), items:sale_items(*, materials:sale_item_materials(item_id, item_name, unit, quantity, cost, item:inventory_items(name, look, tint, category:inventory_categories(name, kind)))), payments:sale_payments(id, paid_on, amount, is_reversed, account:cash_accounts(name), by:members!entered_by(full_name))").eq("id", id).maybeSingle());
  if (!s) notFound();
  const [customers, newer] = await Promise.all([
    must<{ id: string; full_name: string }[]>(db.from("customers").select("id, full_name").order("full_name")),
    must<{ id: string; sale_no: string } | null>(db.from("sales").select("id, sale_no").eq("replaces_id", id).maybeSingle()),
  ]);
  const t = today(), live = s.status === "active", owed = s.total - s.amount_paid, late = dayOf(s.entered_at) !== s.sale_date;
  const profit = s.total - s.cost, drawn = s.items.filter((i) => i.materials.length);
  return (
    <>
      <PageHeader title={<>{money(s.total)}</>} back={{ href: "/sales", label: "Sales" }} note={<span className="flex flex-wrap items-center gap-2">{s.sale_no}, {longDate(s.sale_date)} <PaymentTag status={s.payment_status} cancelled={!live} /></span>}>
        {live && s.needs_flowers && <Link href={`/sales/new?fill=${id}`} className={button()}>Add the flowers</Link>}
        {live && owed > 0 && <FormButton label="Collect payment" title="Collect payment" description={`${money(owed)} is still to be paid.`} op="collect_payment" submit="Record payment" success="Payment recorded" extra={{ sale_id: id }} initial={{ amount: String(owed), paid_on: t }}
          fields={[{ name: "amount", label: "Amount received", type: "money" }, { name: "cash_account_id", label: "Paid by", type: "select", options: accountOptions(accts) }, dateField("paid_on", "Date received", s.sale_date, t)]} />}
        {live && <Link href={`/sales/new?edit=${id}`} className={button("quiet")}>Correct sale</Link>}
        {live && <FormButton tone="danger" label="Cancel sale" title={`Cancel ${s.sale_no}`} description={s.amount_paid > 0 ? `The ${money(s.amount_paid)} paid will be shown as refunded.` : undefined} op="cancel_sale" danger submit="Cancel this sale" success="Sale cancelled" extra={{ sale_id: id }} initial={{ date: t, return_stock: true }}
          fields={[reasonField, dateField("date", "Date cancelled", s.sale_date, t), { name: "return_stock", label: "Put the flowers and materials back in stock", type: "check", hint: "Untick if they cannot be reused. They will be recorded as wastage." },
            ...(s.amount_paid > 0 ? [{ name: "refund_account_id", label: "Refund from", type: "select" as const, options: [{ value: "", label: "Same way it was paid" }, ...accountOptions(accts)] }] : [])]} />}
      </PageHeader>
      {!live && <div className="mb-6"><Notice tone="bad" action={newer ? <Link className={button("quiet")} href={`/sales/${newer.id}`}>Open {newer.sale_no}</Link> : undefined}>Cancelled on {longDate(s.cancelled_on)}. {s.cancel_reason}. {s.stock_returned ? "Stock was returned to the shelf." : "The materials were recorded as wastage."}</Notice></div>}
      {s.replaces_id && <div className="mb-6"><Notice tone="info" action={<Link className={button("quiet")} href={`/sales/${s.replaces_id}`}>See original</Link>}>This is a corrected version of an earlier entry.</Notice></div>}
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          {drawn.length > 0 && <div className="scroll-none mb-8 flex justify-center gap-4 overflow-x-auto rounded-xl bg-wine p-5">{drawn.map((i) => <Bouquet key={i.id} className="h-64 shrink-0" stems={i.materials.map((m) => ({ ...m.item, category: m.item.category.name, kind: m.item.category.kind, item_id: m.item_id, quantity: m.quantity / i.quantity }))} />)}</div>}
          <Section title="What was sold">
            <Rows rows={s.items.sort((a, b) => a.sort - b.sort).map((i) => ({
              key: i.id, title: `${i.quantity === 1 ? "" : `${qty(i.quantity)} × `}${i.kind === "quick" ? "Logged by amount" : i.product_name}${i.size_name && i.size_name !== "Standard" ? `, ${i.size_name}` : ""}`, value: money(i.line_total),
              meta: <>{i.quantity !== 1 && `${money(i.unit_price)} each. `}{i.list_price !== null && i.list_price !== i.unit_price && `Asked ${money(i.list_price)}. `}{i.materials.map((m) => `${withUnit(m.quantity, m.unit)} ${m.item_name}`).join(", ")}</>,
              sub: i.cost ? `Cost ${money(i.cost)}` : undefined,
            }))} />
          </Section>
          <Section title="Payments">
            <Rows empty={<p className="panel px-4 py-4 text-soft">No payment received yet.</p>} rows={s.payments.sort((a, b) => a.paid_on.localeCompare(b.paid_on)).map((p) => ({ key: p.id, title: p.account.name, meta: `${shortDate(p.paid_on)}, recorded by ${p.by.full_name}`, value: money(p.amount), sub: p.is_reversed ? "Refunded" : undefined, faded: p.is_reversed }))} />
          </Section>
        </div>
        <div>
          <Section title="Totals">
            <Figures items={[...(s.discount ? [{ label: "Subtotal", value: money(s.subtotal) }, { label: "Discount", value: money(-s.discount) }] : []), { label: "Total", value: money(s.total), strong: true }, { label: "Received", value: money(s.amount_paid) }, ...(live ? [{ label: "Still to pay", value: money(owed) }] : []),
              { label: "Cost of materials", value: money(s.cost) }, { label: "Gross profit", value: `${money(profit)}${s.total ? `, ${Math.round((profit / s.total) * 100)}%` : ""}` }]} />
          </Section>
          <Section title="Details" action={live && <FormButton tone="link" label="Edit" title="Edit details" op="update_sale_details" submit="Save changes" success="Changes saved" extra={{ sale_id: id }} initial={{ customer_id: s.customer_id ?? "", owed_by: s.owed_by ?? "", notes: s.notes ?? "" }}
            fields={[{ name: "owed_by", label: "Who owes the balance", optional: owed <= 0 }, { name: "customer_id", label: "Regular", type: "search", optional: true, options: customers.map((c) => ({ value: c.id, label: c.full_name })) }, { name: "notes", label: "Note", type: "textarea", optional: true }]} />}>
            <Figures items={[...(s.owed_by ? [{ label: "Owes or owed", value: s.owed_by }] : []), { label: "Regular", value: s.customer ? <Link className={button("link")} href={`/customers/${s.customer.id}`}>{s.customer.full_name}</Link> : "Walk-in" }, { label: "Sold", value: s.sold_at ? dateTime(s.sold_at) : longDate(s.sale_date) }, { label: "Sold by", value: (s.server ?? s.by).full_name },
              { label: "Entered", value: dateTime(s.entered_at), note: late ? "Added after the day it happened" : undefined }, { label: "Entered by", value: s.by.full_name }]} />
            {s.notes && <p className="mt-3">{s.notes}</p>}
          </Section>
          <History table="sales" id={id} />
        </div>
      </div>
    </>
  );
}
