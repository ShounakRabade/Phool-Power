import Link from "next/link";
import { AttendanceForm } from "@/components/attendance-form";
import { button, Empty, PageHeader } from "@/components/ui";
import { must, settings, shop } from "@/lib/data";
import { addDays, monthEnd, monthStart, today, weekday } from "@/lib/format";
import { ReportTable } from "@/components/report-table";
import { reports } from "@/lib/reports";

export const metadata = { title: "Attendance" };
type E = { id: string; full_name: string; role: string; joined_on: string; left_on: string | null; is_active: boolean; salary: { basis: string; effective_from: string }[]; marks: { status: string; hours: number | null; shifts: number | null }[] };

export default async function Attendance({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const [db, info, q] = await Promise.all([shop(), settings(), searchParams]);
  const t = today();
  const asked = q.date && /^\d{4}-\d{2}-\d{2}$/.test(q.date) ? q.date : t;
  const date = asked > t ? t : asked < info.commencement_date ? info.commencement_date : asked;
  const [staff, summary] = await Promise.all([
    must<E[]>(db.from("employees").select("id, full_name, role, joined_on, left_on, is_active, salary:salary_structures(basis, effective_from), marks:employee_attendance(status, hours, shifts)").eq("marks.attended_on", date).lte("joined_on", date).order("full_name")),
    must<Record<string, unknown>[]>(db.rpc("report", { p_name: "emp_attendance", p_from: monthStart(date), p_to: monthEnd(date) })),
  ]);
  const working = staff.filter((e) => (!e.left_on || e.left_on >= date) && (e.is_active || e.left_on));
  return (
    <>
      <PageHeader title="Attendance" note={weekday(date)}>
        {date > info.commencement_date && <Link className={button("quiet")} href={`/attendance?date=${addDays(date, -1)}`}>Previous day</Link>}
        {date < t && <Link className={button("quiet")} href={`/attendance?date=${addDays(date, 1)}`}>Next day</Link>}
      </PageHeader>
      <form action="/attendance" className="mb-6 flex max-w-xs items-end gap-2" key={date}><label className="flex-1 text-sm font-semibold">Day<input type="date" name="date" min={info.commencement_date} max={t} defaultValue={date} className="control mt-1 font-normal" /></label><button className={button("quiet")}>Go</button></form>
      {!working.length ? <Empty title="Nobody to mark on this day" action={<Link href="/employees" className={button()}>Employees</Link>}>Employees appear here from the day they joined.</Empty>
        : <AttendanceForm key={date} date={date} staff={working.map((e) => ({ id: e.id, full_name: e.full_name, role: e.role, basis: e.salary.filter((s) => s.effective_from <= date).sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0]?.basis ?? e.salary[0]?.basis ?? "monthly", mark: e.marks[0] ?? null }))} />}
      {summary.length > 0 && <section className="mt-12"><h2 className="mb-3 text-[1.375rem]">This month so far</h2><ReportTable columns={reports.emp_attendance.columns} rows={summary} /></section>}
    </>
  );
}
