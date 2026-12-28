"use client";

import { Clock } from "lucide-react";
import { useState } from "react";
import { Sheet, useSave } from "@/components/form";
import { HoursForm } from "@/components/shop-calendar";
import { button } from "@/components/ui";
import { lasting, mins, spoken } from "@/lib/clock";

/** The hours the shop keeps on an ordinary day. A single day can differ, from Shop days. */
export function UsualHours({ opens, closes }: { opens: string; closes: string }) {
  const [open, setOpen] = useState(false), { save, busy, error } = useSave("save:business_settings");
  return (
    <div className="panel flex items-center gap-3 px-4 py-3">
      <Clock className="size-6 shrink-0 text-rani" strokeWidth={1.75} aria-hidden="true" />
      <p className="min-w-0 flex-1"><strong className="block text-lg leading-tight">{spoken(opens)} to {spoken(closes)}</strong><span className="text-sm text-soft">{lasting(mins(closes) - mins(opens))} a day. Change one day from Shop days</span></p>
      <button type="button" onClick={() => setOpen(true)} className={button("quiet")}>Change</button>
      <Sheet open={open} onOpenChange={setOpen} title="Usual opening hours" description="Drag a flower round the ring, or tap the time to type it. Midnight is at the bottom, noon at the top.">
        <HoursForm key={String(open)} hours={{ opens, closes }} busy={busy} error={error?.message} back={() => setOpen(false)} save={(h) => void save({ opens_at: h.opens, closes_at: h.closes }, { id: "settings", success: "Opening hours saved" }).then((ok) => ok && setOpen(false))} />
      </Sheet>
    </div>
  );
}
