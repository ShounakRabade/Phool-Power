import { FormButton } from "@/components/form";
import { FreshnessTag } from "@/components/brand";
import { Empty, PageHeader, Rows, Section, Tag, type Row } from "@/components/ui";
import { must, shop } from "@/lib/data";
import { wastageReasons } from "@/lib/fields";
import { expiryText, shortDate, today, withUnit } from "@/lib/format";
import type { Batch } from "@/lib/types";

export const metadata = { title: "Freshness check" };

export default async function Freshness() {
  const db = await shop();
  const batches = await must<Batch[]>(db.from("batch_overview").select("*").gt("quantity_remaining", 0).not("expiry_date", "is", null).order("expiry_date").order("item_name"));
  const t = today();
  const checked = batches.filter((b) => b.last_checked_on === t).length;
  const row = (b: Batch): Row => ({
    key: b.id, href: `/inventory/${b.item_id}`, title: <span className="flex flex-wrap items-center gap-2">{b.item_name}{b.last_checked_on === t && <Tag tone="good">Checked</Tag>}</span>,
    lead: <FreshnessTag stage={b.freshness} className="w-28" />, meta: `${withUnit(b.quantity_remaining, b.stock_unit)}. ${expiryText(b.days_left)}. Bought ${shortDate(b.received_on)}, batch ${b.batch_no}.`,
    action: (
      <span className="flex shrink-0 flex-col gap-1 py-1.5 sm:flex-row">
        <FormButton tone="quiet" className="min-h-10 px-3 text-sm" label="Check" title={`Check ${b.item_name}`} description="Look, touch and smell. How many more days will these be good enough to sell?" op="record_freshness_check" submit="Save check" success="Freshness updated" extra={{ batch_id: b.id }} initial={{ days_left: String(Math.max(0, b.days_left ?? 0)) }}
          fields={[{ name: "days_left", label: "Good for", type: "number", unit: "days", hint: "0 means today is the last day" }, { name: "notes", label: "Note", optional: true }]} />
        <FormButton tone="danger" className="min-h-10 px-3 text-sm" label="Discard" title={`Discard ${b.item_name}`} description={`Batch ${b.batch_no} has ${withUnit(b.quantity_remaining, b.stock_unit)}.`} op="record_wastage" danger submit="Record wastage" success="Wastage recorded" extra={{ batch_id: b.id }}
          initial={{ quantity: String(b.quantity_remaining), date: t, reason: b.freshness === "expired" ? "expired" : "wilted" }}
          fields={[{ name: "quantity", label: "Quantity", type: "number", unit: b.stock_unit, half: true }, { name: "reason", label: "Reason", type: "select", options: wastageReasons, half: true }, { name: "date", label: "Date", type: "date", min: b.received_on, max: t }, { name: "notes", label: "Note", optional: true }]} />
      </span>
    ),
  });
  const groups: [string, Batch[]][] = [
    ["Already expired", batches.filter((b) => b.days_left! < 0)], ["Expiring today", batches.filter((b) => b.days_left === 0)], ["Expiring tomorrow", batches.filter((b) => b.days_left === 1)],
    ["Within three days", batches.filter((b) => b.days_left! >= 2 && b.days_left! <= 3)], ["Later", batches.filter((b) => b.days_left! > 3)],
  ];
  return (
    <>
      <PageHeader title="Freshness check" back={{ href: "/inventory", label: "Inventory" }} note={batches.length ? `${checked} of ${batches.length} batches checked today. Expired flowers cannot be sold: check them again if they are still good, or discard them.` : undefined} />
      {!batches.length && <Empty title="No flowers in stock">Batches appear here as soon as you record a purchase.</Empty>}
      {groups.filter(([, b]) => b.length).map(([title, b]) => <Section key={title} title={title}><Rows rows={b.map(row)} /></Section>)}
    </>
  );
}
