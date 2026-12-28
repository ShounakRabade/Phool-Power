"use client";

import clsx from "clsx";
import { ArrowLeftRight, Check, Clock, Coffee, CookingPot, Footprints, Moon, Share2, Utensils, X, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { Bouquet } from "@/components/bouquet";
import { Bloom } from "@/components/flora";
import { Sheet, useSave } from "@/components/form";
import { useOutbox } from "@/components/outbox";
import { clock, saleName, SaleSheet } from "@/components/sale-sheet";
import { Tick } from "@/components/tick";
import { TimeDial } from "@/components/time-dial";
import { button } from "@/components/ui";
import { backFrom, breakNames, dayState, hhmm, lasting, mins, onBreak, pausing, planned, reach, restOf, spoken, spokenAt, toTime, workOf } from "@/lib/clock";
import type { Stem } from "@/lib/flora";
import { addDays, called, money, weekday } from "@/lib/format";
import type { BreakKind, Counter, Person, SaleCard, Turn } from "@/lib/types";

const tile = "press flex min-h-19 flex-col items-center justify-center gap-1.5 rounded-md border px-1 text-center text-sm font-semibold leading-tight";
const breakIcons: Record<BreakKind, LucideIcon> = { tea: Coffee, lunch: Utensils, dinner: CookingPot, other: Footprints };
// one colour a person all through the app, with a lighter twin for the night sky; the name is always beside it
const inks = [["#c2175c", "#ff7fb0"], ["#2f4b8f", "#9db9ff"], ["#8a5a00", "#ffcf70"], ["#1c6b44", "#83d9ac"]];

/** The time, kept current while the screen is open. Starts from the server's clock so both draw the same first picture. */
function useNow(start: number) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const tick = () => setNow(Date.now()), t = setInterval(tick, 20_000);
    tick(); document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, []);
  return now;
}

export function ShopDay({ sales, till, start }: { sales: SaleCard[]; till: Counter; start: number }) {
  const now = useNow(start), day = dayState(till.turns), hour = Math.floor(mins(hhmm(now)) / 60);
  const who = useMemo(() => new Map(till.people.map((p, i) => [p.id, { ...p, ink: inks[i % inks.length] }])), [till.people]);
  const works = who.has(till.me), sky = hour < 6 || hour >= 19 ? "night" : hour < 11 ? "morning" : hour < 16 ? "noon" : "evening";
  const { waiting } = useOutbox(), count = sales.length + waiting.filter((w) => !w.problem).length;
  const shut = day.state === "before" && count === 0; // nothing has happened yet: the shutter is down
  const { save, busy, error, setError } = useSave("set_counter");
  const [lifting, setLifting] = useState(false), [choosing, setChoosing] = useState(false);
  const turn = who.get(planned(till, now) ?? "");
  const openFor = async (ids: string[], at = "") => {
    setLifting(true);
    const ok = await save({ member_ids: ids, at }, { success: ids.includes(till.me) ? "The shop is open. Have a lovely day" : "The shop is open", mood: "open" });
    if (!ok) setLifting(false);
    return ok;
  };
  return (
    <>
      <section aria-label={weekday(till.today)} className={clsx("sky relative -mx-4 -mt-5 overflow-hidden md:mx-0 md:mt-0 md:rounded-xl", `sky-${sky}`)}>
        {sky === "night" && <Stars />}
        <Toran />
        <div className="relative px-5 pt-1.5 text-center md:px-8">
          <h1 className="text-[1.625rem]">{hour < 5 ? "Still awake" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}{works ? `, ${called(who.get(till.me)!.name)}` : ""}</h1>
          <p className="mt-0.5 text-[var(--sky-soft)]">{weekday(till.today)}</p>
        </div>
        <div className="relative">
          <Arc till={till} now={now} who={who} night={sky === "night"} total={sales.reduce((s, x) => s + x.total, 0) + waiting.reduce((s, w) => s + (w.problem ? 0 : w.amount), 0)} count={count} sales={sales} />
          <Shelf sales={sales} till={till} />
          {shut && (
            <div className={clsx("shutter on-dark absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 px-6 pb-4 text-center text-white", lifting && "shutter-up")}>
              <svg viewBox="-52 -52 104 104" className="pointer-events-none absolute inset-0 m-auto size-80 opacity-[0.13]" aria-hidden="true"><Bloom look="marigold" tint="cream" /></svg>
              <span className="absolute inset-x-0 bottom-0 flex h-4 justify-center bg-[#35101f]" aria-hidden="true"><span className="h-2 w-16 rounded-b-md bg-[#b98a58]" /></span>
              {till.left_open ? <LeftOpen left={till.left_open} /> : (
                <>
                  <p className="relative rounded-md bg-wine px-4 py-2 leading-snug">{till.closed ? <><strong>Closed today.</strong>{till.closed !== "Closed today" && ` ${till.closed}.`}</> : <>{turn && <strong className="block">{till.second && till.swap_at ? `${called(who.get(till.keeper ?? "")?.name)} until ${spoken(till.swap_at)}, then ${called(who.get(till.second)?.name)}` : `${called(turn.name)}'s turn today`}</strong>}Usually open {spoken(till.clock.opens)} to {spoken(till.clock.closes)}</>}</p>
                  <button type="button" data-feel="own" disabled={busy} onClick={() => (works ? void openFor([till.me]) : setChoosing(true))} className={button("primary", "relative min-h-15 rounded-full px-9 text-xl shadow-[0_6px_0_#7c0b38]")}>Open the shop</button>
                  <button type="button" onClick={() => setChoosing(true)} className="press relative min-h-11 rounded-md bg-wine/85 px-4 text-sm font-semibold">{works ? "Someone else, or an earlier time" : "Choose who and when"}</button>
                </>
              )}
              {error && <p role="alert" className="rounded-md bg-bad-tint px-4 py-2 font-semibold text-bad">{error.message}</p>}
            </div>
          )}
        </div>
      </section>
      {!shut && <CounterPanel till={till} now={now} who={who} sales={sales} choose={() => { setError(null); setChoosing(true); }} open={openFor} />}
      <Sheet open={choosing} onOpenChange={setChoosing} title="Who is at the counter?" description="Pick everyone who is there. Hours are kept from these taps."><Choose key={String(choosing)} till={till} now={now} busy={busy} error={error?.message} submit={async (ids, at) => {
        const ok = day.state === "before" ? await openFor(ids, at) : await save({ member_ids: ids, at }, { success: ids.length ? "Counter updated" : "The shop is closed", mood: ids.length ? "saved" : "close" });
        if (ok) setChoosing(false);
      }} /></Sheet>
    </>
  );
}

// ------------------------------------------------------------------ the picture
const Stars = () => <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMin slice" className="absolute inset-x-0 top-0 h-56 w-full" aria-hidden="true">{[[30, 84], [62, 132], [104, 70], [318, 74], [352, 118], [382, 86], [394, 140], [18, 170], [376, 160]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 3 ? 1.1 : 1.7} fill="#fff" opacity={i % 2 ? 0.55 : 0.85} />)}</svg>;

/** The garland of marigolds and mango leaves that hangs over a shop door. */
const Toran = () => (
  <svg className="toran relative block h-11 w-full" aria-hidden="true">
    <defs>
      <pattern id="toran" width="66" height="44" patternUnits="userSpaceOnUse">
        <path d="M-2 5Q33 17 68 5" fill="none" stroke="#6b4a12" strokeWidth="1.5" />
        {[13, 33, 53].map((x, i) => <path key={x} d={`M${x} ${i === 1 ? 14 : 11}c5 7 5.5 17 0 ${i === 1 ? 27 : 22}c-5.5 -${i === 1 ? 10 : 5} -5 -${i === 1 ? 20 : 15} 0 -${i === 1 ? 27 : 22}z`} fill={i === 1 ? "#2f6b3c" : "#3f8350"} />)}
        {[[0, 6, "orange"], [66, 6, "orange"], [22, 11.5, "yellow"], [44, 11.5, "yellow"]].map(([x, y, t]) => <g key={x} transform={`translate(${x} ${y}) scale(.17)`}><Bloom look="marigold" tint={t as "orange"} /></g>)}
      </pattern>
    </defs>
    <rect width="100%" height="44" fill="url(#toran)" />
  </svg>
);

const CX = 180, CY = 132, RX = 150, RY = 106;
const spot = (f: number) => { const a = Math.PI * (1 - Math.max(0, Math.min(1, f))); return [CX + RX * Math.cos(a), CY - RY * Math.sin(a)] as const; };
const bow = (a: number, b: number) => { const n = Math.max(2, Math.ceil((b - a) * 60)); return Array.from({ length: n + 1 }, (_, i) => { const [x, y] = spot(a + ((b - a) * i) / n); return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; }).join(""); };
type Crew = Map<string, Person & { ink: string[] }>;

/** The day from opening to closing. A marigold stands where the sun would be; behind it, who kept the shop and when they rested. */
function Arc({ till, now, who, night, total, count, sales }: { till: Counter; now: number; who: Crew; night: boolean; total: number; count: number; sales: SaleCard[] }) {
  const [from, to] = reach(till.clock, till.turns, now, till.today), f = (t: number) => (t - from) / (to - from), [x, y] = spot(f(now));
  const bargained = sales.reduce((s, s1) => s + s1.discount + s1.lines.reduce((a, l) => a + Math.max(0, (l.asked ?? l.price) - l.price) * l.quantity, 0), 0);
  const ahead = till.pace !== null && till.pace > 0 ? total - till.pace : null;
  return (
    <div className="relative mx-auto max-w-[27rem]">
      <svg viewBox="0 0 360 158" className="block w-full overflow-visible" aria-hidden="true">
        <path d={bow(0, 1)} fill="none" stroke="var(--track)" strokeWidth="13" strokeLinecap="round" />
        {till.turns.map((t) => <path key={t.id} d={bow(f(Date.parse(t.from)), Math.max(f(Date.parse(t.from)) + 0.004, f(t.to ? Date.parse(t.to) : now)))} pathLength={1} fill="none" stroke={who.get(t.who)?.ink[night ? 1 : 0] ?? "var(--sky-soft)"} strokeWidth="13" strokeLinecap="butt" />)}
        {till.turns.flatMap((t) => t.breaks.map((b) => { const a = f(Date.parse(b.from)), z = Math.max(a + 0.004, f(b.to ? Date.parse(b.to) : now)), [bx, by] = spot((a + z) / 2); return <g key={b.id}><path d={bow(a, z)} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" /><circle cx={bx} cy={by} r="2.6" fill="#7a4b00" /></g>; }))}
        <g style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`, transition: "transform 900ms var(--ease-out)" }}><g transform="scale(.36)"><Bloom look="marigold" tint={night ? "yellow" : "orange"} /></g></g>
        <text x="26" y="154" className="text-[13px] font-semibold" fill="var(--sky-soft)">{spokenAt(from)}</text>
        <text x="334" y="154" textAnchor="end" className="text-[13px] font-semibold" fill="var(--sky-soft)">{spokenAt(to)}</text>
      </svg>
      <div className="absolute inset-x-16 bottom-1 text-center">
        <p className="display-num text-[clamp(2.75rem,13vw,3.75rem)]"><Tick value={total} /></p>
        <p className="mt-1 text-sm leading-snug text-[var(--sky-soft)]"><strong className="text-[var(--sky-ink)]">{count}</strong> {count === 1 ? "sale" : "sales"}{bargained > 0 && `, ${money(bargained)} bargained off`}{ahead !== null && count > 0 && <span className="block">{ahead === 0 ? "Level with" : `${money(Math.abs(Math.round(ahead)))} ${ahead > 0 ? "ahead of" : "behind"}`} last {weekday(addDays(till.today, -7)).split(",")[0]} by now</span>}</p>
      </div>
      <p className="sr-only">{till.turns.map((t) => `${who.get(t.who)?.name}, ${spokenAt(t.from)} to ${t.to ? spokenAt(t.to) : "now"}`).join(". ")}</p>
    </div>
  );
}

/** Every bouquet sold today, standing on the shop's shelf with its price on it. */
function Shelf({ sales, till }: { sales: SaleCard[]; till: Counter }) {
  const { waiting } = useOutbox(), [open, setOpen] = useState<string | null>(null);
  const items = useMemo(() => new Map(till.items.map((i) => [i.id, i])), [till.items]), pending = waiting.filter((w) => !w.problem);
  return (
    <>
      {sales.length + pending.length ? (
        <ul style={{ background: "linear-gradient(var(--color-wine-3), var(--color-wine-3)) bottom / 100% 3.5rem no-repeat" }} className="scroll-none flex snap-x items-end overflow-x-auto px-3 pt-1 md:px-6">
          {pending.map((w) => { const b = w.slip.bunches[0]; const stems: Stem[] = w.slip.quick ? [] : Object.entries(b.mats).flatMap(([id, quantity]) => { const i = items.get(id); return i ? [{ ...i, item_id: id, quantity }] : []; }); return <li key={w.id} className="w-32 shrink-0 snap-start opacity-70"><Piece stems={stems} order={b.order} price={w.amount} note="Sending" /></li>; })}
          {sales.map((s, n) => (
            <li key={s.id} className="rise w-32 shrink-0 snap-start md:w-36" style={{ "--i": Math.min(n, 10) } as CSSProperties}>
              <button type="button" onClick={() => setOpen(s.id)} aria-label={`${saleName(s)}, ${money(s.total)}${s.owed ? `, ${money(s.owed)} owed` : ""}`} className="press w-full">
                <Piece stems={s.lines.find((x) => x.stems.length)?.stems ?? []} price={s.total} note={s.owed > 0 ? `${money(s.owed)} owed` : s.needs_flowers ? "Add flowers" : clock(s.sold_at) || called(s.by)} flag={s.owed > 0 || s.needs_flowers} more={s.lines.reduce((a, x) => a + (x.stems.length ? x.quantity : 0), 0) - 1} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-5 pt-3">
          <div className="mx-auto flex max-w-sm items-end justify-center gap-5" aria-hidden="true">{[["Red rose", 5], ["Sunflower", 4], ["White lily", 4]].map(([name, quantity]) => <Bouquet key={name} stems={[{ item_id: "a", name: String(name), quantity: Number(quantity) }, { item_id: "c", name: "Paper", kind: "material", quantity: 1 }]} className="h-26 opacity-30 grayscale" />)}</div>
          <p className="-mx-5 bg-wine-3 px-5 pb-1 pt-3 text-center font-semibold text-white">The first bouquet you sell today will stand here.</p>
        </div>
      )}
      <div className="h-2 bg-wine-3" aria-hidden="true" />
      <SaleSheet sale={sales.find((s) => s.id === open) ?? null} till={till} close={() => setOpen(null)} />
    </>
  );
}

function Piece({ stems, order, price, note, flag, more = 0 }: { stems: Stem[]; order?: string[]; price: number; note: string; flag?: boolean; more?: number }) {
  return (
    <span className="flex flex-col items-center">
      <span className="relative flex h-30 items-end justify-center md:h-36">
        {stems.length ? <Bouquet stems={stems} order={order} most={20} className="h-full" /> : <span className="mb-0 flex h-22 w-20 flex-col items-center justify-center gap-1 rounded-t-md border border-b-0 border-dashed border-[var(--sky-soft)] text-[var(--sky-soft)]"><Zap className="size-5" strokeWidth={1.75} aria-hidden="true" /><span className="text-xs">Amount only</span></span>}
        {more > 0 && <span className="absolute right-1 top-1 rounded-sm bg-white px-1.5 text-sm font-bold text-ink">+{more}</span>}
      </span>
      <span className="z-10 -mt-1 flex w-full flex-col items-center bg-wine-3 pb-1 pt-1.5 text-white">
        <span className="display-num text-xl">{money(price)}</span>
        <span className={clsx("mt-0.5 text-xs", flag ? "font-semibold text-[#ffd27a]" : "text-blush")}>{note}</span>
      </span>
    </span>
  );
}

// ------------------------------------------------------------------ the controls
/** Now, a little while ago, or any time on the ring. */
function When({ now, value, onChange }: { now: number; value: string; onChange: (t: string) => void }) {
  const [dial, setDial] = useState(false), here = mins(hhmm(now));
  const near = [5, 15, 30].filter((n) => here - n >= 0), chip = "press min-h-11 rounded-md border px-2 text-sm font-semibold";
  return (
    <div>
      <p className="mb-2 font-semibold">When?</p>
      <div className="grid grid-cols-5 gap-1.5">
        <button type="button" aria-pressed={!value} onClick={() => { onChange(""); setDial(false); }} className={clsx(chip, !value ? "border-rani bg-rani-tint" : "border-line")}>Now</button>
        {near.map((n) => { const t = toTime(here - n), on = value === t && !dial; return <button key={n} type="button" aria-pressed={on} aria-label={`${n} minutes ago`} onClick={() => { onChange(t); setDial(false); }} className={clsx(chip, "leading-tight", on ? "border-rani bg-rani-tint" : "border-line")}>{n} min ago</button>; })}
        <button type="button" aria-pressed={dial} onClick={() => { setDial(true); if (!value) onChange(toTime(here - (here % 5))); }} className={clsx(chip, dial ? "border-rani bg-rani-tint" : "border-line")}>{value ? spoken(value) : "Pick"}</button>
      </div>
      {dial && value && <div className="unfold mt-4"><TimeDial hands={[{ label: "Time", value, onChange }]} max={hhmm(now)} /></div>}
    </div>
  );
}

function Choose({ till, now, busy, error, submit }: { till: Counter; now: number; busy: boolean; error?: string; submit: (ids: string[], at: string) => void }) {
  const [ids, setIds] = useState(till.here.length ? till.here.map((h) => h.id) : [till.people.some((p) => p.id === till.me) ? till.me : planned(till, now)].filter((x) => x !== null)), [at, setAt] = useState("");
  return (
    <>
      <ul className="grid grid-cols-2 gap-2">
        {till.people.map((p) => { const on = ids.includes(p.id); return <li key={p.id}><button type="button" aria-pressed={on} onClick={() => setIds((c) => (on ? c.filter((x) => x !== p.id) : [...c, p.id]))} className={clsx("press flex min-h-14 w-full items-center justify-between gap-2 rounded-md border px-4 text-left font-semibold leading-tight", on ? "border-rani bg-rani-tint" : "border-line")}>{p.name}{on && <Check className="size-5 shrink-0 text-rani" aria-hidden="true" />}</button></li>; })}
      </ul>
      <div className="mt-6"><When now={now} value={at} onChange={setAt} /></div>
      <div className="sheet-foot mt-5">
        {error && <p role="alert" className="mb-3 font-semibold text-bad">{error}</p>}
        <button type="button" data-feel="own" disabled={busy || (!ids.length && !till.here.length)} onClick={() => submit(ids, at)} className={button("primary", "min-h-14 w-full")}>{!ids.length && till.here.length ? "Everyone has left" : till.turns.length ? "Save" : "Open the shop"}</button>
      </div>
    </>
  );
}

function LeftOpen({ left }: { left: NonNullable<Counter["left_open"]> }) {
  const { save, busy, error } = useSave("close_earlier"), [open, setOpen] = useState(false), [time, setTime] = useState(left.closes);
  const put = (t: string) => void save({ day: left.day, time: t }, { success: "Saved. You can open the shop now" }).then((ok) => ok && setOpen(false));
  return (
    <div className="w-full max-w-md rounded-lg bg-warn-tint p-4 text-center text-warn">
      <p className="font-semibold">{weekday(left.day)} was never closed. When did the shop shut?</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2"><button type="button" disabled={busy} onClick={() => put(left.closes)} className={button("dark")}>At {spoken(left.closes)}</button><button type="button" onClick={() => setOpen(true)} className={button("quiet", "text-ink")}>Another time</button></div>
      {error && !open && <p role="alert" className="mt-2 font-semibold text-bad">{error.message}</p>}
      <Sheet open={open} onOpenChange={setOpen} title="When did the shop shut?" description={`${weekday(left.day)}. After midnight is fine too.`}>
        <TimeDial hands={[{ label: "Closing time", value: time, onChange: setTime }]} />
        <div className="sheet-foot mt-5">{error && <p role="alert" className="mb-3 font-semibold text-bad">{error.message}</p>}<button type="button" disabled={busy} onClick={() => put(time)} className={button("primary", "min-h-14 w-full")}>Closed at {spoken(time)}</button></div>
      </Sheet>
    </div>
  );
}

function CounterPanel({ till, now, who, sales, choose, open }: { till: Counter; now: number; who: Crew; sales: SaleCard[]; choose: () => void; open: (ids: string[], at?: string) => Promise<boolean> }) {
  const day = dayState(till.turns), live = till.turns.filter((t) => !t.to), works = who.has(till.me);
  const counter = useSave("set_counter"), rest = useSave("take_break"), busy = counter.busy || rest.busy, problem = counter.error ?? rest.error;
  const [resting, setResting] = useState<string | null>(null), [at, setAt] = useState(""), [timing, setTiming] = useState(false), [closing, setClosing] = useState(false);
  const done = (ok: boolean) => { if (ok) { setAt(""); setResting(null); setClosing(false); } return ok; };
  const hand = (p: Person) => void counter.save({ member_ids: [p.id], at }, { success: `${called(p.name)} has the counter` }).then(done);
  const pause = (t: Turn, kind: BreakKind | "") => void rest.save({ member_id: t.who, kind, at }, { success: kind ? `${called(who.get(t.who)?.name)}: ${onBreak[kind].toLowerCase()}` : "Welcome back", mood: "break" }).then(done);
  const planTo = planned(till, now), next = live.length === 1 ? (till.people.find((p) => p.id === planTo && p.id !== live[0].who) ?? till.people.find((p) => p.role === "partner" && p.id !== live[0].who)) : undefined;
  const late = live.length > 0 && now > Date.parse(`${till.today}T${till.clock.closes}:00+05:30`) + 600_000;
  if (till.left_open) return <div className="mt-4 flex justify-center"><LeftOpen left={till.left_open} /></div>;
  if (day.state === "after") return <Goodnight till={till} now={now} who={who} sales={sales} again={() => (works ? void open([till.me]) : choose())} change={choose} />;
  return (
    <section aria-label="At the counter" className="panel mt-3 p-4">
      {!live.length ? (
        <div className="flex flex-wrap items-center justify-between gap-3"><p><strong className="block font-semibold">The shop is not marked open</strong><span className="text-sm text-soft">Open it so the hours are kept</span></p><span className="flex gap-2"><button type="button" data-feel="own" disabled={busy} onClick={() => (works ? void open([till.me]) : choose())} className={button("dark")}>Open the shop</button>{works && <button type="button" onClick={choose} className={button("quiet")}>Someone else</button>}</span></div>
      ) : (
        <>
          <ul className="space-y-3">
            {live.map((t) => { const p = who.get(t.who), b = pausing(t), Icon = b && breakIcons[b.kind], took = restOf(t.breaks.filter((x) => x.to), now); return (
              <li key={t.id}>
                <div className="flex items-center gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full text-xl font-semibold text-white" style={{ background: b ? "#7a4b00" : p?.ink[0] }} aria-hidden="true">{Icon ? <Icon className="size-6" strokeWidth={1.75} /> : p?.name[0]}</span>
                  <div className="min-w-0 flex-1 leading-snug"><p className="text-lg font-semibold leading-tight">{b ? called(p?.name) : `${called(p?.name)} is at the counter`}</p><p className="text-sm text-soft">{b ? `${onBreak[b.kind]}, ${lasting((now - Date.parse(b.from)) / 60_000)}` : `Since ${spokenAt(t.from)}, ${lasting(workOf(t, now))}${took >= 1 ? ` without ${lasting(took)} of breaks` : ""}`}</p></div>
                  {b ? <button type="button" disabled={busy} onClick={() => pause(t, "")} className={button("dark", "shrink-0 px-3.5")}>{backFrom[b.kind]}</button>
                    : live.length > 1 && <button type="button" aria-expanded={resting === t.id} onClick={() => setResting((r) => (r === t.id ? null : t.id))} className={button("quiet", "shrink-0 px-3.5")}><Coffee className="size-[1.125rem]" strokeWidth={1.75} aria-hidden="true" />Break</button>}
                </div>
                {resting === t.id && !b && <div className="unfold mt-3 grid grid-cols-4 gap-2">{(Object.keys(breakNames) as BreakKind[]).map((k) => { const I = breakIcons[k]; return <button key={k} type="button" disabled={busy} onClick={() => pause(t, k)} className="press flex min-h-17 flex-col items-center justify-center gap-1 rounded-md bg-warn-tint text-sm font-semibold text-warn"><I className="size-6" strokeWidth={1.75} aria-hidden="true" />{breakNames[k]}</button>; })}</div>}
              </li>
            ); })}
          </ul>
          <div className={clsx("mt-4 grid gap-2", live.length === 1 && !pausing(live[0]) ? "grid-cols-3" : "grid-cols-2")}>
            {next ? <button type="button" disabled={busy} onClick={() => hand(next)} className={clsx(tile, "border-line")}><ArrowLeftRight className="size-6 text-rani" strokeWidth={1.75} aria-hidden="true" />Hand to {called(next.name)}</button> : <button type="button" onClick={choose} className={clsx(tile, "border-line")}><ArrowLeftRight className="size-6 text-rani" strokeWidth={1.75} aria-hidden="true" />Change who is here</button>}
            {live.length === 1 && !pausing(live[0]) && <button type="button" aria-expanded={resting === live[0].id} onClick={() => setResting((r) => (r ? null : live[0].id))} className={clsx(tile, resting ? "border-warn bg-warn-tint" : "border-line")}><Coffee className="size-6 text-rani" strokeWidth={1.75} aria-hidden="true" />Break</button>}
            <button type="button" onClick={() => setClosing(true)} className={clsx(tile, late ? "border-rani bg-rani text-white" : "border-line")}><Moon className={clsx("size-6", !late && "text-rani")} strokeWidth={1.75} aria-hidden="true" />Close the shop</button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 text-sm">
            {at ? <span className="flex items-center gap-1 font-semibold text-rani">Your next tap counts from {spoken(at)}<button type="button" aria-label="Use the time now" onClick={() => setAt("")} className="flex size-11 items-center justify-center"><X className="size-4" /></button></span>
              : <button type="button" onClick={() => { setAt(toTime(mins(hhmm(now)) - 5)); setTiming(true); }} className="press flex min-h-11 items-center gap-1.5 font-semibold text-soft"><Clock className="size-4" strokeWidth={1.75} aria-hidden="true" />It happened earlier</button>}
            {next && <button type="button" onClick={choose} className="press min-h-11 font-semibold text-soft">Someone else</button>}
          </div>
          {late && <p className="rounded-md bg-warn-tint px-3.5 py-2.5 font-semibold text-warn">It is past {spoken(till.clock.closes)}. Close the shop when you leave.</p>}
        </>
      )}
      {problem && !closing && <p role="alert" className="mt-2 font-semibold text-bad">{problem.message}</p>}
      <Sheet open={timing} onOpenChange={setTiming} title="When did it happen?" description="Set the time, then tap what happened: a break, a handover or closing.">
        <TimeDial hands={[{ label: "Time", value: at || hhmm(now), onChange: setAt }]} max={hhmm(now)} />
        <div className="sheet-foot mt-5"><button type="button" onClick={() => setTiming(false)} className={button("primary", "min-h-14 w-full")}>Use {spoken(at || hhmm(now))}</button></div>
      </Sheet>
      <Sheet open={closing} onOpenChange={setClosing} title="Close the shop?" description={`Usually ${spoken(till.clock.closes)}. This ends everyone's hours for today.`}>
        <Hours turns={till.turns} now={now} who={who} />
        <div className="mt-6"><When now={now} value={at} onChange={setAt} /></div>
        <div className="sheet-foot mt-5">
          {problem && <p role="alert" className="mb-3 font-semibold text-bad">{problem.message}</p>}
          <button type="button" data-feel="own" disabled={busy} onClick={() => void counter.save({ member_ids: [], at }, { success: "The shop is closed. Good night", mood: "close" }).then(done)} className={button("primary", "min-h-14 w-full")}>{at ? `Closed at ${spoken(at)}` : "Close now"}</button>
        </div>
      </Sheet>
    </section>
  );
}

function totals(turns: Turn[], now: number) {
  const by = new Map<string, { work: number; rest: number }>();
  for (const t of turns) { const x = by.get(t.who) ?? { work: 0, rest: 0 }; by.set(t.who, { work: x.work + workOf(t, now), rest: x.rest + restOf(t.breaks, now) }); }
  return [...by].map(([id, x]) => ({ id, ...x }));
}
const Hours = ({ turns, now, who }: { turns: Turn[]; now: number; who: Crew }) => (
  <ul className="divide-y divide-line border-y border-line">{totals(turns, now).map((x) => <li key={x.id} className="flex min-h-12 items-center gap-3 py-1.5"><span className="size-3 rounded-full" style={{ background: who.get(x.id)?.ink[0] }} aria-hidden="true" /><span className="flex-1 font-semibold">{who.get(x.id)?.name}</span><span className="text-right"><strong>{lasting(x.work)}</strong>{x.rest >= 1 && <span className="block text-sm text-soft">{lasting(x.rest)} of breaks</span>}</span></li>)}</ul>
);

/** Shown once everyone has gone home. */
function Goodnight({ till, now, who, sales, again, change }: { till: Counter; now: number; who: Crew; sales: SaleCard[]; again: () => void; change: () => void }) {
  const day = dayState(till.turns), total = sales.reduce((s, x) => s + x.total, 0), sold = new Map<string, number>();
  for (const s of sales) for (const l of s.lines) if (l.kind === "bouquet" || l.kind === "custom") sold.set(l.name, (sold.get(l.name) ?? 0) + l.quantity);
  const best = [...sold].sort((a, b) => b[1] - a[1])[0];
  const text = [`Phool Power, ${weekday(till.today)}`, `Open ${spokenAt(day.opened!)} to ${spokenAt(day.closed!)}`, `${money(total)} from ${sales.length} ${sales.length === 1 ? "sale" : "sales"}`, best && `Most sold: ${best[0]} (${best[1]})`, ...totals(till.turns, now).map((x) => `${who.get(x.id)?.name}: ${lasting(x.work)}`)].filter(Boolean).join("\n");
  async function share() {
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast.success("Copied. Paste it in any chat"); } }
    catch (e) { if ((e as Error).name !== "AbortError") toast.error("This phone would not share it"); }
  }
  return (
    <section aria-label="The day" className="panel mt-4 p-4">
      <div className="mb-3 flex items-start justify-between gap-3"><div><h2 className="text-xl">Closed at {spokenAt(day.closed!)}</h2><p className="text-soft">Opened {spokenAt(day.opened!)}.{best && ` Most sold: ${best[0]}, ${best[1]}.`}</p></div><Moon className="mt-1 size-6 shrink-0 text-rani" strokeWidth={1.75} aria-hidden="true" /></div>
      <Hours turns={till.turns} now={now} who={who} />
      <div className="mt-4 grid grid-cols-2 gap-2">
        {till.boss && <Link href="/closing" className={button("dark", "min-h-12")}>Count the cash</Link>}
        {till.boss && <button type="button" onClick={() => void share()} className={button("quiet", "min-h-12")}><Share2 className="size-[1.125rem]" strokeWidth={1.75} aria-hidden="true" />Share the day</button>}
      </div>
      <p className="mt-1 flex justify-between text-sm"><button type="button" onClick={again} className="press min-h-11 font-semibold text-soft">Open again</button>{till.boss ? <Link href={`/days?day=${till.today}`} className="press flex min-h-11 items-center font-semibold text-soft">Correct the hours</Link> : <button type="button" onClick={change} className="press min-h-11 font-semibold text-soft">Someone else</button>}</p>
    </section>
  );
}
