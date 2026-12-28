import type { ReactNode } from "react";
import { FloraSprite } from "@/components/flora";
import { BottomNav, Sidebar } from "@/components/nav";
import { OutboxProvider } from "@/components/outbox";
import { TopBar } from "@/components/top-bar";
import { me } from "@/lib/data";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const who = await me();
  return (
    <OutboxProvider who={who.id} top={<TopBar role={who.role} />}>
      <FloraSprite />
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-3 focus:text-white">Skip to content</a>
      <Sidebar name={who.full_name} role={who.role} />
      <main id="content" className="px-4 pb-[calc(6rem+var(--foot))] pt-5 has-[[data-till]]:p-0 md:px-8 lg:ml-60 lg:px-10 lg:pb-16 lg:pt-9"><div className="mx-auto max-w-6xl has-[[data-till]]:max-w-none">{children}</div></main>
      <BottomNav role={who.role} />
    </OutboxProvider>
  );
}
