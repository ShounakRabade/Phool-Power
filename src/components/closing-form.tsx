"use client";

import { useState } from "react";
import { FieldError, Label, NumberInput, useSave } from "@/components/form";
import { button } from "@/components/ui";
import { money, qty } from "@/lib/format";
import { paise, rupees } from "@/lib/money";

const notes = [500, 200, 100, 50, 20, 10];

export function ClosingForm({ date, expected }: { date: string; expected: number }) {
  const [counted, setCounted] = useState("");
  const [byNote, setByNote] = useState<Record<string, string> | null>(null);
  const [why, setWhy] = useState("");
  const { save, busy, error } = useSave("close_day");
  const difference = counted === "" ? null : rupees(paise(counted) - paise(expected));
  const count = (k: string, v: string) => {
    const next = { ...byNote, [k]: v };
    setByNote(next);
    setCounted(String(rupees(notes.reduce((s, n) => s + n * 100 * (Number(next[n]) || 0), 0) + paise(next.coins))));
  };
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void save({ date, counted_cash: counted, expected_cash: expected, explanation: why }, { success: "Day closed" }); }} className="space-y-4">
      {byNote && (
        <div className="grid grid-cols-2 gap-3">
          {notes.map((n) => <div key={n}><Label htmlFor={`n${n}`}>₹{n} notes</Label><NumberInput id={`n${n}`} inputMode="numeric" value={byNote[n] ?? ""} onChange={(v) => /^\d*$/.test(v) && count(String(n), v)} suffix={byNote[n] ? `₹${qty(n * Number(byNote[n]))}` : undefined} /></div>)}
          <div className="col-span-2"><Label htmlFor="coins">Coins, total</Label><NumberInput id="coins" prefix="₹" value={byNote.coins ?? ""} onChange={(v) => count("coins", v)} /></div>
        </div>
      )}
      <div><Label htmlFor="counted">Cash you counted</Label><NumberInput id="counted" prefix="₹" value={counted} readOnly={Boolean(byNote)} onChange={setCounted} />
        <button type="button" className={button("link", "mt-2 text-sm")} onClick={() => { setByNote(byNote ? null : {}); setCounted(""); }}>{byNote ? "Type the total instead" : "Count by notes"}</button></div>
      {difference !== null && <p aria-live="polite" className={difference ? "font-bold text-burgundy" : "font-bold text-green"}>{difference ? `${money(Math.abs(difference))} ${difference > 0 ? "more than expected" : "missing"}` : "Matches exactly"}</p>}
      {Boolean(difference) && <div><Label htmlFor="why">What explains the difference?</Label><textarea id="why" rows={2} className="control" value={why} onChange={(e) => setWhy(e.target.value)} aria-invalid={Boolean(error?.fields?.explanation)} /></div>}
      <FieldError>{error?.message}</FieldError>
      <button disabled={busy || counted === ""} className={button("primary", "w-full")}>{busy ? "Closing" : "Close the day"}</button>
    </form>
  );
}
