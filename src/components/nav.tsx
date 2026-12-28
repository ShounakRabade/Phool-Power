"use client";

import clsx from "clsx";
import { ClipboardList, Flower2, House, LayoutGrid, Plus, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/brand";
import { button } from "@/components/ui";
import { signOut } from "@/lib/auth-actions";
import { moreLinks } from "@/lib/links";

const main = [
  { href: "/", label: "Home", icon: House },
  { href: "/sales", label: "Sales", icon: ClipboardList },
  { href: "/inventory", label: "Inventory", icon: Flower2 },
  { href: "/customers", label: "Customers", icon: Users },
];
const under = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function Sidebar({ name }: { name: string }) {
  const path = usePathname();
  const link = (href: string, label: string, Icon?: typeof House) => (
    <li key={href}>
      <Link href={href} aria-current={under(path, href) ? "page" : undefined} className={clsx("flex min-h-9 items-center gap-3 rounded-md px-3 font-medium", under(path, href) ? "bg-ivory text-forest" : "text-ivory/85 hover:bg-ivory/10")}>
        {Icon && <Icon className="size-[1.1rem]" aria-hidden="true" />}{label}
      </Link>
    </li>
  );
  return (
    <aside className="on-dark scroll-quiet fixed inset-y-0 left-0 z-30 hidden w-60 flex-col overflow-y-auto bg-forest px-4 py-6 text-ivory lg:flex">
      <Link href="/" className="mb-7 px-3"><Wordmark className="text-[1.65rem]" /></Link>
      <Link href="/sales/new" className={button("marigold", "mb-5 w-full")}><Plus className="size-4" aria-hidden="true" />New sale</Link>
      <nav aria-label="Main" className="flex-1">
        <ul className="space-y-0.5">{main.map((m) => link(m.href, m.label, m.icon))}</ul>
        {moreLinks.map((g) => (
          <div key={g.title} className="mt-5">
            <p className="px-3 pb-1 text-sm text-sage">{g.title}</p>
            <ul className="space-y-0.5">{g.links.map((l) => link(l.href, l.label))}</ul>
          </div>
        ))}
      </nav>
      <div className="mt-6 border-t border-ivory/15 px-3 pt-4 text-sm">
        <p className="truncate">{name}</p>
        <form action={signOut}><button className="min-h-9 text-sage underline-offset-4 hover:underline">Sign out</button></form>
      </div>
    </aside>
  );
}

export function BottomNav() {
  const path = usePathname();
  if (path === "/sales/new") return null; // the till uses the whole screen
  const more = !main.some((m) => under(path, m.href));
  return (
    <>
      {["/", "/sales"].includes(path) && (
        <Link href="/sales/new" className={button("marigold", "no-print fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 min-h-13 px-5 shadow-[0_4px_16px_rgb(35_53_42/0.22)] lg:hidden")}><Plus className="size-5" aria-hidden="true" />New sale</Link>
      )}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {[...main, { href: "/more", label: "More", icon: LayoutGrid }].map(({ href, label, icon: Icon }) => {
            const active = href === "/more" ? more : under(path, href);
            return (
              <li key={href}>
                <Link href={href} aria-current={active ? "page" : undefined} className={clsx("flex h-16 flex-col items-center justify-center gap-1 text-[0.8125rem] font-semibold", active ? "text-green" : "text-soft")}>
                  <span className={clsx("flex h-7 w-12 items-center justify-center rounded-full", active && "bg-leaf")}><Icon className="size-5" aria-hidden="true" /></span>{label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
