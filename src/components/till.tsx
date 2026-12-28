"use client";

import clsx from "clsx";
import { Banknote, Check, ChevronLeft, CirclePlus, Ellipsis, Eraser, Flower2, Minus, Plus, Smartphone, Split, X, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { feel } from "@/lib/feel";
import { Bouquet } from "@/components/bouquet";
import { FieldError, Label, NumberInput, Sheet, useSave } from "@/components/form";
import { Head } from "@/components/flora";
import { HelpButton } from "@/components/help";
import { Keypad } from "@/components/keypad";
import { useOutbox } from "@/components/outbox";
import { Tick } from "@/components/tick";
import { button } from "@/components/ui";
import { appearance, tired, type Stem } from "@/lib/flora";
import { called, longDate, money, qty, withUnit } from "@/lib/format";
import { paise, rupees } from "@/lib/money";
import { agreed, asking, change, describe, floorOf, fromDesign, isEmpty, needs, newBunch, newSlip, roundPrices, saleLines, slipEmpty, slipTotal, type Bunch, type Slip } from "@/lib/slip";
import type { Counter, CounterItem, Design, SaleCard } from "@/lib/types";

type Payment = { amount: number | string; cash_account_id: string; paid_on?: string };
export type Correcting = { id: string; sale_no: string; sale_date: string; slip: Slip; payments: Payment[]; owed_by: string; customer_id: string; total: number };
type Pane = "designs" | "flowers" | "wraps";
type Open = "price" | "split" | "more" | null;

const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* not every phone can */ } };
const stemsOf = (b: Bunch, items: Map<string, CounterItem>): Stem[] => Object.entries(b.mats).flatMap(([id, quantity]) => { const i = items.get(id); return i ? [{ item_id: id, quantity, name: i.name, category: i.category, kind: i.kind, look: i.look, tint: i.tint }] : []; });

export function Till({ data, photos, correcting, filling }: { data: Counter; photos: Record<string, string>; correcting?: Correcting; filling?: SaleCard[] }) {
  const router = useRouter();
  const box = useOutbox();
  const items = useMemo(() => new Map(data.items.map((i) => [i.id, i])), [data.items]);
  const designs = useMemo(() => new Map(data.designs.map((d) => [d.id, d])), [data.designs]);
  const shelf = useMemo(() => ({ items, designs }), [items, designs]);
  const special = Boolean(correcting || filling);
  const store = `pp-slips-${data.me}`;

  const [slips, setSlips] = useState<Slip[]>(() => [correcting?.slip ?? newSlip()]);
  const [at, setAt] = useState(0);
  const [ready, setReady] = useState(special);
  const [pane, setPane] = useState<Pane>(data.designs.length ? "designs" : "flowers");
  const [open, setOpen] = useState<Open>(null);
  const [leaving, setLeaving] = useState<{ key: string; stems: Stem[]; order: string[]; quick: boolean; amount: number }[]>([]);
  const [problem, setProblem] = useState("");
  const [last, setLast] = useState<Bunch | null>(null);
  const { save, busy, error } = useSave(filling ? "add_sale_flowers" : "create_sale");

  // slips survive a refresh, a phone call and a flat battery
  useEffect(() => {
    if (special) return;
    let kept: Slip[] = [];
    try { kept = JSON.parse(localStorage.getItem(store) ?? "[]"); } catch { /* start clean */ }
    kept = Array.isArray(kept) ? kept.filter((s) => !slipEmpty(s)) : [];
    const back = sessionStorage.getItem("pp-reopen");
    if (back) { sessionStorage.removeItem("pp-reopen"); kept = [...kept, { ...(JSON.parse(back) as Slip), id: crypto.randomUUID() }]; }
    const quick = new URLSearchParams(window.location.search).has("quick");
    if (quick) { kept = [...kept, newSlip(true)]; window.history.replaceState(null, "", "/sales/new"); }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (kept.length) { setSlips(kept); setAt(kept.length - 1); }
    setReady(true);
  }, [special, store]);
  useEffect(() => { if (ready && !special) try { localStorage.setItem(store, JSON.stringify(slips)); } catch { /* the sale itself still saves */ } }, [slips, ready, special, store]);

  const slip = slips[Math.min(at, slips.length - 1)];
  const bunch = slip.bunches[Math.min(slip.active, slip.bunches.length - 1)];
  const patch = (p: Partial<Slip>) => { setProblem(""); setSlips((all) => all.map((s, i) => (i === at ? { ...s, ...p } : s))); };
  const setBunch = (f: (b: Bunch) => Bunch) => patch({ bunches: slip.bunches.map((b, i) => (i === slip.active ? f(b) : b)) });

  // what is left for this customer: the shelf, less everything already promised on this phone
  const promised = useMemo(() => needs([...slips, ...box.waiting.map((w) => w.slip)]), [slips, box.waiting]);
  const before = useMemo(() => (correcting ? needs([correcting.slip]) : new Map<string, number>()), [correcting]);
  const left = (i: CounterItem) => i.usable + (before.get(i.id) ?? 0) - (promised.get(i.id) ?? 0);
  const short = (slip.quick ? [] : [...needs([slip]).keys()]).flatMap((id) => { const i = items.get(id); return i && left(i) < -1e-9 ? [`${i.name}, ${withUnit(Number((-left(i)).toFixed(3)), i.unit)} short`] : []; });

  const total = slipTotal(slip, shelf);
  const fixed = filling?.[0];
  const ask = asking(bunch, shelf), deal = agreed(bunch, shelf), floor = floorOf(bunch, shelf);
  const stems = stemsOf(bunch, items);
  const empty = slipEmpty(slip);
  const sold = { total: data.sold.total + box.waiting.reduce((s, w) => s + w.amount, 0), count: data.sold.count + box.waiting.length };

  function tap(i: CounterItem, by = 1) {
    if (by > 0 && left(i) < by) { buzz(40); return setProblem(left(i) > 0 ? `Only ${withUnit(left(i), i.unit)} of ${i.name} left` : `No ${i.name.toLowerCase()} left on the shelf`); }
    buzz(8);
    setBunch((b) => change(b, i, by));
  }
  function pick(d: Design) {
    const same = !bunch.touched && bunch.design === d.id;
    if (!same && d.recipe.some((r) => { const i = items.get(r.item_id); return !i || left(i) < r.quantity; })) { buzz(40); return setProblem(`Not enough flowers for ${d.name}. Build it with what you have.`); }
    buzz(8);
    if (filling) return setBunch(() => fromDesign(d));
    if (same) return setBunch((b) => ({ ...b, quantity: b.quantity + 1 }));
    if (isEmpty(bunch)) return setBunch(() => fromDesign(d));
    patch({ bunches: [...slip.bunches, fromDesign(d)], active: slip.bunches.length });
  }
  const addBunch = () => { const free = slip.bunches.findIndex(isEmpty); if (free >= 0) patch({ active: free }); else patch({ bunches: [...slip.bunches, newBunch()], active: slip.bunches.length }); setPane("flowers"); };
  const dropBunch = (n: number) => { const rest = slip.bunches.filter((_, i) => i !== n); patch({ bunches: rest.length ? rest : [newBunch()], active: Math.max(0, Math.min(slip.active, rest.length - 1)) }); };
  const nextCustomer = (quick = slip.quick) => { const free = slips.findIndex(slipEmpty); if (free >= 0) { setSlips((all) => all.map((s, i) => (i === free ? { ...s, quick } : s))); setAt(free); } else { setSlips((all) => [...all, newSlip(quick)]); setAt(slips.length); } setProblem(""); };
  const dropSlip = (n: number) => { const rest = slips.filter((_, i) => i !== n); setSlips(rest.length ? rest : [newSlip()]); setAt(Math.max(0, Math.min(at > n ? at - 1 : at, rest.length - 1))); };

  function blocked(): string {
    if (empty) return slip.quick ? "Type the amount first" : "Add a bouquet first";
    if (total === null) return "Set the price first";
    if (short.length) return `Not enough stock: ${short.join("; ")}`;
    return "";
  }
  /** One tap on a payment button lands here. The slip is gone before the network has even been asked. */
  function finish(payments: Payment[], owed_by = "") {
    const stop = blocked();
    if (stop) { buzz(40); if (total === null && !empty) setOpen("price"); return setProblem(stop); }
    const amount = total!;
    const date = slip.date || data.today;
    const payload = { sale_date: date, customer_id: correcting?.customer_id ?? "", owed_by, notes: slip.notes, discount: "", items: saleLines(slip, shelf), payments: payments.filter((p) => Number(p.amount) > 0), sold_at: date === data.today ? new Date().toISOString() : undefined };
    if (correcting) return void save({ ...payload, replaces_id: correcting.id }, { success: "Sale corrected", then: (id) => router.push(`/sales/${id}`) });
    const id = crypto.randomUUID(), gone = slip, seat = at;
    const main = gone.bunches.find((b) => !isEmpty(b));
    box.add({ id, at: Date.now(), amount, label: gone.quick ? "quick sale" : describe(main ?? bunch, items), payload: { request_id: id, ...payload }, slip: gone });
    buzz([18, 50, 30]);
    setLeaving((l) => [...l, { key: id, stems: main ? stemsOf(main, items) : [], order: main?.order ?? [], quick: gone.quick, amount }]);
    if (main) setLast({ ...main, key: crypto.randomUUID(), asked: "", agreed: "", keep: "", quantity: 1 });
    const others = slips.filter((_, i) => i !== seat);
    // others still being served keep their place; otherwise a clean bench in the same mode
    setSlips(others.length ? others : [newSlip(gone.quick)]);
    setAt(others.length ? Math.min(seat, others.length - 1) : 0);
    setOpen(null); setProblem("");
    if (data.designs.length) setPane("designs");
    const how = owed_by ? `${money(rupees(paise(amount) - payments.reduce((s, p) => s + paise(p.amount), 0)))} to collect` : payments.length > 1 ? "Split" : data.accounts.find((a) => a.id === payments[0]?.cash_account_id)?.name;
    feel("sold");
    toast(`${money(amount)} saved. ${how ?? "Free"}`, { id: "sold", duration: 4000, action: { label: "Undo", onClick: () => { const s = box.take(id); if (!s) return toast.error("Already sent. Open it from Today to cancel it."); setSlips((all) => [...all.filter((x) => !slipEmpty(x)), s]); setAt(others.filter((x) => !slipEmpty(x)).length); } } });
  }
  const payAll = (account: string) => finish(total ? [{ amount: total.toFixed(2), cash_account_id: account }] : []);

  async function fill(none = false) {
    if (!fixed) return;
    if (!none && isEmpty(bunch)) return setProblem("Add the flowers that went out");
    if (!none && short.length) return setProblem(`Not enough stock: ${short.join("; ")}`);
    const plain = bunch.design && !bunch.touched;
    await save(none ? { sale_id: fixed.id, no_flowers: true } : { sale_id: fixed.id, size_id: plain ? bunch.design : "", materials: plain ? [] : Object.entries(bunch.mats).map(([item_id, quantity]) => ({ item_id, quantity })), description: describe(bunch, items), list_price: ask ?? "", save_as: bunch.keep }, {
      success: none ? "Marked as no flowers" : "Flowers taken off the shelf",
      then: () => { buzz(18); setSlips([newSlip()]); if (filling!.length > 1) router.refresh(); else router.push("/"); },
    });
  }

  const flowers = data.items.filter((i) => i.kind === "flower" && (i.usable > 0 || bunch.mats[i.id])), wraps = data.items.filter((i) => i.kind === "material" && (i.usable > 0 || bunch.mats[i.id]));
  const counters = data.accounts.filter((a) => a.at_counter), rest = data.accounts.filter((a) => !a.at_counter);
  const back = correcting ? `/sales/${correcting.id}` : filling ? "/sales/open" : "/";
  const same = correcting && total === correcting.total && correcting.payments.length > 0;

  return (
    <div data-till className="fixed inset-x-0 bottom-0 top-[var(--bar)] flex flex-col lg:static lg:grid lg:h-[calc(100dvh-var(--bar))] lg:grid-cols-[minmax(0,1fr)_26rem] lg:grid-rows-[auto_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_29rem]">
      <h1 className="sr-only">{correcting ? `Correct ${correcting.sale_no}` : fixed ? `Flowers for ${fixed.sale_no}` : "Sell"}</h1>
      {/* ------------------------------------------------ customers being served */}
      <header className="relative z-30 flex items-center gap-1 bg-surface pb-1 pl-1 pr-1 pt-[max(0.25rem,var(--top))] lg:col-start-2 lg:border-l lg:border-line lg:row-start-1 lg:px-4">
        <Link href={back} aria-label="Back" className="press flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-mist"><ChevronLeft className="size-6 text-rani" /></Link>
        {special ? <p className="min-w-0 flex-1 truncate font-semibold">{correcting ? `Correct ${correcting.sale_no}, ${longDate(correcting.sale_date)}` : `${filling!.length} to fill in`}</p> : (
          <div className="scroll-none flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1" role="group" aria-label="Customers being served">
            {slips.map((s, n) => {
              const t = slipTotal(s, shelf), first = s.bunches.find((b) => !isEmpty(b)), on = n === at;
              return (
                <span key={s.id} className={clsx("flex h-11 shrink-0 items-center rounded-md transition-colors", on ? "bg-wine text-white" : "bg-mist text-ink")}>
                  <button type="button" aria-pressed={on} onClick={() => { setAt(n); setProblem(""); }} className="press flex h-full items-center gap-1.5 px-3 font-semibold">
                    {first?.order[0] && items.get(first.order[0]) ? <Head {...appearance(items.get(first.order[0])!)} className="size-6" /> : s.quick ? <Zap className="size-4" aria-hidden="true" /> : null}
                    {t ? money(t) : slips.length > 1 ? `Customer ${n + 1}` : "This customer"}
                  </button>
                  {on && slips.length > 1 && <button type="button" aria-label="Drop this customer" onClick={() => dropSlip(n)} className="press -ml-2 flex h-full w-9 items-center justify-center text-blush"><X className="size-4" /></button>}
                </span>
              );
            })}
            {!(empty && slips.length === 1) && <button type="button" aria-label="Next customer" onClick={() => nextCustomer()} className="press flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3 font-semibold text-rani"><CirclePlus className="size-5" strokeWidth={1.75} aria-hidden="true" />Next<span className="max-[430px]:hidden">customer</span></button>}
          </div>
        )}
        {!special && <div key={sold.count} className={clsx("shrink-0 pl-2 pr-1 text-right leading-tight", leaving.length > 0 && "land")}><span className="display-num block text-lg"><Tick value={sold.total} /></span><span className="block text-xs text-soft">{sold.count} today</span></div>}
        <HelpButton worker={!data.boss} />
      </header>

      {/* ------------------------------------------------ the bench */}
      <section aria-label="This bouquet" className={clsx("on-dark relative overflow-hidden bg-wine text-white lg:col-start-2 lg:row-start-2 lg:flex lg:flex-col", slip.quick ? "flex flex-1 flex-col" : "shrink-0")}>
        {slip.quick ? (
          <div className="flex min-h-0 flex-1 flex-col px-4 pb-4 pt-3">
            <div className="flex items-center justify-between"><p className="font-semibold">Just the amount</p><button type="button" onClick={() => patch({ quick: false })} className="press min-h-11 rounded-md px-3 font-semibold text-blush hover:bg-wine-2">Build the bouquet</button></div>
            <p className={clsx("display-num my-auto text-center text-[clamp(4rem,20vw,6.5rem)]", !slip.amount && "text-wine-3")} aria-live="polite">₹{slip.amount ? qty(slip.amount) : "0"}</p>
            <p className="mb-3 text-center text-sm text-blush">Log it now, add the flowers when the rush is over</p>
            <Keypad dark value={slip.amount} onChange={(amount) => patch({ amount })} />
          </div>
        ) : (
          <>
            <div className="relative h-[clamp(9.5rem,27dvh,19rem)] lg:h-auto lg:min-h-0 lg:flex-1">
              {isEmpty(bunch) ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
                  <p className="display text-2xl">{fixed ? `What went out for ${money(fixed.total)}?` : "Tap a design, or build one"}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {last && !special && <button type="button" onClick={() => { if (last.design && !last.touched && designs.get(last.design)) pick(designs.get(last.design)!); else setBunch(() => last); }} className="press min-h-11 rounded-md bg-wine-2 px-4 font-semibold hover:bg-wine-3">Same as last</button>}
                    {!special && slip.bunches.length === 1 && !slip.extras.length && <button type="button" onClick={() => patch({ quick: true })} className="press flex min-h-11 items-center gap-2 rounded-md bg-wine-2 px-4 font-semibold hover:bg-wine-3"><Zap className="size-4" aria-hidden="true" />Just the amount</button>}
                  </div>
                </div>
              ) : (
                <>
                  <Bouquet key={bunch.key} stems={stems} order={bunch.order} live className="mx-auto h-full max-w-full p-1 lg:p-6" />
                  <div className="absolute left-3 top-2 max-w-[45%]">
                    <p className="font-semibold leading-tight">{describe(bunch, items)}{bunch.size && <span className="text-blush">, {bunch.size}</span>}</p>
                    <p className="text-sm text-blush">{stems.filter((s) => s.kind !== "material").reduce((s, x) => s + x.quantity, 0)} stems</p>
                  </div>
                  {!fixed && <PriceTag ask={ask} deal={deal} floor={floor} quantity={bunch.quantity} onClick={() => setOpen("price")} />}
                  <div className="absolute bottom-2 left-2 flex items-center gap-1">
                    {!fixed && <div className="flex items-center rounded-md bg-wine-2">
                      <button type="button" aria-label="One bouquet fewer" onClick={() => (bunch.quantity > 1 ? setBunch((b) => ({ ...b, quantity: b.quantity - 1 })) : dropBunch(slip.active))} className="press flex size-11 items-center justify-center"><Minus className="size-4" /></button>
                      <span aria-live="polite" className="min-w-6 text-center font-bold">{bunch.quantity}</span>
                      <button type="button" aria-label="One bouquet more" onClick={() => setBunch((b) => ({ ...b, quantity: b.quantity + 1 }))} className="press flex size-11 items-center justify-center"><Plus className="size-4" /></button>
                    </div>}
                    <button type="button" aria-label="Clear this bouquet" onClick={() => (slip.bunches.length > 1 ? dropBunch(slip.active) : setBunch(newBunch))} className="press flex size-11 items-center justify-center rounded-md text-blush hover:bg-wine-2"><Eraser className="size-5" strokeWidth={1.75} /></button>
                  </div>
                </>
              )}
            </div>
            {(slip.bunches.length > 1 || (!isEmpty(bunch) && !fixed)) && (
              <div className="scroll-none flex items-center gap-1.5 overflow-x-auto px-3 pb-2" role="group" aria-label="Bouquets for this customer">
                {slip.bunches.length > 1 && slip.bunches.map((b, n) => (
                  <button key={b.key} type="button" aria-pressed={n === slip.active} aria-label={`Bouquet ${n + 1}, ${isEmpty(b) ? "empty" : describe(b, items)}`} onClick={() => patch({ active: n })} className={clsx("press relative flex h-14 w-12 shrink-0 items-center justify-center rounded-md", n === slip.active ? "bg-wine-3" : "bg-wine-2")}>
                    {isEmpty(b) ? <Flower2 className="size-5 text-blush" /> : <Bouquet stems={stemsOf(b, items)} order={b.order} most={7} className="h-12" />}
                    {b.quantity > 1 && <span className="absolute -right-0.5 -top-0.5 rounded-sm bg-white px-1 text-xs font-bold text-ink">{b.quantity}</span>}
                  </button>
                ))}
                <button type="button" onClick={addBunch} className="press flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-blush hover:bg-wine-2"><Plus className="size-4" aria-hidden="true" />Another bouquet</button>
                {slip.extras.map((e) => <span key={e.key} className="flex h-11 shrink-0 items-center gap-1 rounded-md bg-wine-2 pl-3 text-sm">{e.name} {money(Number(e.amount) || 0)}<button type="button" aria-label={`Remove ${e.name}`} onClick={() => patch({ extras: slip.extras.filter((x) => x.key !== e.key) })} className="flex size-9 items-center justify-center"><X className="size-4" /></button></span>)}
              </div>
            )}
          </>
        )}
        {leaving.map((l) => (
          <div key={l.key} className="send-off pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[31dvh] items-center justify-center" style={{ "--dx": "36vw", "--dy": "-20vh" } as CSSProperties} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setLeaving((all) => all.filter((x) => x.key !== l.key)); }}>
            {l.quick || !l.stems.length ? <span className="display-num rounded-lg bg-white px-6 py-4 text-5xl text-ink">{money(l.amount)}</span> : <Bouquet stems={l.stems} order={l.order} className="h-full" />}
          </div>
        ))}
        <div className="hidden lg:block">{payBar()}</div>
      </section>

      {/* ------------------------------------------------ the buckets */}
      {!slip.quick ? (
        <section aria-label="Choose" className="flex min-h-0 flex-1 flex-col bg-canvas lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <div className="flex gap-1 border-b border-line bg-surface px-2 lg:px-6 lg:pt-4" role="tablist" aria-label="What to add">
            {([["designs", "Designs"], ["flowers", "Flowers"], ["wraps", "Wraps"]] as const).map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={pane === k} onClick={() => setPane(k)} className={clsx("relative min-h-12 flex-1 px-2 font-semibold transition-colors lg:flex-none lg:px-5", pane === k ? "text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-sm after:bg-rani" : "text-soft")}>{label}</button>
            ))}
          </div>
          <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 lg:p-6" role="tabpanel">
            {pane === "designs" && (data.designs.length ? (
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] lg:gap-3">
                {data.designs.map((d) => <li key={d.id}><DesignCard d={d} photo={d.image_path ? photos[d.image_path] : undefined} out={d.recipe.some((r) => { const i = items.get(r.item_id); return !i || left(i) < r.quantity; })} onClick={() => pick(d)} /></li>)}
              </ul>
            ) : <Hint title="No designs yet">Build a bouquet from the flowers, then switch on “Keep this design” in its price. Next time it is one tap.</Hint>)}
            {pane === "flowers" && (flowers.length ? <Buckets items={flowers} bunch={bunch} left={left} tap={tap} /> : <Hint title="No flowers on the shelf">Record a market trip to fill the buckets, or log just the amount for now.</Hint>)}
            {pane === "wraps" && (
              <>
                {wraps.length ? <Buckets items={wraps} bunch={bunch} left={left} tap={tap} /> : <Hint title="No paper or ribbon in stock">Add them on a market trip.</Hint>}
                {!fixed && <button type="button" onClick={() => setOpen("more")} className={button("quiet", "mt-3 w-full")}>Add delivery or another charge</button>}
              </>
            )}
          </div>
        </section>
      ) : <div className="hidden bg-canvas lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex lg:items-center lg:justify-center"><div className="max-w-sm text-center"><Zap className="mx-auto size-10 text-faint" strokeWidth={1.5} /><p className="display mt-3 text-2xl">Type the amount, tap how they paid</p><p className="mt-2 text-soft">The keyboard works too. The sale waits under “To finish” until someone adds the flowers.</p></div></div>}
      <div className="lg:hidden">{payBar()}</div>

      <PriceSheet key={`p${open === "price"}${bunch.key}`} open={open === "price"} close={() => setOpen(null)} bunch={bunch} ask={ask} floor={floor} margin={data.margin} set={(p) => setBunch((b) => ({ ...b, ...p }))} suggestion={describe(bunch, items)} canKeep={!bunch.design || bunch.touched} />
      <SplitSheet key={`s${open === "split"}${slip.id}`} open={open === "split"} close={() => setOpen(null)} total={total ?? 0} accounts={[...counters, ...rest]} start={correcting} finish={finish} />
      <MoreSheet open={open === "more"} close={() => setOpen(null)} slip={slip} patch={patch} data={data} dated={!correcting} />
    </div>
  );

  function payBar() {
    if (fixed)
      return (
        <div className="border-t border-line bg-surface p-3 pb-[max(0.75rem,var(--foot))] text-ink">
          <p className="mb-2 text-sm text-soft">{fixed.sale_no}, {money(fixed.total)}{fixed.sold_at && `, ${new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(new Date(fixed.sold_at))}`}, sold by {called(fixed.by)}. The price stays as it is.</p>
          <FieldError>{problem || error?.message}</FieldError>
          <div className="mt-2 grid grid-cols-[auto_1fr] gap-2"><button type="button" disabled={busy} onClick={() => void fill(true)} className={button("quiet", "min-h-14")}>No flowers</button><button type="button" disabled={busy || isEmpty(bunch)} onClick={() => void fill()} className={button("primary", "min-h-14")}>{busy ? "Saving" : "Save flowers"}</button></div>
        </div>
      );
    return (
      <div className="border-t border-line bg-surface p-3 pb-[max(0.75rem,var(--foot))] text-ink lg:p-4">
        <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
          <p className="flex items-baseline gap-2"><span className="text-soft">Total</span>{total === null && !empty ? <button type="button" onClick={() => setOpen(slip.quick ? null : "price")} className={button("link", "text-lg")}>Set the price</button> : <Tick value={total ?? 0} className="display-num text-[1.75rem]" />}</p>
          <div className="flex">
            <button type="button" onClick={() => (empty ? setProblem(blocked()) : total === null ? setOpen("price") : setOpen("split"))} className="press flex min-h-11 items-center gap-1.5 rounded-md px-3 font-semibold text-soft hover:bg-mist"><Split className="size-4" aria-hidden="true" />Split or later</button>
            <button type="button" aria-label="Date, note and other charges" onClick={() => setOpen("more")} className="press flex size-11 items-center justify-center rounded-md text-soft hover:bg-mist"><Ellipsis className="size-5" /></button>
          </div>
        </div>
        {(problem || error) && <p role="alert" className="mb-2 rounded-md bg-bad-tint px-3 py-2 font-semibold text-bad">{problem || error?.message}</p>}
        {slip.date && slip.date !== data.today && !correcting && <p className="mb-2 rounded-md bg-warn-tint px-3 py-2 text-warn">For an earlier day, <strong>{longDate(slip.date)}</strong></p>}
        {same && <button type="button" disabled={busy} onClick={() => finish(correcting.payments, correcting.owed_by)} className={button("primary", "mb-2 min-h-14 w-full")}>{busy ? "Saving" : "Save, paid the same way"}</button>}
        <div className="grid grid-cols-3 gap-2">
          {counters.map((a) => (
            <button key={a.id} type="button" disabled={busy} onClick={() => payAll(a.id)} aria-label={`Paid by ${a.name}`} className={clsx("press flex min-h-16 flex-col items-center justify-center gap-1 rounded-md px-1 font-semibold leading-tight", empty || total === null ? "bg-mist text-soft" : a.kind === "cash" ? "bg-good text-white" : "bg-rani text-white")}>
              {a.kind === "cash" ? <Banknote className="size-5" strokeWidth={1.75} aria-hidden="true" /> : <Smartphone className="size-5" strokeWidth={1.75} aria-hidden="true" />}<span className="text-center text-[0.9375rem]">{a.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
}

const Hint = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="mx-auto max-w-sm py-8 text-center"><p className="display text-xl">{title}</p><p className="mt-1 text-soft">{children}</p></div>;

/** A paper tag on a string, like the ones on the buckets. Tapping it opens the bargaining. */
function PriceTag({ ask, deal, floor, quantity, onClick }: { ask: number | null; deal: number | null; floor: number | null; quantity: number; onClick: () => void }) {
  const lower = ask !== null && deal !== null && deal < ask, under = deal !== null && floor !== null && deal < floor;
  return (
    <button type="button" onClick={onClick} aria-label={deal === null ? "Set the price" : `Price ${money(deal)}${lower ? `, asked ${money(ask)}` : ""}. Change it`} className="press absolute bottom-3 right-3 origin-top-left text-ink">
      <svg viewBox="0 0 60 40" className="absolute -left-9 -top-6 w-14 overflow-visible" aria-hidden="true"><path d="M46 34C30 30 10 22 -4 2" fill="none" stroke="#d9c7a3" strokeWidth="1.6" /></svg>
      <span className="relative flex min-h-14 min-w-28 flex-col items-end justify-center rounded-md bg-[#fbf3df] py-2 pl-7 pr-4 [clip-path:polygon(14px_0,100%_0,100%_100%,14px_100%,0_50%)]">
        <span className="absolute left-3 top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-wine" aria-hidden="true" />
        {lower && <span className="text-sm leading-none text-soft line-through">{money(ask)}</span>}
        <span className={clsx("display-num text-[1.625rem]", under && "text-bad")}>{deal === null ? "Price?" : money(deal)}</span>
        {quantity > 1 && <span className="text-xs leading-none text-soft">each</span>}
      </span>
    </button>
  );
}

function DesignCard({ d, photo, out, onClick }: { d: Design; photo?: string; out: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={clsx("press panel flex h-full w-full flex-col items-center overflow-hidden pb-2.5 text-center hover:border-field", out && "opacity-55")}>
      {photo ? (
        // signed addresses change hourly, so the image cache cannot help here
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="mb-2 aspect-square w-full object-cover" loading="lazy" />
      ) : <Bouquet stems={d.recipe} most={14} className="mb-1 mt-3 h-24 lg:h-32" />}
      <span className="line-clamp-2 px-1.5 text-[0.9375rem] font-semibold leading-tight">{d.name}{d.size !== "Standard" && <span className="font-normal text-soft">, {d.size}</span>}</span>
      <span className="display-num mt-1 text-lg">{money(d.price)}</span>
      {out && <span className="text-xs font-semibold text-warn">Flowers short</span>}
    </button>
  );
}

function Buckets({ items, bunch, left, tap }: { items: CounterItem[]; bunch: Bunch; left: (i: CounterItem) => number; tap: (i: CounterItem, by?: number) => void }) {
  return (
    <ul className="grid grid-cols-4 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] lg:gap-3">
      {items.map((i) => {
        const n = bunch.mats[i.id] ?? 0, rest = Math.max(0, left(i));
        const old = i.kind === "flower" && i.batches.some((b) => b.days !== null && b.days >= 0 && b.days <= 1);
        return (
          <li key={i.id} className={clsx("relative overflow-hidden rounded-lg border bg-surface transition-colors", n ? "border-rani" : "border-line")}>
            <button type="button" onClick={() => tap(i)} aria-label={`Add ${i.name}, ${withUnit(rest, i.unit)} left`} className="press flex w-full flex-col items-center px-1 pb-2 pt-3">
              <span key={n} className={n ? "nod" : undefined}><Head {...appearance(i)} droop={tired(i)} className="size-14 lg:size-16" /></span>
              <span className="mt-1.5 line-clamp-2 min-h-9 text-[0.8125rem] font-semibold leading-[1.15]">{i.name}</span>
              <span className={clsx("text-xs", rest <= 0 ? "font-semibold text-bad" : old ? "font-semibold text-warn" : "text-soft")}>{rest <= 0 ? "None left" : old ? `${qty(rest)}, use first` : `${qty(rest)} left`}</span>
            </button>
            {n > 0 && (
              <span className="flex items-center justify-between bg-rani text-white">
                <button type="button" aria-label={`One ${i.name} fewer`} onClick={() => tap(i, -Math.min(1, n))} className="press flex h-10 flex-1 items-center justify-center"><Minus className="size-4" strokeWidth={2.5} /></button>
                <span className="font-bold" aria-live="polite">{qty(n)}</span>
                <button type="button" aria-label={`Five more ${i.name}`} onClick={() => tap(i, 5)} className="press h-10 flex-1 text-sm font-semibold">+5</button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ------------------------------------------------------------------ bargaining
function PriceSheet({ open, close, bunch, ask, floor, margin, set, suggestion, canKeep }: { open: boolean; close: () => void; bunch: Bunch; ask: number | null; floor: number | null; margin: number; set: (p: Partial<Bunch>) => void; suggestion: string; canKeep: boolean }) {
  const [typing, setTyping] = useState<"asked" | "agreed">(ask === null ? "asked" : "agreed");
  const [fresh, setFresh] = useState(true); // the first key replaces the number, like a till
  const deal = bunch.agreed !== "" ? Number(bunch.agreed) : ask;
  const shown = typing === "asked" ? (bunch.asked || (ask === null ? "" : String(ask))) : (bunch.agreed || (ask === null ? "" : String(ask)));
  const put = (v: string) => { set({ [typing]: v }); setFresh(false); };
  const chips = ask ? roundPrices(ask, floor) : [];
  const low = ask ? Math.min(floor ?? Math.round(ask * 0.5), ask) : 0, step = (ask ?? 0) <= 500 ? 5 : 10;
  const start = Math.floor(low / step) * step;
  const off = ask !== null && deal !== null ? rupees(paise(ask) - paise(deal)) : 0;
  const under = floor !== null && deal !== null && deal < floor;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()} title={ask === null ? "Set a price" : "What did you agree on?"}>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Which price">
        {(["asked", "agreed"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={typing === k} onClick={() => { setTyping(k); setFresh(true); }} className={clsx("press rounded-md border px-4 py-3 text-left", typing === k ? "border-rani bg-rani-tint" : "border-line")}>
            <span className="block text-sm text-soft">{k === "asked" ? "You asked" : "They pay"}</span>
            <span className={clsx("display-num block text-[2rem]", k === "asked" && off > 0 && "text-soft line-through decoration-2", k === "agreed" && under && "text-bad")}>{(k === "asked" ? ask : deal) === null ? "₹" : money(k === "asked" ? ask : deal)}</span>
          </button>
        ))}
      </div>
      <p aria-live="polite" className={clsx("mt-2 min-h-6 font-semibold", under ? "text-bad" : off > 0 ? "text-warn" : "text-soft")}>
        {under ? `${money(floor - deal)} below ${margin > 0 ? "your lowest price" : "what the flowers cost"}` : off > 0 ? `${money(off)} off${floor !== null ? `, ${money(rupees(paise(deal!) - paise(floor)))} above ${margin > 0 ? "your lowest price" : "cost"}` : ""}` : off < 0 ? `${money(-off)} more than you asked` : floor !== null ? `${margin > 0 ? "Lowest price" : "Flowers cost"} ${money(floor)}` : ""}
      </p>
      {ask !== null && ask > start && (
        <>
          <input type="range" min={start} max={ask} step={step} value={Math.max(start, Math.min(deal ?? ask, ask))} onChange={(e) => { setTyping("agreed"); setFresh(true); set({ agreed: e.target.value === String(ask) ? "" : e.target.value }); }} aria-label="Agreed price" aria-valuetext={money(deal)} className="mt-2 h-11 w-full accent-rani" />
          <div className="mb-3 flex gap-2">{[ask, ...chips].map((c) => <button key={c} type="button" onClick={() => { setTyping("agreed"); setFresh(true); set({ agreed: c === ask ? "" : String(c) }); }} aria-pressed={deal === c} className={clsx("press min-h-11 flex-1 rounded-md border px-1 font-semibold", deal === c ? "border-ink bg-ink text-white" : "border-line hover:bg-mist")}>{c === ask ? "Full" : money(c)}</button>)}</div>
        </>
      )}
      <Keypad value={fresh ? "" : shown} onChange={put} onEnter={close} />
      {canKeep && !isEmpty(bunch) && (
        <div className="mt-4 rounded-md bg-mist px-4 py-3">
          <label className="flex min-h-8 items-center gap-3 font-semibold"><input type="checkbox" className="size-5 accent-rani" checked={bunch.keep !== ""} onChange={(e) => set({ keep: e.target.checked ? suggestion : "" })} />Keep this design</label>
          {bunch.keep !== "" && <input aria-label="Name of the design" className="control mt-2" value={bunch.keep} maxLength={120} onChange={(e) => set({ keep: e.target.value })} />}
        </div>
      )}
      <button type="button" onClick={close} disabled={deal === null} className={button("primary", "mt-4 min-h-14 w-full")}><Check className="size-5" aria-hidden="true" />{deal === null ? "Type a price" : `Agree on ${money(deal)}`}</button>
    </Sheet>
  );
}

function SplitSheet({ open, close, total, accounts, start, finish }: { open: boolean; close: () => void; total: number; accounts: Counter["accounts"]; start?: Correcting; finish: (p: Payment[], owed_by: string) => void }) {
  const [parts, setParts] = useState<Record<string, string>>(() => Object.fromEntries((start?.payments ?? []).map((p) => [p.cash_account_id, String(p.amount)])));
  const [who, setWho] = useState(start?.owed_by ?? "");
  const paid = Object.values(parts).reduce((s, v) => s + paise(v), 0), left = rupees(paise(total) - paid);
  const when = (id: string, amount: string) => start?.payments.find((p) => p.cash_account_id === id && Number(p.amount) === Number(amount))?.paid_on;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()} title={`${money(total)} in parts`} description="Type what each one got. Leave the rest to collect later.">
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (left < 0 || (left > 0 && !who.trim())) return; finish(Object.entries(parts).filter(([, v]) => Number(v) > 0).map(([id, amount]) => ({ amount, cash_account_id: id, paid_on: when(id, amount) })), left > 0 ? who.trim() : ""); }}>
        <ul className="space-y-2">
          {accounts.map((a) => (
            <li key={a.id} className="grid grid-cols-[1fr_8rem_auto] items-center gap-2">
              <label htmlFor={`sp${a.id}`} className="font-semibold">{a.name}</label>
              <NumberInput id={`sp${a.id}`} prefix="₹" value={parts[a.id] ?? ""} onChange={(v) => setParts((p) => ({ ...p, [a.id]: v }))} />
              <button type="button" onClick={() => setParts((p) => ({ ...p, [a.id]: String(rupees(paise(p[a.id]) + paise(left))) }))} disabled={left <= 0} className={button("quiet", "min-h-12 px-3 text-sm")}>The rest</button>
            </li>
          ))}
        </ul>
        {left > 0 && (
          <div className="mt-4 rounded-md bg-warn-tint p-4">
            <p className="font-semibold text-warn">{money(left)} to collect later</p>
            <div className="mt-2"><Label htmlFor="who">Who owes it?</Label><input id="who" className="control" value={who} onChange={(e) => setWho(e.target.value)} maxLength={120} placeholder="Blue scooter, office next door" autoComplete="off" /></div>
            <p className="mt-1 text-sm text-warn">Any words you will recognise. No phone number needed.</p>
          </div>
        )}
        {left < 0 && <p role="alert" className="mt-4 font-semibold text-bad">{money(-left)} too much</p>}
        <button disabled={left < 0 || (left > 0 && !who.trim())} className={button("primary", "mt-4 min-h-14 w-full")}>{left > 0 ? `Save, collect ${money(left)} later` : "Save sale"}</button>
      </form>
    </Sheet>
  );
}

function MoreSheet({ open, close, slip, patch, data, dated }: { open: boolean; close: () => void; slip: Slip; patch: (p: Partial<Slip>) => void; data: Counter; dated: boolean }) {
  const [name, setName] = useState("Delivery"), [amount, setAmount] = useState("");
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()} title="Extras for this sale">
      <div className="space-y-5">
        {!slip.quick && (
          <form onSubmit={(e) => { e.preventDefault(); if (!(Number(amount) > 0)) return; patch({ extras: [...slip.extras, { key: crypto.randomUUID(), name: name.trim() || "Other charge", amount }] }); setAmount(""); close(); }}>
            <div className="grid grid-cols-[1fr_7.5rem_auto] items-end gap-2">
              <div><Label htmlFor="x-name">Other charge</Label><input id="x-name" className="control" value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div><Label htmlFor="x-amount">Amount</Label><NumberInput id="x-amount" prefix="₹" value={amount} onChange={setAmount} /></div>
              <button disabled={!(Number(amount) > 0)} className={button("primary", "min-h-12")}>Add</button>
            </div>
          </form>
        )}
        {data.boss && dated && <div><Label htmlFor="x-date">Day of the sale</Label><input id="x-date" type="date" min={data.opened} max={data.today} className="control" value={slip.date || data.today} onChange={(e) => patch({ date: e.target.value === data.today ? "" : e.target.value })} /></div>}
        <div><Label htmlFor="x-note" optional>Note</Label><input id="x-note" className="control" value={slip.notes} maxLength={500} onChange={(e) => patch({ notes: e.target.value })} /></div>
        <button type="button" onClick={close} className={button("quiet", "w-full")}>Done</button>
      </div>
    </Sheet>
  );
}
