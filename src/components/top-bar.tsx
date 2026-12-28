"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Wordmark } from "@/components/brand";
import { HelpButton } from "@/components/help";
import { screens } from "@/lib/guide";

const parents: Record<string, string> = { "/attendance": "/employees", "/setup": "/" };
/** Where the arrow goes: up one level, never "wherever you were", so it is the same every time. */
export function parentOf(path: string, worker: boolean): { href: string; label: string } | null {
  if (["/", "/inventory", "/more", worker ? "/sales/open" : "/money"].includes(path)) return null;
  const up = path.split("/").slice(0, -1).join("/"), href = parents[path] ?? (up || "/more");
  if (href === "/more" && worker) return { href, label: "You" };
  return { href, label: screens.find((s) => s.path === href)?.name ?? "More" };
}

/**
 * The bar across the top of a phone. It is solid and touches the edge on purpose: newer iPhones
 * wash the top of an app with a pale blur unless something solid is already there.
 */
export function TopBar({ role }: { role: string }) {
  const path = usePathname(), router = useRouter(), worker = role === "worker";
  // a phone left overnight must not still show yesterday
  useEffect(() => {
    let left = 0;
    const turn = () => { if (document.visibilityState === "hidden") left = Date.now(); else if (left && Date.now() - left > 60_000) { left = 0; router.refresh(); } };
    document.addEventListener("visibilitychange", turn);
    return () => document.removeEventListener("visibilitychange", turn);
  }, [router]);
  const edge = <div data-chrome className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[max(8px,var(--top))] bg-surface lg:hidden" aria-hidden="true" />;
  if (path === "/sales/new") return edge; // the till has its own bar
  const back = parentOf(path, worker);
  return (
    <>
      {edge}
      <header data-chrome className="fixed inset-x-0 top-0 z-30 border-b border-line bg-surface pt-[var(--top)] lg:hidden">
        <div className="flex h-[3.25rem] items-center justify-between pl-2 pr-1.5">
          {back ? <Link href={back.href} aria-label={`Back to ${back.label}`} className="press flex min-h-11 items-center gap-0.5 rounded-md pr-3 font-semibold"><ChevronLeft className="size-6 text-rani" aria-hidden="true" />{back.label}</Link>
            : <Link href="/" aria-label="Phool Power, Today" className="flex min-h-11 items-center px-2"><Wordmark className="text-2xl" /></Link>}
          <HelpButton worker={worker} />
        </div>
      </header>
      <div data-chrome className="h-[calc(3.25rem+var(--top))] lg:hidden" aria-hidden="true" />
    </>
  );
}
