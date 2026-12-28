import clsx from "clsx";
import { Head } from "@/components/flora";
import type { Freshness } from "@/lib/types";

const petal = "M0 -3.2 C 3.9 -6.2 4 -11.4 0 -12 C -4 -11.4 -3.9 -6.2 0 -3.2 Z";

/** A six-petal bloom. Petals fall as the flowers age, so freshness reads at a glance and never by colour alone. */
export function Bloom({ petals = 6, className }: { petals?: number; className?: string }) {
  return (
    <svg viewBox="-13 -13 26 26" className={clsx("shrink-0", className)} aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <path key={i} d={petal} transform={`rotate(${i * 60})`} fill={i < petals ? "currentColor" : "none"} stroke="currentColor" strokeWidth={i < petals ? 0 : 0.9} strokeDasharray={i < petals ? undefined : "1.6 1.6"} opacity={i < petals ? 1 : 0.55} />
      ))}
      <circle r="3.4" fill={petals ? "#e9a71c" : "none"} stroke={petals ? "none" : "currentColor"} strokeWidth="0.9" />
    </svg>
  );
}

/** The two o's of "Phool" are flowers from the shop: a rose and a sunflower. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-baseline whitespace-nowrap leading-none", className)} style={{ fontStretch: "88%", fontWeight: 680, letterSpacing: "-0.025em" }}>
      <span className="sr-only">Phool Power</span>
      <span aria-hidden="true" className="inline-flex items-center">
        Ph
        <Head look="rose" tint="rani" className="mx-[0.01em] size-[0.62em] translate-y-[0.06em]" />
        <Head look="sunflower" tint="yellow" className="mr-[0.02em] size-[0.64em] translate-y-[0.06em]" />
        l<span className="ml-[0.22em]">Power</span>
      </span>
    </span>
  );
}

const stages: Record<Freshness, { petals: number; label: string; tone: string }> = {
  fresh: { petals: 6, label: "Fresh", tone: "text-good" },
  good: { petals: 5, label: "Good", tone: "text-good" },
  use_soon: { petals: 3, label: "Use soon", tone: "text-warn" },
  near_expiry: { petals: 1, label: "Last day or two", tone: "text-warn" },
  expired: { petals: 0, label: "Expired", tone: "text-bad" },
  discarded: { petals: 0, label: "Discarded", tone: "text-soft" },
  used: { petals: 0, label: "Used up", tone: "text-soft" },
  stable: { petals: 6, label: "Keeps", tone: "text-faint" },
};
export function FreshnessTag({ stage, className }: { stage: Freshness; className?: string }) {
  const s = stages[stage];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold", s.tone, className)}>
      <Bloom petals={s.petals} className="size-5" />
      <span className={stage === "stable" ? "text-soft" : undefined}>{s.label}</span>
    </span>
  );
}
