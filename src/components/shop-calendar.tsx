"use client";

import clsx from "clsx";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FieldError, Label, Sheet, useSave } from "@/components/form";
import { TimeDial } from "@/components/time-dial";
import { button } from "@/components/ui";
import { run } from "@/lib/actions";
import { breakNames, hhmm, lasting, restOf, spoken, spokenAt, workOf } from "@/lib/clock";
import { addDays, called, dayOf, money, monthEnd, monthName, weekday } from "@/lib/format";
import type { BreakKind, Hours, Pause, Person, Turn } from "@/lib/types";

export type Plan = { day: string; is_closed: boolean; reason: string | null; keeper_id: string | null; second_id: string | null; swap_at: string | null; opens_at: string | null; closes_at: string | null };
const first = called;
/** A shift nobody ended on an earlier day has no known length, so it counts for nothing until someone sets it. */
const worked = (turns: Turn[], today: string, now: number) => turns.reduce((s, t) => s + (t.to || dayOf(t.from) === today ? workOf(t, now) : 0), 0);
// a colour per person, always with their name beside it
const fills = ["#c2175c", "#2f4b8f", "#8a5a00", "#25151d"], inks = ["bg-rani text-white", "bg-[#2f4b8f] text-white", "bg-[#8a5a00] text-white", "bg-ink text-white"];

/** A month at a glance: whose turn, who really kept the shop, what came in, and the days it stayed shut. */
export function ShopCalendar({ month, today, opened, people, plans, turns, takings, usual, now, show }: { month: string; today: string; opened: string; people: Person[]; plans: Plan[]; turns: Turn[]; takings: Record<string, number>; usual: Hours; now: number; show: string | null }) {
  const [open, setOpen] = useState<string | null>(show), [planning, setPlanning] = useState(false);
  const end = monthEnd(month), lead = (new Date(`${month}T00:00:00Z`).getUTCDay() + 6) % 7;
  const days = Array.from({ length: Number(end.slice(8)) }, (_, i) => addDays(month, i));
  const plan = new Map(plans.map((p) => [p.day, p])), who = new Map(people.map((p, i) => [p.id, { ...p, ink: inks[i % inks.length] }]));
  const on = (d: string) => turns.filter((t) => dayOf(t.from) === d);
  const top = Math.max(1, ...Object.values(takings));
  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <Link aria-label="Earlier month" href={`/days?month=${addDays(month, -1).slice(0, 7)}`} className={clsx(button("quiet", "size-11 px-0"), month <= opened && "pointer-events-none opacity-40")} aria-disabled={month <= opened}><ChevronLeft className="size-5" /></Link>
        <h2 className="min-w-40 text-center text-xl">{monthName(month)}</h2>
        <Link aria-label="Later month" href={`/days?month=${addDays(end, 1).slice(0, 7)}`} className={button("quiet", "size-11 px-0")}><ChevronRight className="size-5" /></Link>
        {end >= today && <button type="button" onClick={() => setPlanning(true)} className={button("primary", "ml-auto")}>Plan turns</button>}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-soft md:gap-2" aria-hidden="true">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="py-1">{d}</span>)}</div>
      <ul className="grid grid-cols-7 gap-1 md:gap-2">
        {days.map((d, i) => {
          const p = plan.get(d), list = on(d), real = [...new Set(list.map((t) => t.who))], names = real.length ? real : [p?.keeper_id, p?.second_id].filter((x) => typeof x === "string"), took = takings[d] ?? 0, before = d < opened, loose = list.some((t) => !t.to && d < today);
          return (
            <li key={d} style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}>
              <button type="button" disabled={before} onClick={() => setOpen(d)} aria-label={`${weekday(d)}${p?.is_closed ? `, closed${p.reason ? `, ${p.reason}` : ""}` : names.length ? `, ${names.map((n) => first(who.get(n)?.name)).join(" and ")}` : ""}${took ? `, ${money(took)}` : ""}`}
                className={clsx("press flex aspect-[4/5] w-full flex-col overflow-hidden rounded-md border p-1 text-left disabled:opacity-35 md:aspect-[5/4] md:p-2", p?.is_closed ? "border-dashed border-field bg-transparent" : "border-line bg-surface hover:border-field", d === today && "outline-2 outline-ink")}>
                <span className="flex items-center justify-between text-sm font-semibold">{Number(d.slice(8))}{loose && <span className="size-2 rounded-full bg-warn" aria-hidden="true" />}</span>
                {p?.is_closed ? <span className="mt-auto text-[0.6875rem] leading-tight text-soft md:text-sm">Closed</span> : (
                  <span className="mt-auto flex flex-col gap-0.5">
                    {names.slice(0, 2).map((n) => { const x = who.get(n); return <span key={n} className={clsx("truncate rounded-[4px] px-1 text-[0.6875rem] font-semibold leading-[1.45] md:text-sm", real.length ? x?.ink : "border border-dashed border-field text-soft")}><span className="md:hidden">{first(x?.name).slice(0, 4)}</span><span className="max-md:hidden">{first(x?.name)}</span></span>; })}
                    <span className="h-1 rounded-full bg-mist" aria-hidden="true">{took > 0 && <span className="block h-full rounded-full bg-good" style={{ width: `${(took / top) * 100}%` }} />}</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft"><span>Filled name: kept the shop</span><span>Dashed name: planned turn</span><span>Green line: that day&apos;s sales</span></p>
      <Balance people={people} turns={turns} today={today} now={now} />
      <Sheet open={open !== null} onOpenChange={(o) => !o && setOpen(null)} title={open ? weekday(open) : ""} description={open && takings[open] ? <Link href={`/sales?from=${open}&to=${open}`} className="font-semibold text-rani underline underline-offset-4">{money(takings[open])} sold</Link> : undefined}>
        {open && <DayBody key={open} day={open} today={today} people={people} plan={plan.get(open)} turns={on(open)} usual={usual} now={now} close={() => setOpen(null)} />}
      </Sheet>
      <Sheet open={planning} onOpenChange={setPlanning} title="Plan turns" description="Days you already marked as closed stay closed. You can change any single day later."><Planner key={String(planning)} from={month > today ? month : today} end={end} people={people} plans={plan} close={() => setPlanning(false)} /></Sheet>
    </>
  );
}

/** Who has put in how many hours this month, breaks left out. */
function Balance({ people, turns, today, now }: { people: Person[]; turns: Turn[]; today: string; now: number }) {
  const rows = people.map((p, i) => ({ ...p, fill: fills[i % fills.length], days: new Set(turns.filter((t) => t.who === p.id).map((t) => dayOf(t.from))).size, work: worked(turns.filter((t) => t.who === p.id), today, now) })).filter((r) => r.work > 0);
  const top = Math.max(1, ...rows.map((r) => r.work)), pair = rows.filter((r) => r.role === "partner").sort((a, b) => b.work - a.work);
  if (!rows.length) return null;
  return (
    <section className="panel mt-6 max-w-2xl p-4" aria-label="Hours this month">
      <h2 className="text-lg">Hours this month</h2>
      <ul className="mt-3 space-y-3">{rows.map((r) => <li key={r.id}><span className="flex items-baseline justify-between gap-3"><span className="font-semibold">{r.name}</span><span className="text-soft">{r.days} {r.days === 1 ? "day" : "days"}, <strong className="text-ink">{lasting(r.work)}</strong></span></span><span className="mt-1 block h-2.5 rounded-full bg-mist" aria-hidden="true"><span className="block h-full rounded-full" style={{ width: `${(r.work / top) * 100}%`, background: r.fill }} /></span></li>)}</ul>
      {pair.length === 2 && pair[0].work - pair[1].work >= 30 && <p className="mt-3 text-sm text-soft">{first(pair[0].name)} has kept the shop {lasting(pair[0].work - pair[1].work)} longer than {first(pair[1].name)}. Breaks are not counted.</p>}
    </section>
  );
}

/** One line a person across the opening hours, with the breaks left open. */
function DayLine({ day, people, turns, hours, now }: { day: string; people: Person[]; turns: Turn[]; hours: Hours; now: number }) {
  const at = (t: string) => Date.parse(`${day}T${t}:00+05:30`), end = (t: Turn) => (t.to ? Date.parse(t.to) : Math.min(now, at("23:59")));
  const from = Math.min(at(hours.opens), ...turns.map((t) => Date.parse(t.from))), to = Math.max(at(hours.closes), ...turns.map(end)), x = (v: number) => ((v - from) / (to - from)) * 100;
  return (
    <div aria-hidden="true">
      {people.map((p, i) => ({ p, i, mine: turns.filter((t) => t.who === p.id) })).filter((r) => r.mine.length).map(({ p, i, mine }) => (
        <div key={p.id} className="relative mb-1.5 h-4 rounded-full bg-mist">{mine.map((t) => <span key={t.id} className="absolute inset-y-0 min-w-1.5 rounded-full" style={{ left: `${x(Date.parse(t.from))}%`, width: `${x(end(t)) - x(Date.parse(t.from))}%`, background: fills[i % fills.length] }} />)}{mine.flatMap((t) => t.breaks.map((b) => <span key={b.id} className="absolute inset-y-1 min-w-1 rounded-full bg-white" style={{ left: `${x(Date.parse(b.from))}%`, width: `${x(b.to ? Date.parse(b.to) : end(t)) - x(Date.parse(b.from))}%` }} />))}</div>
      ))}
      <div className="flex justify-between text-sm text-soft"><span>{spokenAt(from)}</span><span>{spokenAt(to)}</span></div>
    </div>
  );
}

type Editing = { kind: "shift"; turn: Turn | null } | { kind: "break"; turn: Turn; pause: Pause | null } | { kind: "hours" } | { kind: "share" };
const chip = (on: boolean) => clsx("press flex min-h-13 items-center justify-between rounded-md border px-4 text-left font-semibold leading-tight", on ? "border-rani bg-rani-tint" : "border-line");

function DayBody({ day, today, people, plan, turns, usual, now, close }: { day: string; today: string; people: Person[]; plan?: Plan; turns: Turn[]; usual: Hours; now: number; close: () => void }) {
  const { save, busy, error } = useSave("set_shop_days");
  const [closing, setClosing] = useState(false), [until, setUntil] = useState(day), [edit, setEdit] = useState<Editing | null>(null);
  const hours = { opens: plan?.opens_at?.slice(0, 5) ?? usual.opens, closes: plan?.closes_at?.slice(0, 5) ?? usual.closes }, special = Boolean(plan?.opens_at), swap = plan?.swap_at?.slice(0, 5) ?? "";
  const keep = { from: day, to: "", is_closed: false, keeper_id: plan?.keeper_id ?? "", second_id: plan?.second_id ?? "", swap_at: swap }, back = () => setEdit(null);
  const put = (v: Record<string, unknown>, said: string) => save({ ...keep, ...v }, { success: said }).then((ok) => ok && back());
  const name = (id?: string | null) => first(people.find((p) => p.id === id)?.name);
  if (edit?.kind === "shift") return <ShiftForm day={day} people={people} turn={edit.turn} hours={hours} close={back} />;
  if (edit?.kind === "break") return <BreakForm turn={edit.turn} pause={edit.pause} who={name(edit.turn.who)} close={back} />;
  if (edit?.kind === "hours") return <HoursForm hours={hours} busy={busy} error={error?.message} back={back} save={(h) => void put({ opens_at: h.opens, closes_at: h.closes }, "Hours changed for this day")} />;
  if (edit?.kind === "share") return <ShareForm people={people.filter((p) => p.id !== plan?.keeper_id)} keeper={name(plan?.keeper_id)} second={plan?.second_id ?? null} swap={swap || "16:00"} busy={busy} error={error?.message} back={back} save={(second_id, swap_at) => void put({ second_id, swap_at }, "The day is shared")} />;
  return (
    <div className="space-y-6">
      {turns.length > 0 && <DayLine day={day} people={people} turns={turns} hours={hours} now={now} />}
      {!plan?.is_closed && (day >= today || plan?.keeper_id) && (
        <div>
          <p className="mb-2 font-semibold">Whose turn?</p>
          <div className="grid grid-cols-2 gap-2">
            {people.map((p) => { const on = plan?.keeper_id === p.id; return <button key={p.id} type="button" disabled={busy} aria-pressed={on} onClick={() => void put({ keeper_id: on ? "" : p.id, second_id: "", swap_at: "" }, on ? "Nobody planned" : `${first(p.name)}'s turn`)} className={chip(on)}>{first(p.name)}{on && <Check className="size-4 text-rani" aria-hidden="true" />}</button>; })}
          </div>
          {plan?.keeper_id && people.length > 1 && (plan.second_id
            ? <p className="mt-2 flex items-center justify-between gap-2 rounded-md bg-mist py-1 pl-4 pr-1"><span><strong>{name(plan.second_id)}</strong> takes over at {spoken(swap)}</span><span className="flex shrink-0"><button type="button" onClick={() => setEdit({ kind: "share" })} className={button("link", "px-2")}>Change</button><button type="button" disabled={busy} onClick={() => void put({ second_id: "", swap_at: "" }, "Whole day for one person")} className={button("link", "px-2")}>Remove</button></span></p>
            : <button type="button" onClick={() => setEdit({ kind: "share" })} className={button("link", "mt-1")}><Plus className="size-4" aria-hidden="true" />Someone takes over later</button>)}
        </div>
      )}
      {!plan?.is_closed && <div className="flex items-center justify-between gap-3 rounded-md bg-mist py-2 pl-4 pr-2"><span><strong className="block">Open {spoken(hours.opens)} to {spoken(hours.closes)}</strong><span className="text-sm text-soft">{special ? "Only this day" : "The usual hours"}</span></span><span className="flex shrink-0 items-center">{special && <button type="button" disabled={busy} onClick={() => void put({ opens_at: "", closes_at: "" }, "Back to the usual hours")} className={button("link", "px-2")}>Use usual</button>}<button type="button" onClick={() => setEdit({ kind: "hours" })} className={button("quiet")}>Change</button></span></div>}
      {day <= today && (
        <div>
          <p className="mb-2 font-semibold">At the counter{worked(turns, today, now) >= 1 && `, ${lasting(worked(turns, today, now))}`}</p>
          {turns.length ? <ul className="divide-y divide-line border-y border-line">{turns.map((t) => { const loose = !t.to && day < today; return (
            <li key={t.id} className="py-1.5">
              <div className="flex min-h-11 items-center justify-between gap-3"><span><strong>{name(t.who)}</strong> <span className={loose ? "font-semibold text-warn" : "text-soft"}>{spokenAt(t.from)} to {t.to ? spokenAt(t.to) : loose ? "never ended" : "now"}</span></span>{(t.to || loose) && <button type="button" aria-label={`Correct ${name(t.who)}'s hours`} onClick={() => setEdit({ kind: "shift", turn: t })} className="press flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-mist"><Pencil className="size-4" aria-hidden="true" /></button>}</div>
              <div className="flex flex-wrap items-center gap-x-1">
                {t.breaks.map((b) => <button key={b.id} type="button" disabled={!b.to} onClick={() => setEdit({ kind: "break", turn: t, pause: b })} className="press mr-1 flex min-h-11 items-center"><span className="rounded-sm bg-warn-tint px-2 py-1 text-sm font-semibold text-warn">{breakNames[b.kind]} {spokenAt(b.from)}, {b.to ? lasting(restOf([b], now)) : "now"}</span></button>)}
                {!loose && <button type="button" onClick={() => setEdit({ kind: "break", turn: t, pause: null })} className="press flex min-h-11 items-center gap-1 text-sm font-semibold text-rani"><Plus className="size-4" aria-hidden="true" />Break</button>}
              </div>
            </li>
          ); })}</ul> : <p className="text-soft">Nobody was marked at the counter.</p>}
          <button type="button" onClick={() => setEdit({ kind: "shift", turn: null })} className={button("link", "mt-1")}><Plus className="size-4" aria-hidden="true" />Add hours someone forgot</button>
        </div>
      )}
      {plan?.is_closed ? (
        <div className="flex items-center justify-between gap-3 rounded-md bg-mist px-4 py-3"><span><strong>Shop closed.</strong> {plan.reason}</span><button type="button" disabled={busy} onClick={() => void put({}, "Marked as open")} className={button("quiet")}>Open it</button></div>
      ) : !closing ? <button type="button" onClick={() => setClosing(true)} className={button("quiet", "w-full")}>The shop {day < today ? "was" : "is"} closed all day</button> : (
        <div className="unfold rounded-md bg-mist p-4">
          {day >= today && <div className="mb-3"><Label htmlFor="until">Closed until</Label><input id="until" type="date" min={day} value={until} onChange={(e) => setUntil(e.target.value || day)} className="control" /></div>}
          <p className="mb-2 font-semibold">Why?</p>
          <div className="grid grid-cols-2 gap-2">{["Weekly off", "Festival", "Nobody free", "No flowers", "Rain", "Other"].map((r) => <button key={r} type="button" disabled={busy} onClick={() => void save({ from: day, to: until, is_closed: true, reason: r === "Other" ? "" : r }, { success: "Marked as closed" }).then((ok) => ok && close())} className={button("quiet")}>{r}</button>)}</div>
        </div>
      )}
      <FieldError>{error?.message}</FieldError>
    </div>
  );
}

function Foot({ error, busy, label, back, remove }: { error?: string; busy: boolean; label: string; back: () => void; remove?: () => void }) {
  return (
    <div className="sheet-foot mt-5">
      <FieldError>{error}</FieldError>
      <div className="flex gap-2 *:flex-1"><button type="button" onClick={back} className={button("quiet", "min-h-14")}>Back</button><button disabled={busy} className={button("primary", "min-h-14")}>{busy ? "Saving" : label}</button></div>
      {remove && <Remove busy={busy} go={remove} />}
    </div>
  );
}
function Remove({ busy, go }: { busy: boolean; go: () => void }) {
  const [sure, setSure] = useState(false);
  return <button type="button" disabled={busy} onClick={() => (sure ? go() : setSure(true))} className={clsx("press mt-2 min-h-11 w-full font-semibold", sure ? "text-bad" : "text-soft")}>{sure ? "Tap again to delete it" : "Delete this"}</button>;
}

export function HoursForm({ hours, busy, error, back, save }: { hours: Hours; busy: boolean; error?: string; back: () => void; save: (h: Hours) => void }) {
  const [opens, setOpens] = useState(hours.opens), [closes, setCloses] = useState(hours.closes);
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save({ opens, closes }); }}>
      <TimeDial hands={[{ label: "Opens", value: opens, onChange: setOpens }, { label: "Closes", value: closes, onChange: setCloses }]} />
      <Foot error={error} busy={busy} label="Save hours" back={back} />
    </form>
  );
}

function ShareForm({ people, keeper, second, swap, busy, error, back, save }: { people: Person[]; keeper: string; second: string | null; swap: string; busy: boolean; error?: string; back: () => void; save: (second: string, at: string) => void }) {
  const [who, setWho] = useState(second ?? (people.length === 1 ? people[0].id : (people.find((p) => p.role === "partner")?.id ?? ""))), [at, setAt] = useState(swap);
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save(who, at); }}>
      <p className="mb-2 font-semibold">Who takes over from {keeper}?</p>
      <div className="mb-5 grid grid-cols-2 gap-2">{people.map((p) => <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => setWho(p.id)} className={chip(who === p.id)}>{first(p.name)}</button>)}</div>
      <TimeDial hands={[{ label: "Takes over", value: at, onChange: setAt }]} />
      <Foot error={error} busy={busy} label="Share the day" back={back} />
    </form>
  );
}

function BreakForm({ turn, pause, who, close }: { turn: Turn; pause: Pause | null; who: string; close: () => void }) {
  const [kind, setKind] = useState<BreakKind>(pause?.kind ?? "lunch"), [from, setFrom] = useState(pause ? hhmm(pause.from) : "14:00"), [to, setTo] = useState(pause?.to ? hhmm(pause.to) : "14:30");
  const { save, busy, error } = useSave("fix_break"), id = { id: pause?.id ?? "", shift_id: turn.id };
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void save({ ...id, kind, from, to }, { success: "Break saved" }).then((ok) => ok && close()); }}>
      <p className="mb-2 font-semibold">{who}&apos;s break</p>
      <div className="mb-5 grid grid-cols-4 gap-2">{(Object.keys(breakNames) as BreakKind[]).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={clsx("press min-h-12 rounded-md border font-semibold", kind === k ? "border-rani bg-rani-tint" : "border-line")}>{breakNames[k]}</button>)}</div>
      <TimeDial hands={[{ label: "Started", value: from, onChange: setFrom }, { label: "Ended", value: to, onChange: setTo }]} />
      <Foot error={error?.message} busy={busy} label="Save break" back={close} remove={pause ? () => void save({ ...id, remove: true }, { success: "Break deleted" }).then((ok) => ok && close()) : undefined} />
    </form>
  );
}

function ShiftForm({ day, people, turn, hours, close }: { day: string; people: Person[]; turn: Turn | null; hours: Hours; close: () => void }) {
  const [who, setWho] = useState(turn?.who ?? ""), [from, setFrom] = useState(turn ? hhmm(turn.from) : hours.opens), [to, setTo] = useState(turn?.to ? hhmm(turn.to) : hours.closes);
  const { save, busy, error, setError } = useSave("fix_shift");
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (!who) return setError({ ok: false, message: "Choose who it was" }); void save({ id: turn?.id ?? "", member_id: who, day, from, to }, { success: "Hours saved" }).then((ok) => ok && close()); }}>
      {turn ? <p className="mb-3 font-semibold">{people.find((p) => p.id === who)?.name}</p> : <div className="mb-5 grid grid-cols-2 gap-2">{people.map((p) => <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => setWho(p.id)} className={chip(who === p.id)}>{first(p.name)}</button>)}</div>}
      <TimeDial hands={[{ label: "Came", value: from, onChange: setFrom }, { label: "Left", value: to, onChange: setTo }]} />
      <Foot error={error?.message} busy={busy} label="Save hours" back={close} remove={turn ? () => void save({ id: turn.id, day, from, to, remove: true }, { success: "Hours deleted" }).then((ok) => ok && close()) : undefined} />
    </form>
  );
}

function Planner({ from, end, people, plans, close }: { from: string; end: string; people: Person[]; plans: Map<string, Plan>; close: () => void }) {
  const router = useRouter();
  const pair = people.filter((p) => p.role !== "admin");
  const [starts, setStarts] = useState(pair[0]?.id ?? ""), [every, setEvery] = useState(1), [off, setOff] = useState(-1), [left, setLeft] = useState(0), [error, setError] = useState("");
  const partners = pair.filter((p) => p.role === "partner");
  async function go() {
    const order = [...partners].sort((a, b) => Number(b.id === starts) - Number(a.id === starts)), spans: { from: string; to: string; closed: boolean; keeper: string }[] = [];
    let turn = 0;
    for (let d = from; d <= end; d = addDays(d, 1)) {
      const shut = new Date(`${d}T00:00:00Z`).getUTCDay() === off;
      if (plans.get(d)?.is_closed) continue;
      const keeper = shut ? "" : order[Math.floor(turn / every) % order.length].id, last = spans.at(-1);
      if (!shut) turn++;
      if (last && last.closed === shut && last.keeper === keeper && addDays(last.to, 1) === d) last.to = d; else spans.push({ from: d, to: d, closed: shut, keeper });
    }
    setError(""); setLeft(spans.length);
    for (const [i, s] of spans.entries()) {
      const r = await run("set_shop_days", { request_id: crypto.randomUUID(), from: s.from, to: s.to, is_closed: s.closed, reason: s.closed ? "Weekly off" : "", keeper_id: s.keeper }).catch(() => ({ ok: false as const, message: "No connection" }));
      if (!r.ok) { setLeft(0); router.refresh(); return setError(`Planned up to ${weekday(s.from)}, then stopped. ${r.message}. Try again to finish.`); }
      setLeft(spans.length - i - 1);
    }
    toast.success("Turns planned"); router.refresh(); close();
  }
  return (
    <div className="space-y-5">
      <div><p className="mb-2 font-semibold">Who starts?</p><div className="grid grid-cols-2 gap-2">{partners.map((p) => <button key={p.id} type="button" aria-pressed={starts === p.id} onClick={() => setStarts(p.id)} className={clsx("press min-h-13 rounded-md border px-4 font-semibold", starts === p.id ? "border-rani bg-rani-tint" : "border-line")}>{first(p.name)}</button>)}</div></div>
      <div><p className="mb-2 font-semibold">Change over</p><div className="grid grid-cols-3 gap-2">{([[1, "Every day"], [2, "Every 2 days"], [7, "Every week"]] as const).map(([n, t]) => <button key={n} type="button" aria-pressed={every === n} onClick={() => setEvery(n)} className={clsx("press min-h-13 rounded-md border px-2 font-semibold", every === n ? "border-rani bg-rani-tint" : "border-line")}>{t}</button>)}</div></div>
      <div><Label htmlFor="off">Weekly day off</Label><select id="off" className="control" value={off} onChange={(e) => setOff(Number(e.target.value))}><option value={-1}>None</option>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d, i) => <option key={d} value={i}>{d}</option>)}</select></div>
      <FieldError>{error}</FieldError>
      <button type="button" disabled={left > 0} onClick={() => void go()} className={button("primary", "min-h-14 w-full")}>{left > 0 ? `Saving, ${left} to go` : `Plan to the end of ${monthName(end).split(" ")[0]}`}</button>
    </div>
  );
}
