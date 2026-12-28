import Link from "next/link";
import { AllocateProfit } from "@/components/allocate-profit";
import { FormButton, type FieldSpec } from "@/components/form";
import { button, Empty, Figures, Notice, PageHeader, Rows, Section, Tag } from "@/components/ui";
import { accounts, must, partners, settings, shop } from "@/lib/data";
import { accountOptions, dateField, reasonField } from "@/lib/fields";
import { addDays, called, dayOf, longDate, money, shortDate, today } from "@/lib/format";
import type { PartnerSummary, Pnl } from "@/lib/types";

export const metadata = { title: "Partners" };
const kinds: Record<string, string> = { initial_capital: "Starting capital", additional_capital: "Added capital", withdrawal: "Withdrawal", reimbursement: "Reimbursement", profit_allocation: "Profit allocated", profit_distribution: "Profit paid out" };
type T = { id: string; txn_date: string; kind: string; amount: number; notes: string | null; status: string; entered_at: string; reversal_reason: string | null; partner: { full_name: string }; account: { name: string } | null; by: { full_name: string } };
type Al = { id: string; period_start: string; period_end: string; net_profit: number; status: string; by: { full_name: string } };

export default async function Partners() {
  const [db, accts, owners, info] = await Promise.all([shop(), accounts(), partners(), settings()]);
  const t = today();
  const [summary, txns, allocations, paidBy] = await Promise.all([
    must<PartnerSummary[]>(db.from("partner_overview").select("*").order("slot")),
    must<T[]>(db.from("partner_transactions").select("id, txn_date, kind, amount, notes, status, entered_at, reversal_reason, partner:partners!partner_id(full_name), account:cash_accounts(name), by:members!entered_by(full_name)").order("txn_date", { ascending: false }).order("entered_at", { ascending: false }).limit(200)),
    must<Al[]>(db.from("profit_allocations").select("id, period_start, period_end, net_profit, status, by:members!entered_by(full_name)").order("period_start", { ascending: false })),
    must<{ id: number; debit: number; credit: number; partner_id: string; entry: { txn_date: string; description: string; kind: string; is_reversal: boolean; source_table: string; source_id: string } }[]>(db.from("journal_lines").select("id, debit, credit, partner_id, entry:journal_entries!inner(txn_date, description, kind, is_reversal, source_table, source_id)").eq("account_code", "2200").neq("entry.kind", "reimbursement").order("id", { ascending: false }).limit(50)),
  ]);
  const live = allocations.filter((a) => a.status === "active");
  const now = await Promise.all(live.map((a) => must<Pnl>(db.rpc("report", { p_name: "fin_pnl", p_from: a.period_start, p_to: a.period_end }))));
  const next = live.length ? addDays(live.reduce((m, a) => (a.period_end > m ? a.period_end : m), ""), 1) : info.commencement_date;
  const who: FieldSpec = { name: "partner_id", label: "Partner", type: "select", options: owners.map((p) => ({ value: p.id, label: p.full_name })) };
  const form = (name: string) => ({ op: "record_partner_transaction" as const, submit: name, success: "Entry recorded", initial: { date: t },
    fields: [who, { name: "amount", label: "Amount", type: "money" as const, half: true }, { name: "cash_account_id", label: "Shop account", type: "select" as const, options: accountOptions(accts), half: true }, dateField("date", "Date", info.commencement_date, t), { name: "notes", label: "Note", optional: true }] });
  const noCapital = summary.some((p) => p.contributed === 0);
  const link = (table: string, id: string) => (table === "purchases" ? `/purchases/${id}` : undefined);
  return (
    <>
      <PageHeader title="Partners" note="What each of you put in, spent and took out. It never counts as sales or expenses." />
      <div className="mb-8 flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-2 max-sm:[&>:first-child]:col-span-2">
        <FormButton label="Add contribution" title="Add a contribution" description="Money a partner puts into the shop." {...form("Record contribution")} fields={[...form("").fields.slice(0, 1), { name: "kind", label: "Kind", type: "select", options: [{ value: "initial_capital", label: "Starting capital" }, { value: "additional_capital", label: "Added later" }] }, ...form("").fields.slice(1)]} initial={{ date: noCapital ? info.commencement_date : t, kind: noCapital ? "initial_capital" : "additional_capital", ...(noCapital ? { amount: "10000" } : {}) }} />
        <FormButton tone="quiet" label="Reimburse" title="Reimburse a partner" description="Pays back what they spent from their own pocket." {...form("Record reimbursement")} extra={{ kind: "reimbursement" }} />
        <FormButton tone="quiet" label="Withdraw capital" title="Withdraw capital" description="Reduces that partner's capital." {...form("Record withdrawal")} extra={{ kind: "withdrawal" }} />
        <AllocateProfit from={next} to={t} opened={info.commencement_date} />
        <FormButton tone="quiet" label="Pay out profit" title="Pay out profit" description="Only profit that has already been allocated can be paid out." {...form("Record payout")} extra={{ kind: "profit_distribution" }} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {summary.map((p) => (
          <section key={p.id} className="panel p-5" aria-labelledby={`p${p.slot}`}>
            <div className="flex items-start justify-between gap-4"><div><h2 id={`p${p.slot}`} className="text-xl">{p.full_name}</h2><p className="text-soft">{p.ownership_pct}% owner</p></div><p className="text-right"><span className="display-num block text-3xl">{money(p.capital_balance)}</span><span className="text-sm text-soft">in the shop</span></p></div>
            <Figures className="mt-4 rounded-none border-0 border-t px-0" items={[
              { label: "Capital put in", value: money(p.contributed) }, { label: "Withdrawn", value: money(p.withdrawn) }, { label: "Profit allocated", value: money(p.profit_allocated) }, { label: "Profit paid out", value: money(p.profit_distributed) },
              { label: "Paid for the shop personally", value: money(p.paid_personally) }, { label: "Reimbursed", value: money(p.reimbursed) }, { label: "Shop owes them back", value: money(p.reimbursement_due), strong: true },
            ]} />
          </section>
        ))}
      </div>
      <div className="mt-10 grid gap-x-12 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Entries" action={<Link className={button("link")} href="/reports/partner_ledger">Full ledger</Link>}>
          <Rows empty={<Empty title="Nothing recorded yet">Start with the capital each of you put in.</Empty>} rows={txns.map((x) => ({
            key: x.id, faded: x.status !== "active", title: <span className="flex flex-wrap gap-2">{kinds[x.kind]}{x.status !== "active" && <Tag tone="bad">Reversed</Tag>}</span>, value: money(x.amount),
            meta: `${x.partner.full_name}, ${shortDate(x.txn_date)}${x.account ? `, ${x.account.name}` : ""}. By ${called(x.by.full_name)}${dayOf(x.entered_at) !== x.txn_date ? `, entered ${shortDate(dayOf(x.entered_at))}` : ""}.${x.notes ? ` ${x.notes}.` : ""}${x.reversal_reason ? ` Reversed: ${x.reversal_reason}.` : ""}`,
            action: x.status === "active" && x.kind !== "profit_allocation" ? <FormButton tone="quiet" className="px-3 text-sm" label="Undo" title="Reverse this entry" op="reverse_partner_transaction" submit="Reverse entry" success="Entry reversed" extra={{ transaction_id: x.id }} initial={{ date: t }} fields={[reasonField, dateField("date", "Date", x.txn_date, t)]} /> : undefined,
          }))} />
        </Section>
        <div>
          <Section title="Profit allocations">
            {live.map((a, i) => now[i].net_profit !== a.net_profit && <div key={a.id} className="mb-3"><Notice>Entries for {shortDate(a.period_start)} to {shortDate(a.period_end)} changed after profit was allocated. It was {money(a.net_profit)} and is now {money(now[i].net_profit)}. Undo the allocation and make it again to correct the shares.</Notice></div>)}
            <Rows empty={<p className="panel px-4 py-4 text-soft">No profit allocated yet.</p>} rows={allocations.map((a) => ({ key: a.id, faded: a.status !== "active", title: `${longDate(a.period_start)} to ${longDate(a.period_end)}`, meta: `By ${a.by.full_name}${a.status !== "active" ? ". Reversed" : ""}`, value: money(a.net_profit),
              action: a.status === "active" ? <FormButton tone="quiet" className="px-3 text-sm" label="Undo" title="Undo this allocation" op="reverse_allocation" submit="Reverse allocation" success="Allocation reversed" extra={{ allocation_id: a.id }} fields={[reasonField]} /> : undefined }))} />
          </Section>
          <Section title="Paid from their own pocket">
            <Rows empty={<p className="panel px-4 py-4 text-soft">Nothing yet. When a partner pays for something, choose their name under “Paid from”.</p>} rows={paidBy.map((l) => ({ key: String(l.id), href: link(l.entry.source_table, l.entry.source_id), title: l.entry.description, meta: `${owners.find((p) => p.id === l.partner_id)?.full_name}, ${shortDate(l.entry.txn_date)}`, value: money(l.credit - l.debit) }))} />
          </Section>
        </div>
      </div>
    </>
  );
}
