import Link from "next/link";
import { FormButton } from "@/components/form";
import { button, Empty, PageHeader, Rows, Section, Tabs, Tag } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { expiryText, daysBetween, money, today, withUnit } from "@/lib/format";
import { itemFields } from "@/lib/item-fields";
import type { Item } from "@/lib/types";

export const metadata = { title: "Inventory" };

export default async function Inventory({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  const { show = "", q = "" } = await searchParams;
  const db = await shop();
  const [items, categories, suppliers] = await Promise.all([
    must<Item[]>(db.from("item_overview").select("*").order("category_sort").order("name")),
    must<{ id: string; name: string; kind: string }[]>(db.from("inventory_categories").select("id, name, kind").order("sort").order("name")),
    must<{ id: string; name: string }[]>(db.from("suppliers").select("id, name").eq("is_active", true).order("name")),
  ]);
  const t = today();
  const live = items.filter((i) => i.is_active || i.on_hand > 0);
  const shown = (show === "archived" ? items.filter((i) => !i.is_active) : live)
    .filter((i) => (show === "flowers" ? i.category_kind === "flower" : show === "materials" ? i.category_kind === "material" : show === "low" ? i.is_low : true))
    .filter((i) => i.name.toLowerCase().includes(q.toLowerCase()) || i.category_name.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(shown.map((i) => i.category_name))];
  const add = <FormButton label="Add stock item" title="Add a flower or material" description="Then record a purchase to put some in stock." op="save:inventory_items" fields={itemFields(categories, suppliers)} submit="Add item" success="Item added" goTo="/inventory/[id]" />;
  return (
    <>
      <PageHeader title="Inventory" note={live.length ? <>{money(live.reduce((s, i) => s + i.stock_value, 0))} of stock on the shelf, at average cost.</> : undefined}>
        <Link href="/inventory/freshness" className={button("quiet")}>Freshness check</Link>{add}
      </PageHeader>
      <Tabs label="Filter stock" items={[["", "All"], ["flowers", "Flowers"], ["materials", "Materials"], ["low", "Running low"], ["archived", "Archived"]].map(([k, label]) => ({ href: k ? `/inventory?show=${k}` : "/inventory", label, active: show === k }))} />
      {live.length > 8 && (
        <form action="/inventory" className="mb-6 flex max-w-sm gap-2">{show && <input type="hidden" name="show" value={show} />}<input type="search" name="q" defaultValue={q} aria-label="Find stock" placeholder="Find a flower or material" className="control" /><button className={button("quiet")}>Find</button></form>
      )}
      {!shown.length && (q ? <p className="text-soft">Nothing matches “{q}”.</p> : show ? <p className="text-soft">{show === "low" ? "Nothing is below its low stock level." : "Nothing here."}</p>
        : <Empty title="Your shelf is empty" action={add}>Add the flowers and materials you stock, then record what you have as a purchase.</Empty>)}
      {groups.map((g) => (
        <Section key={g} title={g}>
          <Rows rows={shown.filter((i) => i.category_name === g).map((i) => ({
            key: i.id, href: `/inventory/${i.id}`, faded: !i.is_active,
            title: <span className="flex flex-wrap items-center gap-2">{i.name}{i.is_low && <Tag tone="warn">{i.usable ? "Low" : "Out of stock"}</Tag>}{i.expired_quantity > 0 && <Tag tone="bad">{withUnit(i.expired_quantity, i.stock_unit)} expired</Tag>}</span>,
            meta: [i.next_expiry && i.category_kind === "flower" ? expiryText(daysBetween(t, i.next_expiry)) : "", i.avg_cost !== null ? `${money(Number(i.avg_cost.toFixed(2)))} per ${i.stock_unit}` : "Never bought"].filter(Boolean).join(". "),
            value: withUnit(i.on_hand, i.stock_unit), sub: money(i.stock_value),
          }))} />
        </Section>
      ))}
    </>
  );
}
