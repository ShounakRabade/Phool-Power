import { notFound } from "next/navigation";
import { z } from "zod";
import { BouquetForm } from "@/components/bouquet-form";
import { History } from "@/components/history";
import { fileUrl, must, shop } from "@/lib/data";
import type { Item, Size } from "@/lib/types";

export const metadata = { title: "Bouquet" };
export default async function BouquetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const isNew = id === "new";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const db = await shop();
  const [items, all] = await Promise.all([
    must<Item[]>(db.from("item_overview").select("*").order("category_sort").order("name")),
    must<{ category: string }[]>(db.from("bouquet_products").select("category")),
  ]);
  const categories = [...new Set(["Bouquets", ...all.map((a) => a.category)])];
  if (isNew) return <BouquetForm items={items} categories={categories} />;
  const [product, sizes] = await Promise.all([
    must<{ id: string; name: string; description: string | null; category: string; image_path: string | null; is_active: boolean } | null>(db.from("bouquet_products").select("*").eq("id", id).maybeSingle()),
    must<Size[]>(db.from("size_overview").select("*").eq("product_id", id).eq("is_active", true).order("sort")),
  ]);
  if (!product) notFound();
  return <><BouquetForm items={items} categories={categories} product={product} sizes={sizes} photo={await fileUrl("products", product.image_path)} /><History table="bouquet_products" id={id} /></>;
}
