"use client";

import clsx from "clsx";
import { Check, Store } from "lucide-react";
import { useState } from "react";
import { Sheet, useSave } from "@/components/form";
import { clock } from "@/components/sale-sheet";
import { button } from "@/components/ui";
import type { Counter } from "@/lib/types";

const first = (n: string) => n.split(" ")[0];
/** Who is minding the shop. The partners take turns, so handing over is one tap. */
export function AtCounter({ till }: { till: Counter }) {
  const [open, setOpen] = useState(false);
  const here = till.here.flatMap((h) => { const p = till.people.find((x) => x.id === h.id); return p ? [{ ...p, since: h.since }] : []; });
  const works = till.people.some((p) => p.id === till.me); // the admin does not stand at the counter
  const turn = till.people.find((p) => p.id === till.keeper);
  const [chosen, setChosen] = useState<string[]>([]);
  const { save, busy, error } = useSave("set_counter");
  const start = () => { setChosen(here.map((h) => h.id)); setOpen(true); };
  const put = (ids: string[], said: string) => save({ member_ids: ids }, { success: said });
  const other = here.length === 1 ? till.people.find((p) => p.role === "partner" && p.id !== here[0].id) : undefined;
  return (
    <div className="panel flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
      <span className={clsx("flex size-11 shrink-0 items-center justify-center rounded-full", here.length ? "bg-good-tint text-good" : "bg-mist text-soft")}><Store className="size-5" strokeWidth={1.75} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-semibold">{here.length ? `${here.map((h) => first(h.name)).join(" and ")} ${here.length === 1 ? "is" : "are"} at the counter` : "Nobody is at the counter"}</p>
        <p className="text-sm text-soft">{here.length ? `Since ${clock(here[0].since)}` : turn ? `${first(turn.name)}'s turn today` : "Tap to open the shop"}</p>
        {error && !open && <p role="alert" className="text-sm font-semibold text-bad">{error.message}</p>}
      </div>
      <div className="flex gap-2">
        {here.length ? (
          <>{other && <button type="button" disabled={busy} onClick={() => void put([other.id], `${first(other.name)} has the counter`)} className={button("quiet")}>Hand to {first(other.name)}</button>}<button type="button" onClick={start} className={button("quiet")}>Change</button></>
        ) : (
          <>{works && <button type="button" disabled={busy} onClick={() => void put([till.me], "You have the counter")} className={button("dark")}>I am here</button>}<button type="button" onClick={start} className={button(works ? "quiet" : "dark")}>{works ? "Someone else" : "Choose who"}</button></>
        )}
      </div>
      <Sheet open={open} onOpenChange={setOpen} title="Who is at the counter?" description="Hours are kept from these taps.">
        <ul className="space-y-2">
          {till.people.map((p) => { const on = chosen.includes(p.id); return (
            <li key={p.id}><button type="button" aria-pressed={on} onClick={() => setChosen((c) => (on ? c.filter((x) => x !== p.id) : [...c, p.id]))} className={clsx("press flex min-h-14 w-full items-center justify-between rounded-md border px-4 text-left font-semibold", on ? "border-rani bg-rani-tint" : "border-line")}>{p.name}{on && <Check className="size-5 text-rani" aria-hidden="true" />}</button></li>
          ); })}
        </ul>
        {error && <p role="alert" className="mt-3 font-semibold text-bad">{error.message}</p>}
        <button type="button" disabled={busy} onClick={async () => { if (await put(chosen, chosen.length ? "Counter updated" : "Shop shut for now")) setOpen(false); }} className={button("primary", "mt-4 min-h-14 w-full")}>{chosen.length ? "Save" : "Everyone has left"}</button>
      </Sheet>
    </div>
  );
}
