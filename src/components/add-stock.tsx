"use client";

import { ChevronRight, Flower2, PackageCheck, Plus, ShoppingBasket } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionForm, Sheet, type FieldSpec } from "@/components/form";
import { button } from "@/components/ui";

const row = "press flex min-h-18 w-full items-center gap-4 rounded-lg border border-line p-3.5 text-left hover:border-field";
const face = "flex size-12 shrink-0 items-center justify-center rounded-md bg-rani-tint text-rani";
/** One door for everything that comes in, so nobody has to know which form is the right one. */
export function AddStock({ fields, start = false }: { fields: FieldSpec[]; start?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<"" | "choose" | "new">(start ? "new" : "");
  const close = () => { setOpen(""); if (start) router.replace("/inventory", { scroll: false }); };
  const say = (title: string, about: string) => <><span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="block text-sm text-soft">{about}</span></span><ChevronRight className="size-4 shrink-0 text-field" aria-hidden="true" /></>;
  return (
    <>
      <button type="button" onClick={() => setOpen("choose")} className={button("primary")}><Plus className="size-5" aria-hidden="true" />Add stock</button>
      <Sheet open={open === "choose"} onOpenChange={(o) => !o && close()} title="What came in?">
        <div className="space-y-2.5">
          <Link href="/trips/new" className={row}><span className={face}><ShoppingBasket className="size-6" strokeWidth={1.75} aria-hidden="true" /></span>{say("From the market", "Flowers and wraps you went and bought, with the fuel")}</Link>
          <Link href="/purchases/new" className={row}><span className={face}><PackageCheck className="size-6" strokeWidth={1.75} aria-hidden="true" /></span>{say("Delivered by a supplier", "Something with a bill, paid now or later")}</Link>
          <button type="button" onClick={() => setOpen("new")} className={row}><span className={face}><Flower2 className="size-6" strokeWidth={1.75} aria-hidden="true" /></span>{say("Something new", "A flower or material that has no bucket yet")}</button>
        </div>
      </Sheet>
      <Sheet open={open === "new"} onOpenChange={(o) => !o && close()} title="Add a flower or material" description="It starts empty. Record a market trip to fill it.">
        <ActionForm op="save:inventory_items" fields={fields} submit="Add item" success="Item added" initial={{ stock_unit: "stem" }} goTo="/inventory/[id]" onDone={() => setOpen("")} />
      </Sheet>
    </>
  );
}
