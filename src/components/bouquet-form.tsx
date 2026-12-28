"use client";

import { Copy, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Field, FieldError, Label, NumberInput, useSave } from "@/components/form";
import { MaterialPicker, type Material } from "@/components/material-picker";
import { button, PageHeader } from "@/components/ui";
import { money } from "@/lib/format";
import type { Item, Size } from "@/lib/types";

type Draft = { key: number; id: string; name: string; selling_price: string; recipe: Material[] };

export function BouquetForm({ items, categories, product, sizes = [], photo }: { items: Item[]; categories: string[]; product?: { id: string; name: string; description: string | null; category: string; image_path: string | null; is_active: boolean }; sizes?: Size[]; photo?: string | null }) {
  const router = useRouter();
  const key = useRef(100);
  const [head, setHead] = useState({ name: product?.name ?? "", description: product?.description ?? "", category: product?.category ?? "Bouquets", image_path: product?.image_path ?? "", is_active: product?.is_active ?? true });
  const [list, setList] = useState<Draft[]>(() => sizes.length ? sizes.map((s, i) => ({ key: i, id: s.id, name: s.name, selling_price: String(s.selling_price), recipe: s.recipe.map((r) => ({ item_id: r.item_id, quantity: String(r.quantity) })) })) : [{ key: 0, id: "", name: "Small", selling_price: "", recipe: [] }]);
  const [uploading, setUploading] = useState(false);
  const { save, busy, error } = useSave("save_bouquet");
  const set = (k: number, patch: Partial<Draft>) => setList((l) => l.map((s) => (s.key === k ? { ...s, ...patch } : s)));
  const usedNames = list.map((s) => s.name);
  const nextName = ["Small", "Medium", "Large", "Grand"].find((n) => !usedNames.includes(n)) ?? "";
  // archived items stay visible in recipes that already use them
  const pickable = items.filter((i) => i.is_active || list.some((s) => s.recipe.some((r) => r.item_id === i.id)));

  return (
    <form noValidate onSubmit={(e) => {
      e.preventDefault();
      void save({ ...head, id: product?.id ?? "", sizes: list.map((s) => ({ id: s.id, name: s.name, selling_price: s.selling_price, recipe: s.recipe })) }, { success: product ? "Changes saved" : "Bouquet added", then: () => { router.push("/bouquets"); router.refresh(); } });
    }}>
      <PageHeader title={product?.name ?? "Add bouquet"} back={{ href: "/bouquets", label: "Products and bouquets" }} note={product ? "Changes apply to new sales only. Past sales keep the price, recipe and cost they were sold with." : undefined} />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1fr_1.5fr]">
        <div className="space-y-4">
          <Field spec={{ name: "name", label: "Name" }} value={head.name} onChange={(v) => setHead({ ...head, name: String(v) })} error={error?.fields?.name} />
          <div><Label htmlFor="b-cat">Category</Label><input id="b-cat" list="b-cats" className="control" value={head.category} onChange={(e) => setHead({ ...head, category: e.target.value })} /><datalist id="b-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></div>
          <Field spec={{ name: "description", label: "Description", type: "textarea", optional: true }} value={head.description} onChange={(v) => setHead({ ...head, description: String(v) })} />
          <Field spec={{ name: "image_path", label: "Photo", type: "file", bucket: "products", optional: true }} value={head.image_path} onChange={(v) => setHead({ ...head, image_path: String(v) })} onBusy={setUploading} />
          {photo && head.image_path === product?.image_path && (
            // signed, private URL
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={`${product?.name}`} className="max-h-64 w-full rounded-md object-cover" />
          )}
          <Field spec={{ name: "is_active", label: "On sale", type: "check" }} value={head.is_active} onChange={(v) => setHead({ ...head, is_active: Boolean(v) })} />
        </div>
        <div>
          <h2 className="mb-3 text-[1.375rem]">Sizes and recipes</h2>
          <ul className="space-y-4">
            {list.map((s, n) => {
              const missing = s.recipe.some((r) => items.find((i) => i.id === r.item_id)?.avg_cost == null);
              const cost = Number(s.recipe.reduce((t, r) => t + (Number(r.quantity) || 0) * (items.find((i) => i.id === r.item_id)?.avg_cost ?? 0), 0).toFixed(2));
              const price = Number(s.selling_price) || 0;
              return (
                <li key={s.key} className="rounded-lg border border-line bg-paper p-4 md:p-5">
                  <div className="mb-4 flex items-end gap-3">
                    <div className="min-w-0 flex-1"><Label htmlFor={`sn${s.key}`}>Size</Label><input id={`sn${s.key}`} className="control" value={s.name} aria-invalid={Boolean(error?.fields?.[`sizes.${n}.name`])} onChange={(e) => set(s.key, { name: e.target.value })} /></div>
                    <div className="w-32"><Label htmlFor={`sp${s.key}`}>Price</Label><NumberInput id={`sp${s.key}`} prefix="₹" value={s.selling_price} aria-invalid={Boolean(error?.fields?.[`sizes.${n}.selling_price`])} onChange={(v) => set(s.key, { selling_price: v })} /></div>
                    {list.length > 1 && <button type="button" aria-label={`Remove ${s.name || "size"}`} onClick={() => setList((l) => l.filter((x) => x.key !== s.key))} className="flex size-11 shrink-0 items-center justify-center text-soft hover:text-burgundy"><Trash2 className="size-4" /></button>}
                  </div>
                  <FieldError>{error?.fields?.[`sizes.${n}.name`] ?? error?.fields?.[`sizes.${n}.selling_price`]}</FieldError>
                  <p className="mb-2 text-sm font-semibold">What goes in one</p>
                  <MaterialPicker items={pickable} value={s.recipe} onChange={(recipe) => set(s.key, { recipe })} />
                  <p className="mt-4 border-t border-line pt-3 text-soft">
                    {!s.recipe.length ? "Without a recipe this size cannot be sold from the till." : missing ? "The margin will show once every item here has been bought at least once."
                      : <>Materials <strong className="text-ink">{money(cost)}</strong>. {price > 0 && <>Gross margin <strong className={price < cost ? "text-burgundy" : "text-ink"}>{money(Number((price - cost).toFixed(2)))}, {Math.round((1 - cost / price) * 100)}%</strong>.</>}</>}
                  </p>
                </li>
              );
            })}
          </ul>
          <button type="button" className={button("quiet", "mt-4")} onClick={() => setList((l) => [...l, { key: key.current++, id: "", name: nextName, selling_price: "", recipe: l.at(-1)?.recipe.map((r) => ({ ...r })) ?? [] }])}><Copy className="size-4" aria-hidden="true" />Add a size from the last recipe</button>
        </div>
      </div>
      <div className="mt-8 border-t border-line pt-5"><FieldError>{error?.message}</FieldError><button disabled={busy || uploading} className={button("primary", "mt-2 w-full sm:w-auto sm:min-w-52")}>{busy ? "Saving" : product ? "Save changes" : "Add bouquet"}</button></div>
    </form>
  );
}
