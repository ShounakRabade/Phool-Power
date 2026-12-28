import type { ReactNode } from "react";
import { Bouquet } from "@/components/bouquet";
import { Wordmark } from "@/components/brand";
import { FloraSprite } from "@/components/flora";
import type { Stem } from "@/lib/flora";

const s = (name: string, quantity: number, kind = "flower"): Stem => ({ item_id: name, name, quantity, kind });
const welcome = [s("Rani pink rose", 6), s("Sunflower", 4), s("White lily", 3), s("Baby's breath", 4), s("Fern leaves", 3), s("Kraft paper", 1, "material"), s("Rani pink ribbon", 1, "material")];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh pt-[max(8px,var(--top))] grid-rows-[auto_1fr] bg-surface lg:grid-cols-[1.15fr_1fr] lg:grid-rows-1 lg:pt-0">
      <FloraSprite />
      <div className="fixed inset-x-0 top-0 z-30 h-[max(8px,var(--top))] bg-surface lg:hidden" aria-hidden="true" />
      <div className="on-dark relative flex h-72 items-end overflow-hidden bg-wine p-6 text-white lg:h-auto lg:p-12">
        <Bouquet stems={welcome} live className="absolute -right-6 top-6 w-72 rotate-6 lg:inset-x-0 lg:top-[8vh] lg:mx-auto lg:w-[min(34rem,44vw)] lg:rotate-3" />
        <Wordmark className="relative text-[2.75rem] lg:text-[clamp(3.5rem,6vw,5.5rem)]" />
      </div>
      <div className="flex items-start justify-center px-6 py-10 lg:items-center"><div className="w-full max-w-sm">{children}</div></div>
    </main>
  );
}
