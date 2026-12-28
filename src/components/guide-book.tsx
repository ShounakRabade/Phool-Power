"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { find, GuideSearch, pick, TopicList } from "@/components/help";
import { Section } from "@/components/ui";
import { areas, lessons, topics } from "@/lib/guide";

const read = (key: string): string[] => { try { const v = JSON.parse(localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
/** Which lessons this person has ticked, kept on their own phone. null until it has been read. */
export function useLessons(who: string) {
  const key = `pp-lessons-${who}`, [done, setDone] = useState<string[] | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setDone(read(key)), [key]);
  const mark = (id: string) => { const now = read(key), next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id]; try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* only a tick */ } setDone(next); };
  return { done, mark };
}

export function GuideBook({ who, worker }: { who: string; worker: boolean }) {
  const [query, setQuery] = useState(""), [open, setOpen] = useState<string | null>(null);
  const { done, mark } = useLessons(who);
  const list = lessons.filter((l) => !worker || l.all), left = done ? list.filter((l) => !done.includes(l.id)) : list, current = open ?? left[0]?.id;
  const found = find(query, worker);
  return (
    <div className="max-w-3xl">
      <GuideSearch value={query} onChange={setQuery} />
      {query.trim().length > 1 ? <div className="mt-6">{found.length ? <TopicList list={found} open={found[0].id} /> : <p className="panel px-4 py-5 text-soft">Nothing matches that. Try one word, like cash, stock or price.</p>}</div> : (
        <>
          <Section title="Something is wrong right now" className="mt-8"><TopicList list={topics.filter((t) => t.urgent && (!worker || t.all))} /></Section>
          <Section title="Your first week" action={done && <span className="text-soft">{list.length - left.length} of {list.length} done</span>}>
            <p className="mb-3 text-soft">One short lesson a day, using your real work. Tick it when it feels easy.</p>
            <ol className="panel divide-y divide-line px-4">
              {list.map((l, n) => { const on = done?.includes(l.id), shown = current === l.id; return (
                <li key={l.id} className="py-1">
                  <div className="flex items-center gap-3">
                    <button type="button" aria-pressed={Boolean(on)} aria-label={`${l.title}, learned`} onClick={() => mark(l.id)} className="press flex size-11 shrink-0 items-center justify-center"><span className={clsx("flex size-8 items-center justify-center rounded-full border-2 font-semibold", on ? "border-good bg-good text-white" : "border-field text-soft")}>{on ? <Check className="size-4" strokeWidth={3} /> : n + 1}</span></button>
                    <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? "" : l.id)} className="min-h-14 min-w-0 flex-1 text-left"><span className="block font-semibold leading-tight">{l.title}</span><span className="block text-sm text-soft">{l.about}</span></button>
                  </div>
                  {shown && <div className="mb-3 mt-1 [&_.panel]:rounded-md"><TopicList list={pick(l.topics, worker)} /></div>}
                </li>
              ); })}
            </ol>
          </Section>
          {areas.filter((a) => a !== "When something goes wrong").map((a) => { const in_ = topics.filter((t) => t.area === a && (!worker || t.all)); return in_.length > 0 && <Section key={a} title={a}><TopicList list={in_} /></Section>; })}
        </>
      )}
    </div>
  );
}
