"use client";

import clsx from "clsx";
import { Minus, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { FieldError, Label, NumberInput, SearchSelect, Sheet, useSave } from "@/components/form";
import { MaterialPicker, type Material } from "@/components/material-picker";
import { Bloom } from "@/components/brand";
import { button } from "@/components/ui";
import { run } from "@/lib/actions";
import { longDate, money, qty, withUnit } from "@/lib/format";
import { saleTotals } from "@/lib/money";
import type { AccountOption, Item, Size } from "@/lib/types";

export type TillLine = { kind: "bouquet" | "custom" | "service"; size_id: string; name: string; size: string; quantity: string; unit_price: string; materials: Material[]; recipe: { item_id: string; quantity: number }[] };
type Payment = { amount: string; cash_account_id: string; paid_on?: string };
export type Draft = { id: string; sale_no: string; sale_date: string; customer_id: string; discount: string; notes: string; lines: TillLine[]; payments: Payment[] };
type Line = TillLine & { key: number };
type Mode = "full" | "part" | "later";

// Wrapping-paper colours, one per category, so a tile is found by colour before it is read.
const papers = ["bg-petal", "bg-pollen", "bg-leaf", "bg-[#f3dccf]", "bg-[#e6e2d3]"];

export function Till({ sizes, items, customers: initialCustomers, accounts, photos, today, opened, draft, customer }: {
  sizes: Size[]; items: Item[]; customers: { id: string; full_name: string; phone: string | null }[]; accounts: AccountOption[]; photos: Record<string, string>; today: string; opened: string; draft?: Draft; customer?: string;
}) {
  const router = useRouter();
  const nextKey = useRef(draft?.lines.length ?? 0);
  const [lines, setLines] = useState<Line[]>(() => (draft?.lines ?? []).map((l, i) => ({ ...l, key: i })));
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [customers, setCustomers] = useState(initialCustomers);
  const [customerId, setCustomerId] = useState(draft?.customer_id ?? customer ?? "");
  const [discount, setDiscount] = useState(draft?.discount ?? "");
  const [notes, setNotes] = useState(draft?.notes ?? "");
  const [date, setDate] = useState(draft?.sale_date ?? today);
  const paidBefore = draft ? saleTotals(draft.lines, draft.discount, draft.payments) : null;
  const [mode, setMode] = useState<Mode>(!draft ? "full" : draft.payments.length === 0 ? "later" : draft.payments.length === 1 && paidBefore!.balance === 0 && draft.payments[0].paid_on === draft.sale_date ? "full" : "part");
  const [method, setMethod] = useState(draft?.payments[0]?.cash_account_id ?? "");
  const [parts, setParts] = useState<Payment[]>(draft?.payments.length ? draft.payments : [{ amount: "", cash_account_id: "" }]);
  const [sheet, setSheet] = useState<"custom" | "service" | "pay" | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const { save, busy, error, setError } = useSave("create_sale");

  const categories = [...new Set(sizes.map((s) => s.category))];
  const products = useMemo(() => {
    const map = new Map<string, Size[]>();
    for (const s of sizes) map.set(s.product_id, [...(map.get(s.product_id) ?? []), s]);
    return [...map.values()];
  }, [sizes]);
  const shown = products.filter(([p]) => (!category || p.category === category) && p.product_name.toLowerCase().includes(search.trim().toLowerCase()));

  // What this sale would take off the shelf, against what is usable now.
  const shortages = useMemo(() => {
    const need = new Map<string, number>();
    for (const l of lines) for (const m of l.kind === "bouquet" ? l.recipe : l.materials) need.set(m.item_id, (need.get(m.item_id) ?? 0) + Number(m.quantity) * (Number(l.quantity) || 0));
    if (draft) for (const l of draft.lines) for (const m of l.kind === "bouquet" ? l.recipe : l.materials) need.set(m.item_id, (need.get(m.item_id) ?? 0) - Number(m.quantity) * Number(l.quantity));
    return [...need].flatMap(([id, n]) => { const i = items.find((x) => x.id === id); return i && n > i.usable + 1e-9 ? [{ name: i.name, short: n - i.usable, unit: i.stock_unit }] : []; });
  }, [lines, items, draft]);

  const totals = saleTotals(lines, discount, mode === "part" ? parts : []);
  const count = lines.filter((l) => l.kind !== "service").reduce((s, l) => s + (Number(l.quantity) || 0), 0);
  const change = (key: number, patch: Partial<Line>) => { setError(null); setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l))); };
  const add = (l: TillLine) => { setError(null); setLines((ls) => [...ls, { ...l, key: nextKey.current++ }]); };
  const addSize = (s: Size) => {
    const same = lines.find((l) => l.size_id === s.id && Number(l.unit_price) === s.selling_price);
    if (same) change(same.key, { quantity: String((Number(same.quantity) || 0) + 1) });
    else add({ kind: "bouquet", size_id: s.id, name: s.product_name, size: s.name, quantity: "1", unit_price: String(s.selling_price), materials: [], recipe: s.recipe });
  };

  const needsMethod = mode === "full" && totals.total > 0;
  async function finish() {
    const payments = mode === "full" ? (totals.total > 0 ? [{ amount: totals.total.toFixed(2), cash_account_id: method }] : []) : mode === "part" ? parts.filter((p) => Number(p.amount) > 0) : [];
    if (needsMethod && !method) return setError({ ok: false, message: "Choose how the customer paid" });
    if (mode === "part" && payments.some((p) => !p.cash_account_id)) return setError({ ok: false, message: "Choose an account for each payment" });
    if (totals.balance > 0 && mode !== "full" && !customerId) return setError({ ok: false, message: "Add the customer so you know who owes the balance" });
    await save({
      sale_date: date, customer_id: customerId, discount, notes, replaces_id: draft?.id ?? "",
      items: lines.map((l) => ({ kind: l.kind, size_id: l.size_id, description: l.kind === "bouquet" ? "" : l.name, quantity: l.quantity, unit_price: l.unit_price, materials: l.materials })), payments,
    }, {
      success: draft ? "Sale corrected" : `Sale saved, ${money(totals.total)}`,
      then: (id) => {
        if (draft) return router.push(`/sales/${id}`);
        // straight back to an empty slip for the next customer
        setLines([]); setDiscount(""); setNotes(""); setCustomerId(""); setMode("full"); setMethod(""); setParts([{ amount: "", cash_account_id: "" }]); setSheet(null); setDate(date);
        router.refresh();
      },
    });
  }

  const slip = (
    <Slip {...{ lines, change, totals, shortages, discount, setDiscount, notes, setNotes, date, setDate, today, opened, customers, customerId, setCustomerId, mode, setMode, method, setMethod, parts, setParts, accounts, busy, error, finish }}
      remove={(k) => setLines((ls) => ls.filter((l) => l.key !== k))} edit={(k) => { setEditing(k); setSheet("custom"); }} correcting={Boolean(draft)}
      createCustomer={async (typed) => {
        const phone = /^[+\d][\d\s-]{6,}$/.test(typed) ? typed : "";
        const name = phone ? `Customer ${typed.slice(-4)}` : typed;
        if (!name.trim()) return;
        const r = await run("save:customers", { full_name: name, phone }).catch(() => ({ ok: false as const, message: "No connection. Try again." }));
        if (!r.ok) return setError(r);
        setCustomers((c) => [...c, { id: r.id!, full_name: name, phone: phone || null }]); setCustomerId(r.id!);
      }} />
  );
  const custom = editing === null ? undefined : lines.find((l) => l.key === editing);

  return (
    <div className="lg:grid lg:grid-cols-[1fr_24rem] lg:gap-8 xl:grid-cols-[1fr_26rem]">
      <div className="min-w-0">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h1 className="text-3xl">{draft ? `Correct ${draft.sale_no}` : "New sale"}</h1>
          <Link href={draft ? `/sales/${draft.id}` : "/sales"} className="flex min-h-11 items-center gap-1 font-semibold text-soft"><X className="size-4" aria-hidden="true" />Close</Link>
        </div>
        {draft && <p className="mb-4 rounded-md bg-pollen px-4 py-3">Saving cancels the original on {longDate(draft.sale_date)} and puts this version in its place. Both stay in the history.</p>}
        {sizes.length > 6 && <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a bouquet" aria-label="Find a bouquet" className="control mb-3" />}
        {categories.length > 1 && (
          <div className="scroll-quiet -mx-4 mb-3 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
            {["", ...categories].map((c) => <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={clsx("min-h-10 shrink-0 rounded-md px-3 font-semibold", category === c ? "bg-forest text-ivory" : "text-soft hover:bg-leaf")}>{c || "Everything"}</button>)}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]">
          {shown.map((group) => {
            const p = group[0];
            return (
              <div key={p.product_id} className={clsx("flex flex-col overflow-hidden rounded-lg", papers[categories.indexOf(p.category) % papers.length])}>
                {p.image_path && photos[p.image_path] && (
                  // signed URLs change hourly, so Next's image cache cannot help here
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photos[p.image_path]} alt="" className="h-28 w-full object-cover" loading="lazy" />
                )}
                <p className="display px-4 pb-2 pt-3 text-lg">{p.product_name}</p>
                <div className="mt-auto flex flex-wrap gap-2 px-3 pb-3">
                  {group.map((s) => {
                    const none = !s.recipe_id || (s.can_make ?? 0) < 1;
                    return (
                      <button key={s.id} type="button" disabled={!s.recipe_id} onClick={() => addSize(s)} className="min-h-14 flex-1 basis-24 rounded-md bg-paper px-3 py-1.5 text-left transition-colors hover:bg-white active:bg-ivory disabled:opacity-60">
                        <span className="block text-sm text-soft">{s.name}{!s.recipe_id ? ", no recipe" : none ? ", out of stock" : s.can_make! <= 5 ? `, ${qty(s.can_make)} left` : ""}</span>
                        <span className="block font-bold">{money(s.selling_price)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <div className="flex flex-col justify-center gap-2 rounded-lg border border-dashed border-field p-3">
            <button type="button" onClick={() => { setEditing(null); setSheet("custom"); }} className={button("quiet", "w-full")}>Custom bouquet</button>
            <button type="button" onClick={() => setSheet("service")} className={button("quiet", "w-full")}>Delivery or other charge</button>
          </div>
        </div>
        {!sizes.length && <p className="mt-4 max-w-prose text-soft">Your catalogue is empty. <Link href="/bouquets/new" className="font-semibold text-green underline underline-offset-4">Add a bouquet</Link>, or sell a custom one now.</p>}
        {sizes.length > 0 && !shown.length && <p className="mt-4 text-soft">No bouquet matches that.</p>}
      </div>

      <aside aria-label="This sale" className="sticky top-10 hidden max-h-[calc(100dvh-5rem)] self-start overflow-y-auto rounded-lg border border-line bg-paper p-5 lg:block">{slip}</aside>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        <button type="button" disabled={!lines.length} onClick={() => setSheet("pay")} className={button("primary", "min-h-13 w-full justify-between px-5")}>
          <span>{lines.length ? `${qty(count)} ${count === 1 ? "bouquet" : "bouquets"}` : "Tap a bouquet to start"}</span>{lines.length > 0 && <span>Take payment, {money(totals.total)}</span>}
        </button>
      </div>
      <Sheet open={sheet === "pay"} onOpenChange={(o) => setSheet(o ? "pay" : null)} title="This sale">{slip}</Sheet>

      <CustomSheet key={`${sheet}-${editing}`} open={sheet === "custom"} close={() => { setSheet(editing !== null && window.innerWidth < 1024 ? "pay" : null); setEditing(null); }} items={items} line={custom}
        done={(l) => { if (editing !== null) change(editing, l); else add(l); }} />
      <ServiceSheet key={`s-${sheet}`} open={sheet === "service"} close={() => setSheet(null)} done={add} />
    </div>
  );
}

function Slip(p: {
  lines: Line[]; change: (k: number, patch: Partial<Line>) => void; remove: (k: number) => void; edit: (k: number) => void; totals: ReturnType<typeof saleTotals>; shortages: { name: string; short: number; unit: string }[];
  discount: string; setDiscount: (v: string) => void; notes: string; setNotes: (v: string) => void; date: string; setDate: (v: string) => void; today: string; opened: string;
  customers: { id: string; full_name: string; phone: string | null }[]; customerId: string; setCustomerId: (v: string) => void; createCustomer: (typed: string) => void;
  mode: Mode; setMode: (m: Mode) => void; method: string; setMethod: (v: string) => void; parts: Payment[]; setParts: (f: (p: Payment[]) => Payment[]) => void; accounts: AccountOption[];
  busy: boolean; error: { message: string } | null; finish: () => void; correcting: boolean;
}) {
  const [more, setMore] = useState(Boolean(p.discount || p.notes || p.date !== p.today));
  if (!p.lines.length)
    return <div className="py-10 text-center"><Bloom petals={4} className="mx-auto size-14 text-sage" /><p className="display mt-3 text-lg">Nothing on the slip yet</p><p className="mt-1 text-soft">Tap a size to add it.</p></div>;
  return (
    <div className="space-y-5">
      <ul className="divide-y divide-line border-b border-line">
        {p.lines.map((l) => (
          <li key={l.key} className="py-3 first:pt-0">
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold">{l.name}{l.size && <span className="font-normal text-soft">, {l.size}</span>}
                {l.kind === "custom" && <button type="button" onClick={() => p.edit(l.key)} className="block min-h-8 text-sm font-semibold text-green underline underline-offset-4">{l.materials.length} materials</button>}</span>
              <button type="button" onClick={() => p.remove(l.key)} aria-label={`Remove ${l.name}`} className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center text-soft hover:text-burgundy"><Trash2 className="size-4" /></button>
            </div>
            <div className="mt-1 flex items-center gap-3">
              <div className="flex items-center rounded-md border border-field/60">
                <button type="button" aria-label="One fewer" disabled={Number(l.quantity) <= 1} onClick={() => p.change(l.key, { quantity: String(Number(l.quantity) - 1) })} className="flex size-11 items-center justify-center disabled:opacity-35"><Minus className="size-4" /></button>
                <input aria-label={`Quantity of ${l.name}`} inputMode="numeric" value={l.quantity} onChange={(e) => /^\d{0,4}$/.test(e.target.value) && p.change(l.key, { quantity: e.target.value })} className="w-9 bg-transparent text-center font-bold" />
                <button type="button" aria-label="One more" onClick={() => p.change(l.key, { quantity: String((Number(l.quantity) || 0) + 1) })} className="flex size-11 items-center justify-center"><Plus className="size-4" /></button>
              </div>
              <NumberInput prefix="₹" aria-label={`Price of ${l.name}`} value={l.unit_price} onChange={(v) => p.change(l.key, { unit_price: v })} className="w-28" />
              <span className="ml-auto font-bold">{money(saleTotals([l], 0, []).total)}</span>
            </div>
          </li>
        ))}
      </ul>

      {p.shortages.length > 0 && (
        <div role="alert" className="rounded-md bg-petal px-4 py-3 text-burgundy"><p className="font-bold">Not enough stock</p><ul>{p.shortages.map((s) => <li key={s.name}>{s.name}: short by {withUnit(Number(s.short.toFixed(3)), s.unit)}</li>)}</ul></div>
      )}

      {!more ? <button type="button" onClick={() => setMore(true)} className={button("link")}>Add discount, note or another date</button> : (
        <div className="grid grid-cols-2 gap-3">
          <div><Label htmlFor="till-discount">Discount</Label><NumberInput id="till-discount" prefix="₹" value={p.discount} onChange={p.setDiscount} /></div>
          <div><Label htmlFor="till-date">Sale date</Label><input id="till-date" type="date" min={p.opened} max={p.today} disabled={p.correcting} value={p.date} onChange={(e) => p.setDate(e.target.value)} className="control" /></div>
          <div className="col-span-2"><Label htmlFor="till-notes">Note</Label><input id="till-notes" value={p.notes} onChange={(e) => p.setNotes(e.target.value)} className="control" /></div>
        </div>
      )}
      {p.date && p.date !== p.today && !p.correcting && <p className="rounded-md bg-pollen px-4 py-3">Earlier sale, dated <strong>{longDate(p.date)}</strong>. It will also show that you entered it today.</p>}

      <div>
        <Label htmlFor="till-customer" optional={p.totals.balance === 0 || p.mode === "full"}>Customer</Label>
        <SearchSelect id="till-customer" value={p.customerId} onChange={p.setCustomerId} clearable placeholder="Name or phone" onCreate={p.createCustomer} createLabel="Type a name to add someone new"
          options={p.customers.map((c) => ({ value: c.id, label: c.full_name, hint: c.phone ?? "" }))} />
      </div>

      <div role="group" aria-label="Payment">
        <div className="mb-3 grid grid-cols-3 rounded-md bg-leaf p-1">
          {([["full", "Paid in full"], ["part", "Part or split"], ["later", "Pay later"]] as const).map(([m, label]) => <button key={m} type="button" aria-pressed={p.mode === m} onClick={() => p.setMode(m)} className={clsx("min-h-10 rounded-sm px-1 text-sm font-semibold", p.mode === m ? "bg-paper" : "text-soft")}>{label}</button>)}
        </div>
        {p.mode === "full" && (
          <div className="grid grid-cols-2 gap-2">
            {p.accounts.map((a) => <button key={a.id} type="button" aria-pressed={p.method === a.id} onClick={() => p.setMethod(a.id)} className={clsx("min-h-12 rounded-md border font-semibold", p.method === a.id ? "border-green bg-green text-white" : "border-field/60 bg-paper hover:bg-leaf")}>{a.name}</button>)}
          </div>
        )}
        {p.mode === "part" && (
          <div className="space-y-2">
            {p.parts.map((x, i) => (
              <div key={i} className="flex gap-2">
                <NumberInput prefix="₹" aria-label={`Payment ${i + 1} amount`} value={x.amount} onChange={(v) => p.setParts((ps) => ps.map((y, j) => (j === i ? { ...y, amount: v } : y)))} className="flex-1" />
                <select aria-label={`Payment ${i + 1} account`} value={x.cash_account_id} onChange={(e) => p.setParts((ps) => ps.map((y, j) => (j === i ? { ...y, cash_account_id: e.target.value } : y)))} className="control w-auto flex-1"><option value="">Paid by</option>{p.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
                {p.parts.length > 1 && <button type="button" aria-label={`Remove payment ${i + 1}`} onClick={() => p.setParts((ps) => ps.filter((_, j) => j !== i))} className="flex w-9 items-center justify-center text-soft"><X className="size-4" /></button>}
              </div>
            ))}
            {p.parts.length < 5 && <button type="button" onClick={() => p.setParts((ps) => [...ps, { amount: p.totals.balance > 0 ? String(p.totals.balance) : "", cash_account_id: "" }])} className={button("link")}>Add another payment</button>}
          </div>
        )}
      </div>

      <dl className="space-y-1 border-t border-line pt-3">
        {p.totals.discount > 0 && <><div className="flex justify-between text-soft"><dt>Subtotal</dt><dd>{money(p.totals.subtotal)}</dd></div><div className="flex justify-between text-soft"><dt>Discount</dt><dd>{money(-p.totals.discount)}</dd></div></>}
        <div className="flex items-baseline justify-between"><dt className="font-bold">Total</dt><dd className="display-num text-3xl">{money(p.totals.total)}</dd></div>
        {p.mode !== "full" && <div className={clsx("flex justify-between font-semibold", p.totals.balance < 0 && "text-burgundy")}><dt>{p.totals.balance < 0 ? "Paid too much" : "Still to pay"}</dt><dd>{money(Math.abs(p.totals.balance))}</dd></div>}
      </dl>
      <FieldError>{p.error?.message}</FieldError>
      <button type="button" onClick={p.finish} disabled={p.busy || p.shortages.length > 0 || p.totals.total < 0} className={button("primary", "min-h-13 w-full")}>{p.busy ? "Saving" : p.correcting ? "Save corrected sale" : `Complete sale`}</button>
    </div>
  );
}

function CustomSheet({ open, close, items, line, done }: { open: boolean; close: () => void; items: Item[]; line?: TillLine; done: (l: TillLine) => void }) {
  const [name, setName] = useState(line?.name ?? "");
  const [price, setPrice] = useState(line?.unit_price ?? "");
  const [materials, setMaterials] = useState<Material[]>(line?.materials ?? []);
  const [error, setError] = useState("");
  const cost = materials.reduce((s, m) => s + (Number(m.quantity) || 0) * (items.find((i) => i.id === m.item_id)?.avg_cost ?? 0), 0);
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()} title="Custom bouquet" description="Pick what actually goes in. It comes off the shelf when you sell.">
      <form noValidate onSubmit={(e) => {
        e.preventDefault();
        const used = materials.filter((m) => m.item_id && Number(m.quantity) > 0);
        if (!used.length) return setError("Add the flowers and materials used");
        if (price === "") return setError("Enter the price");
        done({ kind: "custom", size_id: "", name: name.trim() || "Custom bouquet", size: "", quantity: line?.quantity ?? "1", unit_price: price, materials: used, recipe: [] });
        close();
      }} className="space-y-4">
        <div className="grid grid-cols-[1fr_8rem] gap-3">
          <div><Label htmlFor="c-name" optional>Name</Label><input id="c-name" className="control" placeholder="Custom bouquet" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><Label htmlFor="c-price">Price</Label><NumberInput id="c-price" prefix="₹" value={price} onChange={setPrice} /></div>
        </div>
        <MaterialPicker items={items} value={materials} onChange={setMaterials} showStock />
        {cost > 0 && <p className="text-soft">Materials cost about {money(Number(cost.toFixed(2)))} each.</p>}
        <FieldError>{error}</FieldError>
        <button className={button("primary", "w-full")}>{line ? "Update bouquet" : "Add to sale"}</button>
      </form>
    </Sheet>
  );
}

function ServiceSheet({ open, close, done }: { open: boolean; close: () => void; done: (l: TillLine) => void }) {
  const [name, setName] = useState("Delivery");
  const [price, setPrice] = useState("");
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()} title="Delivery or other charge" description="Adds to the bill without using any stock.">
      <form onSubmit={(e) => { e.preventDefault(); if (Number(price) > 0) { done({ kind: "service", size_id: "", name: name.trim() || "Other charge", size: "", quantity: "1", unit_price: price, materials: [], recipe: [] }); close(); } }} className="space-y-4">
        <div><Label htmlFor="s-name">What for</Label><input id="s-name" className="control" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><Label htmlFor="s-price">Amount</Label><NumberInput id="s-price" prefix="₹" value={price} onChange={setPrice} /></div>
        <button disabled={!(Number(price) > 0)} className={button("primary", "w-full")}>Add to sale</button>
      </form>
    </Sheet>
  );
}
