import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { FormButton } from "@/components/form";
import { FreshnessTag } from "@/components/brand";
import { Head } from "@/components/flora";
import { History } from "@/components/history";
import { RemoveUnit } from "@/components/remove-unit";
import { button, Empty, Figures, PageHeader, Rows, Section, Tag } from "@/components/ui";
import { must, shop, settings } from "@/lib/data";
import { appearance } from "@/lib/flora";
import { dateField, reasonField, strings, wastageReasons } from "@/lib/fields";
import { called, expiryText, longDate, money, qty, shortDate, today, withUnit } from "@/lib/format";
import { itemFields } from "@/lib/item-fields";
import type { Batch, Item } from "@/lib/types";

export const metadata = { title: "Stock item" };
const sources: Record<string, string> = { sales: "/sales/", purchases: "/purchases/" };
const moves: Record<string, string> = { purchase: "Purchase", sale: "Sale", wastage: "Wastage", count: "Stock count" };

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [db, info] = await Promise.all([shop(), settings()]);
  const item = await must<Item | null>(db.from("item_overview").select("*").eq("id", id).maybeSingle());
  if (!item) notFound();
  type Move = { id: number; kind: string; is_reversal: boolean; quantity: number; value: number; txn_date: string; source_table: string; source_id: string; batch: { batch_no: string }; by: { full_name: string } };
  const [batches, units, movements, categories, suppliers, employees, wasted] = await Promise.all([
    must<Batch[]>(db.from("batch_overview").select("*").eq("item_id", id).order("expiry_date", { nullsFirst: false }).order("received_on").limit(200)),
    must<{ id: string; unit_name: string; factor: number }[]>(db.from("inventory_item_units").select("id, unit_name, factor").eq("item_id", id).order("factor")),
    must<Move[]>(db.from("inventory_movements").select("id, kind, is_reversal, quantity, value, txn_date, source_table, source_id, batch:inventory_batches(batch_no), by:members!entered_by(full_name)").eq("item_id", id).order("id", { ascending: false }).limit(40)),
    must<{ id: string; name: string; kind: string }[]>(db.from("inventory_categories").select("id, name, kind").order("sort")),
    must<{ id: string; name: string }[]>(db.from("suppliers").select("id, name").order("name")),
    must<{ id: string; full_name: string }[]>(db.from("employees").select("id, full_name").eq("is_active", true).order("full_name")),
    must<{ id: string; quantity: number; value: number; reason: string; wasted_on: string; status: string; notes: string | null; by: { full_name: string }; employee: { full_name: string } | null }[]>(db.from("wastage_records").select("id, quantity, value, reason, wasted_on, status, notes, by:members!entered_by(full_name), employee:employees(full_name)").eq("item_id", id).order("wasted_on", { ascending: false }).limit(20)),
  ]);
  const t = today(), u = item.stock_unit, open = batches.filter((b) => b.quantity_remaining > 0);
  return (
    <>
      <PageHeader title={<span className="flex items-center gap-3"><Head {...appearance({ ...item, category: item.category_name, kind: item.category_kind })} className="size-14 shrink-0" />{item.name}</span>} back={{ href: "/inventory", label: "Stock" }} note={<span className="flex flex-wrap items-center gap-2">{item.category_name}{!item.is_active && <Tag>Archived</Tag>}{item.is_low && <Tag tone="warn">Running low</Tag>}</span>}>
        <Link href={`/trips/new?item=${id}`} className={button()}>Buy more</Link>
        <FormButton tone="quiet" label="Stock count" title="Stock count" description={`The books say ${withUnit(item.on_hand, u)}. Enter what is really there.`} op="record_stock_count" submit="Save count" success="Stock corrected" extra={{ item_id: id }} initial={{ date: t }}
          fields={[{ name: "counted_quantity", label: "Counted", type: "number", unit: u }, dateField("date", "Date counted", info.commencement_date, t), reasonField]} />
        <FormButton tone="quiet" label="Edit" title={`Edit ${item.name}`} op="save:inventory_items" id={id} submit="Save changes" success="Changes saved" initial={strings(item)} fields={[...itemFields(categories, suppliers), { name: "is_active", label: "In use", type: "check", hint: "Untick to hide it from sales and purchases. Its history stays." }]} />
      </PageHeader>
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <Section title="Batches on the shelf">
            <Rows empty={<Empty title={`No ${item.name.toLowerCase()} in stock`}>Record a purchase to add a batch.</Empty>} rows={open.map((b) => ({
              key: b.id, title: withUnit(b.quantity_remaining, u), lead: <span className="block w-28"><FreshnessTag stage={b.freshness} /></span>,
              meta: <>{b.expiry_date ? `${expiryText(b.days_left)}. ` : ""}Bought {shortDate(b.received_on)}{b.supplier_name ? ` from ${b.supplier_name}` : ""}, {qty(b.quantity_received)} at {money(Number(b.unit_cost.toFixed(2)))}. Batch {b.batch_no}.{b.storage_notes ? ` ${b.storage_notes}.` : ""}</>,
              action: <FormButton tone="quiet" className="px-3 text-sm" label="Discard" title={`Discard ${item.name}`} description={`Batch ${b.batch_no} has ${withUnit(b.quantity_remaining, u)}.`} op="record_wastage" danger submit="Record wastage" success="Wastage recorded" extra={{ batch_id: b.id }} initial={{ quantity: String(b.quantity_remaining), date: t, reason: b.freshness === "expired" ? "expired" : "" }}
                fields={[{ name: "quantity", label: "Quantity", type: "number", unit: u, half: true }, { name: "reason", label: "Reason", type: "select", options: wastageReasons, half: true }, dateField("date", "Date", b.received_on, t), ...(employees.length ? [{ name: "employee_id", label: "Noticed by", type: "select" as const, optional: true, options: [{ value: "", label: "Me" }, ...employees.map((e) => ({ value: e.id, label: e.full_name }))] }] : []), { name: "notes", label: "Note", optional: true }]} />,
            }))} />
          </Section>
          <Section title="Movements">
            <Rows empty={<p className="panel px-4 py-4 text-soft">No stock has moved yet.</p>} rows={movements.map((m) => ({
              key: String(m.id), href: sources[m.source_table] ? `${sources[m.source_table]}${m.source_id}` : undefined, title: `${moves[m.kind] ?? m.kind}${m.is_reversal ? ", reversed" : ""}`,
              meta: `${shortDate(m.txn_date)}, batch ${m.batch.batch_no}, by ${called(m.by.full_name)}`, value: `${m.quantity > 0 ? "+" : "−"}${withUnit(Math.abs(m.quantity), u)}`, sub: money(Math.abs(m.value)),
            }))} />
            {movements.length === 40 && <p className="mt-2 text-sm text-soft">Showing the latest 40. The full list is in <Link href="/reports/stock_movements" className={button("link")}>Stock movements</Link>.</p>}
          </Section>
          {wasted.length > 0 && <Section title="Wastage"><Rows rows={wasted.map((w) => ({
            key: w.id, title: wastageReasons.find((r) => r.value === w.reason)?.label ?? w.reason, meta: `${shortDate(w.wasted_on)}, by ${(w.employee ?? w.by).full_name}${w.notes ? `. ${w.notes}` : ""}`, value: withUnit(w.quantity, u), sub: w.status === "active" ? money(w.value) : "Reversed", faded: w.status !== "active",
            action: w.status === "active" ? <FormButton tone="quiet" className="px-3 text-sm" label="Undo" title="Undo this wastage" description={`${withUnit(w.quantity, u)} will go back into the same batch.`} op="reverse_wastage" submit="Put back in stock" success="Wastage reversed" extra={{ wastage_id: w.id }} initial={{ date: t }} fields={[reasonField, dateField("date", "Date", w.wasted_on, t)]} /> : undefined,
          }))} /></Section>}
        </div>
        <div>
          <Section title="At a glance">
            <Figures items={[
              { label: "In stock", value: withUnit(item.on_hand, u) }, ...(item.usable !== item.on_hand ? [{ label: "Usable today", value: withUnit(item.usable, u) }] : []),
              { label: "Average cost", value: item.avg_cost === null ? "Not known yet" : `${money(Number(item.avg_cost.toFixed(2)))} per ${u}` }, { label: "Stock value", value: money(item.stock_value) },
              { label: "Last bought", value: item.last_purchase_date ? longDate(item.last_purchase_date) : "Never" }, { label: "Usual supplier", value: item.supplier_name ?? "Not set" },
              { label: "Warn at", value: item.low_stock_threshold ? withUnit(item.low_stock_threshold, u) : "Not set" }, { label: "Stays fresh for", value: item.shelf_life_days ? `${item.shelf_life_days} days` : "Keeps" },
            ]} />
          </Section>
          <Section title="Bought in" action={<FormButton tone="link" label="Add unit" title="Add a purchase unit" description={`For example, 1 bunch is 20 ${u}s. Past purchases keep the size they were bought in.`} op="save:inventory_item_units" submit="Add unit" success="Unit added" extra={{ item_id: id }} fields={[{ name: "unit_name", label: "Unit", hint: "Bunch, pack, box or your own word" }, { name: "factor", label: "One of these holds", type: "number", unit: u }]} />}>
            <Rows rows={[{ key: "base", title: u, meta: "How stock is counted" }, ...units.map((x) => ({ key: x.id, title: x.unit_name, meta: `1 ${x.unit_name} is ${withUnit(x.factor, u)}`, action: <RemoveUnit id={x.id} name={x.unit_name} /> }))]} />
          </Section>
          <History table="inventory_items" id={id} />
        </div>
      </div>
    </>
  );
}
