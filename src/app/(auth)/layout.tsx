import type { ReactNode } from "react";
import { Bloom, Wordmark } from "@/components/brand";

const bed = [[8, 12, 26, 6], [70, 6, 18, 6], [38, 20, 34, 6], [82, 34, 30, 5], [14, 44, 20, 6], [54, 50, 40, 6], [26, 66, 30, 5], [80, 68, 22, 6], [6, 86, 34, 6], [48, 86, 24, 6], [74, 90, 36, 6]];
const colours = ["text-rose", "text-marigold", "text-sage", "text-rose", "text-ivory"];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="on-dark relative flex min-h-52 flex-col justify-end overflow-hidden bg-green p-6 text-ivory lg:min-h-0 lg:p-12">
        <div aria-hidden="true" className="absolute inset-0">
          {bed.map(([x, y, s, p], i) => (
            <span key={i} className={`absolute ${colours[i % colours.length]}`} style={{ left: `${x}%`, top: `${y}%`, width: `clamp(${s * 1.6}px, ${s / 3.2}vw, ${s * 4}px)`, transform: `translate(-50%, -50%) rotate(${i * 23}deg)` }}>
              <Bloom petals={p} className="w-full" centre={i % colours.length === 1 ? "var(--color-terracotta)" : undefined} />
            </span>
          ))}
        </div>
        <div className="relative -m-3 w-fit rounded-md bg-green p-3"><Wordmark className="text-[clamp(2.5rem,6vw,4.5rem)]" /></div>
      </div>
      <div className="flex items-start justify-center px-6 py-10 lg:items-center"><div className="w-full max-w-sm">{children}</div></div>
    </main>
  );
}
