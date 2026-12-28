"use client";

import { CloudOff, RefreshCw, TriangleAlert } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";
import { Sheet } from "@/components/form";
import { button } from "@/components/ui";
import { run } from "@/lib/actions";
import { money } from "@/lib/format";
import type { Slip } from "@/lib/slip";

// During a rush nobody waits for the network. A paid sale goes in here, the next customer is served, and the sale is
// sent in the background. It stays on the phone until the shop database confirms it, and the request id means a
// sale that is sent twice is still saved once.
export type Waiting = { id: string; at: number; amount: number; label: string; payload: Record<string, unknown>; slip: Slip; problem?: string };
const HOLD = 4000; // time to press Undo before anything is sent

type Box = { waiting: Waiting[]; add: (w: Waiting) => void; take: (id: string) => Slip | null; lastSaved: number };
const Context = createContext<Box | null>(null);
export const useOutbox = () => { const c = useContext(Context); if (!c) throw new Error("Outbox is missing"); return c; };

const read = (key: string): Waiting[] => { try { const v = JSON.parse(localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };

export function OutboxProvider({ who, top, children }: { who: string; top: ReactNode; children: ReactNode }) {
  const router = useRouter(), selling = usePathname() === "/sales/new";
  const key = `pp-outbox-${who}`; // sales wait under the name of whoever made them
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [offline, setOffline] = useState(false);
  const [open, setOpen] = useState(false);
  const [lastSaved, setLastSaved] = useState(0);
  const sending = useRef(false), inFlight = useRef("");

  const write = useCallback((change: (w: Waiting[]) => Waiting[]) => {
    const next = change(read(key));
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { toast.error("This phone is out of space, so the sale could not be kept. Free some space and try again."); }
    setWaiting(next);
  }, [key]);

  const flush = useCallback(async (now = false) => {
    if (sending.current) return;
    sending.current = true;
    try {
      const due = read(key).filter((w) => !w.problem && (now || Date.now() - w.at >= HOLD));
      let saved = 0;
      for (const w of due) {
        if (!read(key).some((x) => x.id === w.id)) continue; // undone while an earlier one was sending
        let r;
        inFlight.current = w.id; // from here on it can only be cancelled, not undone
        try { r = await run("create_sale", w.payload); } catch { r = { ok: false as const, offline: true, message: "" }; }
        inFlight.current = "";
        if (r.ok) { write((all) => all.filter((x) => x.id !== w.id)); saved++; setOffline(false); }
        else if (r.offline) { setOffline(true); break; }
        else { write((all) => all.map((x) => (x.id === w.id ? { ...x, problem: r.message } : x))); setOffline(false); toast.error(`${money(w.amount)} was not saved. ${r.message}`, { duration: 12000, action: { label: "Open", onClick: () => setOpen(true) } }); }
      }
      if (saved) { setLastSaved(Date.now()); router.refresh(); }
    } finally { sending.current = false; }
  }, [key, router, write]);

  useEffect(() => {
    // what an earlier visit left behind is read once the page is running in the browser
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWaiting(read(key));
    void flush();
    const tick = setInterval(() => { if (read(key).some((w) => !w.problem)) void flush(); }, 2000);
    const back = () => void flush(true), hide = () => { if (document.visibilityState === "hidden") void flush(true); };
    const other = (e: StorageEvent) => { if (e.key === key) setWaiting(read(key)); };
    window.addEventListener("online", back); document.addEventListener("visibilitychange", hide); window.addEventListener("storage", other);
    return () => { clearInterval(tick); window.removeEventListener("online", back); document.removeEventListener("visibilitychange", hide); window.removeEventListener("storage", other); };
  }, [flush, key]);

  const add = useCallback((w: Waiting) => write((all) => [...all, w]), [write]);
  const take = useCallback((id: string) => { if (inFlight.current === id) return null; const w = read(key).find((x) => x.id === id); if (!w) return null; write((all) => all.filter((x) => x.id !== id)); return w.slip; }, [key, write]);
  const value = useMemo(() => ({ waiting, add, take, lastSaved }), [waiting, add, take, lastSaved]);
  const problems = waiting.filter((w) => w.problem);
  const show = problems.length > 0 || (offline && waiting.length > 0);

  function reopen(id: string) {
    const slip = take(id);
    if (!slip) return;
    sessionStorage.setItem("pp-reopen", JSON.stringify(slip));
    setOpen(false);
    // a full load on purpose: the till may already be open, and it reads reopened sales only as it starts
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/sales/new");
  }
  return (
    <Context.Provider value={value}>
      {top}
      {show && (
        <div className={`no-print sticky z-[35] lg:top-0 lg:ml-60 ${selling ? `top-0 pt-[var(--top)] ${problems.length ? "bg-bad" : "bg-warn-tint"}` : "top-[calc(3.25rem+var(--top))]"}`}>
          <button type="button" onClick={() => setOpen(true)} className={`flex h-11 w-full items-center justify-center gap-2 px-4 py-2 font-semibold ${problems.length ? "bg-bad text-white" : "bg-warn-tint text-warn"}`}>
            {problems.length ? <TriangleAlert className="size-4" aria-hidden="true" /> : <CloudOff className="size-4" aria-hidden="true" />}
            {problems.length ? `${problems.length} ${problems.length === 1 ? "sale was" : "sales were"} not saved. Tap to fix` : `No signal. ${waiting.length} ${waiting.length === 1 ? "sale is" : "sales are"} safe on this phone`}
          </button>
        </div>
      )}
      {/* the till fills what the band leaves, so the payment buttons never slide off the bottom */}
      <div className="contents" style={show ? ({ "--bar": "calc(2.75rem + env(safe-area-inset-top, 0px))", ...(selling ? { "--top": "0px" } : {}) } as CSSProperties) : undefined}>{children}</div>
      <Sheet open={open} onOpenChange={setOpen} title="Not sent yet" description="These sales are only on this phone. Keep the app until they are sent.">
        <ul className="divide-y divide-line border-y border-line">
          {waiting.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1 basis-48"><p className="font-semibold">{money(w.amount)}, {w.label}</p><p className={w.problem ? "text-sm text-bad" : "text-sm text-soft"}>{w.problem ?? "Waiting for signal"}</p></div>
              {w.problem && <button type="button" className={button("primary")} onClick={() => reopen(w.id)}>Open and fix</button>}
            </li>
          ))}
        </ul>
        {!waiting.length && <p className="py-4 text-soft">Everything is sent.</p>}
        {waiting.some((w) => !w.problem) && <button type="button" className={button("quiet", "mt-4 w-full")} onClick={() => void flush(true)}><RefreshCw className="size-4" aria-hidden="true" />Try now</button>}
      </Sheet>
    </Context.Provider>
  );
}
