"use client";

import clsx from "clsx";
import { Flower2, Volume2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { burst, feel, feelSettings, setFeel, type FeelSettings } from "@/lib/feel";

/** Listens once for the whole app, so every button, link and tab answers a touch in the same way. */
export function Feel() {
  useEffect(() => {
    const touched = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("button, a[href], summary, select, [role=tab], label:has(input)");
      if (!el || el.matches(":disabled, [aria-disabled=true], [data-feel=own]")) return;
      if (el instanceof HTMLLabelElement && (e.target as Element).tagName !== "INPUT" && el.control) return; // the click the browser passes on to the input is the one that counts
      const box = el.getBoundingClientRect(), key = e.clientX === 0 && e.clientY === 0;
      feel("tap", key ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: e.clientX, y: e.clientY });
    };
    document.addEventListener("click", touched, true);
    return () => document.removeEventListener("click", touched, true);
  }, []);
  return null;
}

const watch = (f: () => void) => { window.addEventListener("pp-feel", f); window.addEventListener("storage", f); return () => { window.removeEventListener("pp-feel", f); window.removeEventListener("storage", f); }; };
const read = () => { const s = feelSettings(); return `${Number(s.sound)}${Number(s.petals)}`; };

export function FeelSwitches() {
  const now = useSyncExternalStore(watch, read, () => "11");
  const [calm, setCalm] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setCalm(matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  const row = (key: keyof FeelSettings, on: boolean, Icon: typeof Volume2, label: string, about: string) => (
    <li><button type="button" role="switch" aria-checked={on} data-feel="own" className="flex min-h-15 w-full items-center gap-3.5 px-2 py-2 text-left"
      onClick={(e) => { setFeel({ [key]: !on }); if (!on) { if (key === "sound") feel("saved"); else burst(e.clientX, e.clientY, 9); } }}>
      <Icon className="size-[1.375rem] shrink-0 text-rani" strokeWidth={1.75} aria-hidden="true" />
      <span className="min-w-0 flex-1"><span className="block font-semibold leading-tight">{label}</span><span className="block text-sm leading-snug text-soft">{about}</span></span>
      <span className={clsx("relative h-7 w-12 shrink-0 rounded-full transition-colors", on ? "bg-rani" : "bg-field")} aria-hidden="true"><span className={clsx("absolute left-1 top-1 size-5 rounded-full bg-white transition-transform", on && "translate-x-5")} /></span>
    </button></li>
  );
  return <ul className="panel divide-y divide-line px-2">{row("sound", now[0] === "1", Volume2, "Sounds", "Soft notes on taps and sales. An iPhone on silent stays silent")}{row("petals", now[1] === "1", Flower2, "Petals", calm ? "Your phone is set to reduce motion, so they stay still" : "Petals that fly up when you tap")}</ul>;
}
