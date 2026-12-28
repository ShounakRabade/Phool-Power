import { StockShelf } from "@/components/buckets";
import Link from "next/link";
import { AddStock } from "@/components/add-stock";
import { button, PageHeader, Rows, Section } from "@/components/ui";
import { counter, floor, must } from "@/lib/data";
import { money } from "@/lib/format";
import { itemFields } from "@/lib/item-fields";

export const metadata = { title: "Stock" };

export default async function Stock({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const fresh = (await searchParams).new !== undefined;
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
        <AddStock key={String(fresh)} fields={itemFields(categories, suppliers)} start={fresh} />
        <Link href="/purchases" className={button("quiet")}>Past purchases</Link>
      </PageHeader>
      <StockShelf items={till.items} boss today={till.today} />
      {archived.length > 0 && <Section title="No longer stocked"><Rows rows={archived.map((i) => ({ key: i.id, href: `/inventory/${i.id}`, title: i.name, faded: true }))} /></Section>}
    </>
  );
}
