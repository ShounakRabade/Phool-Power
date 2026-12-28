"use client";

import clsx from "clsx";
import { CircleHelp, LayoutGrid, LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/brand";
import { HelpButton } from "@/components/help";
import { button } from "@/components/ui";
import { signOut } from "@/lib/auth-actions";
import { groups, home, money, pending, stock, type NavLink } from "@/lib/links";

const under = (path: string, href: string) => (href === "/" ? path === "/" : href === "/sales" ? path === href || /^\/sales\/[0-9a-f]{8}-/.test(path) : path === href || path.startsWith(`${href}/`));

export function Sidebar({ name, role }: { name: string; role: string }) {
  const path = usePathname();
  const worker = role === "worker";
  const link = ({ href, label, icon: Icon }: NavLink) => (
    <li key={href}>
      <Link href={href} aria-current={under(path, href) ? "page" : undefined} className={clsx("flex min-h-9 items-center gap-2.5 rounded-md px-3 font-medium transition-colors", under(path, href) ? "bg-mist font-semibold text-ink" : "text-soft hover:bg-mist/70 hover:text-ink")}>
        <Icon className={clsx("size-[1.125rem]", under(path, href) && "text-rani")} strokeWidth={1.75} aria-hidden="true" />{label}
      </Link>
    </li>
  );
  return (
    <aside className="scroll-quiet fixed inset-y-0 left-0 z-30 hidden w-60 flex-col overflow-y-auto border-r border-line bg-surface px-4 py-6 lg:flex">
      <Link href="/" className="mb-6 px-3"><Wordmark className="text-[1.75rem]" /></Link>
      <Link href="/sales/new" className={button("primary", "mb-5 min-h-12 w-full")}><Plus className="size-5" aria-hidden="true" />Sell</Link>
      <nav aria-label="Main" className="flex-1">
        <ul className="space-y-0.5">{(worker ? [home, stock, pending] : [home, stock, money]).map(link)}</ul>
        {!worker && groups.map((g) => (
          <div key={g.title} className="mt-5">
            <p className="px-3 pb-1 text-sm text-faint">{g.title}</p>
            <ul className="space-y-0.5">{g.links.map(link)}</ul>
          </div>
        ))}
      </nav>
      <HelpButton worker={worker} className="mt-6 min-h-11 gap-2.5 rounded-md border border-line px-3 font-semibold hover:bg-mist"><CircleHelp className="size-[1.125rem] text-rani" strokeWidth={1.75} aria-hidden="true" />Help with this screen</HelpButton>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pl-3 pt-3">
        <span className="min-w-0"><span className="block truncate font-semibold">{name}</span>{role !== "admin" && <span className="block text-sm capitalize text-soft">{role}</span>}</span>
        <form action={signOut}><button aria-label="Sign out" title="Sign out" className="press flex size-11 items-center justify-center rounded-md text-soft hover:bg-mist"><LogOut className="size-[1.125rem]" strokeWidth={1.75} /></button></form>
      </div>
    </aside>
  );
}

export function BottomNav({ role }: { role: string }) {
  const path = usePathname();
  if (path === "/sales/new") return null; // selling uses the whole screen
  const worker = role === "worker";
  const more: NavLink = { href: "/more", label: worker ? "You" : "More", about: "", icon: LayoutGrid };
  const tabs = [home, stock, worker ? pending : money];
  const item = ({ href, label, icon: Icon }: NavLink) => {
    const active = href === "/more" ? !tabs.some((m) => under(path, m.href)) : under(path, href);
    return (
      <li key={href}>
        <Link href={href} aria-current={active ? "page" : undefined} className={clsx("press flex h-16 flex-col items-center justify-center gap-1 text-[0.8125rem] font-semibold", active ? "text-rani" : "text-soft")}>
          <Icon className="size-[1.375rem]" strokeWidth={active ? 2 : 1.75} aria-hidden="true" />{label}
        </Link>
      </li>
    );
  };
  return (
    <nav data-chrome aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[var(--foot)] lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {item(tabs[0])}{item(tabs[1])}
        <li className="flex justify-center px-1"><Link href="/sales/new" className="press my-1.5 flex w-full max-w-[4.75rem] flex-col items-center justify-center gap-0.5 rounded-[14px] bg-rani text-[0.8125rem] font-semibold text-white"><Plus className="size-6" strokeWidth={2.25} aria-hidden="true" />Sell</Link></li>
        {item(tabs[2])}{item(more)}
      </ul>
    </nav>
  );
}
