import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Bouquet } from "@/components/bouquet";
import { DailyBars } from "@/components/bars";
import { Head } from "@/components/flora";
import { BusyHours, HundredStrip, type Share } from "@/components/insights";
import { RangePicker } from "@/components/range-picker";
import { button, Empty, Section } from "@/components/ui";
import { must, settings, shop } from "@/lib/data";
import { appearance } from "@/lib/flora";
import { money, qty, withUnit } from "@/lib/format";
import { describeRange, readRange } from "@/lib/range";
import type { Dashboard, Insights } from "@/lib/types";

export const metadata = { title: "Insights" };
const color = { flowers: "#e2447f", wasted: "#c08a14", rent: "#8a74d6", travel: "#c9692f", other: "#2b93d1", kept: "#3fa862" };

/** A ranked list with a thin bar. One look for every "who, what, how much" on this page. */
function Ranked({ rows }: { rows: { key: string; lead?: ReactNode; name: string; note?: string; value: string; size: number }[] }) {
  const top = Math.max(...rows.map((r) => r.size), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.key} className="flex items-center gap-3">
          {r.lead}
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3"><span className="font-semibold leading-tight">{r.name}</span><span className="display-num shrink-0 text-lg">{r.value}</span></span>
            <span className="mt-1.5 block h-2 rounded-r-[4px] bg-mist"><span className="grow-x block h-full rounded-r-[4px] bg-rani" style={{ width: `${Math.max(1, (Math.max(0, r.size) / top) * 100)}%`, "--i": i } as CSSProperties} /></span>
            {r.note && <span className="mt-1 block text-sm text-soft">{r.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
const Card = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`panel p-4 md:p-6 ${className}`}>{children}</div>;

export default async function Money({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const [db, info, q] = await Promise.all([shop(), settings(), searchParams]);
  const range = readRange(q), args = { p_from: range.from < info.commencement_date ? info.commencement_date : range.from, p_to: range.to };
  const [d, books] = await Promise.all([must<Insights>(db.rpc("insights", args)), must<Dashboard>(db.rpc("dashboard", args))]);
  const p = d.pnl, spent = (r: RegExp) => d.expenses.filter((e) => r.test(e.name)).reduce((s, e) => s + e.amount, 0);
  const rent = spent(/rent/i), travel = spent(/fuel|travel|transport/i), lost = p.wastage + Math.max(0, p.stock_differences), kept = p.net_profit;
  const shares: Share[] = [
    { key: "flowers", label: "Flowers and wrapping sold", amount: p.cogs, color: color.flowers }, { key: "wasted", label: "Thrown away", amount: lost, color: color.wasted }, { key: "rent", label: "Rent", amount: rent, color: color.rent },
    { key: "travel", label: "Fuel and travel", amount: travel, color: color.travel }, { key: "other", label: "Wages and other costs", amount: Math.max(0, p.total_expenses - lost - rent - travel), color: color.other }, { key: "kept", label: "Left for the partners", amount: Math.max(0, kept), color: color.kept },
  ].filter((s) => s.amount > 0);
  const open = d.days.days - d.days.closed, keptOf100 = d.bargain.asked > 0 ? Math.round((d.bargain.got / d.bargain.asked) * 100) : 0;
  const hours = new Map(d.shifts.map((s) => [s.id, s]));
  return (
    <>
      <h1 className="mb-4 text-[2rem] md:text-[2.5rem]">Insights</h1>
      <RangePicker range={range} opened={info.commencement_date} path="/money" />
      <p className="mb-4 text-soft">{describeRange(range, info.commencement_date)}</p>
      {p.revenue <= 0 ? <Empty title="Nothing sold in these days" action={<Link href="/sales/new" className={button()}>Sell something</Link>}>Pick other dates, or log a sale and this page fills in.</Empty> : (
        <>
          <section className="on-dark -mx-4 bg-wine px-5 py-7 text-white md:mx-0 md:rounded-xl md:p-8">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
              <div><h2 className="text-lg text-blush">{kept >= 0 ? "Left after every cost" : "Short after every cost"}</h2><p className="display-num mt-2 text-[clamp(3rem,14vw,4.75rem)]">{money(Math.abs(kept))}</p></div>
              <p className="pb-1 text-blush">from <strong className="text-white">{money(p.revenue)}</strong> of sales<br />over {open} open {open === 1 ? "day" : "days"}, {money(Math.round(p.revenue / Math.max(1, open)))} a day</p>
            </div>
            <h3 className="mb-3 font-semibold">{kept >= 0 ? "Where each ₹100 went" : `For each ₹100 earned, ₹${Math.round(((p.revenue - kept) / p.revenue) * 100).toLocaleString("en-IN")} went out`}</h3>
            <HundredStrip shares={shares} base={p.revenue} />
            <p className="mt-4 text-sm text-blush">{books.due.length > 0 ? `Not counted yet: ${books.due.map((b) => `${b.description.toLowerCase()} ${money(b.amount)}`).join(", ")}. ` : ""}Salaries count once payroll is confirmed. <Link href={`/reports/fin_pnl?from=${range.from}&to=${range.to}`} className="font-semibold text-white underline underline-offset-4">Full profit and loss</Link></p>
          </section>

          <div className="mt-10 grid gap-x-8 gap-y-10 lg:grid-cols-2 *:min-w-0">
            <Section title="Most sold flowers" className="mt-0">
              <Card>{d.flowers.length ? <Ranked rows={d.flowers.slice(0, 8).map((f) => ({ key: f.id, lead: <Head {...appearance(f)} className="size-12 shrink-0" />, name: f.name, value: qty(f.quantity), size: f.quantity }))} /> : <p className="text-soft">No sale has its flowers recorded yet.</p>}</Card>
            </Section>
            <Section title="Bouquets that earn" className="mt-0" action={<Link href="/bouquets" className={button("link")}>All designs</Link>}>
              {d.designs.length ? (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                  {d.designs.slice(0, 6).map((x) => (
                    <li key={x.name} className="panel overflow-hidden"><span className="flex justify-center bg-wine py-3"><Bouquet stems={x.stems} most={16} className="h-32" /></span>
                      <span className="block p-3"><span className="line-clamp-2 font-semibold leading-tight">{x.name}</span><span className="display-num mt-1.5 block text-xl">{money(Math.round(x.revenue))}</span><span className="mt-0.5 block text-sm text-soft">{qty(x.quantity)} sold, {money(Math.round(x.profit))} profit</span></span></li>
                  ))}
                </ul>
              ) : <Card><p className="text-soft">No bouquets sold in these days.</p></Card>}
            </Section>

            {d.bargain.asked > 0 && (
              <Section title="Bargaining" className="mt-0">
                <Card>
                  <p className="display-num text-5xl">₹{keptOf100}<span className="ml-2 font-sans text-lg font-normal tracking-normal text-soft [font-stretch:100%]">of every ₹100 you ask</span></p>
                  <div className="mt-5 space-y-3">
                    {([["Asked", d.bargain.asked, "bg-field"], ["Agreed", d.bargain.got, "bg-rani"]] as const).map(([k, v, c]) => <div key={k}><p className="flex justify-between"><span className="text-soft">{k}</span><strong>{money(Math.round(v))}</strong></p><span className="mt-1 block h-3 rounded-r-[4px] bg-mist"><span className={`grow-x block h-full rounded-r-[4px] ${c}`} style={{ width: `${(v / Math.max(d.bargain.asked, d.bargain.got)) * 100}%` }} /></span></div>)}
                  </div>
                  <p className="mt-4 text-soft">{d.bargain.lowered ? `The price came down on ${d.bargain.lowered} of ${d.bargain.lines} bouquets, by ${money(Math.round(Math.max(0, d.bargain.asked - d.bargain.got) / d.bargain.lowered))} each on average.` : "Nobody has talked the price down yet."} <Link href={`/reports/sales_bargain?from=${range.from}&to=${range.to}`} className={button("link")}>See each one</Link></p>
                </Card>
              </Section>
            )}
            <Section title="When it gets busy" className="mt-0"><Card>{d.hours.length ? <BusyHours cells={d.hours} /> : <p className="text-soft">Sales logged on the day they happen show up here by the hour.</p>}</Card></Section>

            <Section title="Who sold" className="mt-0" action={<Link href="/days" className={button("link")}>Shop days</Link>}>
              <Card><Ranked rows={d.people.map((x) => { const h = hours.get(x.id); return { key: x.id, name: x.name, value: money(Math.round(x.revenue)), size: x.revenue, note: `${x.sales} ${x.sales === 1 ? "sale" : "sales"}${x.given_away > 0 ? `, ${money(Math.round(x.given_away))} bargained off` : ""}${h ? `, ${qty(h.hours)} hours over ${h.days} ${h.days === 1 ? "day" : "days"}` : ""}` }; })} /></Card>
            </Section>
            <Section title="How they paid" className="mt-0"><Card>{d.collected.length ? <Ranked rows={d.collected.map((x) => ({ key: x.name, name: x.name, value: money(Math.round(x.amount)), size: x.amount, note: `${Math.round((x.amount / d.collected.reduce((s, y) => s + y.amount, 0)) * 100)}% of what came in` }))} /> : <p className="text-soft">No money has come in yet.</p>}</Card></Section>

            <Section title="Market trips" className="mt-0" action={<Link href="/trips" className={button("link")}>All trips</Link>}>
              <Card>{d.trips.trips ? (
                <><p className="display-num text-5xl">{money(Math.round(d.trips.travel / d.trips.trips))}<span className="ml-2 text-lg font-normal tracking-normal text-soft [font-stretch:100%]">fuel and travel a trip</span></p>
                  <p className="mt-4 text-soft">{d.trips.trips} {d.trips.trips === 1 ? "trip" : "trips"} brought back {money(d.trips.goods)} of stock{d.trips.km > 0 ? `, over ${qty(d.trips.km)} km` : ""}. {d.trips.goods > 0 && `Getting it here added ₹${qty(Number(((100 * d.trips.travel) / d.trips.goods).toFixed(1)))} to every ₹100 of flowers.`}</p></>
              ) : <p className="text-soft">Record a market trip to see what the travel adds to your flowers.</p>}</Card>
            </Section>
            <Section title="Thrown away" className="mt-0" action={<Link href={`/reports/stock_wastage?from=${range.from}&to=${range.to}`} className={button("link")}>Every entry</Link>}>
              <Card>{d.wasted.length ? <Ranked rows={d.wasted.slice(0, 5).map((f) => ({ key: f.id, lead: <Head {...appearance(f)} droop className="size-12 shrink-0" />, name: f.name, value: money(Math.round(f.cost)), size: f.cost, note: withUnit(f.quantity, f.unit) }))} /> : <p className="text-soft">Nothing was thrown away.</p>}</Card>
            </Section>
          </div>
          <Section title="Day by day"><Card><DailyBars data={books.daily_revenue} />{d.days.closed > 0 && <p className="mt-3 text-sm text-soft">The shop was closed on {d.days.closed} of these {d.days.days} days.</p>}</Card></Section>
        </>
      )}
    </>
  );
}
