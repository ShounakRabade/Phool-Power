"use client";

import clsx from "clsx";
import { Minus, Plus } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Bloom, Head } from "@/components/flora";
import { lasting, mins, spoken, toTime } from "@/lib/clock";

const C = 150, R = 112, DAY = 1440;
const at = (m: number, r = R) => { const a = (m / DAY) * Math.PI * 2; return [C - r * Math.sin(a), C + r * Math.cos(a)] as const; }; // midnight at the bottom, noon at the top: the way the sun goes round
const sweep = (a: number, b: number, r = R) => { const [x1, y1] = at(a, r), [x2, y2] = at(b, r), long = (b - a + DAY) % DAY; return `M${x1} ${y1}A${r} ${r} 0 ${long > DAY / 2 ? 1 : 0} 1 ${x2} ${y2}`; };
const flowers = [{ look: "marigold", tint: "orange" }, { look: "rose", tint: "rani" }] as const;

export type Hand = { label: string; value: string; onChange: (t: string) => void };
/**
 * A day drawn as a ring. Drag a flower round it, nudge it with the buttons, or tap the time to type it.
 * One flower sets a moment; two set a stretch, such as opening hours, a shift or a lunch break.
 */
export function TimeDial({ hands, max, step = 5 }: { hands: [Hand] | [Hand, Hand]; /** nothing later than this, as "16:40" */ max?: string; step?: number }) {
  const [held, setHeld] = useState(0), [moving, setMoving] = useState(false), svg = useRef<SVGSVGElement>(null), id = useId();
  const cap = max ? mins(max) : DAY - 1, now = hands[Math.min(held, hands.length - 1)];
  const put = (h: Hand, m: number) => { const v = toTime(Math.max(0, Math.min(cap, m))); if (v !== h.value) { h.onChange(v); try { navigator.vibrate?.(4); } catch { /* not every phone can */ } } };
  const read = (e: React.PointerEvent) => { const b = svg.current!.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return { m: (((Math.atan2(-x, y) / (Math.PI * 2)) * DAY) + DAY) % DAY, far: Math.hypot(x, y) / (b.width / 300) }; };
  const apart = (a: number, b: number) => Math.min(Math.abs(a - b), DAY - Math.abs(a - b));
  const follow = (h: Hand, m: number) => { const was = mins(h.value); let v = Math.round(m / step) * step; if (v - was > DAY / 2) v = 0; else if (was - v > DAY / 2) v = DAY - step; put(h, v); }; // dragged past midnight it waits there instead of jumping to the other end of the day
  const [a, b] = [mins(hands[0].value), hands[1] ? mins(hands[1].value) : 0];
  return (
    <div className="select-none">
      {hands.length === 2 && (
        <div className="mb-2 grid grid-cols-2 gap-2" role="group" aria-label="Which time to set">
          {hands.map((h, i) => <button key={h.label} type="button" aria-pressed={held === i} onClick={() => setHeld(i)} className={clsx("press flex min-h-14 items-center gap-2.5 rounded-md border px-3 text-left", held === i ? "border-rani bg-rani-tint" : "border-line")}><Head {...flowers[i]} className="size-8 shrink-0" /><span><span className="block text-sm text-soft">{h.label}</span><strong className="display-num block text-xl">{spoken(h.value)}</strong></span></button>)}
        </div>
      )}
      <div className="relative mx-auto aspect-square w-full max-w-[19rem]">
        <svg ref={svg} viewBox="0 0 300 300" className="size-full touch-none" aria-hidden="true"
          onPointerDown={(e) => { const p = read(e); if (p.far < 70) return; e.currentTarget.setPointerCapture(e.pointerId); setMoving(true); const i = hands.length === 2 && apart(p.m, mins(hands[1 - held as 0 | 1]!.value)) + 25 < apart(p.m, mins(now.value)) && apart(p.m, mins(hands[1 - held as 0 | 1]!.value)) < 75 ? 1 - held : held; setHeld(i); if (apart(p.m, mins(hands[i as 0 | 1]!.value)) > 75) put(hands[i as 0 | 1]!, Math.round(p.m / step) * step); }}
          onPointerMove={(e) => moving && follow(now, read(e).m)} onPointerUp={() => setMoving(false)} onPointerCancel={() => setMoving(false)}>
          <defs>
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfe0f0" /><stop offset=".42" stopColor="#fbe3c4" /><stop offset=".62" stopColor="#f0a7a0" /><stop offset=".8" stopColor="#5c2c41" /><stop offset="1" stopColor="#2e131f" /></linearGradient>
          </defs>
          <circle cx={C} cy={C} r={R} fill="none" stroke={`url(#${id}s)`} strokeWidth="38" />
          {Array.from({ length: 24 }, (_, h) => { const [x1, y1] = at(h * 60, h % 6 ? 139 : 137), [x2, y2] = at(h * 60, h % 6 ? 143 : 147); return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--color-field)" strokeWidth={h % 6 ? 1 : 2} strokeLinecap="round" />; })}
          {hands.length === 2 && a !== b && <path d={sweep(a, b)} fill="none" stroke="var(--color-rani)" strokeOpacity="0.9" strokeWidth="13" strokeLinecap="round" />}
          {max && cap < DAY - 10 && <path d={sweep(cap, DAY - 0.5)} fill="none" stroke="var(--color-surface)" strokeOpacity="0.72" strokeWidth="39" />}
          {([["6 am", 360, 76, 0], ["Noon", 720, 76, 4], ["6 pm", 1080, 76, 0], ["12 am", 0, 76, 0]] as const).map(([t, m, r, dy]) => { const [x, y] = at(m, r); return <text key={t} x={x} y={y + dy} textAnchor="middle" dominantBaseline="middle" className="fill-soft text-[12px]">{t}</text>; })}
          {hands.map((h, i) => { const [x, y] = at(mins(h.value)); return <g key={h.label} style={{ transform: `translate(${x}px, ${y}px)` }} className={clsx(!moving && "dial-hand")}><circle r="25" fill="#fff" stroke={held === i ? "var(--color-rani)" : "var(--color-line)"} strokeWidth={held === i ? 3 : 1.5} /><g transform={`scale(${held === i ? 0.43 : 0.36})`}><Bloom {...flowers[i]} /></g></g>; })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <label className="pointer-events-auto relative flex h-16 w-28 cursor-pointer flex-col items-center justify-center rounded-lg focus-within:outline-2 focus-within:outline-rani">
            <span className="text-xs text-soft" aria-hidden="true">{hands.length === 2 ? now.label : "Tap to type"}</span>
            <span className="display-num mt-1 text-[1.75rem]" aria-hidden="true">{spoken(now.value)}</span>
            <input type="time" aria-label={now.label} value={now.value} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* the phone opens it by itself */ } }} onChange={(e) => e.target.value && put(now, mins(e.target.value))} className="absolute inset-0 size-full cursor-pointer opacity-0" />
          </label>
        </div>
      </div>
      <div className="mt-1 flex items-center justify-center gap-3">
        <button type="button" aria-label="5 minutes earlier" onClick={() => put(now, mins(now.value) - 5)} className="press flex h-11 items-center gap-1 rounded-full border border-line px-4 font-semibold"><Minus className="size-4" aria-hidden="true" />5 min</button>
        <button type="button" aria-label="5 minutes later" onClick={() => put(now, mins(now.value) + 5)} className="press flex h-11 items-center gap-1 rounded-full border border-line px-4 font-semibold"><Plus className="size-4" aria-hidden="true" />5 min</button>
      </div>
      {hands.length === 2 && <p className="mt-2 text-center text-soft" aria-live="polite">{lasting((b - a + DAY) % DAY)}</p>}
    </div>
  );
}
