"use client";

import clsx from "clsx";
import { ArrowRight, BookOpen, ChevronDown, CircleHelp, Search, Siren, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Sheet } from "@/components/form";
import { button } from "@/components/ui";
import { screenFor, topics, type Topic } from "@/lib/guide";

const by = new Map(topics.map((t) => [t.id, t]));
export const pick = (ids: string[], worker: boolean) => ids.flatMap((id) => { const t = by.get(id); return t && (!worker || t.all) ? [t] : []; });
/** Button names are written between asterisks in the guide and shown in bold. */
const words = (s: string): ReactNode[] => s.split("*").map((x, i) => (i % 2 ? <strong key={i} className="font-semibold text-ink">{x}</strong> : x));

export function find(query: string, worker: boolean): Topic[] {
  const asked = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (!asked.length) return [];
  return topics.filter((t) => !worker || t.all)
    .map((t) => { const title = t.title.toLowerCase(), rest = `${t.words ?? ""} ${t.steps.join(" ")} ${t.tip ?? ""}`.toLowerCase(); return { t, score: asked.reduce((s, w) => s + (title.includes(w) ? 4 : t.words?.includes(w) ? 3 : rest.includes(w) ? 1 : 0), 0) }; })
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 8).map((x) => x.t);
}

export function TopicList({ list, open, leave }: { list: Topic[]; open?: string; leave?: () => void }) {
  return (
    <div className="panel divide-y divide-line">
      {list.map((t) => (
        <details key={t.id} id={t.id} open={open === t.id || undefined} className="group scroll-mt-20">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 font-semibold leading-snug [&::-webkit-details-marker]:hidden">{t.title}<ChevronDown className="size-5 shrink-0 text-field transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
          <div className="px-4 pb-5">
            <ol className="space-y-2.5">
              {t.steps.map((s, i) => <li key={i} className="flex gap-3 text-soft"><span className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-mist text-sm font-semibold text-ink" aria-hidden="true">{i + 1}</span><span className="min-w-0">{words(s)}</span></li>)}
            </ol>
            {t.tip && <p className="mt-3 rounded-md bg-mist px-3.5 py-2.5 text-sm">{words(t.tip)}</p>}
            {t.go && <Link href={t.go.href} onClick={leave} className={button("quiet", "mt-4")}>{t.go.label}<ArrowRight className="size-4" aria-hidden="true" /></Link>}
          </div>
        </details>
      ))}
    </div>
  );
}

export function GuideSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-soft" strokeWidth={1.75} aria-hidden="true" />
      <input type="text" inputMode="search" enterKeyHint="search" autoComplete="off" data-search aria-label="Search the guide" placeholder="What do you want to do?" value={value} onChange={(e) => onChange(e.target.value)} className="control pl-11 pr-11" />
      {value && <button type="button" aria-label="Clear the search" onClick={() => onChange("")} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-soft"><X className="size-4" /></button>}
    </div>
  );
}

/** The ? on every screen: this screen first, then what to do when something has gone wrong. Works without signal once the app is open. */
export function HelpButton({ worker, className, children }: { worker: boolean; className?: string; children?: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false), [query, setQuery] = useState("");
  const here = screenFor(path), mine = here ? pick(here.topics, worker) : [], urgent = topics.filter((t) => t.urgent && (!worker || t.all) && !mine.includes(t)), found = find(query, worker);
  const leave = () => setOpen(false);
  return (
    <>
      <button type="button" aria-label={children ? undefined : "Help"} onClick={() => { setQuery(""); setOpen(true); }} className={clsx("press flex items-center", className ?? "size-11 justify-center rounded-full text-soft hover:bg-mist")}>{children ?? <CircleHelp className="size-6" strokeWidth={1.75} />}</button>
      <Sheet open={open} onOpenChange={setOpen} title={here ? here.name : "Help"} description={here?.about}>
        <GuideSearch value={query} onChange={setQuery} />
        <div className="mt-5 space-y-6">
          {query.trim().length > 1 ? (
            found.length ? <TopicList list={found} leave={leave} /> : <p className="rounded-md bg-mist px-4 py-4 text-soft">Nothing matches that. Try one word, like cash, stock or price.</p>
          ) : (
            <>
              {mine.length > 0 && <section><h3 className="mb-2 text-lg">On this screen</h3><TopicList list={mine} open={mine[0].id} leave={leave} /></section>}
              <section><h3 className="mb-2 flex items-center gap-2 text-lg"><Siren className="size-5 text-warn" strokeWidth={1.75} aria-hidden="true" />Something is wrong</h3><TopicList list={urgent} leave={leave} /></section>
            </>
          )}
          <Link href="/guide" onClick={leave} className={button("dark", "w-full")}><BookOpen className="size-5" strokeWidth={1.75} aria-hidden="true" />Open the full guide</Link>
        </div>
      </Sheet>
    </>
  );
}
