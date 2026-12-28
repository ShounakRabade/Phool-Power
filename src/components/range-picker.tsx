"use client";

import clsx from "clsx";
import { CalendarRange, Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Label, Sheet } from "@/components/form";
import { button } from "@/components/ui";
import { shortDate, today } from "@/lib/format";
import { presets, type Range } from "@/lib/range";

/** One button that says which dates you are looking at. Every choice has its own address, so it can be shared or gone back to. */
export function RangePicker({ range, opened, path, keep = {} }: { range: Range; opened: string; path: string; keep?: Record<string, string> }) {
  const router = useRouter(), [open, setOpen] = useState(false);
  const all = presets(opened), now = all.find((p) => p.from === range.from && p.to === range.to);
  const to = (r: Range) => `${path}?${new URLSearchParams({ ...keep, from: r.from, to: r.to })}`;
  const span = (r: Range) => { const from = r.from < opened ? opened : r.from; return from === r.to ? shortDate(from) : `${shortDate(from)} to ${shortDate(r.to)}`; };
  return (
    <div className="no-print mb-6">
      <button type="button" onClick={() => setOpen(true)} className="press panel flex min-h-13 w-full max-w-md items-center gap-3 px-4 text-left hover:border-field">
        <CalendarRange className="size-5 shrink-0 text-rani" strokeWidth={1.75} aria-hidden="true" />
        <span className="min-w-0 flex-1"><strong className="font-semibold">{now?.label ?? "Other dates"}</strong><span className="ml-2 text-soft">{span(range)}</span></span>
        <ChevronDown className="size-4 shrink-0 text-field" aria-hidden="true" />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title="Which dates?">
        <ul className="panel divide-y divide-line px-1.5">
          {all.map((p) => <li key={p.label}><Link scroll={false} href={to(p)} onClick={() => setOpen(false)} aria-current={p === now ? "true" : undefined} className="flex min-h-13 items-center gap-3 rounded-sm px-2.5 hover:bg-mist/60"><span className="flex-1 font-semibold">{p.label}</span><span className="text-sm text-soft">{span(p)}</span><Check className={clsx("size-5 text-rani", p !== now && "invisible")} aria-hidden="true" /></Link></li>)}
        </ul>
        <form key={`${range.from}${range.to}`} className="mt-5" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), a = String(f.get("from")), b = String(f.get("to")); if (!a || !b) return; setOpen(false); router.push(to(a <= b ? { from: a, to: b } : { from: b, to: a }), { scroll: false }); }}>
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0"><Label htmlFor="r-from">From</Label><input id="r-from" type="date" name="from" min={opened} max={today()} defaultValue={range.from < opened ? opened : range.from} className="control px-2.5" /></div>
            <div className="min-w-0"><Label htmlFor="r-to">To</Label><input id="r-to" type="date" name="to" min={opened} max={today()} defaultValue={range.to > today() ? today() : range.to} className="control px-2.5" /></div>
          </div>
          <button className={button("quiet", "mt-3 min-h-12 w-full")}>Show these dates</button>
        </form>
      </Sheet>
    </div>
  );
}
