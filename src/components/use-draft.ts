"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Keeps a long form on this phone while it is being filled in. Phones close apps in the background without asking,
 * and typing a market trip twice is the kind of thing that makes people stop using an app. Gone after a day, or once saved.
 */
export function useDraft<T>(key: string | null, value: T, empty: boolean, restore: (v: T) => void) {
  const [found, setFound] = useState(false), ready = useRef(false), apply = useRef(restore);
  useEffect(() => {
    if (!key) return;
    try {
      const kept = JSON.parse(localStorage.getItem(key) ?? "null") as { at: number; value: T } | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (kept && Date.now() - kept.at < 86_400_000) { apply.current(kept.value); setFound(true); }
    } catch { /* start clean */ }
    ready.current = true;
  }, [key]);
  const text = JSON.stringify(value);
  useEffect(() => {
    if (!key || !ready.current) return;
    try { if (empty) localStorage.removeItem(key); else localStorage.setItem(key, `{"at":${Date.now()},"value":${text}}`); } catch { /* the form itself still works */ }
  }, [key, text, empty]);
  const forget = () => { setFound(false); if (key) { ready.current = false; try { localStorage.removeItem(key); } catch { /* nothing kept */ } } };
  return { found, forget, dismiss: () => setFound(false) };
}
