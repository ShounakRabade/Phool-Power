import Link from "next/link";
import { FormButton, type FieldSpec } from "@/components/form";
import { button, Empty, Figures, Notice, PageHeader } from "@/components/ui";
import { accounts, must, partners, settings, shop } from "@/lib/data";
import { bases, dateField, paidFromField, reasonField } from "@/lib/fields";
import { addDays, monthEnd, money, monthName, monthStart, qty, shortDate, today } from "@/lib/format";

export const metadata = { title: "Payroll" };
type Row = {
  employee_id: string; full_name: string; role: string; advance_outstanding: number;
  calc: { basis: string | null; rate: number; base: number; days_employed: number; days_in_month: number; present: number; half_day: number; absent: number; paid_leave: number; unpaid_leave: number; unmarked: number; hours: number; shifts: number };
  record: { id: string; base_amount: number; bonus: number; deduction: number; adjustment: number; gross: number; advance_recovered: number; net_payable: number; amount_paid: number; posted_on: string; notes: string | null } | null;
};
export default async function Payroll({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [db, accts, owners, info, q] = await Promise.all([shop(), accounts(), partners(), settings(), searchParams]);
  const t = today(), first = monthStart(info.commencement_date);
  const asked = q.month && /^\d{4}-(0[1-9]|1[0-2])/.test(q.month) ? `${q.month.slice(0, 7)}-01` : monthStart(t);
  const month = asked > t ? monthStart(t) : asked < first ? first : asked;
  const rows = await must<Row[]>(db.rpc("payroll_sheet", { p_month: month }));
  const unfinished = monthEnd(month) > t;
  const total = (f: (r: NonNullable<Row["record"]>) => number) => rows.reduce((s, r) => s + (r.record ? f(r.record) : 0), 0);
  return (
    <>
      <PageHeader title="Payroll" note={`${monthName(month)}${month === first && info.commencement_date > first ? `, from ${shortDate(info.commencement_date)}` : ""}`}>
        {month > first && <Link className={button("quiet")} href={`/payroll?month=${monthStart(addDays(month, -1))}`}>Previous month</Link>}
        {monthEnd(month) < t && <Link className={button("quiet")} href={`/payroll?month=${addDays(monthEnd(month), 1)}`}>Next month</Link>}
      </PageHeader>
      {unfinished && rows.some((r) => !r.record) && <div className="mb-6"><Notice tone="info">This month is not over. Confirm payroll once attendance is complete. For money needed earlier, give an advance.</Notice></div>}
      {rows.some((r) => r.record) && <Figures className="mb-8 max-w-md" items={[{ label: "Salaries confirmed", value: money(total((r) => r.gross)) }, { label: "Paid", value: money(total((r) => r.amount_paid)) }, { label: "Still to pay", value: money(total((r) => r.net_payable - r.amount_paid)), strong: true }]} />}
      {!rows.length && <Empty title="Nobody on the payroll this month" action={<Link href="/employees" className={button()}>Employees</Link>} />}
      <ul className="space-y-4">
        {rows.map((r) => {
          const c = r.calc, k = r.record, left = k ? k.net_payable - k.amount_paid : 0;
          const basis = bases.find((b) => b.value === c.basis)?.label;
          const days = [c.present && `${c.present} present`, c.half_day && `${c.half_day} half`, c.absent && `${c.absent} absent`, c.paid_leave && `${c.paid_leave} paid leave`, c.unpaid_leave && `${c.unpaid_leave} unpaid leave`, c.basis === "hourly" && `${qty(c.hours)} hours`, c.basis === "per_shift" && `${qty(c.shifts)} shifts`].filter(Boolean).join(", ") || "No attendance marked";
          const fields: FieldSpec[] = [
            ...(c.basis === "custom" ? [{ name: "base_amount", label: "Salary for the month", type: "money" as const }] : []),
            { name: "bonus", label: "Bonus", type: "money", optional: true, half: true }, { name: "deduction", label: "Deduction", type: "money", optional: true, half: true },
            ...(r.advance_outstanding > 0 ? [{ name: "advance_recovered", label: "Take back from advance", type: "money" as const, optional: true, hint: `${money(r.advance_outstanding)} was given in advance` }] : []), { name: "notes", label: "Note", optional: true },
          ];
          return (
            <li key={r.employee_id} className="rounded-lg border border-line bg-paper p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div><h2 className="text-xl"><Link href={`/employees/${r.employee_id}`}>{r.full_name}</Link></h2><p className="text-soft">{r.role}. {basis}{c.basis !== "custom" && c.rate ? `, ${money(c.rate)}` : ""}</p><p className="mt-2 text-sm">{days}</p>
                  {!k && c.unmarked > 0 && <p className="text-sm font-semibold text-terracotta">{c.unmarked} {c.unmarked === 1 ? "day" : "days"} not marked. {c.basis === "monthly" ? "They count as paid days." : "They count as zero."}</p>}</div>
                <div className="text-right"><p className="display-num text-2xl">{k ? money(k.net_payable) : c.basis === "custom" ? "To decide" : money(c.base)}</p><p className="text-sm text-soft">{k ? (left > 0 ? `${money(left)} to pay` : "Paid in full") : "Estimated so far"}</p></div>
              </div>
              {k && (k.bonus > 0 || k.deduction > 0 || k.adjustment !== 0 || k.advance_recovered > 0) && <p className="mt-3 text-sm text-soft">{[`Salary ${money(k.base_amount)}`, k.bonus && `bonus ${money(k.bonus)}`, k.deduction && `deduction ${money(k.deduction)}`, k.adjustment && `adjustment ${money(k.adjustment)}`, k.advance_recovered && `advance taken back ${money(k.advance_recovered)}`].filter(Boolean).join(", ")}.</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {!k && c.basis && <FormButton label="Confirm salary" title={`${r.full_name}, ${monthName(month)}`} description={c.basis === "custom" ? "Decide the salary for this month." : <>Attendance gives <strong>{money(c.base)}</strong>. Confirming records the cost; paying is a separate step.</>} op="confirm_payroll" submit="Confirm salary" success="Salary confirmed" extra={{ employee_id: r.employee_id, month }} fields={fields} initial={{ advance_recovered: r.advance_outstanding > 0 && c.basis !== "custom" ? String(Math.min(r.advance_outstanding, c.base)) : "" }} />}
                {k && left > 0 && <FormButton label="Pay salary" title={`Pay ${r.full_name}`} description={`${money(left)} is owed for ${monthName(month)}.`} op="pay_salary" submit="Record payment" success="Salary payment recorded" extra={{ record_id: k.id }} initial={{ amount: String(left), paid_on: t }} fields={[{ name: "amount", label: "Amount", type: "money" }, paidFromField(accts, owners), dateField("paid_on", "Date paid", k.posted_on, t)]} />}
                {k && k.amount_paid === 0 && <FormButton tone="quiet" label="Undo confirmation" title="Undo this salary" description="Use this to fix attendance or a wrong amount, then confirm again." op="reverse_payroll" submit="Undo confirmation" success="Salary reversed" extra={{ record_id: k.id }} fields={[reasonField]} />}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
