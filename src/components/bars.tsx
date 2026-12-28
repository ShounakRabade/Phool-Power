"use client";

import { scaleBand, scaleLinear } from "d3-scale";
import { useEffect, useRef, useState } from "react";
import { money, shortDate } from "@/lib/format";

/** Revenue per day. One series, one hue, value on hover or focus; the same numbers are in the daily sales report. */
export function DailyBars({ data }: { data: { date: string; revenue: number }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    if (box.current) o.observe(box.current);
    return () => o.disconnect();
  }, []);
  const height = 200, bottom = 24, left = 52;
  const low = Math.min(0, ...data.map((d) => d.revenue));
  const x = scaleBand<number>().domain(data.map((_, i) => i)).range([left, width]).paddingInner(0.25).paddingOuter(0.1);
  const y = scaleLinear().domain([low, Math.max(1, ...data.map((d) => d.revenue))]).nice(3).range([height - bottom, 8]);
  const bar = Math.min(x.bandwidth(), 28);
  const every = Math.max(1, Math.ceil(data.length / Math.floor((width - left) / 64)));
  const total = data.reduce((s, d) => s + d.revenue, 0);
  const active = at === null ? null : data[at];
  return (
    <div ref={box} className="relative min-w-0">
      <svg className="block overflow-visible" width={width} height={height} role="img" aria-label={`Revenue per day from ${shortDate(data[0]?.date)} to ${shortDate(data.at(-1)?.date)}, ${money(total)} in total`} onPointerLeave={() => setAt(null)}>
        {y.ticks(3).map((t) => (
          <g key={t}>
            <line x1={left} x2={width} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
            <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="12" fill="var(--color-soft)">{t >= 1000 ? `₹${t / 1000}k` : `₹${t}`}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = x(i)! + x.bandwidth() / 2;
          const h = Math.abs(y(d.revenue) - y(0));
          return (
            <g key={d.date} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}>
              <rect x={x(i)! - (x.step() - x.bandwidth()) / 2} y={0} width={x.step()} height={height - bottom} fill="transparent" />
              {h > 0 && <path d={`M${cx - bar / 2} ${y(0)}V${y(0) - h + Math.min(4, h)}q0 ${-Math.min(4, h)} ${Math.min(4, bar / 2)} ${-Math.min(4, h)}h${bar - 2 * Math.min(4, bar / 2)}q${Math.min(4, bar / 2)} 0 ${Math.min(4, bar / 2)} ${Math.min(4, h)}V${y(0)}Z`} transform={d.revenue < 0 ? `rotate(180 ${cx} ${y(0)})` : undefined} fill={i === at ? "var(--color-rani-deep)" : "var(--color-rani)"} />}
              {i % every === 0 && <text x={Math.min(cx, width - 18)} y={height - 6} textAnchor="middle" fontSize="12" fill="var(--color-soft)">{shortDate(d.date)}</text>}
            </g>
          );
        })}
      </svg>
      {active && (
        <div className="pointer-events-none absolute top-0 whitespace-nowrap rounded-md bg-ink px-3 py-1.5 text-sm text-white" style={{ left: Math.min(Math.max(x(at!)! + x.bandwidth() / 2, 60), width - 60), transform: "translateX(-50%)" }}>
          <span className="font-bold">{money(active.revenue)}</span> on {shortDate(active.date)}
        </div>
      )}
    </div>
  );
}
