import clsx from "clsx";
import Link from "next/link";
import { button } from "@/components/ui";
import { presets, type Range } from "@/lib/range";

/** Presets as links and a plain GET form, so every view has a shareable address. */
export function RangePicker({ range, opened, path, keep = {} }: { range: Range; opened: string; path: string; keep?: Record<string, string> }) {
  return (
    <div className="no-print mb-6">
      <div className="scroll-quiet -mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {presets(opened).map((p) => {
          const on = p.from === range.from && p.to === range.to;
          return <Link key={p.label} scroll={false} href={`${path}?${new URLSearchParams({ ...keep, from: p.from, to: p.to })}`} aria-current={on ? "true" : undefined} className={clsx("inline-flex min-h-10 shrink-0 items-center rounded-md px-3 text-sm font-semibold", on ? "bg-forest text-ivory" : "text-soft hover:bg-leaf")}>{p.label}</Link>;
        })}
      </div>
      <form action={path} className="mt-2 flex max-w-md items-end gap-2" key={`${range.from}${range.to}`}>
        {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <label className="min-w-0 flex-1 text-sm font-semibold">From<input type="date" name="from" defaultValue={range.from} className="control mt-1 px-2 font-normal" /></label>
        <label className="min-w-0 flex-1 text-sm font-semibold">To<input type="date" name="to" defaultValue={range.to} className="control mt-1 px-2 font-normal" /></label>
        <button className={button("quiet", "px-3")}>Show</button>
      </form>
    </div>
  );
}
