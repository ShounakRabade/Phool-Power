import Link from "next/link";
import { ClosingForm } from "@/components/closing-form";
import { FormButton } from "@/components/form";
import { button, Figures, Notice, PageHeader, Rows, Section, Tag } from "@/components/ui";
import { must, settings, shop } from "@/lib/data";
import { reasonField } from "@/lib/fields";
import { addDays, dateTime, longDate, money, shortDate, today, weekday } from "@/lib/format";
import type { DaySummary } from "@/lib/types";

export const metadata = { title: "Daily closing" };
type C = { id: string; business_date: string; status: string; expected_cash: number; counted_cash: number; difference: number; explanation: string | null; summary: DaySummary; closed_at: string; reopened_at: string | null; reopen_reason: string | null; closer: { full_name: string }; reopener: { full_name: string } | null };

export default async function Closing({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const [db, info, q] = await Promise.all([shop(), settings(), searchParams]);
  const t = today();
  const asked = q.date && /^\d{4}-\d{2}-\d{2}$/.test(q.date) ? q.date : t;
  const date = asked > t ? t : asked < info.commencement_date ? info.commencement_date : asked;
  const [s, history, { count }] = await Promise.all([
    must<DaySummary>(db.rpc("day_summary", { p_date: date })),
    must<C[]>(db.from("daily_closings").select("*, closer:members!closed_by(full_name), reopener:members!reopened_by(full_name)").order("business_date", { ascending: false }).order("closed_at", { ascending: false }).limit(60)),
    db.from("sales").select("id", { count: "exact", head: true }).eq("sale_date", date).eq("status", "active").eq("needs_flowers", true),
  ]);
  const waiting = count ?? 0;
  const closing = history.find((c) => c.business_date === date && c.status === "closed") ?? (await must<C | null>(db.from("daily_closings").select("*, closer:members!closed_by(full_name), reopener:members!reopened_by(full_name)").eq("business_date", date).eq("status", "closed").maybeSingle()));
  const att = s.attendance;
  const drift = closing && s.expected_cash !== closing.expected_cash;
  return (
    <>
      <PageHeader title="Daily closing" note={<span className="flex flex-wrap items-center gap-2">{weekday(date)} {closing ? <Tag tone="good">Closed</Tag> : <Tag>Open</Tag>}</span>}>
        {date > info.commencement_date && <Link className={button("quiet")} href={`/closing?date=${addDays(date, -1)}`}>Previous day</Link>}
        {date < t && <Link className={button("quiet")} href={`/closing?date=${addDays(date, 1)}`}>Next day</Link>}
      </PageHeader>
      <form action="/closing" className="mb-8 flex max-w-xs items-end gap-2" key={date}><label className="flex-1 text-sm font-semibold">Day<input type="date" name="date" min={info.commencement_date} max={t} defaultValue={date} className="control mt-1 font-normal" /></label><button className={button("quiet")}>Go</button></form>
      {waiting > 0 && !closing && <div className="mb-8"><Notice action={<Link href="/sales/open" className={button("quiet")}>Add them now</Link>}>{waiting} quick {waiting === 1 ? "sale" : "sales"} from this day still {waiting === 1 ? "needs its" : "need their"} flowers. Add them before closing so the stock used is right.</Notice></div>}
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <div>
          <Section title="Sales and collections"><Figures items={[{ label: `Sales, ${s.orders}`, value: money(s.sales), strong: true, href: `/sales?from=${date}&to=${date}` }, ...s.collections.filter((c) => c.amount).map((c) => ({ label: `Collected in ${c.name}`, value: money(c.amount) })), { label: "Customers owe, change today", value: money(s.receivables_added) }, { label: "Customers owe, in total", value: money(s.receivables_total), href: "/sales?status=owed" }]} /></Section>
          <Section title="Costs and stock"><Figures items={[{ label: "Stock bought", value: money(s.purchases), href: `/purchases?from=${date}&to=${date}` }, { label: "Stock used in sales", value: money(s.consumption) }, { label: "Wastage", value: money(s.wastage) }, { label: "Expenses", value: money(s.expenses), href: `/expenses?from=${date}&to=${date}` }, { label: "Salaries paid", value: money(s.payroll_paid) }, { label: "Advances given", value: money(s.advances_paid) },
            { label: "Attendance", value: Object.keys(att).length ? `${(att.present ?? 0) + (att.half_day ?? 0)} in, ${(att.absent ?? 0) + (att.paid_leave ?? 0) + (att.unpaid_leave ?? 0)} away` : "Not marked", href: `/attendance?date=${date}` }]} /></Section>
        </div>
        <section className="on-dark -mx-4 self-start bg-wine p-5 text-white max-lg:order-first md:mx-0 md:rounded-xl md:p-7" aria-labelledby="till">
          <h2 id="till" className="text-lg text-blush">{closing ? "Counted in the drawer" : "Should be in the drawer"}</h2>
          <p className="display-num mt-2 text-[clamp(3rem,14vw,4.5rem)]">{money(closing ? closing.counted_cash : s.expected_cash)}</p>
          <Figures className="my-5 divide-wine-3 border-wine-3 bg-transparent [&_dt]:text-blush" items={[{ label: "Start of day", value: money(s.opening_cash) }, { label: "Came in", value: money(s.cash_in) }, { label: "Went out", value: money(-s.cash_out) }, ...(closing ? [{ label: "Should be there", value: money(s.expected_cash), strong: true }, { label: "Difference", value: closing.difference > 0 ? `${money(closing.difference)} over` : closing.difference < 0 ? `${money(-closing.difference)} short` : "None" }] : [])]} />
          {closing ? (
            <>
              {drift && <div className="mb-4 rounded-md bg-bad-tint px-4 py-3 text-bad">Entries were added to earlier days after this day was closed, so the expected cash moved from {money(closing.expected_cash)}. Your next count will show the difference.</div>}
              {closing.explanation && <p className="mb-3">{closing.explanation}</p>}
              <p className="mb-4 text-sm">Closed by {closing.closer.full_name}, {dateTime(closing.closed_at)}. Nothing dated this day can be added or changed.</p>
              <FormButton tone="quiet" label="Reopen this day" title={`Reopen ${longDate(date)}`} description="You will need to count and close it again." op="reopen_day" submit="Reopen day" success="Day reopened" extra={{ closing_id: closing.id }} fields={[reasonField]} />
            </>
          ) : <ClosingForm key={`${date}${s.expected_cash}`} date={date} expected={s.expected_cash} />}
        </section>
      </div>
      {!closing && date === t && <div className="mt-8"><Notice tone="info">Close today only after the last sale. A closed day accepts no more entries unless you reopen it.</Notice></div>}
      <Section title="Past closings"><Rows empty={<p className="panel px-4 py-4 text-soft">No day has been closed yet.</p>} rows={history.map((c) => ({ key: c.id, href: `/closing?date=${c.business_date}`, faded: c.status !== "closed", title: <span className="flex gap-2">{shortDate(c.business_date)}{c.status !== "closed" && <Tag tone="warn">Reopened</Tag>}</span>, meta: c.status === "closed" ? `By ${c.closer.full_name}${c.explanation ? `. ${c.explanation}` : ""}` : `${c.reopener?.full_name}: ${c.reopen_reason}`, value: money(c.counted_cash), sub: c.difference ? `${money(Math.abs(c.difference))} ${c.difference > 0 ? "over" : "short"}` : "Matched" }))} /></Section>
    </>
  );
}
