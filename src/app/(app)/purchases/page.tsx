import Link from "next/link";
import { Head } from "@/components/flora";
import { RangePicker } from "@/components/range-picker";
import { button, Empty, PageHeader, PaymentTag, Rows, Tabs } from "@/components/ui";
import { must, settings, shop } from "@/lib/data";
import { appearance } from "@/lib/flora";
import { dayOf, money, qty, shortDate } from "@/lib/format";
import { describeRange, readRange } from "@/lib/range";

export const metadata = { title: "Purchases" };
type P = { id: string; purchase_no: string; purchase_date: string; total: number; amount_paid: number; payment_status: string; status: string; entered_at: string; supplier: { name: string } | null; items: { quantity: number; unit_name: string; item: { name: string; look: string | null; tint: string | null } }[] };

export default async function Purchases({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; status?: string }> }) {
  const q = await searchParams;
  const [db, info] = await Promise.all([shop(), settings()]);
  const range = readRange(q), owed = q.status === "owed", cancelled = q.status === "cancelled";
  let query = db.from("purchases").select("id, purchase_no, purchase_date, total, amount_paid, payment_status, status, entered_at, supplier:suppliers(name), items:purchase_items(quantity, unit_name, item:inventory_items(name, look, tint))").eq("status", cancelled ? "cancelled" : "active").order("purchase_date", { ascending: false }).order("entered_at", { ascending: false }).limit(500);
  query = owed ? query.neq("payment_status", "paid") : query.gte("purchase_date", range.from).lte("purchase_date", range.to);
  const rows = await must<P[]>(query);
  return (
    <>
      <PageHeader title="Purchases" note="Stock you bought. It becomes a cost only when it is sold or wasted."><Link href="/trips/new" className={button()}>Market trip</Link><Link href="/purchases/new" className={button("quiet")}>Other purchase</Link></PageHeader>
      <Tabs label="Which purchases" items={[{ href: "/purchases", label: "All purchases", active: !q.status }, { href: "/purchases?status=owed", label: "To be paid", active: owed }, { href: "/purchases?status=cancelled", label: "Cancelled", active: cancelled }]} />
      {!owed && <RangePicker range={range} opened={info.commencement_date} path="/purchases" keep={q.status ? { status: q.status } : {}} />}
      {rows.length > 0 && <p className="mb-4">{owed ? <><strong>{money(rows.reduce((s, p) => s + p.total - p.amount_paid, 0))}</strong> still owed to suppliers.</> : <>{describeRange(range, info.commencement_date)}. <strong>{money(rows.reduce((s, p) => s + p.total, 0))}</strong> {cancelled ? "cancelled" : "bought"}.</>}</p>}
      <Rows empty={<Empty title={owed ? "Every supplier is paid" : "No purchases in these dates"} action={!q.status ? <Link href="/purchases/new" className={button()}>Record purchase</Link> : undefined} />}
        rows={rows.map((p) => ({ key: p.id, href: `/purchases/${p.id}`, title: p.supplier?.name ?? "Cash purchase", art: <Head {...appearance({ ...p.items[0]?.item, name: p.items[0]?.item.name ?? "" })} className="size-10" />, meta: `${p.items.slice(0, 3).map((i) => `${qty(i.quantity)} ${i.item.name.toLowerCase()}`).join(", ")}${p.items.length > 3 ? ` and ${p.items.length - 3} more` : ""}. ${shortDate(p.purchase_date)}, ${p.purchase_no}${dayOf(p.entered_at) !== p.purchase_date ? `. Entered ${shortDate(dayOf(p.entered_at))}` : ""}`, value: money(p.total), sub: p.payment_status === "paid" && !cancelled ? undefined : <PaymentTag status={p.payment_status} cancelled={cancelled} /> }))} />
    </>
  );
}
