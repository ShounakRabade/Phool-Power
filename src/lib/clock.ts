import type { Counter, Hours, Pause, Turn } from "@/lib/types";

// Times of day as minutes since midnight in shop time, and as "09:05" when they travel to the database.
const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
export const hhmm = (at: string | number | Date) => parts.format(new Date(at));
export const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (m: number) => { const v = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`; };
/** "09:05" as "9:05 am", and "09:00" as "9 am". */
export const spoken = (t: string) => { const m = mins(t), h = Math.floor(m / 60), r = m % 60; return `${h % 12 || 12}${r ? `:${String(r).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`; };
export const spokenAt = (iso: string | number) => spoken(hhmm(iso));
/** 200 as "3 h 20 min". */
export const lasting = (m: number) => { const v = Math.max(0, Math.round(m)), h = Math.floor(v / 60), r = v % 60; return h ? `${h} h${r ? ` ${r} min` : ""}` : `${r} min`; };

export const breakNames = { tea: "Tea", lunch: "Lunch", dinner: "Dinner", other: "Out" } as const;
export const onBreak = { tea: "Having tea", lunch: "At lunch", dinner: "At dinner", other: "Out for a bit" } as const;
export const backFrom = { tea: "Back from tea", lunch: "Back from lunch", dinner: "Back from dinner", other: "Back at the shop" } as const;

const gone = (from: string, to: string | null, now: number) => (Math.max(Date.parse(from), to ? Date.parse(to) : now) - Date.parse(from)) / 60_000;
export const restOf = (b: Pause[], now: number) => b.reduce((s, x) => s + gone(x.from, x.to, now), 0);
export const workOf = (t: Turn, now: number) => gone(t.from, t.to, now) - restOf(t.breaks, now);
export const pausing = (t: Turn) => t.breaks.find((b) => !b.to);

export type DayState = {
  /** before anyone came, somebody there, everybody on a break, or everybody gone */ state: "before" | "open" | "paused" | "after";
  opened: string | null; closed: string | null;
};
export function dayState(turns: Turn[]): DayState {
  if (!turns.length) return { state: "before", opened: null, closed: null };
  const live = turns.filter((t) => !t.to), opened = turns.reduce((a, t) => (t.from < a ? t.from : a), turns[0].from);
  if (live.length) return { state: live.every(pausing) ? "paused" : "open", opened, closed: null };
  return { state: "after", opened, closed: turns.reduce((a, t) => (t.to! > a ? t.to! : a), turns[0].to!) };
}
/** The stretch of day the arc shows: the usual hours, widened when someone came early or stayed late. */
export function reach(h: Hours, turns: Turn[], now: number, today: string): [number, number] {
  const start = Date.parse(`${today}T${h.opens}:00+05:30`), end = Date.parse(`${today}T${h.closes}:00+05:30`), live = turns.some((t) => !t.to);
  return [Math.min(start, ...turns.map((t) => Date.parse(t.from))), Math.max(end, ...turns.map((t) => Date.parse(t.to ?? t.from)), live ? now : 0)];
}
/** Whose turn it is by the plan, at this moment. */
export const planned = (t: Pick<Counter, "keeper" | "second" | "swap_at">, now: number) => (t.second && t.swap_at && mins(hhmm(now)) >= mins(t.swap_at) ? t.second : t.keeper);
