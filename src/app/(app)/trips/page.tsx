import Link from "next/link";
import { Head } from "@/components/flora";
import { button, Empty, PageHeader, Tag } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { appearance } from "@/lib/flora";
import { called, money, qty, shortDate } from "@/lib/format";

export const metadata = { title: "Market trips" };
type Trip = { id: string; trip_no: string; trip_date: string; place: string; went: string; distance_km: number | null; goods: number; travel: number; status: string };
type Line = { purchase: { trip_id: string }; item: { id: string; name: string; look: string | null; tint: string | null; category: { kind: string; name: string } } };

export default async function Trips() {
  const db = await shop();
  const trips = await must<Trip[]>(db.from("trip_overview").select("id, trip_no, trip_date, place, went, distance_km, goods, travel, status").order("trip_date", { ascending: false }).order("entered_at", { ascending: false }).limit(60));
  const lines = trips.length ? await must<Line[]>(db.from("purchase_items").select("purchase:purchases!inner(trip_id), item:inventory_items(id, name, look, tint, category:inventory_categories(kind, name))").in("purchase.trip_id", trips.map((t) => t.id)).limit(1000)) : [];
  const live = trips.filter((t) => t.status === "active"), top = Math.max(1, ...live.map((t) => t.goods + t.travel));
  const add = <Link href="/trips/new" className={button()}>Record a trip</Link>;
  return (
    <>
      <PageHeader title="Market trips" note={live.length ? `Fuel and travel cost ${money(Math.round(live.reduce((s, t) => s + t.travel, 0) / live.length))} a trip on average.` : undefined}>{add}</PageHeader>
      {!trips.length ? <Empty title="No trips yet" action={add}>Record what you brought back from the market and what the fuel cost, all on one screen.</Empty> : (
        <ul className="space-y-3">
          {trips.map((t) => {
            const heads = [...new Map(lines.filter((l) => l.purchase.trip_id === t.id && l.item.category.kind === "flower").map((l) => [l.item.id, l.item])).values()].slice(0, 8);
            return (
              <li key={t.id}><Link href={`/trips/${t.id}`} className={`press panel block p-4 hover:border-field md:px-6 ${t.status === "cancelled" ? "opacity-60" : ""}`}>
                <span className="flex items-start justify-between gap-4">
                  <span><span className="block font-semibold">{shortDate(t.trip_date)}, {t.place} {t.status === "cancelled" && <Tag tone="bad">Cancelled</Tag>}</span><span className="text-sm text-soft">{called(t.went)} went{t.distance_km ? `, ${qty(t.distance_km)} km` : ""}</span></span>
                  <span className="text-right"><span className="display-num block text-2xl">{money(t.goods + t.travel)}</span>{t.travel > 0 && <span className="text-sm text-soft">{money(t.travel)} fuel</span>}</span>
                </span>
                {heads.length > 0 && <span className="mt-3 flex -space-x-1.5">{heads.map((h) => <Head key={h.id} {...appearance({ ...h, category: h.category.name, kind: h.category.kind })} className="size-9" />)}</span>}
                {t.status === "active" && <span className="mt-3 flex h-2 gap-[2px]" aria-hidden="true"><span className="rounded-sm bg-rani" style={{ width: `${(t.goods / top) * 100}%` }} />{t.travel > 0 && <span className="min-w-1 rounded-sm bg-[#c9692f]" style={{ width: `${(t.travel / top) * 100}%` }} />}</span>}
              </Link></li>
            );
          })}
        </ul>
      )}
      {live.some((t) => t.travel > 0) && <p className="mt-4 flex gap-5 text-sm text-soft"><span className="flex items-center gap-2"><span className="size-3 rounded-[3px] bg-rani" />Flowers and materials</span><span className="flex items-center gap-2"><span className="size-3 rounded-[3px] bg-[#c9692f]" />Fuel and travel</span></p>}
    </>
  );
}
