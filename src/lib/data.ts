import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { AccountOption, PartnerOption } from "@/lib/types";
import { supabaseServer } from "@/lib/supabase/server";

/** Unwraps a query, turning a database failure into the page's error screen instead of an empty page. */
export async function must<T>(query: PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`${error.code ?? ""} ${error.message}`.trim());
  return data as T;
}

/** The signed-in partner. Every page calls this before reading anything. */
export const me = cache(async () => {
  const db = await supabaseServer();
  const { data } = await db.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const profile = await must<{ partner: PartnerOption } | null>(
    db.from("profiles").select("partner:partners(id, slot, full_name)").eq("id", data.claims.sub).maybeSingle(),
  );
  if (!profile) redirect("/login?denied=1");
  return { ...profile.partner, email: String(data.claims.email ?? "") };
});

/** Database client for a page, after checking who is asking. */
export async function shop() {
  await me();
  return supabaseServer();
}

export const settings = cache(async () => {
  const db = await shop();
  return must<{ business_name: string; commencement_date: string; phone: string | null; address: string | null; gstin: string | null; skipped_setup_steps: string[] }>(
    db.from("business_settings").select("business_name, commencement_date, phone, address, gstin, skipped_setup_steps").single(),
  );
});
export const accounts = cache(async () => {
  const db = await shop();
  return must<AccountOption[]>(db.from("cash_accounts").select("id, name, kind, balance, is_active").order("sort").order("name"));
});
export const partners = cache(async () => {
  const db = await shop();
  return must<PartnerOption[]>(db.from("partners").select("id, slot, full_name, phone, ownership_pct").order("slot"));
});

export async function fileUrl(bucket: "receipts" | "products", path: string | null) {
  if (!path) return null;
  const db = await supabaseServer();
  const { data } = await db.storage.from(bucket).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
export async function fileUrls(bucket: "receipts" | "products", paths: (string | null)[]): Promise<Record<string, string>> {
  const wanted = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (!wanted.length) return {};
  const db = await supabaseServer();
  const { data } = await db.storage.from(bucket).createSignedUrls(wanted, 3600);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl!]));
}
