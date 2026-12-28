import type { ReactNode } from "react";
import { BottomNav, Sidebar } from "@/components/nav";
import { me } from "@/lib/data";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const partner = await me();
  return (
    <>
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-forest focus:px-4 focus:py-3 focus:text-ivory">Skip to content</a>
      <Sidebar name={partner.full_name} />
      <main id="content" className="px-4 pb-28 pt-6 md:px-8 lg:ml-60 lg:px-10 lg:pb-16 lg:pt-10"><div className="mx-auto max-w-6xl">{children}</div></main>
      <BottomNav />
    </>
  );
}
