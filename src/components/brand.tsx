import clsx from "clsx";
import type { Freshness } from "@/lib/types";

const petal = "M0 -3.2 C 3.9 -6.2 4 -11.4 0 -12 C -4 -11.4 -3.9 -6.2 0 -3.2 Z";

/** A six-petal bloom. Petals fall as the flowers age, so freshness reads at a glance and never by colour alone. */
export function Bloom({ petals = 6, className, centre = "var(--color-marigold)" }: { petals?: number; className?: string; centre?: string }) {
  return (
    <svg viewBox="-13 -13 26 26" className={clsx("shrink-0", className)} aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <path key={i} d={petal} transform={`rotate(${i * 60})`} fill={i < petals ? "currentColor" : "none"} stroke="currentColor" strokeWidth={i < petals ? 0 : 0.9} strokeDasharray={i < petals ? undefined : "1.6 1.6"} opacity={i < petals ? 1 : 0.55} />
      ))}
      <circle r="3.4" fill={petals ? centre : "none"} stroke={petals ? "none" : "currentColor"} strokeWidth="0.9" />
    </svg>
  );
}

function Genda({ className }: { className?: string }) {
  // marigold: two rings of ruffled petals
  return (
    <svg viewBox="-13 -13 26 26" className={className} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx="0" cy="-8.6" rx="3.1" ry="3.9" transform={`rotate(${i * 30})`} fill="var(--color-marigold)" />)}
      {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx="0" cy="-4.6" rx="2.6" ry="3.2" transform={`rotate(${i * 45 + 20})`} fill="#d98f2b" />)}
      <circle r="2.6" fill="var(--color-marigold)" />
    </svg>
  );
}

/** The two o's of "Phool" are the shop's two flowers: a marigold and a rose-pink bloom. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={clsx("display inline-flex items-baseline whitespace-nowrap leading-none", className)} style={{ fontWeight: 560, letterSpacing: "-0.03em" }}>
      <span className="sr-only">Phool Power</span>
      <span aria-hidden="true" className="inline-flex items-baseline">
        Ph
        <Genda className="mx-[0.02em] size-[0.62em] self-end mb-[0.02em]" />
        <Bloom className="mr-[0.03em] size-[0.64em] self-end text-rose mb-[0.01em]" />
        l<span className="ml-[0.22em]">Power</span>
      </span>
    </span>
  );
}

const stages: Record<Freshness, { petals: number; label: string; tone: string }> = {
  fresh: { petals: 6, label: "Fresh", tone: "text-green" },
  good: { petals: 5, label: "Good", tone: "text-green" },
  use_soon: { petals: 3, label: "Use soon", tone: "text-terracotta" },
  near_expiry: { petals: 1, label: "Near expiry", tone: "text-terracotta" },
  expired: { petals: 0, label: "Expired", tone: "text-burgundy" },
  discarded: { petals: 0, label: "Discarded", tone: "text-soft" },
  used: { petals: 0, label: "Used up", tone: "text-soft" },
  stable: { petals: 6, label: "Keeps", tone: "text-sage" },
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
