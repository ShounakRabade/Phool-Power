import { notFound } from "next/navigation";
import { z } from "zod";
import { FormButton } from "@/components/form";
import { History } from "@/components/history";
import { Empty, Figures, PageHeader, PaymentTag, Rows, Section } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { customerFields, strings } from "@/lib/fields";
import { longDate, money, shortDate } from "@/lib/format";

export const metadata = { title: "Regular" };
type C = { id: string; full_name: string; notes: string | null; orders: number; total_spent: number; average_order: number | null; last_purchase: string | null; owed: number };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await shop();
  const [c, sales] = await Promise.all([
    must<C | null>(db.from("customer_overview").select("*").eq("id", id).maybeSingle()),
    must<{ id: string; sale_no: string; sale_date: string; total: number; payment_status: string; status: string; items: { product_name: string }[] }[]>(db.from("sales").select("id, sale_no, sale_date, total, payment_status, status, items:sale_items(product_name)").eq("customer_id", id).order("sale_date", { ascending: false }).limit(100)),
  ]);
  if (!c) notFound();
  return (
    <>
      <PageHeader title={c.full_name} back={{ href: "/customers", label: "Regulars" }} note={c.notes}>
        <FormButton tone="quiet" label="Edit" title="Edit regular" op="save:customers" id={id} fields={customerFields} initial={strings(c)} submit="Save changes" success="Changes saved" />
      </PageHeader>
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Purchases">
          <Rows empty={<Empty title="Nothing linked yet">Open one of their sales, choose Edit under Details, and pick their name.</Empty>} rows={sales.map((s) => ({ key: s.id, href: `/sales/${s.id}`, title: s.items.map((i) => i.product_name).join(", "), meta: `${shortDate(s.sale_date)}, ${s.sale_no}`, value: money(s.total), faded: s.status !== "active", sub: s.status !== "active" || s.payment_status !== "paid" ? <PaymentTag status={s.payment_status} cancelled={s.status !== "active"} /> : undefined }))} />
        </Section>
        <div>
          <Section title="Summary"><Figures items={[{ label: "Total spent", value: money(c.total_spent) }, { label: "Orders", value: c.orders }, { label: "Average order", value: c.average_order ? money(c.average_order) : "None yet" }, { label: "Last purchase", value: c.last_purchase ? longDate(c.last_purchase) : "None yet" }, { label: "Owes", value: money(c.owed) }]} /></Section>
          <History table="customers" id={id} />
        </div>
      </div>
    </>
  );
}
