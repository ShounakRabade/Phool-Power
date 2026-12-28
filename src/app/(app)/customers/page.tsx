import { FormButton } from "@/components/form";
import { button, Empty, PageHeader, Rows } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { customerFields } from "@/lib/fields";
import { money, shortDate } from "@/lib/format";

export const metadata = { title: "Customers" };
type Row = { id: string; full_name: string; phone: string | null; orders: number; total_spent: number; last_purchase: string | null; owed: number };

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 60);
  const db = await shop();
  let query = db.from("customer_overview").select("id, full_name, phone, orders, total_spent, last_purchase, owed").order("last_purchase", { ascending: false, nullsFirst: false }).order("full_name").limit(200);
  // strip the characters PostgREST treats as syntax inside or()
  const safe = q.replace(/[%,()"\\*]/g, " ").trim();
  if (safe) query = query.or(`full_name.ilike.%${safe}%,phone.ilike.%${safe}%`);
  const rows = await must<Row[]>(query);
  const add = <FormButton label="Add customer" title="Add a customer" op="save:customers" fields={customerFields} submit="Add customer" success="Customer added" goTo="/customers/[id]" />;
  return (
    <>
      <PageHeader title="Customers">{add}</PageHeader>
      <form action="/customers" className="mb-6 flex max-w-sm gap-2"><input type="search" name="q" defaultValue={q} aria-label="Find a customer" placeholder="Name or phone" className="control" /><button className={button("quiet")}>Find</button></form>
      <Rows empty={q ? <p className="text-soft">Nobody matches “{q}”.</p> : <Empty title="No customers yet" action={add}>Add regulars here, or add someone while making a sale. Walk-in sales do not need a name.</Empty>}
        rows={rows.map((c) => ({ key: c.id, href: `/customers/${c.id}`, title: c.full_name, meta: [c.phone, c.orders ? `${c.orders} ${c.orders === 1 ? "order" : "orders"}, last ${shortDate(c.last_purchase)}` : "No orders yet"].filter(Boolean).join(". "), value: money(c.total_spent), sub: c.owed > 0 ? <span className="font-semibold text-terracotta">Owes {money(c.owed)}</span> : undefined }))} />
      {rows.length === 200 && <p className="mt-3 text-soft">Showing the 200 most recent. Search to find others.</p>}
    </>
  );
}
