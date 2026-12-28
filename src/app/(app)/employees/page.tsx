import { FormButton } from "@/components/form";
import { Empty, PageHeader, Rows, Tag } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { employeeFields } from "@/lib/employee-fields";
import { money, longDate, today } from "@/lib/format";

export const metadata = { title: "Employees" };
type E = { id: string; full_name: string; role: string; phone: string | null; joined_on: string; is_active: boolean; salary: { basis: string; rate: number; effective_from: string }[] };
const per: Record<string, string> = { monthly: "a month", daily: "a day", hourly: "an hour", per_shift: "a shift" };

export default async function Employees() {
  const db = await shop();
  const rows = await must<E[]>(db.from("employees").select("id, full_name, role, phone, joined_on, is_active, salary:salary_structures(basis, rate, effective_from)").order("is_active", { ascending: false }).order("full_name"));
  const t = today();
  const add = <FormButton label="Add employee" title="Add an employee" op="save_employee" extra={{ is_active: true }} initial={{ joined_on: t, basis: "monthly", role: "Florist" }} fields={employeeFields(t)} submit="Add employee" success="Employee added" goTo="/employees/[id]" />;
  return (
    <>
      <PageHeader title="Employees">{add}</PageHeader>
      <Rows empty={<Empty title="No employees yet" action={add}>Add your team to track attendance and salaries. If it is just the two of you, skip this.</Empty>} rows={rows.map((e) => {
        const s = e.salary.filter((x) => x.effective_from <= t).sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0] ?? e.salary[0];
        return { key: e.id, href: `/employees/${e.id}`, faded: !e.is_active, title: <span className="flex gap-2">{e.full_name}{!e.is_active && <Tag>Left</Tag>}</span>, meta: `${e.role}, since ${longDate(e.joined_on)}`, value: s && s.basis !== "custom" ? money(s.rate) : "Decided monthly", sub: s ? per[s.basis] : undefined };
      })} />
    </>
  );
}
