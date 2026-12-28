"use client";

import clsx from "clsx";
import { Banknote, Flower2, Pencil, Smartphone, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Bouquet } from "@/components/bouquet";
import { NumberInput, Sheet, useSave } from "@/components/form";
import { button } from "@/components/ui";
import { called, longDate, money, qty, shortDate, withUnit } from "@/lib/format";
import type { Counter, SaleCard } from "@/lib/types";

export const clock = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(new Date(iso)) : "");
export const saleName = (s: SaleCard) => s.lines.map((l) => `${l.quantity === 1 ? "" : `${qty(l.quantity)} × `}${l.kind === "quick" ? "Quick sale" : l.name}${l.size && l.size !== "Standard" ? `, ${l.size}` : ""}`).join(" + ");
type Till = Pick<Counter, "me" | "boss" | "today" | "accounts">;

/** Everything about one sale, and the few things anyone may need to do to it. */
export function SaleSheet({ sale, till, close }: { sale: SaleCard | null; till: Till; close: () => void }) {
  return <Sheet open={Boolean(sale)} onOpenChange={(o) => !o && close()} title={sale ? money(sale.total) : ""} description={sale ? `${sale.sale_no}, ${sale.date === till.today ? clock(sale.sold_at) || "today" : longDate(sale.date)}, by ${called(sale.by)}` : undefined}>{sale && <Body key={sale.id} sale={sale} till={till} close={close} />}</Sheet>;
}

function Body({ sale, till, close }: { sale: SaleCard; till: Till; close: () => void }) {
  const [step, setStep] = useState<"look" | "undo">("look");
  const [part, setPart] = useState(String(sale.owed));
  const [back, setBack] = useState(true);
  const collect = useSave("collect_payment"), cancel = useSave("cancel_sale");
  const drawn = sale.lines.filter((l) => l.stems.length);
  const mine = till.boss || (sale.by_id === till.me && sale.date === till.today);
  const amount = Number(part), fine = amount > 0 && amount <= sale.owed;
  const counters = till.accounts.filter((a) => a.at_counter);

  if (step === "undo")
    return (
      <div>
        <p className="text-soft">{sale.total - sale.owed > 0 ? `The ${money(sale.total - sale.owed)} they paid goes back to them. ` : ""}The sale stays in the history, marked as cancelled.</p>
        {drawn.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="What happens to the flowers">
            {([[true, "Back on the shelf", "They can be sold again"], [false, "Cannot be used", "Counted as waste"]] as const).map(([v, t, n]) => <button key={t} type="button" aria-pressed={back === v} onClick={() => setBack(v)} className={clsx("press rounded-md border p-3 text-left", back === v ? "border-rani bg-rani-tint" : "border-line")}><span className="block font-semibold">{t}</span><span className="text-sm text-soft">{n}</span></button>)}
          </div>
        )}
        <p className="mb-2 mt-5 font-semibold">Why?</p>
        <div className="grid grid-cols-2 gap-2">
          {["Entered by mistake", "Customer changed their mind", "Wrong price or flowers", "Returned"].map((reason) => <button key={reason} type="button" disabled={cancel.busy} onClick={() => void cancel.save({ sale_id: sale.id, reason, date: till.today, return_stock: back }, { success: "Sale cancelled", then: close })} className={button("danger", "min-h-14 whitespace-normal text-left leading-tight")}>{reason}</button>)}
        </div>
        {cancel.error && <p role="alert" className="mt-3 rounded-md bg-bad-tint px-4 py-3 font-semibold text-bad">{cancel.error.message}</p>}
        <button type="button" onClick={() => setStep("look")} className={button("quiet", "mt-4 w-full")}>Keep the sale</button>
      </div>
    );
  return (
    <div>
      {drawn.length > 0 && <div className="scroll-none -mx-5 mb-4 flex justify-center gap-2 overflow-x-auto bg-wine px-5 py-3 sm:-mx-7">{drawn.map((l, n) => <Bouquet key={n} stems={l.stems} className="h-52 shrink-0" />)}</div>}
      <ul className="divide-y divide-line">
        {sale.lines.map((l, n) => (
          <li key={n} className="flex justify-between gap-4 py-2.5">
            <span className="min-w-0"><span className="font-semibold">{l.quantity !== 1 && `${qty(l.quantity)} × `}{l.kind === "quick" ? "Logged by amount" : l.name}{l.size && l.size !== "Standard" ? `, ${l.size}` : ""}</span>{l.stems.length > 0 && <span className="block text-sm text-soft">{l.stems.map((s) => `${withUnit(s.quantity, s.unit)} ${s.name}`).join(", ")}</span>}</span>
            <span className="shrink-0 text-right">{l.asked !== null && l.asked > l.price && <span className="mr-2 text-soft line-through">{money(l.asked)}</span>}<strong>{money(l.price)}</strong></span>
          </li>
        ))}
      </ul>
      {sale.paid_by.length > 0 && <p className="mt-2 text-soft">Paid by {sale.paid_by.join(" and ")}</p>}
      {sale.late && <p className="mt-1 text-sm text-soft">Added after the day it happened, {shortDate(sale.date)}</p>}

      {sale.owed > 0 && (
        <div className="mt-4 rounded-md bg-warn-tint p-4">
          <p className="font-semibold text-warn">{sale.owed_by ?? "Someone"} owes {money(sale.owed)}</p>
          <div className="mt-3"><NumberInput aria-label="Amount received" prefix="₹" value={part} onChange={setPart} /></div>
          {amount > sale.owed && <p role="alert" className="mt-1 text-sm font-semibold text-bad">That is more than they owe</p>}
          <div className="mt-2 grid grid-cols-3 gap-2">
            {counters.map((a) => <button key={a.id} type="button" disabled={!fine || collect.busy} onClick={() => void collect.save({ sale_id: sale.id, amount: part, cash_account_id: a.id, paid_on: till.today }, { success: `${money(amount)} collected`, then: close })} className={button(a.kind === "cash" ? "dark" : "primary", "min-h-14 flex-col gap-0.5 px-1 text-sm")}>{a.kind === "cash" ? <Banknote className="size-4" aria-hidden="true" /> : <Smartphone className="size-4" aria-hidden="true" />}{a.name}</button>)}
          </div>
          {collect.error && <p role="alert" className="mt-2 font-semibold text-bad">{collect.error.message}</p>}
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2 *:flex-1">
        {sale.needs_flowers && <Link href={`/sales/new?fill=${sale.id}`} className={button("primary")}><Flower2 className="size-4" aria-hidden="true" />Add the flowers</Link>}
        {till.boss && <Link href={`/sales/new?edit=${sale.id}`} className={button("quiet")}><Pencil className="size-4" aria-hidden="true" />Correct</Link>}
        {mine && <button type="button" onClick={() => setStep("undo")} className={button("danger")}><Undo2 className="size-4" aria-hidden="true" />Cancel sale</button>}
      </div>
      {till.boss && <Link href={`/sales/${sale.id}`} className={button("link", "mt-4")}>Open the full record</Link>}
    </div>
  );
}
