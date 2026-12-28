"use client";

import clsx from "clsx";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FieldError, Label, NumberInput, SearchSelect, splitPaidFrom, useSave } from "@/components/form";
import { itemOptions } from "@/components/material-picker";
import { button, PageHeader } from "@/components/ui";
import { run } from "@/lib/actions";
import { paidFromField } from "@/lib/fields";
import { addDays, longDate, money, withUnit } from "@/lib/format";
import { lineTotal, paise, rupees } from "@/lib/money";
import type { AccountOption, Item, PartnerOption } from "@/lib/types";

type Line = { item_id: string; quantity: string; unit_name: string; unit_price: string; expiry_date: string };
type Payment = { amount: string; paid_from: string; paid_on?: string };
export type PurchaseDraft = { id: string; purchase_no: string; date: string; supplier_id: string; bill_no: string; notes: string; lines: Line[]; payments: Payment[] };

export function PurchaseForm({ items, units, suppliers: initialSuppliers, accounts, partners, today, opened, startItem, startSupplier, draft }: {
  items: Item[]; units: { item_id: string; unit_name: string; factor: number }[]; suppliers: { id: string; name: string }[]; accounts: AccountOption[]; partners: PartnerOption[]; today: string; opened: string; startItem?: string; startSupplier?: string; draft?: PurchaseDraft;
}) {
  const router = useRouter();
  const key = useRef(1000);
  const [date, setDate] = useState(draft?.date ?? today);
  const fresh = (item_id: string, key: number, on = date): Line & { key: number } => {
    const item = items.find((i) => i.id === item_id);
    return { key, item_id, quantity: "", unit_name: units.find((u) => u.item_id === item_id)?.unit_name ?? item?.stock_unit ?? "", unit_price: "", expiry_date: item?.shelf_life_days && on ? addDays(on, item.shelf_life_days) : "" };
  };
  const [lines, setLines] = useState<(Line & { key: number })[]>(() => draft ? draft.lines.map((l, i) => ({ ...l, key: i })) : startItem && items.some((i) => i.id === startItem) ? [fresh(startItem, 0, today)] : []);
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [supplier, setSupplier] = useState(draft?.supplier_id ?? startSupplier ?? items.find((i) => i.id === startItem)?.preferred_supplier_id ?? "");
  const [bill, setBill] = useState(draft?.bill_no ?? "");
  const [notes, setNotes] = useState(draft?.notes ?? "");
  const total = rupees(lines.reduce((s, l) => s + lineTotal(l.quantity, l.unit_price), 0));
  const drafted = draft ? rupees(draft.payments.reduce((s, p) => s + paise(p.amount), 0)) : 0;
  const [mode, setMode] = useState<"full" | "part" | "later">(!draft ? "full" : !draft.payments.length ? "later" : draft.payments.length === 1 && drafted === total && draft.payments[0].paid_on === draft.date ? "full" : "part");
  const [paidFrom, setPaidFrom] = useState(draft?.payments[0]?.paid_from ?? "");
  const [parts, setParts] = useState<Payment[]>(draft?.payments.length ? draft.payments : [{ amount: "", paid_from: "" }]);
  const { save, busy, error, setError } = useSave("create_purchase");
  const paid = mode === "full" ? total : mode === "part" ? rupees(parts.reduce((s, p) => s + paise(p.amount), 0)) : 0;
  const balance = rupees(paise(total) - paise(paid));
  const payers = paidFromField(accounts, partners).options!;
  const change = (k: number, patch: Partial<Line>) => { setError(null); setLines((ls) => ls.map((l) => (l.key === k ? { ...l, ...patch } : l))); };

  // moving the purchase date moves the suggested expiry dates that were not edited by hand
  function moveDate(next: string) {
    setLines((ls) => ls.map((l) => { const life = items.find((i) => i.id === l.item_id)?.shelf_life_days; return life && next && date && l.expiry_date === addDays(date, life) ? { ...l, expiry_date: addDays(next, life) } : l; }));
    setDate(next);
  }
  async function submit() {
    if (mode === "full" && total > 0 && !paidFrom) return setError({ ok: false, message: "Choose who paid" });
    const payments = mode === "full" ? (total > 0 ? [{ amount: total.toFixed(2), paid_from: paidFrom }] : []) : mode === "part" ? parts.filter((p) => Number(p.amount) > 0) : [];
    if (payments.some((p) => !p.paid_from)) return setError({ ok: false, message: "Choose who made each payment" });
    if (balance > 0 && !supplier) return setError({ ok: false, message: "Choose the supplier so the unpaid balance has somewhere to go" });
    await save({
      purchase_date: date, supplier_id: supplier, bill_no: bill, notes, replaces_id: draft?.id ?? "",
      items: lines.map((l) => ({ item_id: l.item_id, quantity: l.quantity, unit_name: l.unit_name, unit_price: l.unit_price, expiry_date: l.expiry_date })),
      payments: payments.map(({ paid_from, ...p }) => ({ ...p, ...splitPaidFrom(paid_from) })),
    }, { success: draft ? "Purchase corrected" : "Purchase saved and stock added", then: (id) => router.push(`/purchases/${id}`) });
  }

  return (
    <>
      <PageHeader title={draft ? `Correct ${draft.purchase_no}` : "Record purchase"} back={draft ? { href: `/purchases/${draft.id}`, label: draft.purchase_no } : { href: "/purchases", label: "Purchases" }} note={draft ? `Saving cancels the original on ${longDate(draft.date)} and puts this version in its place.` : undefined} />
      {!items.length ? <p className="max-w-prose">Add the flowers and materials you stock first. <Link href="/inventory" className={button("link")}>Go to Inventory</Link></p> : (
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="p-supplier" optional={balance <= 0}>Supplier</Label>
                <SearchSelect id="p-supplier" value={supplier} onChange={setSupplier} clearable options={suppliers.map((s) => ({ value: s.id, label: s.name }))} createLabel="Type a name to add a supplier"
                  onCreate={async (name) => { if (!name.trim()) return; const r = await run("save:suppliers", { name }).catch(() => ({ ok: false as const, message: "No connection. Try again." })); if (!r.ok) return setError(r); setSuppliers((s) => [...s, { id: r.id!, name }]); setSupplier(r.id!); }} /></div>
              <div><Label htmlFor="p-date">Purchase date</Label><input id="p-date" type="date" min={opened} max={today} disabled={Boolean(draft)} value={date} onChange={(e) => moveDate(e.target.value)} className="control" /></div>
            </div>
            {date && date !== today && !draft && <p className="rounded-md bg-pollen px-4 py-3">Earlier purchase, dated <strong>{longDate(date)}</strong>. It will also show that you entered it today.</p>}
            <div>
              <h2 className="mb-2 text-[1.375rem]">What you bought</h2>
              <ul className="divide-y divide-line border-t border-line">
                {lines.map((l, n) => {
                  const item = items.find((i) => i.id === l.item_id);
                  const factor = units.find((u) => u.item_id === l.item_id && u.unit_name === l.unit_name)?.factor ?? 1;
                  const own = units.filter((u) => u.item_id === l.item_id);
                  const bad = (f: string) => error?.fields?.[`items.${n}.${f}`];
                  return (
                    <li key={l.key} className="py-4">
                      <div className="flex items-center justify-between gap-3"><span className="font-semibold">{item?.name ?? "Archived item"}</span><span className="flex items-center gap-1"><span className="font-bold">{money(rupees(lineTotal(l.quantity, l.unit_price)))}</span>
                        <button type="button" aria-label={`Remove ${item?.name}`} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="-mr-2 flex size-11 items-center justify-center text-soft hover:text-burgundy"><Trash2 className="size-4" /></button></span></div>
                      <div className="mt-1 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div><Label htmlFor={`q${l.key}`}>Quantity</Label><NumberInput id={`q${l.key}`} aria-invalid={Boolean(bad("quantity"))} value={l.quantity} onChange={(v) => change(l.key, { quantity: v })} /></div>
                        <div><Label htmlFor={`u${l.key}`}>Unit</Label><select id={`u${l.key}`} className="control" value={l.unit_name} onChange={(e) => change(l.key, { unit_name: e.target.value })}><option value={item?.stock_unit}>{item?.stock_unit}</option>{own.map((u) => <option key={u.unit_name} value={u.unit_name}>{u.unit_name} of {u.factor}</option>)}</select></div>
                        <div><Label htmlFor={`c${l.key}`}>Price per {l.unit_name}</Label><NumberInput id={`c${l.key}`} prefix="₹" aria-invalid={Boolean(bad("unit_price"))} value={l.unit_price} onChange={(v) => change(l.key, { unit_price: v })} /></div>
                        <div><Label htmlFor={`e${l.key}`} optional={item?.category_kind !== "flower"}>{item?.category_kind === "flower" ? "Fresh until" : "Expires"}</Label><input id={`e${l.key}`} type="date" min={date} className="control" value={l.expiry_date} onChange={(e) => change(l.key, { expiry_date: e.target.value })} /></div>
                      </div>
                      {factor !== 1 && Number(l.quantity) > 0 && <p className="mt-1.5 text-sm text-soft">Adds {withUnit(Number((Number(l.quantity) * factor).toFixed(3)), item!.stock_unit)}{Number(l.unit_price) > 0 && ` at ${money(Number((Number(l.unit_price) / factor).toFixed(2)))} each`}</p>}
                      <FieldError>{bad("quantity") ?? bad("unit_price")}</FieldError>
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-line pt-4"><SearchSelect value="" placeholder={lines.length ? "Add another item" : "Add a flower or material"} options={itemOptions(items)} onChange={(id) => id && setLines((ls) => [...ls, fresh(id, key.current++)])} /></div>
            </div>
          </div>
          <div className="space-y-5 self-start rounded-lg border border-line bg-paper p-5 lg:sticky lg:top-10">
            <div className="flex items-baseline justify-between"><span className="font-bold">Total</span><span className="display-num text-3xl">{money(total)}</span></div>
            <div role="group" aria-label="Payment">
              <div className="mb-3 grid grid-cols-3 rounded-md bg-leaf p-1">{([["full", "Paid"], ["part", "Part or split"], ["later", "Unpaid"]] as const).map(([m, label]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={clsx("min-h-10 rounded-sm px-1 text-sm font-semibold", mode === m ? "bg-paper" : "text-soft")}>{label}</button>)}</div>
              {mode === "full" && <select aria-label="Paid from" className="control" value={paidFrom} onChange={(e) => setPaidFrom(e.target.value)}><option value="">Who paid?</option>{payers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}
              {mode === "part" && <div className="space-y-2">{parts.map((x, i) => (
                <div key={i} className="grid grid-cols-2 gap-2"><NumberInput prefix="₹" aria-label={`Payment ${i + 1} amount`} value={x.amount} onChange={(v) => setParts((ps) => ps.map((y, j) => (j === i ? { ...y, amount: v } : y)))} />
                  <select aria-label={`Payment ${i + 1} from`} className="control" value={x.paid_from} onChange={(e) => setParts((ps) => ps.map((y, j) => (j === i ? { ...y, paid_from: e.target.value } : y)))}><option value="">Who paid?</option>{payers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>))}
                {parts.length < 5 && <button type="button" className={button("link")} onClick={() => setParts((p) => [...p, { amount: "", paid_from: "" }])}>Add another payment</button>}</div>}
              {balance !== 0 && <p className={clsx("mt-3 flex justify-between font-semibold", balance < 0 && "text-burgundy")}><span>{balance < 0 ? "Paid too much" : "You will owe"}</span><span>{money(Math.abs(balance))}</span></p>}
            </div>
            <div><Label htmlFor="p-bill" optional>Bill number</Label><input id="p-bill" className="control" value={bill} onChange={(e) => setBill(e.target.value)} /></div>
            <div><Label htmlFor="p-notes" optional>Note</Label><input id="p-notes" className="control" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            <FieldError>{error?.message}</FieldError>
            <button type="button" onClick={submit} disabled={busy || !lines.length || balance < 0} className={button("primary", "min-h-13 w-full")}>{busy ? "Saving" : draft ? "Save corrected purchase" : "Save purchase"}</button>
          </div>
        </div>
      )}
    </>
  );
}
