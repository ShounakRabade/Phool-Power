"use client";

import clsx from "clsx";
import { Car, Minus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Bucket } from "@/components/buckets";
import { Head } from "@/components/flora";
import { ActionForm, Label, NumberInput, SearchSelect, Sheet, splitPaidFrom, useSave, type FieldSpec } from "@/components/form";
import { Tick } from "@/components/tick";
import { useDraft } from "@/components/use-draft";
import { button, PageHeader } from "@/components/ui";
import { run } from "@/lib/actions";
import { paidFromField } from "@/lib/fields";
import { appearance } from "@/lib/flora";
import { addDays, called, longDate, money, qty, withUnit } from "@/lib/format";
import { lineTotal, paise, rupees } from "@/lib/money";
import type { AccountOption, CounterItem, PartnerOption, Person } from "@/lib/types";

type Line = { item_id: string; quantity: string; unit_name: string; unit_price: string; expiry_date: string };
export type Buyable = CounterItem & { shelf_life: number | null; units: { unit_name: string; factor: number }[]; last: { quantity: number; unit_name: string; unit_price: number } | null };

/** The whole market visit in one go: what came back, what it cost to fetch, who went. */
export function TripForm({ items, people, me, suppliers: known, accounts, partners, fuel, today, opened, start, places, lastFuel, itemFields }: {
  items: Buyable[]; people: Person[]; me: string; suppliers: { id: string; name: string }[]; accounts: AccountOption[]; partners: PartnerOption[]; fuel: string; today: string; opened: string; start?: string; places: string[]; lastFuel: number[]; itemFields: FieldSpec[];
}) {
  const router = useRouter();
  const by = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const line = (id: string, on: string): Line => { const i = by.get(id)!, unit = i.last?.unit_name ?? i.units[0]?.unit_name ?? i.unit; return { item_id: id, quantity: i.last ? String(i.last.quantity) : "", unit_name: unit, unit_price: i.last ? String(i.last.unit_price) : "", expiry_date: i.shelf_life ? addDays(on, i.shelf_life) : "" }; };
  const [date, setDate] = useState(today), [lines, setLines] = useState<Line[]>(() => (start && by.has(start) ? [line(start, today)] : []));
  const [who, setWho] = useState(people.some((p) => p.id === me) ? me : ""), [place, setPlace] = useState(places[0] ?? ""), [km, setKm] = useState("");
  const [travel, setTravel] = useState(""), [payer, setPayer] = useState(""), [fuelPayer, setFuelPayer] = useState("");
  const [later, setLater] = useState(false), [paidNow, setPaidNow] = useState(""), [supplier, setSupplier] = useState(""), [suppliers, setSuppliers] = useState(known), [notes, setNotes] = useState("");
  const { save, busy, error, setError } = useSave("record_trip");
  const [adding, setAdding] = useState(false), bought = useRef<HTMLDivElement>(null);
  const draft = useDraft(start ? null : `pp-trip-${me}`, { date, lines, who, place, km, travel, payer, fuelPayer, later, paidNow, supplier, notes }, !lines.length && !travel, (v) => {
    setDate(v.date > today ? today : v.date); setLines(v.lines.filter((l) => by.has(l.item_id))); setWho(v.who); setPlace(v.place); setKm(v.km); setTravel(v.travel); setPayer(v.payer); setFuelPayer(v.fuelPayer); setLater(v.later); setPaidNow(v.paidNow); setSupplier(v.supplier); setNotes(v.notes);
  });
  const again = () => { draft.dismiss(); setDate(today); setLines([]); setKm(""); setTravel(""); setPayer(""); setFuelPayer(""); setLater(false); setPaidNow(""); setSupplier(""); setNotes(""); };
  const goods = rupees(lines.reduce((s, l) => s + lineTotal(l.quantity, l.unit_price), 0)), all = rupees(paise(goods) + paise(travel));
  const owe = later ? rupees(paise(goods) - paise(paidNow)) : 0;
  const payers = paidFromField(accounts, partners).options!;
  const change = (id: string, p: Partial<Line>) => { setError(null); setLines((ls) => ls.map((l) => (l.item_id === id ? { ...l, ...p } : l))); };
  const toggle = (id: string) => setLines((ls) => (ls.some((l) => l.item_id === id) ? ls.filter((l) => l.item_id !== id) : [...ls, line(id, date)]));
  function moveDate(next: string) { if (!next) return; setLines((ls) => ls.map((l) => { const life = by.get(l.item_id)!.shelf_life; return life && l.expiry_date === addDays(date, life) ? { ...l, expiry_date: addDays(next, life) } : l; })); setDate(next); }
  const stop = (message: string) => setError({ ok: false, message });

  async function submit() {
    const blank = lines.find((l) => !(Number(l.quantity) > 0) || l.unit_price === "");
    if (blank) return stop(`Fill in how many ${by.get(blank.item_id)!.name.toLowerCase()} and the price`);
    if (!who) return stop("Choose who went");
    if (!lines.length && !Number(travel)) return stop("Tap what you bought, or add the fuel");
    if (!place.trim()) return stop("Which market was it?");
    const now = later ? Number(paidNow) : goods;
    if (now > 0 && !payer) return stop("Choose who paid for the flowers");
    if (owe < 0) return stop("You paid more than the flowers cost");
    if (owe > 0 && !supplier) return stop("Choose the seller you still owe");
    if (Number(travel) > 0 && !(fuelPayer || payer)) return stop("Choose who paid for the fuel");
    await save({
      trip_date: date, member_id: who, place, distance_km: km, notes,
      purchases: lines.length ? [{ supplier_id: supplier, items: lines, payments: now > 0 ? [{ amount: now.toFixed(2), ...splitPaidFrom(payer) }] : [] }] : [],
      travel: Number(travel) > 0 ? [{ category_id: fuel, description: `Trip to ${place.trim()}`, amount: travel, ...splitPaidFrom(fuelPayer || payer) }] : [],
    }, { success: "Trip saved and the buckets are full", then: (id) => { draft.forget(); router.push(`/trips/${id}`); } });
  }
  const groups = ([["flower", "Flowers"], ["material", "Wraps and materials"]] as const).map(([k, title]) => ({ title, list: items.filter((i) => i.kind === k) })).filter((g) => g.list.length);

  return (
    <>
      <PageHeader title="Market trip" back={{ href: "/trips", label: "Market trips" }} note="Tap what you brought back. The last amount and price are filled in for you." />
      {draft.found && <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-md bg-warn-tint py-1.5 pl-4 pr-2 text-warn"><span>Carried on from where you left off.</span><button type="button" onClick={again} className="press min-h-11 rounded-md px-3 font-semibold underline underline-offset-4">Start again</button></div>}
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-6">
          {!items.length && <p className="panel p-4 text-soft">Nothing is on your list yet. Add the first flower below, and it is one tap from then on.</p>}
          {groups.map((g) => (
            <section key={g.title}>
              <h2 className="mb-2 text-xl">{g.title}</h2>
              <ul className="grid grid-cols-4 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]">
                {g.list.map((i) => { const on = lines.some((l) => l.item_id === i.id); return (
                  <li key={i.id}><button type="button" aria-pressed={on} onClick={() => toggle(i.id)} className={clsx("press flex h-full w-full flex-col items-center rounded-lg border bg-surface px-1 pb-2 pt-2 text-center", on ? "border-rani bg-rani-tint" : "border-line")}>
                    <Bucket item={i} className="h-16" /><span className="mt-1.5 line-clamp-2 text-[0.8125rem] font-semibold leading-tight">{i.name}</span><span className={clsx("text-xs", i.low ? "font-semibold text-warn" : "text-soft")}>{qty(i.on_hand)} left</span>
                  </button></li>
                ); })}
              </ul>
            </section>
          ))}
          <button type="button" onClick={() => setAdding(true)} className="press flex min-h-14 w-full items-center gap-3 rounded-lg border border-dashed border-field px-4 text-left font-semibold"><Plus className="size-5 text-rani" aria-hidden="true" />Not in this list</button>
        </div>

        <div ref={bought} className="scroll-mt-20 space-y-4 self-start lg:sticky lg:top-8">
          {lines.length > 0 && (
            <section aria-label="What you bought" className="panel divide-y divide-line px-4">
              {lines.map((l) => {
                const i = by.get(l.item_id)!, factor = i.units.find((u) => u.unit_name === l.unit_name)?.factor ?? 1, n = Number(l.quantity) || 0, step = factor > 1 || i.unit !== "stem" ? 1 : 5;
                return (
                  <div key={l.item_id} className="rise py-3">
                    <div className="flex items-center gap-2"><Head {...appearance(i)} className="size-9 shrink-0" /><span className="min-w-0 flex-1 font-semibold leading-tight">{i.name}</span><strong>{money(rupees(lineTotal(l.quantity, l.unit_price)))}</strong>
                      <button type="button" aria-label={`Remove ${i.name}`} onClick={() => toggle(l.item_id)} className="-mr-3 flex size-11 items-center justify-center text-soft hover:text-bad"><Trash2 className="size-4" /></button></div>
                    <div className="mt-1 grid grid-cols-[1.2fr_1fr] gap-2">
                      <div className="flex items-center rounded-md border border-field bg-surface">
                        <button type="button" aria-label={`Fewer ${i.name}`} onClick={() => change(l.item_id, { quantity: String(Math.max(0, n - step)) })} className="press flex size-11 shrink-0 items-center justify-center"><Minus className="size-4" /></button>
                        <input aria-label={`How many ${i.name}`} inputMode="decimal" value={l.quantity} onChange={(e) => /^\d*\.?\d*$/.test(e.target.value) && change(l.item_id, { quantity: e.target.value })} className="w-full min-w-0 bg-transparent text-center text-lg font-semibold outline-none" />
                        <button type="button" aria-label={`More ${i.name}`} onClick={() => change(l.item_id, { quantity: String(n + step) })} className="press flex size-11 shrink-0 items-center justify-center"><Plus className="size-4" /></button>
                      </div>
                      <NumberInput aria-label={`Price for one ${l.unit_name} of ${i.name}`} prefix="₹" suffix={`a ${l.unit_name}`} value={l.unit_price} onChange={(v) => change(l.item_id, { unit_price: v })} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-soft">
                      {i.units.length > 0 && <label>In <select aria-label={`Unit for ${i.name}`} value={l.unit_name} onChange={(e) => change(l.item_id, { unit_name: e.target.value })} className="min-h-10 rounded-sm border border-line py-1 pl-2 pr-7 text-base text-ink [background-position:right_0.4rem_center]"><option value={i.unit}>{i.unit}</option>{i.units.map((u) => <option key={u.unit_name} value={u.unit_name}>{u.unit_name} of {qty(u.factor)}</option>)}</select></label>}
                      {factor !== 1 && n > 0 && <span>{withUnit(n * factor, i.unit)} in all</span>}
                      {i.kind === "flower" && <label>Fresh until <input type="date" aria-label={`${i.name} fresh until`} min={date} value={l.expiry_date} onChange={(e) => change(l.item_id, { expiry_date: e.target.value })} className="ml-1 min-h-10 rounded-sm border border-line bg-surface px-2 py-1 text-base text-ink" /></label>}
                    </div>
                  </div>
                );
              })}
            </section>
          )}
          <section className="panel space-y-4 p-4">
            <div><p className="mb-1 text-sm font-semibold">Who went?</p><div className="flex flex-wrap gap-2">{people.map((p) => <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => setWho(p.id)} className={clsx("press min-h-11 rounded-md border px-4 font-semibold", who === p.id ? "border-rani bg-rani-tint" : "border-line")}>{called(p.name)}</button>)}</div></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="t-place">Market</Label><input id="t-place" list="t-places" className="control" value={place} maxLength={120} onChange={(e) => setPlace(e.target.value)} /><datalist id="t-places">{places.map((p) => <option key={p} value={p} />)}</datalist></div>
              <div><Label htmlFor="t-date">Day</Label><input id="t-date" type="date" min={opened} max={today} value={date} onChange={(e) => moveDate(e.target.value)} className="control px-2" /></div>
            </div>
            {date !== today && <p className="rounded-md bg-warn-tint px-3 py-2 text-warn">For an earlier day, <strong>{longDate(date)}</strong></p>}
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="t-fuel" optional>Fuel and travel</Label><NumberInput id="t-fuel" prefix="₹" value={travel} onChange={setTravel} /></div>
              <div><Label htmlFor="t-km" optional>Round trip</Label><NumberInput id="t-km" suffix="km" value={km} onChange={setKm} /></div>
            </div>
            {lastFuel.length > 0 && !travel && <div className="flex flex-wrap items-center gap-2 text-sm text-soft"><Car className="size-4" aria-hidden="true" />Like last time: {lastFuel.map((f) => <button key={f} type="button" onClick={() => setTravel(String(f))} className="press min-h-9 rounded-md border border-line px-3 font-semibold text-ink">{money(f)}</button>)}</div>}
          </section>
          <section className="panel space-y-3 p-4">
            <div className="flex items-end justify-between"><span className="text-soft">Trip total</span><Tick value={all} className="display-num text-4xl" /></div>
            {goods > 0 && (
              <>
                <div className="flex h-2.5 gap-[2px]" aria-hidden="true"><span className="rounded-l-sm bg-rani transition-[flex-grow] duration-300" style={{ flexGrow: goods, flexBasis: 0 }} />{Number(travel) > 0 && <span className="grow-x min-w-1 rounded-r-sm bg-[#c9692f]" style={{ flexGrow: Number(travel), flexBasis: 0 } as CSSProperties} />}</div>
                <p className="text-sm text-soft">{money(goods)} of flowers{Number(travel) > 0 && `, ${money(travel)} to fetch them`}</p>
                <div><Label htmlFor="t-payer">{later ? "Who paid the part?" : "Who paid?"}</Label><select id="t-payer" className="control" value={payer} onChange={(e) => setPayer(e.target.value)}><option value="">Choose</option>{payers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
                <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" checked={later} onChange={(e) => setLater(e.target.checked)} className="size-5 accent-rani" />Some of it is still unpaid</label>
                {later && <div className="space-y-3 rounded-md bg-mist p-3"><div><Label htmlFor="t-now">Paid so far</Label><NumberInput id="t-now" prefix="₹" value={paidNow} onChange={setPaidNow} /></div>{owe > 0 && <p className="font-semibold text-warn">{money(owe)} still to pay</p>}</div>}
                <div><Label htmlFor="t-seller" optional={owe <= 0}>Seller</Label><SearchSelect id="t-seller" value={supplier} onChange={setSupplier} clearable placeholder="Several, or not sure" options={suppliers.map((s) => ({ value: s.id, label: s.name }))} createLabel="Type a name to add a seller" onCreate={async (name) => { if (!name.trim()) return; const r = await run("save:suppliers", { name }).catch(() => ({ ok: false as const, message: "No connection. Try again." })); if (!r.ok) return setError(r); setSuppliers((s) => [...s, { id: r.id!, name }]); setSupplier(r.id!); }} /></div>
              </>
            )}
            {Number(travel) > 0 && <div><Label htmlFor="t-fp">Who paid for the fuel?</Label><select id="t-fp" className="control" value={fuelPayer || payer} onChange={(e) => setFuelPayer(e.target.value)}><option value="">Choose</option>{payers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>}
            <div><Label htmlFor="t-note" optional>Note</Label><input id="t-note" className="control" value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} /></div>
          </section>
          {/* on a phone the total and the way out stay in reach however long the list gets */}
          <section aria-label="Save" className="z-20 space-y-2 border-line bg-surface max-lg:sticky max-lg:bottom-[calc(4rem+var(--foot))] max-lg:-mx-4 max-lg:border-t max-lg:px-4 max-lg:py-3 lg:rounded-lg lg:border lg:p-4">
            {error && <p role="alert" className="rounded-md bg-bad-tint px-3 py-2 font-semibold text-bad">{error.message}</p>}
            <div className="flex items-center gap-4"><button type="button" onClick={() => bought.current?.scrollIntoView({ behavior: "smooth" })} aria-label="See what you added" className="press min-h-11 min-w-20 text-left leading-tight lg:hidden"><span className="block text-sm text-soft">{lines.length} {lines.length === 1 ? "item" : "items"}</span><strong className="display-num text-xl">{money(all)}</strong></button><button type="button" onClick={() => void submit()} disabled={busy} className={button("primary", "min-h-13 flex-1")}>{busy ? "Saving" : "Save trip"}</button></div>
          </section>
        </div>
      </div>
      <Sheet open={adding} onOpenChange={setAdding} title="Add a flower or material" description="It joins the list here, ready to tap."><ActionForm op="save:inventory_items" fields={itemFields} submit="Add item" success="Added. Tap it to say how many." initial={{ stock_unit: "stem" }} onDone={() => setAdding(false)} /></Sheet>
    </>
  );
}
