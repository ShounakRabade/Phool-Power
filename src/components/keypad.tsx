"use client";

import clsx from "clsx";
import { Delete } from "lucide-react";
import { useEffect } from "react";

/** Big number keys, so nobody waits for the phone's keyboard. A real keyboard works too. */
export function Keypad({ value, onChange, onEnter, className, dark }: { value: string; onChange: (v: string) => void; onEnter?: () => void; className?: string; dark?: boolean }) {
  const press = (k: string) => {
    if (k === "back") return onChange(value.slice(0, -1));
    const next = (value === "0" ? "" : value) + k;
    if (/^\d{0,7}$/.test(next)) onChange(next);
  };
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
      if (/^\d$/.test(e.key)) { e.preventDefault(); press(e.key); }
      else if (e.key === "Backspace") { e.preventDefault(); press("back"); }
      else if (e.key === "Enter" && onEnter && t.tagName !== "BUTTON") { e.preventDefault(); onEnter(); }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  });
  return (
    <div className={clsx("grid grid-cols-3 gap-2", className)}>
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "back"].map((k) => (
        <button key={k} type="button" onClick={() => press(k)} aria-label={k === "back" ? "Delete last digit" : k} className={clsx("press display-num flex min-h-14 items-center justify-center rounded-md text-[1.75rem]", dark ? "bg-wine-2 text-white active:bg-wine-3" : "bg-mist active:bg-line")}>
          {k === "back" ? <Delete className="size-6" strokeWidth={1.75} aria-hidden="true" /> : k}
        </button>
      ))}
    </div>
  );
}
