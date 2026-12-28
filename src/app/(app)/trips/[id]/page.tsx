import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Head } from "@/components/flora";
import { FormButton } from "@/components/form";
import { History } from "@/components/history";
import { Figures, Notice, PageHeader, PaymentTag, Rows, Section } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { dateField, reasonField } from "@/lib/fields";
import { appearance } from "@/lib/flora";
import { called, longDate, money, qty, today, withUnit } from "@/lib/format";

export const metadata = { title: "Market trip" };
type Trip = { id: string; trip_no: string; trip_date: string; place: string; went: string; distance_km: number | null; goods: number; travel: number; status: string; cancel_reason: string | null; notes: string | null };
type Buy = { id: string; purchase_no: string; total: number; payment_status: string; status: string; supplier: { name: string } | null; items: { id: string; quantity: number; unit_name: string; unit_price: number; line_total: number; item: { id: string; name: string; look: string | null; tint: string | null; category: { kind: string; name: string } } }[] };

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await shop();
  const [t, buys, travel] = await Promise.all([
    must<Trip | null>(db.from("trip_overview").select("*").eq("id", id).maybeSingle()),
    must<Buy[]>(db.from("purchases").select("id, purchase_no, total, payment_status, status, supplier:suppliers(name), items:purchase_items(id, quantity, unit_name, unit_price, line_total, item:inventory_items(id, name, look, tint, category:inventory_categories(kind, name)))").eq("trip_id", id).order("entered_at")),
    must<{ id: string; description: string; amount: number; status: string }[]>(db.from("expenses").select("id, description, amount, status").eq("trip_id", id)),
  ]);
  if (!t) notFound();
  const live = t.status === "active", total = t.goods + t.travel;
  return (
    <>
      <PageHeader title={t.place} back={{ href: "/trips", label: "Market trips" }} note={`${t.trip_no}, ${longDate(t.trip_date)}. ${called(t.went)} went${t.distance_km ? `, ${qty(t.distance_km)} km there and back` : ""}.`}>
        {live && <FormButton tone="danger" label="Cancel trip" title={`Cancel ${t.trip_no}`} description="The flowers come off the shelf and the money goes back. This only works while none of them have been sold." op="cancel_trip" danger submit="Cancel this trip" success="Trip cancelled" extra={{ trip_id: id }} initial={{ date: today() }} fields={[reasonField, dateField("date", "Date cancelled", t.trip_date, today())]} />}
      </PageHeader>
      {!live && <div className="mb-6"><Notice tone="bad">Cancelled. {t.cancel_reason}</Notice></div>}
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[1.5fr_1fr] *:min-w-0">
        <div>
          {buys.map((b) => (
            <Section key={b.id} title={b.supplier?.name ?? "What came back"} action={<Link href={`/purchases/${b.id}`} className="font-semibold text-rani underline underline-offset-4">{b.purchase_no}, correct or pay</Link>}>
              <div className="mb-2"><PaymentTag status={b.payment_status} cancelled={b.status === "cancelled"} /></div>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {b.items.map((l) => <li key={l.id} className="panel flex items-center gap-3 p-3"><Head {...appearance({ ...l.item, category: l.item.category.name, kind: l.item.category.kind })} className="size-12 shrink-0" /><span className="min-w-0"><span className="block font-semibold leading-tight">{l.item.name}</span><span className="block text-sm text-soft">{withUnit(l.quantity, l.unit_name)} at {money(l.unit_price)}</span><span className="block font-semibold">{money(l.line_total)}</span></span></li>)}
              </ul>
            </Section>
          ))}
          {travel.length > 0 && <Section title="Getting there"><Rows rows={travel.map((x) => ({ key: x.id, href: `/expenses?from=${t.trip_date}&to=${t.trip_date}`, title: x.description, value: money(x.amount), sub: x.status === "cancelled" ? "Cancelled" : undefined, faded: x.status === "cancelled" }))} /></Section>}
        </div>
        <div>
          <Section title="The trip in all"><Figures items={[{ label: "Flowers and materials", value: money(t.goods) }, { label: "Fuel and travel", value: money(t.travel), note: t.goods > 0 && t.travel > 0 ? `Adds ₹${qty(Number(((100 * t.travel) / t.goods).toFixed(1)))} to every ₹100 of flowers` : undefined }, { label: "Total", value: money(total), strong: true }]} />{t.notes && <p className="mt-3">{t.notes}</p>}</Section>
          <History table="market_trips" id={id} />
        </div>
      </div>
    </>
  );
}
