import Link from "next/link";
import { DailyBars } from "@/components/bars";
import { FreshnessTag } from "@/components/brand";
import { RangePicker } from "@/components/range-picker";
import { SetupProgress } from "@/components/setup-progress";
import { button, Figures, Notice, Rows, Section } from "@/components/ui";
import { me, must, settings, shop } from "@/lib/data";
import { addDays, daysBetween, expiryText, longDate, money, monthName, qty, shortDate, today, weekday, withUnit } from "@/lib/format";
import { describeRange, readRange } from "@/lib/range";
import type { SetupStatus } from "@/lib/setup";
import type { Dashboard } from "@/lib/types";

export default async function Home({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const [partner, q, db, shopInfo] = await Promise.all([me(), searchParams, shop(), settings()]);
  const range = readRange(q);
  const t = today();
  const [d, setup] = await Promise.all([
    must<Dashboard>(db.rpc("dashboard", { p_from: range.from < shopInfo.commencement_date ? shopInfo.commencement_date : range.from, p_to: range.to })),
    must<SetupStatus>(db.rpc("setup_status")),
  ]);
  const collected = d.day.collections.filter((c) => c.amount !== 0);
  const marked = Object.values(d.day.attendance).reduce((a, b) => a + b, 0);
  const here = (d.day.attendance.present ?? 0) + (d.day.attendance.half_day ?? 0);
  const expired = d.expiring.filter((b) => b.days_left < 0);

  return (
    <>
      <header className="mb-6">
        <h1 className="text-3xl md:text-[2.5rem]">{weekday(t)}</h1>
        <p className="mt-1 text-soft">Hello, {partner.full_name.split(" ")[0]}. Day {daysBetween(d.commencement, t) + 1} of the shop.</p>
      </header>

      <SetupProgress status={setup} />

      <div className="mb-8 space-y-3 empty:hidden">
        {d.due.map((b) => {
          const late = b.due_on < t;
          return (
            <Notice key={`${b.recurring_id}${b.month}`} action={<Link className={button("quiet")} href={`/expenses?record=${b.recurring_id}&month=${b.month}`}>Record it</Link>}>
              <strong>{b.description}</strong> for {monthName(b.month)}, {money(b.amount)}, {b.due_on === t ? "is due today" : late ? `was due ${shortDate(b.due_on)}` : `is due ${shortDate(b.due_on)}`}.
            </Notice>
          );
        })}
        {d.unclosed_yesterday && <Notice tone="info" action={<Link className={button("quiet")} href={`/closing?date=${addDays(t, -1)}`}>Close yesterday</Link>}>Yesterday has not been closed. Count the cash before today gets busy.</Notice>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <section className="on-dark rounded-lg bg-green p-6 text-ivory md:p-8" aria-labelledby="today">
          <h2 id="today" className="text-xl">Sold today</h2>
          <p className="display-num mt-1 text-5xl leading-tight md:text-6xl"><Link href={`/sales?from=${t}&to=${t}`}>{money(d.day.sales)}</Link></p>
          <p className="mt-1 text-ivory/85">{d.day.orders ? `${d.day.orders} ${d.day.orders === 1 ? "sale" : "sales"}, ${qty(d.bouquets_today)} ${d.bouquets_today === 1 ? "bouquet" : "bouquets"}` : "No sales recorded yet today"}</p>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-ivory/20 pt-4 sm:grid-cols-3">
            {[
              ["Collected", money(collected.reduce((s, c) => s + c.amount, 0)), collected.map((c) => `${c.name} ${money(c.amount)}`).join(", ")],
              ["Gross profit", money(d.day_pnl.gross_profit), ""],
              ["Bought", money(d.day.purchases), ""],
              ["Wasted", money(d.day.wastage), ""],
              ["Expenses", money(d.day.expenses), ""],
              ["Team", d.staff ? `${here} of ${d.staff} in` : "No staff", d.staff && !marked ? "Not marked yet" : ""],
            ].map(([k, v, n]) => (
              <div key={k}><dt className="text-sm text-ivory/80">{k}</dt><dd className="font-bold">{v}</dd>{n && <dd className="text-sm text-ivory/80">{n}</dd>}</div>
            ))}
          </dl>
        </section>

        <section className="rounded-lg bg-petal p-6 md:p-8" aria-labelledby="flowers">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="flowers" className="text-xl">Flowers to watch</h2>
            <Link href="/inventory/freshness" className={button("link", "text-sm")}>Freshness check</Link>
          </div>
          {d.expiring.length ? (
            <>
              <p className="mt-1">{expired.length ? `${expired.length} past expiry, ` : ""}{d.expiring.length - expired.length} expiring within three days.</p>
              <ul className="mt-4 divide-y divide-rose/50">
                {d.expiring.slice(0, 5).map((b) => (
                  <li key={b.id}><Link href={`/inventory/${b.item_id}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
                    <span><span className="font-semibold">{b.name}</span><span className="block text-sm">{withUnit(b.quantity, b.unit)}. {expiryText(b.days_left)}.</span></span>
                    <FreshnessTag stage={b.freshness} />
                  </Link></li>
                ))}
              </ul>
              {d.expiring.length > 5 && <p className="mt-3 text-sm">And {d.expiring.length - 5} more batches.</p>}
            </>
          ) : <p className="mt-2">Nothing expires in the next three days.</p>}
        </section>
      </div>

      <div className="mt-10 grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <Section title="Running low" className="mt-0" action={<Link href="/purchases/new" className={button("link")}>Record a purchase</Link>}>
          <Rows empty={<p className="border-y border-line py-4 text-soft">Nothing is below its low stock level.</p>} rows={d.low_stock.slice(0, 6).map((i) => ({ key: i.id, href: `/inventory/${i.id}`, title: i.name, meta: `Reorder at ${withUnit(i.threshold, i.unit)}`, value: withUnit(i.usable, i.unit), sub: "usable" }))} />
          {d.low_stock.length > 6 && <p className="mt-2 text-sm"><Link href="/inventory?show=low" className={button("link")}>See all {d.low_stock.length}</Link></p>}
        </Section>
        <Section title="Money in hand" className="mt-0" action={<Link href="/settings/accounts" className={button("link")}>Move money</Link>}>
          <Figures items={[...d.cash.map((c) => ({ label: c.name, value: money(c.balance), href: `/settings/accounts?account=${c.id}` })), { label: "Total", value: money(d.cash.reduce((s, c) => s + c.balance, 0)), strong: true }]} />
        </Section>
      </div>

      <Section title="How the shop is doing" id="performance">
        <RangePicker range={range} opened={d.commencement} path="/" />
        <p className="mb-4 text-soft">{describeRange(range, d.commencement)}.</p>
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[1fr_1.3fr] *:min-w-0">
          <Figures items={[
            { label: "Revenue", value: money(d.period.revenue), href: `/reports/sales_daily?from=${range.from}&to=${range.to}`, note: `${d.period_orders} ${d.period_orders === 1 ? "sale" : "sales"}` },
            { label: "Cost of flowers and materials sold", value: money(-d.period.cogs) },
            { label: "Gross profit", value: money(d.period.gross_profit), strong: true },
            { label: "Expenses, salaries and wastage", value: money(-d.period.total_expenses), href: `/reports/fin_pnl?from=${range.from}&to=${range.to}` },
            { label: "Net operating profit", value: money(d.period.net_profit), strong: true },
          ]} />
          <div>
            <h3 className="mb-2 text-lg">Revenue by day</h3>
            {d.period_orders || d.period.revenue ? <DailyBars data={d.daily_revenue} /> : <p className="border-y border-line py-4 text-soft">No sales in this period.</p>}
          </div>
        </div>
      </Section>

      <div className="mt-10 grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <Section title="Month and lifetime" className="mt-0">
          <table className="w-full border-y border-line text-right">
            <thead><tr className="text-sm text-soft"><th className="py-2 text-left font-normal"><span className="sr-only">Figure</span></th><th className="py-2 font-normal">{monthName(t)}</th><th className="py-2 font-normal">Since {shortDate(d.commencement)}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {([["Revenue", "revenue"], ["Gross profit", "gross_profit"], ["Total expenses", "total_expenses"], ["Net operating profit", "net_profit"]] as const).map(([label, k]) => (
                <tr key={k} className={k === "net_profit" ? "font-bold" : "font-semibold"}><th scope="row" className={`py-2.5 text-left ${k === "net_profit" ? "" : "font-normal text-soft"}`}>{label}</th><td>{money(d.month[k])}</td><td>{money(d.lifetime[k])}</td></tr>
              ))}
            </tbody>
          </table>
          {d.month.salaries === 0 && d.staff > 0 && <p className="mt-2 text-sm text-soft">This month&apos;s salaries are counted once you confirm payroll.</p>}
        </Section>
        <Section title="Owed and owned" className="mt-0">
          <Figures items={[
            { label: "Customers owe you", value: money(d.receivables), href: "/sales?status=owed" },
            { label: "You owe suppliers", value: money(d.payables), href: "/purchases?status=owed" },
            { label: "Unpaid bills", value: money(d.bills), href: "/expenses?status=unpaid" },
            { label: "Salaries owed", value: money(d.salaries_due), href: "/payroll" },
            { label: "Stock on the shelf, at cost", value: money(d.inventory_value), href: "/inventory" },
          ]} />
        </Section>
      </div>

      <Section title="Partners" action={<Link href="/partners" className={button("link")}>Open ledger</Link>}>
        <div className="scroll-quiet overflow-x-auto">
          <table className="w-full min-w-[30rem] border-y border-line text-right">
            <thead><tr><th className="py-2 text-left"><span className="sr-only">Figure</span></th>{d.partners.map((p) => <th key={p.id} className="py-2 pl-4 font-semibold">{p.full_name}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {([["Capital put in", "contributed"], ["Paid for the shop personally", "paid_personally"], ["Reimbursement due", "reimbursement_due"], ["Withdrawn", "withdrawn"], ["Profit allocated", "profit_allocated"], ["Profit paid out", "profit_distributed"]] as const).map(([label, k]) => (
                <tr key={k}><th scope="row" className="py-2.5 text-left font-normal text-soft">{label}</th>{d.partners.map((p) => <td key={p.id} className="font-semibold">{money(p[k])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <p className="mt-10 text-sm text-soft">All figures are calculated from recorded entries since {longDate(d.commencement)}.</p>
    </>
  );
}
