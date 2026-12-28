import { notFound } from "next/navigation";
import { RangePicker } from "@/components/range-picker";
import { ReportTable } from "@/components/report-table";
import { button, PageHeader } from "@/components/ui";
import { must, settings, shop } from "@/lib/data";
import { longDate, today } from "@/lib/format";
import { describeRange, readRange } from "@/lib/range";
import { pnlRows, reports } from "@/lib/reports";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }) {
  return { title: reports[(await params).name]?.title ?? "Report" };
}
export default async function ReportPage({ params, searchParams }: { params: Promise<{ name: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const { name } = await params;
  const def = Object.hasOwn(reports, name) ? reports[name] : undefined;
  if (!def) notFound();
  const [db, info, q] = await Promise.all([shop(), settings(), searchParams]);
  const range = readRange(q, name === "sales_monthly" ? { from: info.commencement_date, to: today() } : undefined);
  const data = await must<Record<string, unknown>[] | Record<string, number>>(db.rpc("report", { p_name: name, p_from: range.from, p_to: range.to }));
  const rows = name === "fin_pnl" ? pnlRows(data as Record<string, number>) : (data as Record<string, unknown>[]);
  const shown = rows.slice(0, 1000);
  return (
    <>
      <PageHeader title={def.title} back={{ href: "/reports", label: "Reports" }} note={def.undated ? `${def.about}, ${longDate(today())}.` : `${describeRange(range, info.commencement_date)}.`}>
        {rows.length > 0 && <a className={button("quiet")} href={`/reports/${name}/csv?from=${range.from}&to=${range.to}`} download>Download CSV</a>}
      </PageHeader>
      {!def.undated && <RangePicker range={range} opened={info.commencement_date} path={`/reports/${name}`} />}
      <div className={name === "fin_pnl" || name === "fin_expenses" ? "max-w-xl" : undefined}>
        {rows.length ? <ReportTable columns={def.columns} rows={shown} strong={["Gross profit", "Net operating profit"]} /> : <p className="border-y border-line py-5 text-soft">Nothing recorded {def.undated ? "right now" : "in these dates"}.</p>}
      </div>
      {rows.length > shown.length && <p className="mt-3 text-soft">Showing the first 1,000 of {rows.length.toLocaleString("en-IN")} rows, so the totals here cover only those. The CSV has all of them.</p>}
    </>
  );
}
