import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { FormButton } from "@/components/form";
import { button, Empty, Figures, PageHeader, PaymentTag, Rows, Section } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { strings, supplierFields } from "@/lib/fields";
import { money, shortDate } from "@/lib/format";

export const metadata = { title: "Supplier" };
export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await shop();
  const [s, list] = await Promise.all([
    must<{ id: string; name: string; phone: string | null; address: string | null; notes: string | null; is_active: boolean; purchases: number; total_purchased: number; owed: number } | null>(db.from("supplier_overview").select("*").eq("id", id).maybeSingle()),
    must<{ id: string; purchase_no: string; purchase_date: string; total: number; amount_paid: number; payment_status: string; status: string }[]>(db.from("purchases").select("id, purchase_no, purchase_date, total, amount_paid, payment_status, status").eq("supplier_id", id).order("purchase_date", { ascending: false }).limit(200)),
  ]);
  if (!s) notFound();
  return (
    <>
      <PageHeader title={s.name} back={{ href: "/suppliers", label: "Suppliers" }} note={s.phone && <a className={button("link")} href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>{s.phone}</a>}>
        <Link href={`/purchases/new?supplier=${id}`} className={button()}>Record purchase</Link>
        <FormButton tone="quiet" label="Edit" title="Edit supplier" op="save:suppliers" id={id} initial={strings(s)} fields={[...supplierFields, { name: "is_active", label: "Still buying from them", type: "check" }]} submit="Save changes" success="Changes saved" />
      </PageHeader>
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Purchases"><Rows empty={<Empty title="Nothing bought from them yet" />} rows={list.map((p) => ({ key: p.id, href: `/purchases/${p.id}`, title: p.purchase_no, meta: shortDate(p.purchase_date), value: money(p.total), faded: p.status !== "active", sub: p.status !== "active" ? <PaymentTag status="" cancelled /> : p.payment_status === "paid" ? undefined : `${money(p.total - p.amount_paid)} owed` }))} /></Section>
        <Section className="mt-0" title="Summary"><Figures items={[{ label: "You owe", value: money(s.owed), strong: true }, { label: "Bought in total", value: money(s.total_purchased) }, { label: "Purchases", value: s.purchases }]} />{s.address && <p className="mt-3 whitespace-pre-line">{s.address}</p>}{s.notes && <p className="mt-3 whitespace-pre-line text-soft">{s.notes}</p>}</Section>
      </div>
    </>
  );
}
