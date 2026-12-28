"use client";

import { ChevronRight, HandCoins, Zap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Bouquet } from "@/components/bouquet";
import { clock, saleName, SaleSheet } from "@/components/sale-sheet";
import { button, Section } from "@/components/ui";
import { called, daysBetween, money, shortDate } from "@/lib/format";
import type { Counter, SaleCard } from "@/lib/types";

export function OpenSales({ till, owed, waiting }: { till: Counter; owed: SaleCard[]; waiting: SaleCard[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const when = (s: SaleCard) => { const d = daysBetween(s.date, till.today); return d === 0 ? clock(s.sold_at) || "Today" : d === 1 ? "Yesterday" : `${shortDate(s.date)}, ${d} days ago`; };
  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2 *:min-w-0">
      <Section title="Flowers to add" className="mt-0" action={waiting.length > 1 && <Link href="/sales/new?fill=" className={button("link")}>Do them one after another</Link>}>
        {waiting.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {waiting.map((s) => (
              <li key={s.id}><Link href={`/sales/new?fill=${s.id}`} className="press panel flex h-full flex-col p-4 hover:border-field">
                <Zap className="size-5 text-warn" strokeWidth={1.75} aria-hidden="true" /><span className="display-num mt-3 text-3xl">{money(s.total)}</span><span className="mt-1 text-sm text-soft">{when(s)}, {called(s.by)}</span><span className="mt-3 font-semibold text-rani">Add flowers</span>
              </Link></li>
            ))}
          </ul>
        ) : <p className="panel px-4 py-5 text-soft">Every sale has its flowers, so the stock is right.</p>}
      </Section>
      <Section title={owed.length ? <>To collect, {money(owed.reduce((s, x) => s + x.owed, 0))}</> : "To collect"} className="mt-0">
        {owed.length ? (
          <ul className="panel divide-y divide-line px-2">
            {owed.map((s) => {
              const stems = s.lines.find((l) => l.stems.length)?.stems;
              return (
                <li key={s.id}><button type="button" onClick={() => setOpen(s.id)} className="flex min-h-18 w-full items-center gap-3 rounded-sm px-2 py-2 text-left hover:bg-mist/60">
                  <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-wine text-blush">{stems ? <Bouquet stems={stems} most={9} className="h-13" /> : <HandCoins className="size-5" strokeWidth={1.75} aria-hidden="true" />}</span>
                  <span className="min-w-0 flex-1"><span className="block font-semibold leading-tight [overflow-wrap:anywhere]">{s.owed_by ?? "No name"}</span><span className="block text-sm text-soft">{saleName(s)}. {when(s)}</span></span>
                  <span className="display-num shrink-0 text-xl">{money(s.owed)}</span><ChevronRight className="size-4 shrink-0 text-field" aria-hidden="true" />
                </button></li>
              );
            })}
          </ul>
        ) : <p className="panel px-4 py-5 text-soft">Nobody owes you anything.</p>}
      </Section>
      <SaleSheet sale={owed.find((s) => s.id === open) ?? null} till={till} close={() => setOpen(null)} />
    </div>
  );
}
