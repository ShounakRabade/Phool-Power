import Link from "next/link";
import { button, Empty, PageHeader, Rows, Section, Tag } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { money, qty } from "@/lib/format";
import type { Size } from "@/lib/types";

export const metadata = { title: "Products and bouquets" };
export default async function Bouquets() {
  const db = await shop();
  const sizes = await must<Size[]>(db.from("size_overview").select("*").eq("is_active", true).order("category").order("product_name").order("sort"));
  const ids = [...new Set(sizes.map((s) => s.product_id))];
  const cats = [...new Set(sizes.map((s) => s.category))];
  return (
    <>
      <PageHeader title="Products and bouquets" note="Material cost follows the average price you pay, so margins stay current."><Link href="/bouquets/new" className={button()}>Add bouquet</Link></PageHeader>
      {!ids.length && <Empty title="No bouquets yet" action={<Link href="/bouquets/new" className={button()}>Add bouquet</Link>}>Add an arrangement with its sizes, prices and what goes into each.</Empty>}
      {cats.map((c) => (
        <Section key={c} title={c}>
          <Rows rows={ids.map((id) => sizes.filter((s) => s.product_id === id && s.category === c)).filter((g) => g.length).map((g) => ({
            key: g[0].product_id, href: `/bouquets/${g[0].product_id}`, faded: !g[0].product_active,
            title: <span className="flex flex-wrap items-center gap-2">{g[0].product_name}{!g[0].product_active && <Tag>Not on sale</Tag>}{g.some((s) => !s.recipe_id) && <Tag tone="warn">Needs a recipe</Tag>}</span>,
            meta: g.map((s) => { const known = s.material_cost !== null && !s.missing_cost; return `${s.name} ${money(s.selling_price)}${known && s.selling_price ? `, ${Math.round((1 - s.material_cost! / s.selling_price) * 100)}% margin` : ""}${s.recipe_id ? `, can make ${qty(s.can_make)}` : ""}`; }).join(". "),
          }))} />
        </Section>
      ))}
    </>
  );
}
