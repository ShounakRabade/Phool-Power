import clsx from "clsx";
import { BookOpen, ChevronRight, ClipboardCheck, Flower2, HandCoins, ReceiptIndianRupee, ShoppingBasket, Sprout, Trash2, Truck, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { AtCounter } from "@/components/at-counter";
import { DailyBars } from "@/components/bars";
import { DayShelf } from "@/components/day-shelf";
import { SetupProgress } from "@/components/setup-progress";
import { button, Figures, Notice, Section } from "@/components/ui";
import { counter, floor, must } from "@/lib/data";
import { addDays, money, monthName, shortDate, weekday } from "@/lib/format";
import type { SetupStatus } from "@/lib/setup";
import type { Counter, Dashboard, SaleCard } from "@/lib/types";

type Task = { key: string; icon: LucideIcon; title: string; note: string; href: string; urgent?: boolean };

export default async function Today() {
  const [till, db] = await Promise.all([counter(), floor()]);
  const t = till.today, from = addDays(t, -13);
  const [sales, books, setup] = await Promise.all([
    must<SaleCard[]>(db.rpc("shelf", { p_date: t })),
    till.boss ? must<Dashboard>(db.rpc("dashboard", { p_from: from < till.opened ? till.opened : from, p_to: t })) : null,
    till.boss ? must<SetupStatus>(db.rpc("setup_status")) : null,
  ]);
  const tasks = todo(till, books);
  return (
    <>
      <DayShelf sales={sales} till={till} heading={weekday(t)} />
      <div className="mt-4 space-y-4">
        {till.closed && <Notice tone="info" action={till.boss ? <Link href="/days" className={button("quiet")}>Shop days</Link> : undefined}><strong>The shop is closed today.</strong> {till.closed !== "Closed today" && `${till.closed}. `}You can still log a sale.</Notice>}
        <AtCounter till={till} />
        <nav aria-label="Log something" className="grid grid-cols-4 gap-2">
          {(till.boss ? [["/trips/new", ShoppingBasket, "Bought stock"], ["/expenses?add", ReceiptIndianRupee, "Paid a bill"], ["/inventory", Trash2, "Threw flowers"], ["/closing", ClipboardCheck, "Count cash"]] as const : [["/sales/new?quick", Zap, "Quick sale"], ["/sales/open", HandCoins, "Collect money"], ["/inventory", Trash2, "Threw flowers"], ["/guide", BookOpen, "Guide"]] as const).map(([href, Icon, label]) => <Link key={href} href={href} className="press panel flex min-h-20 flex-col items-center justify-center gap-1.5 px-1 py-2.5 text-center text-[0.8125rem] font-semibold leading-tight hover:border-field"><Icon className="size-6 text-rani" strokeWidth={1.75} aria-hidden="true" />{label}</Link>)}
        </nav>
        {setup && <SetupProgress status={setup} />}
      </div>
      <div className={clsx("mt-8 grid gap-x-10 gap-y-8 *:min-w-0", books && "lg:grid-cols-[1.15fr_1fr]")}>
        <Section title={tasks.length ? "Needs doing" : "All done"} className="mt-0" action={till.boss ? <Link href="/log" className={button("link")}>See the day log</Link> : undefined}>
          {tasks.length ? (
            <ul className="panel divide-y divide-line px-2">
              {tasks.map((x) => (
                <li key={x.key}><Link href={x.href} className="flex min-h-16 items-center gap-3 rounded-sm px-2 py-2.5 hover:bg-mist/60">
                  <span className={clsx("flex size-10 shrink-0 items-center justify-center rounded-md", x.urgent ? "bg-warn-tint text-warn" : "bg-mist text-soft")}><x.icon className="size-5" strokeWidth={1.75} aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1"><span className="block font-semibold leading-tight">{x.title}</span><span className="block text-sm text-soft">{x.note}</span></span>
                  <ChevronRight className="size-4 shrink-0 text-field" aria-hidden="true" />
                </Link></li>
              ))}
            </ul>
          ) : <p className="panel px-4 py-5 text-soft">Every sale has its flowers, nobody owes money, and nothing on the shelf is about to turn.</p>}
        </Section>
        {books && (
          <Section title="Where the money is" className="mt-0" action={<Link href="/settings/accounts" className={button("link")}>Move money</Link>}>
            <Figures items={books.cash.map((c) => { const got = books.day.collections.find((x) => x.name === c.name)?.amount; return { label: c.name, value: money(c.balance), href: `/settings/accounts?account=${c.id}`, note: got ? `${money(got)} from sales today` : undefined }; })} />
          </Section>
        )}
      </div>
      {books && (
        <Section title="Last two weeks" action={<Link href="/money" className={button("link")}>See insights</Link>}>
          <div className="panel grid gap-6 p-4 md:p-6 lg:grid-cols-[1fr_15rem]">
            <DailyBars data={books.daily_revenue} />
            <dl className="grid grid-cols-3 gap-4 lg:grid-cols-1 lg:content-center">
              {([["Sales today", books.day.sales], ["Profit on them", books.day_pnl.gross_profit], [`${monthName(t).split(" ")[0]} after costs`, books.month.net_profit]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className={clsx("display-num mt-1 text-2xl", v < 0 && "text-bad")}>{money(v)}</dd></div>)}
            </dl>
          </div>
        </Section>
      )}
    </>
  );
}

function todo(c: Counter, d: Dashboard | null): Task[] {
  const out: Task[] = [], many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
  if (c.waiting) out.push({ key: "fill", icon: Flower2, urgent: true, title: `Add flowers to ${many(c.waiting, "quick sale")}`, note: "Logged by amount in the rush. Stock is off until this is done.", href: "/sales/new?fill=" });
  const flowers = c.items.filter((i) => i.kind === "flower");
  const old = flowers.flatMap((i) => i.batches.filter((b) => b.days !== null && b.days <= 1).map((b) => ({ ...b, name: i.name, unit: i.unit })));
  const gone = old.filter((b) => b.days! < 0);
  if (old.length) out.push({ key: "old", icon: Sprout, urgent: gone.length > 0, title: gone.length ? `Check ${[...new Set(gone.map((b) => b.name.toLowerCase()))].slice(0, 2).join(" and ")}` : "Sell these first", note: gone.length ? "Past their best. Keep them or throw them out." : `${[...new Set(old.map((b) => b.name))].slice(0, 3).join(", ")} have a day or so left`, href: "/inventory" });
  if (c.owed) out.push({ key: "owed", icon: HandCoins, title: `Collect from ${many(c.owed, "customer")}`, note: d ? `${money(d.receivables)} still to come` : "See who still owes", href: "/sales/open" });
  if (d) for (const b of d.due) out.push({ key: `${b.recurring_id}${b.month}`, icon: ReceiptIndianRupee, urgent: b.due_on <= c.today, title: `${b.description}, ${money(b.amount)}`, note: b.due_on < c.today ? `Was due ${shortDate(b.due_on)}` : b.due_on === c.today ? "Due today" : `Due ${shortDate(b.due_on)}`, href: `/expenses?record=${b.recurring_id}&month=${b.month}` });
  if (d?.unclosed_yesterday) out.push({ key: "close", icon: ClipboardCheck, title: "Count yesterday's cash", note: "Close the day while you still remember it", href: `/closing?date=${addDays(c.today, -1)}` });
  const low = c.items.filter((i) => i.low);
  if (low.length) out.push({ key: "low", icon: d ? Truck : ShoppingBasket, title: `Running low on ${low.slice(0, 2).map((i) => i.name.toLowerCase()).join(" and ")}${low.length > 2 ? ` and ${low.length - 2} more` : ""}`, note: d ? "Plan the next market trip" : "Tell the partners", href: d ? "/trips/new" : "/inventory" });
  return out;
}
