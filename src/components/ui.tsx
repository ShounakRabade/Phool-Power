import clsx from "clsx";
import { twMerge } from "tailwind-merge";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Bloom } from "@/components/brand";

type Tone = "primary" | "marigold" | "quiet" | "danger" | "link";
export const button = (tone: Tone = "primary", className?: string) =>
  twMerge(clsx(
    "inline-flex min-h-11 whitespace-nowrap items-center justify-center gap-2 rounded-md px-4 text-[0.9375rem] font-semibold transition-colors disabled:opacity-55",
    {
      "bg-green text-white hover:bg-green-deep": tone === "primary",
      "bg-marigold text-forest hover:bg-[#dfa638]": tone === "marigold",
      "border border-field/60 bg-paper text-forest hover:bg-leaf": tone === "quiet",
      "border border-burgundy/40 bg-paper text-burgundy hover:bg-petal": tone === "danger",
      "min-h-8 px-0 text-green underline decoration-sage underline-offset-4 hover:decoration-green": tone === "link",
    },
    className,
  ));

export function PageHeader({ title, children, back, note }: { title: ReactNode; children?: ReactNode; back?: { href: string; label: string }; note?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {back && <Link href={back.href} className="mb-2 inline-flex min-h-8 items-center text-sm font-semibold text-soft hover:text-forest">Back to {back.label}</Link>}
        <h1 className="text-3xl md:text-[2.5rem]">{title}</h1>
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
      { "bg-line/60 text-forest": tone === "plain", "bg-leaf text-green-deep": tone === "good", "bg-pollen text-[#6b4a08]": tone === "warn", "bg-petal text-burgundy": tone === "bad" })}>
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

export type Row = { key: string; href?: string; lead?: ReactNode; title: ReactNode; meta?: ReactNode; value?: ReactNode; sub?: ReactNode; action?: ReactNode; faded?: boolean };
/** The one list pattern: what it is on the left, how much on the right. Works from 320px up. */
export function Rows({ rows, empty }: { rows: Row[]; empty?: ReactNode }) {
  if (!rows.length) return <>{empty ?? null}</>;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rows.map((r) => {
        const body = (
          <>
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
          <li key={r.key} className={clsx("flex items-center gap-3", r.faded && "opacity-65")}>
            {r.href ? (
              <Link href={r.href} className="group -mx-2 flex min-h-15 min-w-0 flex-1 items-center gap-3 rounded-sm px-2 py-2.5 hover:bg-leaf/60">
                {body}
                <ChevronRight className="size-4 shrink-0 text-field" aria-hidden="true" />
              </Link>
            ) : (
              <div className="flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2.5">{body}</div>
            )}
            {r.action}
          </li>
        );
      })}
    </ul>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg bg-leaf/55 p-6 sm:flex-row sm:items-center sm:gap-5">
      <Bloom petals={3} className="size-11 text-sage" />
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
    <div className={clsx("flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-3", { "bg-pollen": tone === "warn", "bg-petal text-burgundy": tone === "bad", "bg-leaf": tone === "info" })}>
      <div className="min-w-0 max-w-prose flex-1 basis-60">{children}</div>
      {action}
    </div>
  );
}

/** Label and figure pairs, set like a bill rather than a wall of tiles. */
export function Figures({ items, className }: { items: { label: ReactNode; value: ReactNode; strong?: boolean; href?: string; note?: ReactNode }[]; className?: string }) {
  return (
    <dl className={twMerge("divide-y divide-line border-y border-line", className)}>
      {items.map((i, n) => (
        <div key={n} className={clsx("flex items-baseline justify-between gap-4 py-2.5", i.strong && "font-bold")}>
          <dt className={i.strong ? undefined : "text-soft"}>
            {i.href ? <Link href={i.href} className="underline decoration-line underline-offset-4 hover:decoration-green">{i.label}</Link> : i.label}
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
            <Link href={i.href} aria-current={i.active ? "page" : undefined} className={clsx("inline-flex min-h-10 items-center rounded-md px-3.5 font-semibold", i.active ? "bg-forest text-ivory" : "text-soft hover:bg-leaf hover:text-forest")}>{i.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
