import { Section } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { dateTime } from "@/lib/format";
import { describeChange, type AuditRow } from "@/lib/audit";

/** Who changed this record, when and why. */
export async function History({ table, id }: { table: string; id: string }) {
  const db = await shop();
  const all = await must<AuditRow[]>(db.from("audit_logs").select("id, at, action, reason, table_name, row_id, old_data, new_data, partner:partners(full_name)").eq("table_name", table).eq("row_id", id).order("id", { ascending: false }).limit(40));
  const rows = all.flatMap((r) => { const text = describeChange(r); return text ? [{ ...r, text }] : []; });
  if (!rows.length) return null;
  return (
    <Section title="History">
      <ol className="space-y-3 border-l-2 border-sage pl-4">
        {rows.map((r) => (
          <li key={r.id}><p>{r.text}</p>{r.reason && r.action !== "insert" && <p className="text-soft">Reason: {r.reason}</p>}<p className="text-sm text-soft">{r.partner?.full_name ?? "System"}, {dateTime(r.at)}</p></li>
        ))}
      </ol>
    </Section>
  );
}
