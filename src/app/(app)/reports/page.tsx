import { PageHeader, Rows, Section } from "@/components/ui";
import { me } from "@/lib/data";
import { reports } from "@/lib/reports";

export const metadata = { title: "Financial reports" };
export default async function Reports() {
  await me();
  return (
    <>
      <PageHeader title="Financial reports" note="Every report comes straight from recorded entries and can be downloaded as a spreadsheet file (CSV)." />
      <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
        {(["Money", "Sales", "Stock", "Team", "Partners"] as const).map((g) => <Section key={g} title={g} className="mt-0"><Rows rows={Object.entries(reports).filter(([, r]) => r.group === g).map(([k, r]) => ({ key: k, href: `/reports/${k}`, title: r.title, meta: r.about }))} /></Section>)}
      </div>
    </>
  );
}
