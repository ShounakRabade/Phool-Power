import Link from "next/link";
import { Bouquet } from "@/components/bouquet";
import { button, Empty, PageHeader, Tag } from "@/components/ui";
import { fileUrls, must, shop } from "@/lib/data";
import { money, qty } from "@/lib/format";
import type { Size } from "@/lib/types";

export const metadata = { title: "Designs" };
export default async function Designs() {
  const db = await shop();
  const sizes = await must<Size[]>(db.from("size_overview").select("*").eq("is_active", true).order("product_active", { ascending: false }).order("product_name").order("sort"));
  const photos = await fileUrls("products", sizes.map((s) => s.image_path));
  const groups = [...new Set(sizes.map((s) => s.product_id))].map((id) => sizes.filter((s) => s.product_id === id));
  const add = <Link href="/bouquets/new" className={button()}>New design</Link>;
  return (
    <>
      <PageHeader title="Designs" note="The margin follows what you pay at the market, so it stays true.">{add}</PageHeader>
      {!groups.length && <Empty title="No designs yet" action={add}>Build one here, or sell a bouquet and switch on “Keep this design” while setting its price.</Empty>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] md:gap-4">
        {groups.map((g) => {
          const s = g[0], known = s.material_cost !== null && !s.missing_cost, margin = known && s.selling_price ? Math.round((1 - s.material_cost! / s.selling_price) * 100) : null, photo = s.image_path ? photos[s.image_path] : undefined;
          return (
            <li key={s.product_id}><Link href={`/bouquets/${s.product_id}`} className={`press panel flex h-full flex-col overflow-hidden hover:border-field ${s.product_active ? "" : "opacity-60"}`}>
              <span className="flex h-44 items-center justify-center overflow-hidden bg-wine md:h-52">{photo ? (
                // signed addresses change hourly, so the image cache cannot help here
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="" className="size-full object-cover" />
              ) : s.recipe.length ? <Bouquet stems={s.recipe} className="h-[88%]" /> : <span className="text-blush">Nothing in it yet</span>}</span>
              <span className="flex flex-1 flex-col p-3 md:p-4">
                <span className="font-semibold leading-tight">{s.product_name}</span>
                <span className="display-num mt-2 text-2xl">{g.length > 1 ? `${money(Math.min(...g.map((x) => x.selling_price)))} to ${money(Math.max(...g.map((x) => x.selling_price)))}` : money(s.selling_price)}</span>
                <span className="mt-1.5 text-sm text-soft">{margin !== null ? <span className={margin < 0 ? "font-semibold text-bad" : undefined}>{margin}% margin</span> : "Margin not known yet"}{s.recipe_id && `, can make ${qty(s.can_make)}`}</span>
                <span className="mt-2 flex flex-wrap gap-1 empty:hidden">{!s.product_active && <Tag>Not on sale</Tag>}{g.some((x) => !x.recipe_id) && <Tag tone="warn">Needs flowers</Tag>}</span>
              </span>
            </Link></li>
          );
        })}
      </ul>
    </>
  );
}
