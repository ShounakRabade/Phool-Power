"use client";

import clsx from "clsx";
import { Minus, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { FreshnessTag } from "@/components/brand";
import { tintVars } from "@/components/flora";
import { FieldError, Sheet, useSave } from "@/components/form";
import { button, Empty } from "@/components/ui";
import { wastageReasons } from "@/lib/fields";
import { appearance, tired } from "@/lib/flora";
import { daysBetween, expiryText, money, qty, shortDate, withUnit } from "@/lib/format";
import type { CounterBatch, CounterItem } from "@/lib/types";

const seats = [[50, 34, 0], [24, 44, -16], [76, 43, 15], [37, 22, -8], [64, 21, 9], [12, 58, -28], [88, 57, 26], [50, 8, 0]] as const;
/** How much is left compared with what was bought. */
const fullness = (i: CounterItem) => { const got = i.batches.reduce((s, b) => s + b.got, 0); return got ? Math.min(1, i.on_hand / got) : 0; };

/** A steel bucket with as many heads as there are flowers left. Paper and ribbon sit on a shelf edge instead. */
export function Bucket({ item, className }: { item: CounterItem; className?: string }) {
  const { look, tint } = appearance(item), flower = item.kind === "flower", full = fullness(item);
  const heads = item.on_hand > 0 ? Math.max(1, Math.min(seats.length, Math.ceil(full * seats.length), Math.ceil(item.on_hand))) : 0, old = tired(item);
  const use = `#f-${look}`;
  if (!flower)
    return (
      <svg viewBox="0 0 100 118" className={className} style={tintVars(tint)} aria-hidden="true">
        {Array.from({ length: Math.min(3, Math.max(heads ? 1 : 0, Math.ceil(full * 3))) }, (_, n) => <g key={n} transform={`translate(${50 + (n - 1) * 7} ${76 - n * 15}) scale(.72)`}><use href={use} /></g>)}
        <path d="M6 108H94" stroke="var(--color-line)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 100 118" className={clsx("overflow-visible", className)} style={tintVars(tint)} aria-hidden="true">
      <g fill="none" stroke="#5e8a4c" strokeWidth="2.4" strokeLinecap="round">{seats.slice(0, heads).map(([x, y], n) => <path key={n} d={`M${x} ${y}Q${(x + 50) / 2 + (x - 50) * 0.1} 62 ${50 + (x - 50) * 0.35} 82`} />)}</g>
      <g style={old ? { filter: "saturate(.4) brightness(.88)" } : undefined}>
        {[...seats.slice(0, heads)].reverse().map(([x, y, r], n) => <g key={n} transform={`translate(${x} ${old ? y + 7 : y}) rotate(${old ? r * 2.2 : r}) scale(.35)`}><use href={use} /></g>)}
      </g>
      <path d="M20 68H80L73 112Q72.5 115 69 115H31Q27.5 115 27 112Z" fill="#c9c6cb" /><path d="M20 68H38L41 115H31Q27.5 115 27 112Z" fill="#e6e4e8" /><path d="M66 68H80L73 112Q72.5 115 69 115H62Z" fill="#a7a3aa" />
      <path d="M22.5 84H77.5L76.6 89H23.3Z" fill="#8e8a92" opacity=".35" /><rect x="17" y="64" width="66" height="6" rx="3" fill="#dddadf" /><rect x="17" y="67.5" width="66" height="2.5" rx="1.2" fill="#8e8a92" opacity=".5" />
    </svg>
  );
}

export function StockShelf({ items, boss, today }: { items: CounterItem[]; boss: boolean; today: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [show, setShow] = useState<"all" | "old" | "low">("all");
  const needs = (i: CounterItem) => i.batches.some((b) => b.days !== null && b.days <= 1);
  const old = items.filter(needs), low = items.filter((i) => i.low);
  const shown = show === "old" ? old : show === "low" ? low : items;
  const groups = useMemo(() => ([["flower", "Flowers"], ["material", "Wraps and materials"]] as const).map(([k, title]) => ({ title, list: shown.filter((i) => i.kind === k).sort((a, b) => Number(b.on_hand > 0) - Number(a.on_hand > 0)) })).filter((g) => g.list.length), [shown]);
  if (!items.length) return <Empty title="No buckets yet" action={boss ? <Link href="/trips/new" className={button()}>Record a market trip</Link> : undefined}>Flowers appear here as soon as they are bought.</Empty>;
  return (
    <>
      <div className="scroll-none -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" aria-label="Which stock">
        {([["all", "Everything", items.length], ["old", "Use first", old.length], ["low", "Running low", low.length]] as const).map(([k, label, n]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className={clsx("press min-h-11 shrink-0 rounded-md px-4 font-semibold", show === k ? "bg-ink text-white" : "border border-line bg-surface")}>{label} <span className={show === k ? "text-blush" : "text-soft"}>{n}</span></button>)}
      </div>
      {!shown.length && <p className="panel px-4 py-5 text-soft">{show === "old" ? "Everything has more than a day left in it." : "Nothing is running low."}</p>}
      {groups.map((g) => (
        <section key={g.title} className="mb-8">
          <h2 className="mb-3 text-[1.375rem]">{g.title}</h2>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] md:gap-3">
            {g.list.map((i, n) => {
              const worst = i.batches.find((b) => b.days !== null), out = i.on_hand <= 0;
              const say = out ? "None left" : worst && worst.days! < 0 ? "Check now" : worst && worst.days! <= 1 ? (worst.days === 0 ? "Last day" : "1 day left") : i.low ? "Running low" : worst ? `${worst.days} days` : "Keeps";
              const loud = out || i.low || (worst && worst.days! <= 1);
              return (
                <li key={i.id} className="rise" style={{ "--i": Math.min(n, 14) } as CSSProperties}>
                  <button type="button" onClick={() => setOpen(i.id)} className={clsx("press panel flex h-full w-full flex-col items-center px-2 pb-3 pt-3 text-center hover:border-field", out && "bg-transparent")}>
                    <Bucket item={i} className="h-28 md:h-36" />
                    <span className="mt-2 line-clamp-2 text-[0.9375rem] font-semibold leading-tight">{i.name}</span>
                    <span className="display-num mt-auto pt-1.5 text-2xl">{qty(i.on_hand)}</span>
                    <span className={clsx("mt-1 text-xs", worst && worst.days! < 0 ? "font-semibold text-bad" : loud ? "font-semibold text-warn" : "text-soft")}>{say}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <ItemSheet item={items.find((i) => i.id === open) ?? null} boss={boss} today={today} close={() => setOpen(null)} />
    </>
  );
}

function ItemSheet({ item, boss, today, close }: { item: CounterItem | null; boss: boolean; today: string; close: () => void }) {
  return (
    <Sheet open={Boolean(item)} onOpenChange={(o) => !o && close()} title={item?.name ?? ""} description={item ? `${withUnit(item.on_hand, item.unit)} here${item.sell_price ? `, ${money(item.sell_price)} each at the counter` : ""}` : undefined}>
      {item && (
        <>
          {boss && item.on_hand > 0 && <p className="mb-3 text-soft">Bought at {money(Number((item.cost ?? 0).toFixed(2)))} a {item.unit}, {money(item.value)} in all.</p>}
          {item.batches.length ? <ul className="space-y-3">{item.batches.map((b) => <BatchCard key={`${b.id}${b.left}${b.days}`} b={b} item={item} today={today} />)}</ul> : <p className="rounded-md bg-mist px-4 py-4 text-soft">The bucket is empty.</p>}
          {boss && <div className="mt-5 flex flex-wrap gap-2 *:flex-1"><Link href={`/trips/new?item=${item.id}`} className={button("primary")}>Buy more</Link><Link href={`/inventory/${item.id}`} className={button("quiet")}>Count, price and history</Link></div>}
        </>
      )}
    </Sheet>
  );
}

function BatchCard({ b, item, today }: { b: CounterBatch; item: CounterItem; today: string }) {
  const [step, setStep] = useState<"" | "check" | "waste">(b.days !== null && b.days < 0 ? "check" : "");
  const [days, setDays] = useState(Math.max(1, b.days ?? 1)), [n, setN] = useState(b.left);
  const check = useSave("record_freshness_check"), waste = useSave("record_wastage");
  const age = daysBetween(b.received, today), move = Math.max(1, Math.round(b.left / 20));
  return (
    <li className="rounded-lg border border-line p-4">
      <div className="flex items-center justify-between gap-3">
        <div><p className="font-semibold">{withUnit(b.left, item.unit)}</p><p className="text-sm text-soft">{age === 0 ? "Bought today" : age === 1 ? "Bought yesterday" : `Bought ${shortDate(b.received)}`}{b.days !== null && `. ${expiryText(b.days)}`}{b.checked === today && ". Checked today"}</p></div>
        <FreshnessTag stage={b.freshness} />
      </div>
      {step === "" && <div className="mt-3 flex gap-2 *:flex-1">{b.days !== null && <button type="button" onClick={() => setStep("check")} className={button("quiet")}>Still good?</button>}<button type="button" onClick={() => setStep("waste")} className={button("quiet")}><Trash2 className="size-4" aria-hidden="true" />Throw some out</button></div>}
      {step === "check" && (
        <div className="mt-3">
          <p className="mb-2 font-semibold">How long are they good for?</p>
          <div className="grid grid-cols-5 gap-1.5">{[0, 1, 2, 3, 5].map((d) => <button key={d} type="button" aria-pressed={days === d} disabled={check.busy} onClick={() => { setDays(d); void check.save({ batch_id: b.id, days_left: d }, { success: `${item.name} checked` }); }} className="press min-h-13 rounded-md border border-line px-1 text-sm font-semibold leading-tight hover:bg-mist">{d === 0 ? "Only today" : d === 1 ? "1 day" : `${d} days`}</button>)}</div>
          <FieldError>{check.error?.message}</FieldError>
          <div className="mt-2 flex gap-2 *:flex-1"><button type="button" onClick={() => setStep("waste")} className={button("danger")}>Throw them out</button><button type="button" onClick={() => setStep("")} className={button("quiet")}>Not now</button></div>
        </div>
      )}
      {step === "waste" && (
        <div className="mt-3">
          <div className="flex items-center justify-between rounded-md bg-mist p-1">
            <button type="button" aria-label="Fewer" onClick={() => setN((x) => Math.max(Math.min(1, b.left), x - move))} className="press flex size-12 items-center justify-center rounded-md bg-surface"><Minus className="size-5" /></button>
            <span className="text-center" aria-live="polite"><span className="display-num block text-2xl">{qty(n)}</span><span className="text-xs text-soft">{n === b.left ? "all of them" : `of ${qty(b.left)}`}</span></span>
            <button type="button" aria-label="More" onClick={() => setN((x) => Math.min(b.left, x + move))} className="press flex size-12 items-center justify-center rounded-md bg-surface"><Plus className="size-5" /></button>
          </div>
          <p className="mb-2 mt-3 font-semibold">What happened?</p>
          <div className="grid grid-cols-2 gap-1.5">{wastageReasons.filter((r) => r.value !== "other").map((r) => <button key={r.value} type="button" disabled={waste.busy} onClick={() => void waste.save({ batch_id: b.id, quantity: n, reason: r.value, date: today }, { success: `${withUnit(n, item.unit)} thrown out` })} className={button("danger")}>{r.label}</button>)}<button type="button" onClick={() => setStep("")} className={button("quiet")}>Keep them</button></div>
          <FieldError>{waste.error?.message}</FieldError>
        </div>
      )}
    </li>
  );
}
