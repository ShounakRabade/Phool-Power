"use client";

import { useEffect, useState } from "react";
import { FieldError, Label, Sheet, useSave } from "@/components/form";
import { button } from "@/components/ui";
import { money } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Shows the real profit for the chosen days before splitting it, and refuses if it changes in between. */
export function AllocateProfit({ from: startFrom, to: startTo, opened }: { from: string; to: string; opened: string }) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState({ from: startFrom > startTo ? startTo : startFrom, to: startTo });
  const [found, setFound] = useState<{ key: string; profit?: number; failed?: boolean } | null>(null);
  const { save, busy, error } = useSave("allocate_profit");
  const key = `${range.from}:${range.to}`;
  const ready = open && Boolean(range.from && range.to && range.from <= range.to);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    void supabaseBrowser().rpc("report", { p_name: "fin_pnl", p_from: range.from, p_to: range.to }).then(({ data, error }) => { if (live) setFound({ key, profit: (data as { net_profit?: number } | null)?.net_profit, failed: Boolean(error) }); });
    return () => { live = false; };
  }, [ready, key, range.from, range.to]);
  const current = found?.key === key ? found : null;
  return (
    <>
      <button type="button" className={button("quiet")} onClick={() => setOpen(true)}>Allocate profit</button>
      <Sheet open={open} onOpenChange={setOpen} title="Allocate profit" description="Divides net operating profit by ownership. No money moves until you pay it out.">
        <div className="grid grid-cols-2 gap-3">
          <div><Label htmlFor="al-from">From</Label><input id="al-from" type="date" min={opened} max={startTo} className="control" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
          <div><Label htmlFor="al-to">To</Label><input id="al-to" type="date" min={range.from} max={startTo} className="control" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
        </div>
        <p className="mt-5" aria-live="polite">{!ready ? "Choose both dates." : !current ? "Working out the profit" : current.failed ? "The profit could not be loaded. Close this and try again." : <>Net operating profit <strong className="display-num block text-3xl">{money(current.profit)}</strong> {current.profit! < 0 ? "This is a loss. Each partner's share of it reduces their balance." : ""}</>}</p>
        <p className="mt-2 text-soft">Confirm payroll and record rent for these days first, so the profit is complete.</p>
        <FieldError>{error?.message}</FieldError>
        <button type="button" disabled={busy || !current?.profit} className={button("primary", "mt-5 w-full")} onClick={async () => { if (await save({ ...range, expected_profit: current!.profit }, { success: "Profit allocated" })) setOpen(false); }}>{busy ? "Saving" : "Allocate profit"}</button>
      </Sheet>
    </>
  );
}
