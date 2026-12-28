"use client";
import { button } from "@/components/ui";
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="max-w-prose">
      <h1 className="text-3xl">This page could not load</h1>
      <p className="mt-2 text-soft">The shop database did not answer. Your records are safe. Check your connection and try again.</p>
      <button className={button("primary", "mt-5")} onClick={reset}>Try again</button>
    </div>
  );
}
