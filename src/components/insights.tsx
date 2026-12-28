"use client";

import clsx from "clsx";
import { useState, type CSSProperties } from "react";
import { money, qty } from "@/lib/format";

export type Share = { key: string; label: string; amount: number; color: string };

/** Where the money went, as one strip. Tap a part, or its line in the list, to read it. */
export function HundredStrip({ shares, base }: { shares: Share[]; base: number }) {
  const [at, setAt] = useState<string | null>(null);
  const width = shares.reduce((s, x) => s + x.amount, 0);
  const each = (n: number) => { const v = (n / base) * 100; return v > 0 && v < 1 ? "under ₹1" : `₹${Math.round(v)}`; };
  return (
    <div>
      <div className="flex h-16 gap-[2px] md:h-20" role="img" aria-label={shares.map((s) => `${s.label} ${each(s.amount)}`).join(", ")}>
        {shares.map((s, i) => <button key={s.key} type="button" tabIndex={-1} aria-hidden="true" onPointerEnter={() => setAt(s.key)} onPointerLeave={() => setAt(null)} onClick={() => setAt(s.key)} className="grow-x min-w-[3px] first:rounded-l-md last:rounded-r-md" style={{ flexGrow: s.amount / width, flexBasis: 0, background: s.color, opacity: at && at !== s.key ? 0.35 : 1, transitionProperty: "opacity", transitionDuration: "160ms", "--i": i * 2 } as CSSProperties} />)}
      </div>
      <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
        {shares.map((s) => (
          <li key={s.key} onPointerEnter={() => setAt(s.key)} onPointerLeave={() => setAt(null)} className={clsx("flex items-baseline gap-3 border-t border-wine-3 py-2.5 transition-opacity", at && at !== s.key && "opacity-50")}>
            <span className="size-3 shrink-0 self-center rounded-[3px]" style={{ background: s.color }} aria-hidden="true" />
            <span className="flex-1">{s.label}</span><span className="text-sm text-blush">{money(s.amount)}</span><span className="display-num w-16 text-right text-xl">{each(s.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hourName = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
const steps = ["#f7d3e0", "#ee9dbb", "#dd5f90", "#c2175c", "#7d0c39"]; // one hue, light to dark

/** Which hours are busy on which days, so the partners can plan turns. */
export function BusyHours({ cells }: { cells: { weekday: number; hour: number; sales: number; revenue: number }[] }) {
  const [at, setAt] = useState<string | null>(null);
  const top = Math.max(...cells.map((c) => c.sales)), from = Math.min(9, ...cells.map((c) => c.hour)), to = Math.max(21, ...cells.map((c) => c.hour));
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i), by = new Map(cells.map((c) => [`${c.weekday}-${c.hour}`, c]));
  const best = [...cells].sort((a, b) => b.sales - a.sales || b.revenue - a.revenue)[0], shown = at ? by.get(at) : undefined;
  const [wd, h] = at ? at.split("-").map(Number) : [best.weekday, best.hour];
  return (
    <div>
      <p className="mb-4 min-h-6" aria-live="polite">{at ? <><strong>{days[wd - 1]}, {hourName(h)} to {hourName(h + 1)}:</strong> {shown ? `${shown.sales} ${shown.sales === 1 ? "sale" : "sales"}, ${money(shown.revenue)}` : "no sales"}</> : <>Busiest so far: <strong>{days[best.weekday - 1]}, {hourName(best.hour)} to {hourName(best.hour + 1)}</strong></>}</p>
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: `2.25rem repeat(${hours.length}, minmax(0, 1fr))` }} role="img" aria-label={`Sales by weekday and hour. The busiest is ${days[best.weekday - 1]} from ${hourName(best.hour)}, with ${best.sales} sales.`} onPointerLeave={() => setAt(null)}>
        {days.map((d, n) => [
          <span key={d} className="flex items-center text-xs text-soft">{d}</span>,
          ...hours.map((x) => { const k = `${n + 1}-${x}`, c = by.get(k); return <span key={k} onPointerEnter={() => setAt(k)} onPointerDown={() => setAt(k)} className={clsx("h-7 rounded-[3px] md:h-9", at === k && "outline-2 outline-ink")} style={{ background: c ? steps[Math.min(4, Math.ceil((c.sales / top) * 5) - 1)] : "var(--color-mist)" }} />; }),
        ])}
        <span />{hours.map((x, i) => <span key={x} className="pt-1 text-center text-xs text-soft">{i % 3 === 0 ? hourName(x) : ""}</span>)}
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-xs text-soft"><span>Fewer</span>{steps.map((s) => <span key={s} className="h-3 w-6 rounded-[2px]" style={{ background: s }} aria-hidden="true" />)}<span>More, up to {qty(top)}</span></div>
    </div>
  );
}
