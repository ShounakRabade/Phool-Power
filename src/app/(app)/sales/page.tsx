import { Zap } from "lucide-react";
import Link from "next/link";
import { RangePicker } from "@/components/range-picker";
import { Bouquet } from "@/components/bouquet";
import { button, Empty, PageHeader, PaymentTag, Rows, Tabs, Tag } from "@/components/ui";
import { must, settings, shop } from "@/lib/data";
import { dayOf, money, qty, shortDate } from "@/lib/format";
import { describeRange, readRange } from "@/lib/range";

export const metadata = { title: "Sales" };
const PAGE = 50;
type Used = { item_id: string; quantity: number; item: { name: string; look: string | null; tint: string | null; category: { name: string; kind: string } } };
type Sale = {
  id: string; sale_no: string; sale_date: string; total: number; amount_paid: number; payment_status: string; status: string; entered_at: string;
  customer: { full_name: string } | null; owed_by: string | null; needs_flowers: boolean; items: { kind: string; product_name: string; size_name: string | null; quantity: number; sort: number; list_price: number | null; unit_price: number; materials: Used[] }[];
};

const art = (s: Sale) => { const used = s.items.find((i) => i.materials.length)?.materials; return used ? <Bouquet className="h-13" most={9} stems={used.map((u) => ({ ...u.item, category: u.item.category.name, kind: u.item.category.kind, item_id: u.item_id, quantity: u.quantity }))} /> : <Zap className="size-5" strokeWidth={1.75} aria-hidden="true" />; };
const bargain = (s: Sale) => { const off = s.items.reduce((a, i) => a + Math.max(0, (i.list_price ?? i.unit_price) - i.unit_price) * i.quantity, 0); return s.needs_flowers ? <Tag tone="warn">Add flowers</Tag> : off ? `${money(off)} off` : undefined; };

export default async function Sales({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; status?: string; page?: string; q?: string }> }) {
  const q = await searchParams;
  const [db, info] = await Promise.all([shop(), settings()]);
  const range = readRange(q);
  const owed = q.status === "owed", cancelled = q.status === "cancelled";
  const page = Math.max(1, Math.trunc(Number(q.page)) || 1);
  const search = (q.q ?? "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  let query = db.from("sales").select("id, sale_no, sale_date, total, amount_paid, payment_status, status, entered_at, owed_by, needs_flowers, customer:customers(full_name), items:sale_items(kind, product_name, size_name, quantity, sort, list_price, unit_price, materials:sale_item_materials(item_id, quantity, item:inventory_items(name, look, tint, category:inventory_categories(name, kind))))", { count: "exact" })
    .order("sale_date", { ascending: false }).order("entered_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (search) query = query.ilike("sale_no", `%${search}%`);
  else {
    query = query.eq("status", cancelled ? "cancelled" : "active");
    if (owed) query = query.neq("payment_status", "paid");
    else query = query.gte("sale_date", range.from).lte("sale_date", range.to);
  }
  const { data, error, count } = await query;
  if (error && error.code !== "PGRST103") throw new Error(error.message); // 103: asked for a page past the end
  const sales = (data ?? []) as unknown as Sale[];
  const pages = Math.ceil((count ?? 0) / PAGE);
  const link = (extra: Record<string, string>) => `/sales?${new URLSearchParams({ from: range.from, to: range.to, ...(q.status ? { status: q.status } : {}), ...(search ? { q: search } : {}), ...extra })}`;
  const summary = search || owed || cancelled ? null : await must<{ orders: number; revenue: number }[]>(db.rpc("report", { p_name: "sales_daily", p_from: range.from, p_to: range.to }));

  return (
    <>
      <PageHeader title="Sales" />
      <Tabs label="Which sales" items={[
        { href: "/sales", label: "All sales", active: !q.status && !search }, { href: "/sales?status=owed", label: "Money owed", active: owed },
        { href: "/sales?status=cancelled", label: "Cancelled", active: cancelled },
      ]} />
      {!owed && !search && <RangePicker range={range} opened={info.commencement_date} path="/sales" keep={q.status ? { status: q.status } : {}} />}
      <form action="/sales" className="mb-5 flex max-w-sm gap-2">
        <input name="q" defaultValue={search} aria-label="Sale number" placeholder="Find a sale number, like 1024" className="control" /><button className={button("quiet")}>Find</button>
      </form>
      {summary && <p className="mb-4">{describeRange(range, info.commencement_date)}. <strong>{money(summary.reduce((s, r) => s + r.revenue, 0))}</strong> revenue after cancellations.</p>}
      <Rows
        empty={<Empty title={search ? `No sale matches ${search}` : owed ? "Nobody owes you anything" : cancelled ? "No cancelled sales here" : "No sales in these dates"} action={!owed && !cancelled && !search ? <Link href="/sales/new" className={button()}>Sell</Link> : undefined}>{!owed && !cancelled && !search ? "Sales from earlier days can be added too: choose the date they happened on." : undefined}</Empty>}
        rows={sales.map((s) => {
          const late = dayOf(s.entered_at) !== s.sale_date;
          return {
            art: art(s), key: s.id, href: `/sales/${s.id}`, faded: s.status === "cancelled",
            title: [...s.items].sort((a, b) => a.sort - b.sort).map((i) => `${i.quantity === 1 ? "" : `${qty(i.quantity)} × `}${i.kind === "quick" ? "Logged by amount" : i.product_name}${i.size_name && i.size_name !== "Standard" ? `, ${i.size_name}` : ""}`).join(" + "),
            meta: <>{shortDate(s.sale_date)}, {s.sale_no}{s.customer ?? s.owed_by ? `, ${s.customer?.full_name ?? s.owed_by}` : ""}{late ? `. Entered ${shortDate(dayOf(s.entered_at))}` : ""}</>,
            value: money(s.total), sub: s.status === "active" && s.payment_status === "paid" ? bargain(s) : <PaymentTag status={s.payment_status} cancelled={s.status === "cancelled"} />,
          };
        })}
      />
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-5 flex items-center justify-between">
          {page > 1 ? <Link href={link({ page: String(page - 1) })} className={button("quiet")}>Newer</Link> : <span />}
          <span className="text-soft">Page {page} of {pages}</span>
          {page < pages ? <Link href={link({ page: String(page + 1) })} className={button("quiet")}>Older</Link> : <span />}
        </nav>
      )}
    </>
  );
}
