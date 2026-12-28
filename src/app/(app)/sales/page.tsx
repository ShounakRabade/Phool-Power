import Link from "next/link";
import { RangePicker } from "@/components/range-picker";
import { button, Empty, PageHeader, PaymentTag, Rows, Tabs } from "@/components/ui";
import { must, settings, shop } from "@/lib/data";
import { dayOf, money, qty, shortDate } from "@/lib/format";
import { describeRange, readRange } from "@/lib/range";

export const metadata = { title: "Sales" };
const PAGE = 50;
type Sale = {
  id: string; sale_no: string; sale_date: string; total: number; amount_paid: number; payment_status: string; status: string; entered_at: string;
  customer: { full_name: string } | null; items: { product_name: string; size_name: string | null; quantity: number; sort: number }[];
};

export default async function Sales({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; status?: string; page?: string; q?: string }> }) {
  const q = await searchParams;
  const [db, info] = await Promise.all([shop(), settings()]);
  const range = readRange(q);
  const owed = q.status === "owed", cancelled = q.status === "cancelled";
  const page = Math.max(1, Math.trunc(Number(q.page)) || 1);
  const search = (q.q ?? "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  let query = db.from("sales").select("id, sale_no, sale_date, total, amount_paid, payment_status, status, entered_at, customer:customers(full_name), items:sale_items(product_name, size_name, quantity, sort)", { count: "exact" })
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
      <PageHeader title="Sales"><Link href="/sales/new" className={button("primary", "hidden lg:inline-flex")}>New sale</Link></PageHeader>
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
        empty={<Empty title={search ? `No sale matches ${search}` : owed ? "Nobody owes you anything" : cancelled ? "No cancelled sales here" : "No sales in these dates"} action={!owed && !cancelled && !search ? <Link href="/sales/new" className={button()}>New sale</Link> : undefined}>{!owed && !cancelled && !search ? "Sales from earlier days can be added too: choose the date they happened on." : undefined}</Empty>}
        rows={sales.map((s) => {
          const late = dayOf(s.entered_at) !== s.sale_date;
          return {
            key: s.id, href: `/sales/${s.id}`, faded: s.status === "cancelled",
            title: [...s.items].sort((a, b) => a.sort - b.sort).map((i) => `${i.quantity === 1 ? "" : `${qty(i.quantity)} × `}${i.product_name}${i.size_name ? ` (${i.size_name})` : ""}`).join(", "),
            meta: <>{shortDate(s.sale_date)}, {s.sale_no}{s.customer ? `, ${s.customer.full_name}` : ""}{late ? `. Entered ${shortDate(dayOf(s.entered_at))}` : ""}</>,
            value: money(s.total), sub: s.status === "active" && s.payment_status === "paid" ? undefined : <PaymentTag status={s.payment_status} cancelled={s.status === "cancelled"} />,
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
