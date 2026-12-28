import clsx from "clsx";
import { ArrowLeftRight, Banknote, ClipboardCheck, Clock, Coffee, HandCoins, Landmark, ReceiptIndianRupee, Scale, ShoppingBasket, Sprout, Trash2, Truck, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { DayPicker } from "@/components/day-picker";
import { button, Figures, Notice, PageHeader, Rows, Section, Tabs, Tag, type Row } from "@/components/ui";
import { must, settings, shop } from "@/lib/data";
import { wastageReasons } from "@/lib/fields";
import { addDays, called, dayOf, daysBetween, expiryText, money, qty, shortDate, today, withUnit } from "@/lib/format";
import { breakNames, lasting } from "@/lib/clock";
import type { BreakKind, DaySummary } from "@/lib/types";

export const metadata = { title: "Day log" };
type Who = { full_name: string } | null;
type Kind = "sales" | "stock" | "money" | "shop";
type Entry = { key: string; kind: Kind; at: string | null; entered: string; icon: LucideIcon; title: string; note?: string; value?: string; href?: string; off?: boolean; flag?: string };
const first = (w: Who | undefined) => called(w?.full_name);
const clock = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

/** Everything written down for one day, in the order it happened. Reads the same records every other page does. */
export default async function Log({ searchParams }: { searchParams: Promise<{ date?: string; show?: string }> }) {
  const [db, info, q] = await Promise.all([shop(), settings(), searchParams]);
  const t = today(), asked = q.date && /^\d{4}-\d{2}-\d{2}$/.test(q.date) ? q.date : t;
  const date = asked > t ? t : asked < info.commencement_date ? info.commencement_date : asked, from = `${date}T00:00:00+05:30`, to = `${addDays(date, 1)}T00:00:00+05:30`;
  const [sum, sales, later, trips, purchases, paid, expenses, waste, checks, counts, partner, moves, wages, shifts, closings] = await Promise.all([
    must<DaySummary>(db.rpc("day_summary", { p_date: date })),
    must<{ id: string; sale_no: string; total: number; amount_paid: number; status: string; sold_at: string | null; entered_at: string; needs_flowers: boolean; owed_by: string | null; by: Who; server: Who; items: { product_name: string; kind: string; quantity: number }[]; payments: { is_reversed: boolean; account: { name: string } }[] }[]>(db.from("sales").select("id, sale_no, total, amount_paid, status, sold_at, entered_at, needs_flowers, owed_by, by:members!entered_by(full_name), server:members!served_by(full_name), items:sale_items(product_name, kind, quantity), payments:sale_payments(is_reversed, account:cash_accounts(name))").eq("sale_date", date)),
    must<{ id: string; amount: number; entered_at: string; account: { name: string }; by: Who; sale: { id: string; sale_no: string; sale_date: string; owed_by: string | null } }[]>(db.from("sale_payments").select("id, amount, entered_at, account:cash_accounts(name), by:members!entered_by(full_name), sale:sales!inner(id, sale_no, sale_date, owed_by)").eq("paid_on", date).eq("is_reversed", false).lt("sale.sale_date", date)),
    must<{ id: string; place: string; went: string; goods: number; travel: number; status: string; entered_at: string }[]>(db.from("trip_overview").select("id, place, went, goods, travel, status, entered_at").eq("trip_date", date)),
    must<{ id: string; purchase_no: string; total: number; amount_paid: number; status: string; entered_at: string; supplier: { name: string } | null; by: Who; items: { quantity: number; item: { name: string } }[] }[]>(db.from("purchases").select("id, purchase_no, total, amount_paid, status, entered_at, supplier:suppliers(name), by:members!entered_by(full_name), items:purchase_items(quantity, item:inventory_items(name))").eq("purchase_date", date).is("trip_id", null)),
    must<{ id: string; amount: number; entered_at: string; by: Who; purchase: { id: string; purchase_no: string; purchase_date: string; supplier: { name: string } | null } }[]>(db.from("purchase_payments").select("id, amount, entered_at, by:members!entered_by(full_name), purchase:purchases!inner(id, purchase_no, purchase_date, supplier:suppliers(name))").eq("paid_on", date).eq("is_reversed", false).lt("purchase.purchase_date", date)),
    must<{ id: string; description: string; amount: number; status: string; payment_status: string; entered_at: string; by: Who; account: { name: string } | null; partner: Who }[]>(db.from("expenses").select("id, description, amount, status, payment_status, entered_at, by:members!entered_by(full_name), account:cash_accounts(name), partner:partners!partner_id(full_name)").eq("expense_date", date).is("trip_id", null)),
    must<{ id: string; item_id: string; quantity: number; value: number; reason: string; status: string; entered_at: string; by: Who; item: { name: string; stock_unit: string } }[]>(db.from("wastage_records").select("id, item_id, quantity, value, reason, status, entered_at, by:members!entered_by(full_name), item:inventory_items(name, stock_unit)").eq("wasted_on", date)),
    must<{ id: string; new_expiry: string; entered_at: string; by: Who; batch: { item_id: string; item: { name: string } } }[]>(db.from("freshness_checks").select("id, new_expiry, entered_at, by:members!entered_by(full_name), batch:inventory_batches(item_id, item:inventory_items(name))").eq("checked_on", date)),
    must<{ id: string; item_id: string; book_quantity: number; counted_quantity: number; reason: string; entered_at: string; by: Who; item: { name: string; stock_unit: string } }[]>(db.from("stock_counts").select("id, item_id, book_quantity, counted_quantity, reason, entered_at, by:members!entered_by(full_name), item:inventory_items(name, stock_unit)").eq("counted_on", date)),
    must<{ id: string; kind: string; amount: number; status: string; entered_at: string; partner: Who; by: Who }[]>(db.from("partner_transactions").select("id, kind, amount, status, entered_at, partner:partners!partner_id(full_name), by:members!entered_by(full_name)").eq("txn_date", date).neq("kind", "profit_allocation")),
    must<{ id: string; amount: number; entered_at: string; by: Who; from: { name: string }; to: { name: string } }[]>(db.from("cash_transfers").select("id, amount, entered_at, by:members!entered_by(full_name), from:cash_accounts!from_account_id(name), to:cash_accounts!to_account_id(name)").eq("transfer_date", date)),
    must<{ id: number; amount: number; description: string; entered_at: string }[]>(db.from("cash_movements").select("id, amount, description, entered_at").eq("txn_date", date).in("source_table", ["salary_payments", "employee_advances"])),
    must<{ id: string; started_at: string; ended_at: string | null; who: Who; breaks: { id: string; kind: BreakKind; started_at: string; ended_at: string | null }[] }[]>(db.from("shifts").select("id, started_at, ended_at, breaks:shift_breaks(id, kind, started_at, ended_at), who:members!member_id(full_name)").gte("started_at", from).lt("started_at", to)),
    must<{ id: string; status: string; counted_cash: number; difference: number; closed_at: string; closer: Who }[]>(db.from("daily_closings").select("id, status, counted_cash, difference, closed_at, closer:members!closed_by(full_name)").eq("business_date", date)),
  ]);
  const gone = (s: string) => s !== "active", off = (s: string) => (gone(s) ? "Cancelled" : undefined);
  const start = shifts.reduce((a, s) => (a && a < s.started_at ? a : s.started_at), ""), end = shifts.every((s) => s.ended_at) ? shifts.reduce((a, s) => (s.ended_at! > a ? s.ended_at! : a), "") : ""; // the day opens with the first person in and closes with the last one out
  const kinds: Record<string, string> = { initial_capital: "put in starting capital", additional_capital: "put money in", withdrawal: "took capital out", reimbursement: "was paid back", profit_distribution: "was paid their profit" };
  const all: Entry[] = [
    ...sales.map((s): Entry => { const l = s.items[0], n = s.items.reduce((a, x) => a + x.quantity, 0), owed = s.total - s.amount_paid, by = first(s.server ?? s.by); return { key: s.id, kind: "sales", at: s.sold_at ?? s.entered_at, entered: s.entered_at, icon: ReceiptIndianRupee, title: !l || l.kind === "quick" ? "Quick sale" : `${l.product_name}${n > 1 ? `, ${qty(n)} in all` : ""}`, value: money(s.total), href: `/sales/${s.id}`, off: gone(s.status),
      note: [[...new Set(s.payments.filter((p) => !p.is_reversed).map((p) => p.account.name))].join(" and "), by && `by ${by}`].filter(Boolean).join(", "), flag: gone(s.status) ? "Cancelled" : owed > 0 ? `${money(owed)} owed${s.owed_by ? ` by ${s.owed_by}` : ""}` : s.needs_flowers ? "Needs flowers" : undefined }; }),
    ...later.map((p): Entry => ({ key: p.id, kind: "money", at: p.entered_at, entered: p.entered_at, icon: HandCoins, title: `Collected from ${p.sale.owed_by ?? p.sale.sale_no}`, note: `${p.account.name}, for ${shortDate(p.sale.sale_date)}, by ${first(p.by)}`, value: money(p.amount), href: `/sales/${p.sale.id}` })),
    ...trips.map((x): Entry => ({ key: x.id, kind: "stock", at: x.entered_at, entered: x.entered_at, icon: ShoppingBasket, title: `Market trip, ${x.place}`, note: `${called(x.went)} went. ${money(x.goods)} of stock${x.travel ? `, ${money(x.travel)} travel` : ""}`, value: money(-(x.goods + x.travel)), href: `/trips/${x.id}`, off: gone(x.status), flag: off(x.status) })),
    ...purchases.map((p): Entry => ({ key: p.id, kind: "stock", at: p.entered_at, entered: p.entered_at, icon: Truck, title: `Stock from ${p.supplier?.name ?? "a supplier"}`, note: `${[...new Set(p.items.map((i) => i.item.name))].slice(0, 3).join(", ")}. By ${first(p.by)}`, value: money(-p.total), href: `/purchases/${p.id}`, off: gone(p.status), flag: off(p.status) ?? (p.total > p.amount_paid ? `${money(p.total - p.amount_paid)} unpaid` : undefined) })),
    ...paid.map((p): Entry => ({ key: p.id, kind: "money", at: p.entered_at, entered: p.entered_at, icon: Banknote, title: `Paid ${p.purchase.supplier?.name ?? "a supplier"}`, note: `For ${p.purchase.purchase_no}, by ${first(p.by)}`, value: money(-p.amount), href: `/purchases/${p.purchase.id}` })),
    ...expenses.map((e): Entry => ({ key: e.id, kind: "money", at: e.entered_at, entered: e.entered_at, icon: Banknote, title: e.description, note: `${e.account?.name ?? (e.partner ? `${first(e.partner)}'s own money` : "Not paid yet")}, by ${first(e.by)}`, value: money(-e.amount), href: `/expenses?from=${date}&to=${date}`, off: gone(e.status), flag: off(e.status) ?? (e.payment_status === "unpaid" ? "Unpaid" : undefined) })),
    ...waste.map((w): Entry => ({ key: w.id, kind: "stock", at: w.entered_at, entered: w.entered_at, icon: Trash2, title: `${withUnit(w.quantity, w.item.stock_unit)} of ${w.item.name} thrown out`, note: `${wastageReasons.find((r) => r.value === w.reason)?.label ?? w.reason}, by ${first(w.by)}`, value: money(-w.value), href: `/inventory/${w.item_id}`, off: gone(w.status), flag: gone(w.status) ? "Undone" : undefined })),
    ...checks.map((c): Entry => ({ key: c.id, kind: "stock", at: c.entered_at, entered: c.entered_at, icon: Sprout, title: `${c.batch.item.name} checked`, note: `${expiryText(daysBetween(date, c.new_expiry)).replace("today", "that day").replace("tomorrow", "the next day")}, by ${first(c.by)}`, href: `/inventory/${c.batch.item_id}` })),
    ...counts.map((c): Entry => ({ key: c.id, kind: "stock", at: c.entered_at, entered: c.entered_at, icon: Scale, title: `${c.item.name} counted`, note: `${qty(c.book_quantity)} in the app, ${withUnit(c.counted_quantity, c.item.stock_unit)} found. ${c.reason}. By ${first(c.by)}`, href: `/inventory/${c.item_id}` })),
    ...partner.map((p): Entry => ({ key: p.id, kind: "money", at: p.entered_at, entered: p.entered_at, icon: Landmark, title: `${first(p.partner)} ${kinds[p.kind] ?? p.kind}`, note: `By ${first(p.by)}`, value: money(/capital$/.test(p.kind) ? p.amount : -p.amount), href: "/partners", off: gone(p.status), flag: gone(p.status) ? "Reversed" : undefined })),
    ...moves.map((m): Entry => ({ key: m.id, kind: "money", at: m.entered_at, entered: m.entered_at, icon: ArrowLeftRight, title: `${m.from.name} to ${m.to.name}`, note: `Money moved, by ${first(m.by)}`, value: money(m.amount), href: "/settings/accounts" })),
    ...wages.map((w): Entry => ({ key: `w${w.id}`, kind: "money", at: w.entered_at, entered: w.entered_at, icon: Users, title: w.description, value: money(w.amount), href: "/payroll" })),
    ...shifts.flatMap((s): Entry[] => [{ key: `${s.id}a`, kind: "shop", at: s.started_at, entered: s.started_at, icon: Clock, title: s.started_at === start ? `${first(s.who)} opened the shop` : `${first(s.who)} took the counter`, href: `/days?day=${date}` }, ...(s.ended_at ? [{ key: `${s.id}b`, kind: "shop" as const, at: s.ended_at, entered: s.ended_at, icon: Clock, title: s.ended_at === end ? `${first(s.who)} closed the shop` : `${first(s.who)} left the counter`, href: `/days?day=${date}` }] : []),
      ...s.breaks.map((b): Entry => ({ key: b.id, kind: "shop", at: b.started_at, entered: b.started_at, icon: Coffee, title: `${first(s.who)}: ${breakNames[b.kind].toLowerCase()}${b.kind === "other" ? " for a bit" : " break"}`, note: b.ended_at ? lasting((Date.parse(b.ended_at) - Date.parse(b.started_at)) / 60_000) : "Not back yet", href: `/days?day=${date}` }))]),
    ...closings.map((c): Entry => ({ key: c.id, kind: "shop", at: c.closed_at, entered: c.closed_at, icon: ClipboardCheck, title: "Cash counted and day closed", note: `By ${first(c.closer)}. ${c.difference ? `${money(Math.abs(c.difference))} ${c.difference > 0 ? "over" : "short"}` : "Matched"}`, value: money(c.counted_cash), href: `/closing?date=${date}`, off: c.status !== "closed", flag: c.status !== "closed" ? "Reopened" : undefined })),
  ].map((e) => ({ ...e, at: e.at && dayOf(e.at) === date ? e.at : null }));
  const show = (["sales", "stock", "money", "shop"] as const).find((k) => k === q.show), seen = all.filter((e) => !show || e.kind === show);
  const timed = seen.filter((e) => e.at).sort((a, b) => b.at!.localeCompare(a.at!)), untimed = seen.filter((e) => !e.at).sort((a, b) => b.entered.localeCompare(a.entered));
  const row = (e: Entry): Row => ({
    key: e.key, href: e.href, faded: e.off, value: e.value, title: <span className={clsx(e.off && "line-through")}>{e.title}</span>,
    meta: <>{e.at ? clock(e.at) : `Entered ${shortDate(dayOf(e.entered))}`}{e.note && `. ${e.note[0].toUpperCase()}${e.note.slice(1)}`}{e.flag && <span className="mt-1 block"><Tag tone={e.off ? "plain" : "warn"}>{e.flag}</Tag></span>}</>,
    icon: <e.icon className="size-5" strokeWidth={1.75} aria-hidden="true" />,
  });
  const link = (k?: string) => `/log?${new URLSearchParams({ date, ...(k ? { show: k } : {}) })}`;
  const closed = closings.some((c) => c.status === "closed"), waiting = sales.filter((s) => s.needs_flowers && s.status === "active").length;
  return (
    <>
      <PageHeader title="Day log" note={closed ? <Tag tone="good">Counted and closed</Tag> : undefined}>{!closed && <Link href={`/closing?date=${date}`} className={button("quiet")}>Count the cash</Link>}</PageHeader>
      <DayPicker date={date} min={info.commencement_date} max={t} path="/log" keep={show ? { show } : {}} />
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 max-lg:order-last">
          {waiting > 0 && <div className="mb-4"><Notice action={<Link href="/sales/open" className={button("quiet")}>Add them</Link>}>{waiting} quick {waiting === 1 ? "sale still needs its" : "sales still need their"} flowers.</Notice></div>}
          <Tabs label="Show" items={[{ href: link(), label: "All", active: !show }, ...([["sales", "Sales"], ["stock", "Stock"], ["money", "Money"], ["shop", "Counter"]] as const).map(([k, label]) => ({ href: link(k), label, active: show === k }))]} />
          <Rows rows={timed.map(row)} empty={untimed.length ? undefined : <p className="panel px-4 py-5 text-soft">{show ? "Nothing of this kind was logged." : "Nothing was logged on this day."}</p>} />
          {untimed.length > 0 && <Section title="Written down on another day"><Rows rows={untimed.map(row)} /></Section>}
        </div>
        <Figures className="self-start" items={[{ label: `Sales, ${sum.orders}`, value: money(sum.sales), strong: true }, { label: "Stock bought", value: money(sum.purchases) }, { label: "Expenses", value: money(sum.expenses) }, { label: "Thrown out", value: money(sum.wastage) }, { label: "Should be in the drawer", value: money(sum.expected_cash), href: `/closing?date=${date}` }]} />
      </div>
    </>
  );
}
