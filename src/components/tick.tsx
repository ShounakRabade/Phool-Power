"use client";

import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";

/** A rupee figure that counts to its new value instead of jumping. */
export function Tick({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current, begun = performance.now();
    if (start === value) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const step = (now: number) => {
      const t = calm ? 1 : Math.min(1, (now - begun) / 480), eased = 1 - Math.pow(1 - t, 3);
      const v = t === 1 ? value : Math.round(start + (value - start) * eased);
      from.current = v; setShown(v);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span className={className}><span aria-hidden="true">{money(shown)}</span><span className="sr-only">{money(value)}</span></span>;
}
