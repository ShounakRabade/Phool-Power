import clsx from "clsx";
import { twMerge } from "tailwind-merge";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Bloom } from "@/components/brand";

type Tone = "primary" | "dark" | "quiet" | "danger" | "link";
export const button = (tone: Tone = "primary", className?: string) =>
  twMerge(clsx(
    "press inline-flex min-h-11 whitespace-nowrap items-center justify-center gap-2 rounded-md px-4 text-base font-semibold disabled:opacity-50",
    {
      "bg-rani text-white hover:bg-rani-deep": tone === "primary",
      "bg-ink text-white hover:bg-wine-2": tone === "dark",
      "border border-line bg-surface text-ink hover:bg-mist": tone === "quiet",
      "border border-bad/40 bg-surface text-bad hover:bg-bad-tint": tone === "danger",
      "min-h-8 px-0 text-rani underline decoration-rani/30 underline-offset-4 hover:decoration-rani": tone === "link",
    },
    className,
  ));

export function PageHeader({ title, children, back, note }: { title: ReactNode; children?: ReactNode; back?: { href: string; label: string }; note?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {back && <Link href={back.href} className="mb-2 hidden min-h-8 items-center text-sm font-semibold text-soft hover:text-ink lg:inline-flex">Back to {back.label}</Link>}
        <h1 className="text-[2rem] md:text-[2.5rem]">{title}</h1>
        {note && <div className="mt-2 max-w-prose text-soft">{note}</div>}
      </div>
      {children && <div className="no-print flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Section({ title, action, children, className, id }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={twMerge("mt-10 first:mt-0", className)} id={id}>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className="text-[1.375rem]">{title}</h2>
        {action && <div className="no-print text-sm">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function Tag({ tone = "plain", children }: { tone?: "plain" | "good" | "warn" | "bad"; children: ReactNode }) {
  return (
    <span className={clsx("inline-flex items-center whitespace-nowrap rounded-sm px-1.5 py-0.5 text-[0.8125rem] font-semibold leading-5",
      { "bg-mist text-ink": tone === "plain", "bg-good-tint text-good": tone === "good", "bg-warn-tint text-warn": tone === "warn", "bg-bad-tint text-bad": tone === "bad" })}>
      {children}
    </span>
  );
}
export function PaymentTag({ status, cancelled }: { status: string; cancelled?: boolean }) {
  if (cancelled) return <Tag tone="bad">Cancelled</Tag>;
  if (status === "paid") return <Tag tone="good">Paid</Tag>;
  if (status === "partial") return <Tag tone="warn">Part paid</Tag>;
  return <Tag tone="warn">{status === "pending" ? "Payment pending" : "Unpaid"}</Tag>;
}

export type Row = { key: string; art?: ReactNode; icon?: ReactNode; href?: string; lead?: ReactNode; title: ReactNode; meta?: ReactNode; value?: ReactNode; sub?: ReactNode; action?: ReactNode; /** several buttons: they drop under the entry on a phone */ actions?: ReactNode; faded?: boolean };
/** The one list pattern: what it is on the left, how much on the right. Works from 320px up. */
export function Rows({ rows, empty }: { rows: Row[]; empty?: ReactNode }) {
  if (!rows.length) return <>{empty ?? null}</>;
  return (
    <ul className="panel divide-y divide-line px-4">
      {rows.map((r) => {
        const body = (
          <>
            {r.art && <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-wine text-blush">{r.art}</span>}
            {r.icon && <span className="flex size-10 shrink-0 items-center justify-center self-start rounded-md bg-mist text-soft">{r.icon}</span>}
            {r.lead && <span className="shrink-0 max-sm:hidden">{r.lead}</span>}
            <span className="min-w-0 flex-1">
              {r.lead && <span className="mb-0.5 block sm:hidden">{r.lead}</span>}
              <span className="block font-semibold [overflow-wrap:anywhere]">{r.title}</span>
              {r.meta && <span className="block text-sm text-soft [overflow-wrap:anywhere]">{r.meta}</span>}
            </span>
            {(r.value !== undefined || r.sub) && (
              <span className="shrink-0 text-right">
                {r.value !== undefined && <span className="block font-semibold">{r.value}</span>}
                {r.sub && <span className="block text-sm text-soft">{r.sub}</span>}
              </span>
            )}
          </>
        );
        return (
          <li key={r.key} className={clsx("flex items-center gap-3", Boolean(r.actions) && "max-sm:flex-wrap max-sm:gap-0", r.faded && "opacity-65")}>
            {r.href ? (
              <Link href={r.href} className="group -mx-2 flex min-h-15 min-w-0 flex-1 items-center gap-3 rounded-sm px-2 py-2.5 hover:bg-mist/70">
                {body}
                <ChevronRight className="size-4 shrink-0 text-field" aria-hidden="true" />
              </Link>
            ) : (
              <div className={clsx("flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2.5", Boolean(r.actions) && "max-sm:basis-full max-sm:pb-1.5")}>{body}</div>
            )}
            {r.action}
            {r.actions && <span className="flex shrink-0 gap-1.5 max-sm:w-full max-sm:pb-3">{r.actions}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-field/60 p-6 sm:flex-row sm:items-center sm:gap-5">
      <Bloom petals={3} className="size-11 text-faint" />
      <div className="flex-1">
        <p className="display text-lg">{title}</p>
        {children && <p className="mt-1 max-w-prose text-soft">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function Notice({ tone = "warn", children, action }: { tone?: "warn" | "bad" | "info"; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={clsx("flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-3", { "bg-warn-tint text-warn": tone === "warn", "bg-bad-tint text-bad": tone === "bad", "border border-line bg-surface": tone === "info" })}>
      <div className="min-w-0 max-w-prose flex-1 basis-60">{children}</div>
      {action}
    </div>
  );
}

/** Label and figure pairs, set like a bill rather than a wall of tiles. */
export function Figures({ items, className }: { items: { label: ReactNode; value: ReactNode; strong?: boolean; href?: string; note?: ReactNode }[]; className?: string }) {
  return (
    <dl className={twMerge("panel divide-y divide-line px-4", className)}>
      {items.map((i, n) => (
        <div key={n} className={clsx("flex items-baseline justify-between gap-4 py-2.5", i.strong && "font-bold")}>
          <dt className={i.strong ? undefined : "text-soft"}>
            {i.href ? <Link href={i.href} className="underline decoration-field/50 underline-offset-4 hover:decoration-rani">{i.label}</Link> : i.label}
            {i.note && <span className="block text-sm font-normal text-soft">{i.note}</span>}
          </dt>
          <dd className="shrink-0 text-right font-semibold">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Tabs({ items, label }: { items: { href: string; label: string; active: boolean }[]; label: string }) {
  return (
    <nav aria-label={label} className="scroll-quiet -mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex w-max gap-1">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} aria-current={i.active ? "page" : undefined} className={clsx("inline-flex min-h-10 items-center rounded-md px-3 font-semibold", i.active ? "bg-ink text-white" : "text-soft hover:bg-mist hover:text-ink")}>{i.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
