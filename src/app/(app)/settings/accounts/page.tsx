import { FormButton } from "@/components/form";
import { PageHeader, Rows, Section, Tabs, Tag } from "@/components/ui";
import { accounts, must, settings, shop } from "@/lib/data";
import { accountOptions, dateField, strings } from "@/lib/fields";
import { money, shortDate, today } from "@/lib/format";

export const metadata = { title: "Accounts" };
const kind = { cash: "Cash drawer", upi: "UPI", bank: "Bank", other: "Other" };
const source: Record<string, string> = { sales: "/sales/", purchases: "/purchases/" };

export default async function Accounts({ searchParams }: { searchParams: Promise<{ account?: string }> }) {
  const [db, accts, info, q] = await Promise.all([shop(), accounts(), settings(), searchParams]);
  const chosen = accts.find((a) => a.id === q.account) ?? accts[0];
  const moves = await must<{ id: number; txn_date: string; amount: number; description: string; source_table: string; source_id: string }[]>(db.from("cash_movements").select("id, txn_date, amount, description, source_table, source_id").eq("cash_account_id", chosen.id).order("txn_date", { ascending: false }).order("id", { ascending: false }).limit(100));
  const t = today(), options = accountOptions(accts);
  return (
    <>
      <PageHeader title="Accounts" back={{ href: "/settings", label: "Settings" }}>
        <FormButton label="Move money" title="Move money between accounts" description="For example, paying cash into the bank. This is not income or an expense." op="transfer_cash" submit="Move money" success="Money moved" initial={{ date: t }} fields={[{ name: "from_account_id", label: "From", type: "select", options, half: true }, { name: "to_account_id", label: "To", type: "select", options, half: true }, { name: "amount", label: "Amount", type: "money" }, dateField("date", "Date", info.commencement_date, t), { name: "notes", label: "Note", optional: true }]} />
        <FormButton tone="quiet" label="Add account" title="Add an account" op="save:cash_accounts" submit="Add account" success="Account added" initial={{ kind: "bank" }} fields={[{ name: "name", label: "Name" }, { name: "kind", label: "Kind", type: "select", options: [{ value: "upi", label: "UPI" }, { value: "bank", label: "Bank" }, { value: "other", label: "Other" }] }, { name: "at_counter", label: "Show as a button when selling", type: "check", hint: "Up to three fit well: cash and two UPI names" }]} />
      </PageHeader>
      <Rows rows={accts.map((a) => ({ key: a.id, href: `/settings/accounts?account=${a.id}`, faded: !a.is_active, title: <span className="flex gap-2">{a.name}{!a.is_active && <Tag>Hidden</Tag>}</span>, meta: `${kind[a.kind]}${a.at_counter ? ", a button when selling" : ""}`, value: money(a.balance), action: <FormButton tone="quiet" className="px-3 text-sm" label="Edit" title={`Edit ${a.name}`} op="save:cash_accounts" id={a.id} submit="Save changes" success="Changes saved" initial={strings(a)} fields={[{ name: "name", label: "Name" }, { name: "at_counter", label: "Show as a button when selling", type: "check" }, ...(a.kind === "cash" ? [] : [{ name: "is_active", label: "In use", type: "check" as const }])]} /> }))} />
      <Section title="Movements">
        <Tabs label="Account" items={accts.map((a) => ({ href: `/settings/accounts?account=${a.id}`, label: a.name, active: a.id === chosen.id }))} />
        <Rows empty={<p className="panel px-4 py-4 text-soft">No money has moved through {chosen.name} yet.</p>} rows={moves.map((m) => ({ key: String(m.id), href: source[m.source_table] ? `${source[m.source_table]}${m.source_id}` : undefined, title: m.description, meta: shortDate(m.txn_date), value: `${m.amount > 0 ? "+" : "−"}${money(Math.abs(m.amount))}` }))} />
        {moves.length === 100 && <p className="mt-2 text-soft">Showing the latest 100. Use the Cash flow or Full journal report for more.</p>}
      </Section>
    </>
  );
}
