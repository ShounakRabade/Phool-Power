import Link from "next/link";
import { StockShelf } from "@/components/buckets";
import { FormButton } from "@/components/form";
import { button, PageHeader, Rows, Section } from "@/components/ui";
import { counter, floor, must } from "@/lib/data";
import { money } from "@/lib/format";
import { itemFields } from "@/lib/item-fields";

export const metadata = { title: "Stock" };

export default async function Stock() {
  const till = await counter(), boss = till.boss;
  if (!boss) return <><PageHeader title="Stock" /><StockShelf items={till.items} boss={false} today={till.today} /></>;
  const db = await floor();
  const [categories, suppliers, archived] = await Promise.all([
    must<{ id: string; name: string; kind: string }[]>(db.from("inventory_categories").select("id, name, kind").order("sort").order("name")),
    must<{ id: string; name: string }[]>(db.from("suppliers").select("id, name").eq("is_active", true).order("name")),
    must<{ id: string; name: string }[]>(db.from("inventory_items").select("id, name").eq("is_active", false).order("name")),
  ]);
  const value = till.items.reduce((s, i) => s + (i.value ?? 0), 0);
  return (
    <>
      <PageHeader title="Stock" note={value > 0 ? `${money(value)} on the shelf, at what you paid` : undefined}>
        <Link href="/trips/new" className={button()}>Buy flowers</Link>
        <FormButton tone="quiet" label="New item" title="Add a flower or material" description="It starts empty. Record a market trip to fill it." op="save:inventory_items" fields={itemFields(categories, suppliers)} submit="Add item" success="Item added" goTo="/inventory/[id]" />
      </PageHeader>
      <StockShelf items={till.items} boss today={till.today} />
      {archived.length > 0 && <Section title="No longer stocked"><Rows rows={archived.map((i) => ({ key: i.id, href: `/inventory/${i.id}`, title: i.name, faded: true }))} /></Section>}
    </>
  );
}
