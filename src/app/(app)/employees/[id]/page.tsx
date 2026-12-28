import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { FormButton } from "@/components/form";
import { History } from "@/components/history";
import { button, Empty, Figures, PageHeader, Rows, Section, Tag } from "@/components/ui";
import { accounts, must, partners, settings, shop } from "@/lib/data";
import { employeeFields } from "@/lib/employee-fields";
import { bases, dateField, paidFromField, reasonField, strings } from "@/lib/fields";
import { longDate, money, monthName, shortDate, today } from "@/lib/format";

export const metadata = { title: "Employee" };
type Paid = { id: string; amount: number; status: string; account: { name: string } | null; partner: { full_name: string } | null };
type E = {
  id: string; full_name: string; role: string; phone: string | null; joined_on: string; left_on: string | null; is_active: boolean; notes: string | null;
  salary: { id: string; basis: string; rate: number; effective_from: string }[];
  payroll: { id: string; gross: number; net_payable: number; amount_paid: number; status: string; period: { month: string } }[];
  payments: (Paid & { paid_on: string })[]; advances: (Paid & { given_on: string; notes: string | null })[];
};
export default async function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [db, accts, owners, info] = await Promise.all([shop(), accounts(), partners(), settings()]);
  const t = today();
  const [e, owing] = await Promise.all([
    must<E | null>(db.from("employees").select("*, salary:salary_structures(*), payroll:payroll_records(id, gross, net_payable, amount_paid, status, period:payroll_periods(month)), payments:salary_payments(id, paid_on, amount, status, account:cash_accounts(name), partner:partners!partner_id(full_name)), advances:employee_advances(id, given_on, amount, status, notes, account:cash_accounts(name), partner:partners!partner_id(full_name))").eq("id", id).maybeSingle()),
    must<{ employee_id: string; salary_owed: number; advance_to_recover: number }[]>(db.rpc("report", { p_name: "emp_outstanding", p_from: info.commencement_date, p_to: t })),
  ]);
  if (!e) notFound();
  const salary = e.salary.sort((a, b) => b.effective_from.localeCompare(a.effective_from));
  const now = salary.find((s) => s.effective_from <= t) ?? salary.at(-1);
  const owed = e.payroll.filter((p) => p.status === "active").reduce((s, p) => s + p.net_payable - p.amount_paid, 0);
  const advance = owing.find((o) => o.employee_id === id)?.advance_to_recover ?? 0;
  const payer = (p: Paid) => p.account?.name ?? `${p.partner?.full_name}, own money`;
  const basis = (b: string) => bases.find((x) => x.value === b)?.label ?? b;
  return (
    <>
      <PageHeader title={e.full_name} back={{ href: "/employees", label: "Employees" }} note={<span className="flex flex-wrap gap-2">{e.role}{e.phone && <>, <a className={button("link")} href={`tel:${e.phone.replace(/[^\d+]/g, "")}`}>{e.phone}</a></>}{!e.is_active && <Tag>Left</Tag>}</span>}>
        <FormButton label="Give advance" title={`Advance to ${e.full_name}`} description="An advance is not a cost. It is taken back from a later salary." op="give_advance" submit="Record advance" success="Advance recorded" extra={{ employee_id: id }} initial={{ date: t }} fields={[{ name: "amount", label: "Amount", type: "money" }, paidFromField(accts, owners), dateField("date", "Date given", info.commencement_date, t), { name: "notes", label: "Note", optional: true }]} />
        <FormButton tone="quiet" label="Edit" title="Edit employee" op="save_employee" submit="Save changes" success="Changes saved" extra={{ id }} initial={{ ...strings(e), basis: now?.basis ?? "", rate: String(now?.rate ?? "") }} fields={employeeFields(t, true)} />
      </PageHeader>
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <Section title="Payroll" action={<Link href="/payroll" className={button("link")}>Open payroll</Link>}><Rows empty={<Empty title="No salary confirmed yet" />} rows={e.payroll.filter((p) => p.status === "active").sort((a, b) => b.period.month.localeCompare(a.period.month)).map((p) => ({ key: p.id, href: `/payroll?month=${p.period.month}`, title: monthName(p.period.month), value: money(p.net_payable), sub: p.net_payable > p.amount_paid ? `${money(p.net_payable - p.amount_paid)} to pay` : "Paid" }))} /></Section>
          {e.payments.length > 0 && <Section title="Salary payments"><Rows rows={e.payments.sort((a, b) => b.paid_on.localeCompare(a.paid_on)).map((p) => ({ key: p.id, title: payer(p), meta: shortDate(p.paid_on), value: money(p.amount), faded: p.status !== "active", sub: p.status !== "active" ? "Reversed" : undefined,
            action: p.status === "active" ? <FormButton tone="quiet" className="px-3 text-sm" label="Undo" title="Undo this payment" op="reverse_salary_payment" submit="Reverse payment" success="Payment reversed" extra={{ payment_id: p.id }} initial={{ date: t }} fields={[reasonField, dateField("date", "Date", p.paid_on, t)]} /> : undefined }))} /></Section>}
          {e.advances.length > 0 && <Section title="Advances"><Rows rows={e.advances.sort((a, b) => b.given_on.localeCompare(a.given_on)).map((p) => ({ key: p.id, title: payer(p), meta: `${shortDate(p.given_on)}${p.notes ? `. ${p.notes}` : ""}`, value: money(p.amount), faded: p.status !== "active", sub: p.status !== "active" ? "Reversed" : undefined,
            action: p.status === "active" ? <FormButton tone="quiet" className="px-3 text-sm" label="Undo" title="Undo this advance" op="reverse_advance" submit="Reverse advance" success="Advance reversed" extra={{ advance_id: p.id }} initial={{ date: t }} fields={[reasonField, dateField("date", "Date", p.given_on, t)]} /> : undefined }))} /></Section>}
        </div>
        <div>
          <Section title="Balance"><Figures items={[{ label: "Salary owed", value: money(owed), strong: true }, { label: "Advance to take back", value: money(advance) }]} /></Section>
          <Section title="Salary"><Rows rows={salary.map((s) => ({ key: s.id, title: basis(s.basis), meta: `From ${longDate(s.effective_from)}`, value: s.basis === "custom" ? undefined : money(s.rate), faded: s.id !== now?.id }))} /></Section>
          <Section title="Details"><Figures items={[{ label: "Joined", value: longDate(e.joined_on) }, ...(e.left_on ? [{ label: "Last day", value: longDate(e.left_on) }] : [])]} />{e.notes && <p className="mt-3 text-soft">{e.notes}</p>}</Section>
          <History table="employees" id={id} />
        </div>
      </div>
    </>
  );
}
