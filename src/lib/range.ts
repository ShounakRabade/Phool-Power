import { addDays, longDate, monthEnd, monthStart, today } from "@/lib/format";

export type Range = { from: string; to: string };
const valid = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) ? d : undefined);

/** Reads ?from=&to= safely; falls back to this month so far. */
export function readRange(q: { from?: string; to?: string }, fallback?: Range): Range {
  const t = today();
  const base = fallback ?? { from: monthStart(t), to: t };
  let from = valid(q.from) ?? base.from, to = valid(q.to) ?? base.to;
  if (from > to) [from, to] = [to, from];
  return { from, to };
}
export function presets(opened: string): (Range & { label: string })[] {
  const t = today();
  const monday = addDays(t, -((new Date(`${t}T00:00:00Z`).getUTCDay() + 6) % 7));
  const last = addDays(monthStart(t), -1);
  return [
    { label: "Today", from: t, to: t },
    { label: "Yesterday", from: addDays(t, -1), to: addDays(t, -1) },
    { label: "This week", from: monday, to: t },
    { label: "This month", from: monthStart(t), to: t },
    { label: "Last month", from: monthStart(last), to: monthEnd(last) },
    { label: "Since opening", from: opened, to: t },
  ].filter((p) => p.to >= opened);
}
/** "4 Dec to 28 Dec 2026", noting when a calendar month only partly traded. */
export function describeRange(r: Range, opened: string): string {
  const start = r.from < opened ? opened : r.from;
  const text = start === r.to ? longDate(start) : `${longDate(start)} to ${longDate(r.to)}`;
  return r.from < opened && r.to >= opened ? `${text}. The shop opened on ${longDate(opened)}, so earlier days are not included.` : text;
}
