"use client";

import clsx from "clsx";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FieldError, Label, Sheet, useSave } from "@/components/form";
import { button } from "@/components/ui";
import { run } from "@/lib/actions";
import { addDays, dayOf, money, monthEnd, monthName, weekday } from "@/lib/format";
import type { Person } from "@/lib/types";

export type Shift = { id: string; member_id: string; started_at: string; ended_at: string | null };
export type Plan = { day: string; is_closed: boolean; reason: string | null; keeper_id: string | null };
const first = (n = "") => n.split(" ")[0];
const hhmm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const hours = (s: Shift[]) => s.reduce((a, x) => a + (x.ended_at ? (Date.parse(x.ended_at) - Date.parse(x.started_at)) / 3_600_000 : 0), 0);
// a colour per person, always with their name beside it
const inks = ["bg-rani text-white", "bg-[#2f4b8f] text-white", "bg-[#8a5a00] text-white", "bg-ink text-white"];

/** A month at a glance: whose turn, who really kept the shop, what came in, and the days it stayed shut. */
export function ShopCalendar({ month, today, opened, people, plans, shifts, takings }: { month: string; today: string; opened: string; people: Person[]; plans: Plan[]; shifts: Shift[]; takings: Record<string, number> }) {
  const [open, setOpen] = useState<string | null>(null), [planning, setPlanning] = useState(false);
  const end = monthEnd(month), lead = (new Date(`${month}T00:00:00Z`).getUTCDay() + 6) % 7;
  const days = Array.from({ length: Number(end.slice(8)) }, (_, i) => addDays(month, i));
  const plan = new Map(plans.map((p) => [p.day, p])), who = new Map(people.map((p, i) => [p.id, { ...p, ink: inks[i % inks.length] }]));
  const on = (d: string) => shifts.filter((s) => dayOf(s.started_at) === d);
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
          const p = plan.get(d), list = on(d), real = [...new Set(list.map((s) => s.member_id))], names = real.length ? real : p?.keeper_id ? [p.keeper_id] : [], took = takings[d] ?? 0, before = d < opened, loose = list.some((s) => !s.ended_at && d < today);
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
      <Sheet open={open !== null} onOpenChange={(o) => !o && setOpen(null)} title={open ? weekday(open) : ""} description={open && takings[open] ? <Link href={`/sales?from=${open}&to=${open}`} className="font-semibold text-rani underline underline-offset-4">{money(takings[open])} sold</Link> : undefined}>
        {open && <DayBody key={open} day={open} today={today} people={people} plan={plan.get(open)} shifts={on(open)} close={() => setOpen(null)} />}
      </Sheet>
      <Sheet open={planning} onOpenChange={setPlanning} title="Plan turns" description="Days you already marked as closed stay closed. You can change any single day later."><Planner key={String(planning)} from={month > today ? month : today} end={end} people={people} plans={plan} close={() => setPlanning(false)} /></Sheet>
    </>
  );
}

function DayBody({ day, today, people, plan, shifts, close }: { day: string; today: string; people: Person[]; plan?: Plan; shifts: Shift[]; close: () => void }) {
  const { save, busy, error } = useSave("set_shop_days");
  const [closing, setClosing] = useState(false), [until, setUntil] = useState(day), [edit, setEdit] = useState<Shift | "new" | null>(null);
  const put = (v: Record<string, unknown>, said: string) => save({ from: day, to: "", is_closed: false, ...v }, { success: said }).then((ok) => ok && close());
  if (edit) return <ShiftForm day={day} people={people} shift={edit === "new" ? null : edit} close={() => setEdit(null)} />;
  return (
    <div className="space-y-6">
      {day >= today || plan ? (
        <div>
          <p className="mb-2 font-semibold">Whose turn?</p>
          <div className="grid grid-cols-2 gap-2">
            {people.map((p) => <button key={p.id} type="button" disabled={busy} aria-pressed={plan?.keeper_id === p.id} onClick={() => void put({ keeper_id: plan?.keeper_id === p.id ? "" : p.id }, `${first(p.name)}'s turn`)} className={clsx("press flex min-h-13 items-center justify-between rounded-md border px-4 font-semibold", plan?.keeper_id === p.id ? "border-rani bg-rani-tint" : "border-line")}>{first(p.name)}{plan?.keeper_id === p.id && <Check className="size-4 text-rani" aria-hidden="true" />}</button>)}
          </div>
        </div>
      ) : null}
      {plan?.is_closed ? (
        <div className="flex items-center justify-between gap-3 rounded-md bg-mist px-4 py-3"><span><strong>Shop closed.</strong> {plan.reason}</span><button type="button" disabled={busy} onClick={() => void put({}, "Marked as open")} className={button("quiet")}>Open it</button></div>
      ) : !closing ? <button type="button" onClick={() => setClosing(true)} className={button("quiet", "w-full")}>The shop {day < today ? "was" : "is"} closed</button> : (
        <div className="rounded-md bg-mist p-4">
          {day >= today && <div className="mb-3"><Label htmlFor="until">Closed until</Label><input id="until" type="date" min={day} value={until} onChange={(e) => setUntil(e.target.value || day)} className="control" /></div>}
          <p className="mb-2 font-semibold">Why?</p>
          <div className="grid grid-cols-2 gap-2">{["Weekly off", "Festival", "Nobody free", "No flowers", "Rain", "Other"].map((r) => <button key={r} type="button" disabled={busy} onClick={() => void put({ to: until, is_closed: true, reason: r === "Other" ? "" : r }, "Marked as closed")} className={button("quiet")}>{r}</button>)}</div>
        </div>
      )}
      <FieldError>{error?.message}</FieldError>
      {day <= today && (
        <div>
          <p className="mb-2 font-semibold">At the counter{hours(shifts) > 0 && `, ${hours(shifts).toFixed(1).replace(/\.0$/, "")} hours`}</p>
          {shifts.length ? <ul className="divide-y divide-line border-y border-line">{shifts.map((s) => { const loose = !s.ended_at && day < today; return (
            <li key={s.id} className="flex min-h-13 items-center justify-between gap-3"><span><strong>{first(people.find((p) => p.id === s.member_id)?.name)}</strong> <span className={loose ? "text-warn" : "text-soft"}>{hhmm(s.started_at)} to {s.ended_at ? hhmm(s.ended_at) : loose ? "never ended" : "now"}</span></span>{(s.ended_at || loose) && <button type="button" aria-label="Correct these hours" onClick={() => setEdit(s)} className="press flex size-11 items-center justify-center rounded-md hover:bg-mist"><Pencil className="size-4" /></button>}</li>
          ); })}</ul> : <p className="text-soft">Nobody checked in.</p>}
          <button type="button" onClick={() => setEdit("new")} className={button("link", "mt-2")}><Plus className="size-4" aria-hidden="true" />Add hours someone forgot</button>
        </div>
      )}
    </div>
  );
}

function ShiftForm({ day, people, shift, close }: { day: string; people: Person[]; shift: Shift | null; close: () => void }) {
  const [who, setWho] = useState(shift?.member_id ?? ""), [from, setFrom] = useState(shift ? hhmm(shift.started_at) : "10:00"), [to, setTo] = useState(shift?.ended_at ? hhmm(shift.ended_at) : "20:00");
  const { save, busy, error, setError } = useSave("fix_shift");
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); if (!who) return setError({ ok: false, message: "Choose who it was" }); void save({ id: shift?.id ?? "", member_id: who, day, from, to }, { success: "Hours saved" }).then((ok) => ok && close()); }}>
      {shift ? <p className="font-semibold">{people.find((p) => p.id === who)?.name}</p> : <div className="flex flex-wrap gap-2">{people.map((p) => <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => setWho(p.id)} className={clsx("press min-h-11 rounded-md border px-4 font-semibold", who === p.id ? "border-rani bg-rani-tint" : "border-line")}>{first(p.name)}</button>)}</div>}
      <div className="mt-4 grid grid-cols-2 gap-3"><div><Label htmlFor="s-from">From</Label><input id="s-from" type="time" className="control" value={from} onChange={(e) => setFrom(e.target.value)} /></div><div><Label htmlFor="s-to">To</Label><input id="s-to" type="time" className="control" value={to} onChange={(e) => setTo(e.target.value)} /></div></div>
      <FieldError>{error?.message}</FieldError>
      <div className="mt-5 flex gap-2 *:flex-1"><button type="button" onClick={close} className={button("quiet")}>Back</button><button disabled={busy} className={button("primary")}>{busy ? "Saving" : "Save hours"}</button></div>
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
