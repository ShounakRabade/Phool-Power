"use client";

import clsx from "clsx";
import { Zap } from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";
import { Bouquet } from "@/components/bouquet";
import { useOutbox } from "@/components/outbox";
import { clock, saleName, SaleSheet } from "@/components/sale-sheet";
import { Tick } from "@/components/tick";
import type { Stem } from "@/lib/flora";
import { money } from "@/lib/format";
import type { Counter, SaleCard } from "@/lib/types";

/** Every bouquet sold today, standing on the shop's shelf with its price on it. */
export function DayShelf({ sales, till, heading, live = true }: { sales: SaleCard[]; till: Counter; heading: string; live?: boolean }) {
  const { waiting } = useOutbox();
  const [open, setOpen] = useState<string | null>(null);
  const items = useMemo(() => new Map(till.items.map((i) => [i.id, i])), [till.items]);
  const pending = live ? waiting.filter((w) => !w.problem) : [];
  const total = sales.reduce((s, x) => s + x.total, 0) + pending.reduce((s, w) => s + w.amount, 0), count = sales.length + pending.length;
  const bargained = sales.reduce((s, x) => s + x.discount + x.lines.reduce((a, l) => a + Math.max(0, (l.asked ?? l.price) - l.price) * l.quantity, 0), 0);
  return (
    <section aria-label={heading} className="on-dark -mx-4 -mt-5 overflow-hidden bg-wine text-white md:mx-0 md:mt-0 md:rounded-xl">
      <div className="flex items-end justify-between gap-4 px-5 pt-6 md:px-8 md:pt-8">
        <div>
          <h1 className="text-lg font-semibold text-blush">{heading}</h1>
          <p className="display-num mt-2 text-[clamp(3.25rem,15vw,5rem)]"><Tick value={total} /></p>
        </div>
        <p className="pb-1.5 text-right leading-snug text-blush"><strong className="text-white">{count}</strong> {count === 1 ? "sale" : "sales"}{bargained > 0 && <span className="block text-sm">{money(bargained)} bargained off</span>}</p>
      </div>
      {count ? (
        <ul className="scroll-none flex snap-x items-end overflow-x-auto px-3 pt-5 md:px-6">
          {pending.map((w) => { const b = w.slip.bunches[0]; const stems: Stem[] = w.slip.quick ? [] : Object.entries(b.mats).flatMap(([id, quantity]) => { const i = items.get(id); return i ? [{ ...i, item_id: id, quantity }] : []; }); return <li key={w.id} className="w-32 shrink-0 snap-start opacity-70"><Piece stems={stems} order={b.order} price={w.amount} note="Sending" /></li>; })}
          {sales.map((s, n) => {
            const l = s.lines.find((x) => x.stems.length);
            return (
              <li key={s.id} className="rise w-32 shrink-0 snap-start md:w-36" style={{ "--i": Math.min(n, 10) } as CSSProperties}>
                <button type="button" onClick={() => setOpen(s.id)} aria-label={`${saleName(s)}, ${money(s.total)}${s.owed ? `, ${money(s.owed)} owed` : ""}`} className="press w-full">
                  <Piece stems={l?.stems ?? []} price={s.total} note={s.owed > 0 ? `${money(s.owed)} owed` : s.needs_flowers ? "Add flowers" : clock(s.sold_at) || s.by.split(" ")[0]} flag={s.owed > 0 || s.needs_flowers} more={s.lines.reduce((a, x) => a + (x.stems.length ? x.quantity : 0), 0) - 1} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex items-end gap-4 px-5 pt-4 md:px-8">
          <Bouquet stems={[{ item_id: "a", name: "Red rose", quantity: 5 }, { item_id: "b", name: "Sunflower", quantity: 2 }, { item_id: "c", name: "Paper", kind: "material", quantity: 1 }]} className="h-36 shrink-0 opacity-25 grayscale" />
          <p className="mb-6 max-w-xs text-blush">{live ? "Each bouquet you sell today will stand here. The first one is waiting." : "Nothing was sold on this day."}</p>
        </div>
      )}
      <div className="h-3 bg-wine-3" aria-hidden="true" />
      <SaleSheet sale={sales.find((s) => s.id === open) ?? null} till={till} close={() => setOpen(null)} />
    </section>
  );
}

export function Piece({ stems, order, price, note, flag, more = 0 }: { stems: Stem[]; order?: string[]; price: number; note: string; flag?: boolean; more?: number }) {
  return (
    <span className="flex flex-col items-center">
      <span className="relative flex h-36 items-end justify-center md:h-40">
        {stems.length ? <Bouquet stems={stems} order={order} most={20} className="h-full" /> : <span className="mb-0 flex h-24 w-20 flex-col items-center justify-center gap-1 rounded-t-md border border-b-0 border-dashed border-blush/50 text-blush"><Zap className="size-5" strokeWidth={1.75} aria-hidden="true" /><span className="text-xs">Amount only</span></span>}
        {more > 0 && <span className="absolute right-1 top-1 rounded-sm bg-white px-1.5 text-sm font-bold text-ink">+{more}</span>}
      </span>
      <span className="z-10 -mt-1 flex w-full flex-col items-center bg-wine-3 pb-2 pt-1.5">
        <span className="display-num text-xl">{money(price)}</span>
        <span className={clsx("mt-0.5 text-xs", flag ? "font-semibold text-[#ffd27a]" : "text-blush")}>{note}</span>
      </span>
    </span>
  );
}
