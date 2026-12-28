import Link from "next/link";
import { ShopCalendar, type Plan } from "@/components/shop-calendar";
import { button, Notice, PageHeader } from "@/components/ui";
import { counter, must, settings, shop } from "@/lib/data";
import type { BreakKind } from "@/lib/types";
import { addDays, dayOf, longDate, monthEnd, monthStart } from "@/lib/format";

export const metadata = { title: "Shop days" };
export default async function Days({ searchParams }: { searchParams: Promise<{ month?: string; day?: string }> }) {
  const [q, db, till, info] = await Promise.all([searchParams, shop(), counter(), settings()]);
  const day = q.day && /^\d{4}-\d{2}-\d{2}$/.test(q.day) && q.day >= till.opened ? q.day : null;
  const month = day ? monthStart(day) : q.month && /^\d{4}-(0[1-9]|1[0-2])$/.test(q.month) ? `${q.month}-01` : monthStart(till.today), end = monthEnd(month);
  const [plans, shifts, sold, loose, people] = await Promise.all([
    must<Plan[]>(db.from("shop_days").select("day, is_closed, reason, keeper_id, second_id, swap_at, opens_at, closes_at").gte("day", month).lte("day", end)),
    must<{ id: string; member_id: string; started_at: string; ended_at: string | null; breaks: { id: string; kind: BreakKind; started_at: string; ended_at: string | null }[] }[]>(db.from("shifts").select("id, member_id, started_at, ended_at, breaks:shift_breaks(id, kind, started_at, ended_at)").gte("started_at", `${month}T00:00:00+05:30`).lt("started_at", `${addDays(end, 1)}T00:00:00+05:30`).order("started_at")),
    must<{ period: string; revenue: number }[] | null>(db.rpc("report", { p_name: "sales_daily", p_from: month < till.opened ? till.opened : month, p_to: end })),
    must<{ started_at: string }[]>(db.from("shifts").select("started_at").is("ended_at", null).lt("started_at", `${till.today}T00:00:00+05:30`).order("started_at")),
    must<{ id: string; full_name: string; role: "partner" | "admin" | "worker"; is_active: boolean }[]>(db.from("members").select("id, full_name, role, is_active").order("created_at")),
  ]);
  // someone who has left still shows on the days they worked
  const order = { partner: 0, worker: 1, admin: 2 }, used = new Set(shifts.map((s) => s.member_id));
  const crew = people.filter((p) => (p.is_active && p.role !== "admin") || used.has(p.id)).sort((a, b) => order[a.role] - order[b.role]).map((p) => ({ id: p.id, name: p.full_name, role: p.role }));
  return (
    <>
      <PageHeader title="Shop days" note="Tap a day to set whose turn it is, close the shop, or fix the hours."><Link href="/settings#hours" className={button("quiet")}>Usual hours</Link></PageHeader>
      {loose.length > 0 && <div className="mb-5"><Notice action={<Link className="font-semibold underline underline-offset-4" href={`/days?day=${dayOf(loose[0].started_at)}`}>Set it</Link>}>Nobody closed the shop on {longDate(dayOf(loose[0].started_at))}. Set when they left.</Notice></div>}
      <ShopCalendar key={`${month}${day}`} month={month} today={till.today} opened={till.opened} people={crew} plans={plans} now={new Date().getTime()} show={day} usual={{ opens: info.opens_at.slice(0, 5), closes: info.closes_at.slice(0, 5) }} turns={shifts.map((s) => ({ id: s.id, who: s.member_id, from: s.started_at, to: s.ended_at, breaks: s.breaks.map((b) => ({ id: b.id, kind: b.kind, from: b.started_at, to: b.ended_at })).sort((a, b) => a.from.localeCompare(b.from)) }))} takings={Object.fromEntries((sold ?? []).map((r) => [r.period, r.revenue]))} />
    </>
  );
}
