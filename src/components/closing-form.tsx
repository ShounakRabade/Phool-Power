"use client";

import { Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, Label, NumberInput, useSave } from "@/components/form";
import { Tick } from "@/components/tick";
import { useDraft } from "@/components/use-draft";
import { button } from "@/components/ui";
import { money } from "@/lib/format";
import { paise, rupees } from "@/lib/money";

// the colours of the real notes, so a hand full of cash can be matched by eye
const notes = [[500, "#8b8f7f"], [200, "#e0912f"], [100, "#9a86bd"], [50, "#3f9fb5"], [20, "#b6b848"], [10, "#a4714a"]] as const;

export function ClosingForm({ date, expected }: { date: string; expected: number }) {
  const router = useRouter();
  const [counted, setCounted] = useState(""), [byNote, setByNote] = useState<Record<string, string> | null>({}), [why, setWhy] = useState("");
  const { save, busy, error } = useSave("close_day");
  // a customer can walk in halfway through the count
  const draft = useDraft(`pp-count-${date}`, { counted, byNote, why }, counted === "", (v) => { setCounted(v.counted); setByNote(v.byNote); setWhy(v.why); });
  const difference = counted === "" ? null : rupees(paise(counted) - paise(expected));
  const count = (k: string, v: string) => {
    const next = { ...byNote, [k]: v };
    setByNote(next);
    setCounted(Object.values(next).some((x) => x !== "") ? String(rupees(notes.reduce((s, [n]) => s + n * 100 * (Number(next[n]) || 0), 0) + paise(next.coins))) : "");
  };
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void save({ date, counted_cash: counted, expected_cash: expected, explanation: why }, { success: "Day closed", then: () => { draft.forget(); router.refresh(); } }); }} className="space-y-4 text-ink">
      {byNote ? (
        <div className="grid grid-cols-2 gap-2">
          {notes.map(([n, color]) => { const v = byNote[n] ?? "", many = Number(v) || 0; return (
            <div key={n} className="overflow-hidden rounded-md bg-white">
              <button type="button" onClick={() => count(String(n), String(many + 1))} aria-label={`One more ₹${n} note`} className="press relative flex h-14 w-full items-center justify-between px-3 text-white" style={{ background: color }}>
                <span className="display-num text-2xl [text-shadow:0_1px_2px_rgb(0_0_0/0.35)]">₹{n}</span><span className="size-8 rounded-full border-2 border-white/45" aria-hidden="true" />
              </button>
              <div className="flex items-center">
                <button type="button" aria-label={`One ₹${n} note fewer`} disabled={!many} onClick={() => count(String(n), many > 1 ? String(many - 1) : "")} className="press flex size-11 shrink-0 items-center justify-center disabled:opacity-30"><Minus className="size-4" /></button>
                <input aria-label={`How many ₹${n} notes`} inputMode="numeric" value={v} placeholder="0" onChange={(e) => /^\d{0,5}$/.test(e.target.value) && count(String(n), e.target.value)} className="h-11 w-full min-w-0 bg-transparent text-center font-bold outline-none" />
                <button type="button" aria-label={`Add a ₹${n} note`} onClick={() => count(String(n), String(many + 1))} className="press flex size-11 shrink-0 items-center justify-center"><Plus className="size-4" /></button>
              </div>
            </div>
          ); })}
          <div className="col-span-2 flex items-center gap-3 rounded-md bg-white p-2 pl-4"><label htmlFor="coins" className="flex-1 font-semibold">Coins, in all</label><NumberInput id="coins" prefix="₹" className="w-36" value={byNote.coins ?? ""} onChange={(v) => count("coins", v)} /></div>
        </div>
      ) : <div className="rounded-md bg-white p-4"><Label htmlFor="counted">Cash you counted</Label><NumberInput id="counted" prefix="₹" value={counted} onChange={setCounted} /></div>}
      <button type="button" className="min-h-9 font-semibold text-white underline underline-offset-4" onClick={() => { setByNote(byNote ? null : {}); setCounted(""); }}>{byNote ? "Type the total instead" : "Count by notes"}</button>
      <div className="rounded-md bg-white p-4" aria-live="polite">
        <div className="flex items-end justify-between"><span className="text-soft">You counted</span><Tick value={Number(counted) || 0} className="display-num text-4xl" /></div>
        {difference !== null && <p className={`mt-2 font-semibold ${difference ? "text-bad" : "text-good"}`}>{difference ? `${money(Math.abs(difference))} ${difference > 0 ? "more than expected" : "missing"}` : "Matches exactly"}</p>}
        {Boolean(difference) && <div className="mt-3"><Label htmlFor="why">What explains the difference?</Label><textarea id="why" rows={2} className="control" value={why} onChange={(e) => setWhy(e.target.value)} aria-invalid={Boolean(error?.fields?.explanation)} /></div>}
        <FieldError>{error?.message}</FieldError>
        <button disabled={busy || counted === ""} className={button("primary", "mt-4 min-h-14 w-full")}>{busy ? "Closing" : "Close the day"}</button>
      </div>
    </form>
  );
}
