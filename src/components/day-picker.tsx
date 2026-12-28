"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { addDays, weekday } from "@/lib/format";

const arrow = "press flex size-12 shrink-0 items-center justify-center rounded-md text-ink hover:bg-mist";
/** One control for moving between days: arrows for the next one, a tap on the date for any other. */
export function DayPicker({ date, min, max, path, keep = {} }: { date: string; min: string; max: string; path: string; keep?: Record<string, string> }) {
  const router = useRouter(), [busy, start] = useTransition();
  const to = (d: string) => `${path}?${new URLSearchParams({ ...keep, date: d })}`;
  return (
    <div className="no-print panel mb-6 flex max-w-md items-center p-1" aria-busy={busy}>
      {date > min ? <Link href={to(addDays(date, -1))} aria-label="Previous day" className={arrow}><ChevronLeft className="size-5" /></Link> : <span className="size-12 shrink-0" />}
      <label className="relative flex min-h-12 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-md text-center font-semibold hover:bg-mist">
        <span className={busy ? "opacity-50" : undefined}>{date === max ? `Today, ${weekday(date).split(", ").at(-1)}` : weekday(date)}</span>
        <input type="date" aria-label="Day" value={date} min={min} max={max} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* the phone opens it by itself */ } }} onChange={(e) => { const d = e.target.value; if (d && d >= min && d <= max) start(() => router.push(to(d))); }} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </label>
      {date < max ? <Link href={to(addDays(date, 1))} aria-label="Next day" className={arrow}><ChevronRight className="size-5" /></Link> : <span className="size-12 shrink-0" />}
    </div>
  );
}
