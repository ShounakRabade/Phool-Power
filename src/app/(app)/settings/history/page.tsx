import Link from "next/link";
import { button, Empty, PageHeader, Rows } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { describeChange, type AuditRow } from "@/lib/audit";
import { dateTime } from "@/lib/format";

export const metadata = { title: "History" };
const where: Record<string, (id: string) => string> = { sales: (i) => `/sales/${i}`, purchases: (i) => `/purchases/${i}`, customers: (i) => `/customers/${i}`, suppliers: (i) => `/suppliers/${i}`, employees: (i) => `/employees/${i}`, inventory_items: (i) => `/inventory/${i}`, bouquet_products: (i) => `/bouquets/${i}` };
// lines that belong to a parent record already listed
const parts = "(sale_items,sale_payments,purchase_items,purchase_payments,inventory_batches,bouquet_recipes,bouquet_recipe_items,payroll_periods)";

export default async function History({ searchParams }: { searchParams: Promise<{ before?: string; show?: string }> }) {
  const q = await searchParams;
  const db = await shop();
  const before = Number(q.before);
  let query = db.from("audit_logs").select("id, at, action, reason, table_name, row_id, old_data, new_data, partner:partners(full_name)").not("partner_id", "is", null).not("table_name", "in", parts).order("id", { ascending: false }).limit(60);
  if (Number.isSafeInteger(before) && before > 0) query = query.lt("id", before);
  if (q.show === "changes") query = query.neq("action", "insert");
  const rows = await must<AuditRow[]>(query);
  const changes = q.show === "changes";
  return (
    <>
      <PageHeader title="History" back={{ href: "/settings", label: "Settings" }} note="A permanent record. Nobody can edit or delete it, including both partners."><Link className={button("quiet")} href={changes ? "/settings/history" : "/settings/history?show=changes"}>{changes ? "Show everything" : "Only changes"}</Link></PageHeader>
      <Rows empty={<Empty title="Nothing recorded yet" />} rows={rows.flatMap((r) => { const title = describeChange(r); return title ? [{ key: String(r.id), href: r.row_id ? where[r.table_name]?.(r.row_id) : undefined, title, meta: `${r.partner?.full_name}, ${dateTime(r.at)}${r.reason && r.action !== "insert" ? `. Reason: ${r.reason}` : ""}` }] : []; })} />
      {rows.length === 60 && <p className="mt-5 text-right"><Link className={button("quiet")} href={`/settings/history?${changes ? "show=changes&" : ""}before=${rows.at(-1)!.id}`}>Older</Link></p>}
    </>
  );
}
