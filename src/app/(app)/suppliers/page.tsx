import { FormButton } from "@/components/form";
import { Empty, PageHeader, Rows } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { supplierFields } from "@/lib/fields";
import { money, shortDate } from "@/lib/format";

export const metadata = { title: "Suppliers" };
export default async function Suppliers() {
  const db = await shop();
  const rows = await must<{ id: string; name: string; phone: string | null; purchases: number; total_purchased: number; last_purchase: string | null; owed: number; is_active: boolean }[]>(db.from("supplier_overview").select("*").order("is_active", { ascending: false }).order("name"));
  const add = <FormButton label="Add supplier" title="Add a supplier" op="save:suppliers" fields={supplierFields} submit="Add supplier" success="Supplier added" />;
  const owed = rows.reduce((s, r) => s + r.owed, 0);
  return (
    <>
      <PageHeader title="Suppliers" note={owed > 0 ? `You owe ${money(owed)} in total.` : undefined}>{add}</PageHeader>
      <Rows empty={<Empty title="No suppliers yet" action={add}>Add the markets and wholesalers you buy from.</Empty>} rows={rows.map((s) => ({ key: s.id, href: `/suppliers/${s.id}`, faded: !s.is_active, title: s.name, meta: [s.phone, s.purchases ? `${s.purchases} ${s.purchases === 1 ? "purchase" : "purchases"}, last ${shortDate(s.last_purchase)}` : "Nothing bought yet"].filter(Boolean).join(". "), value: money(s.total_purchased), sub: s.owed > 0 ? <span className="font-semibold text-terracotta">You owe {money(s.owed)}</span> : undefined }))} />
    </>
  );
}
