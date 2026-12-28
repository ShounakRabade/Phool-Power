"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { check, type Op, type Result } from "@/lib/ops";
import { supabaseServer } from "@/lib/supabase/server";

type DbError = { code?: string; message: string; details?: string | null };

function explain(e: DbError): string {
  if (e.code?.startsWith("PP4")) return e.message; // written for people, in the database functions
  if (e.code === "23505") return /phone/.test(e.message) ? "Another customer already has this phone number" : "That name is already used";
  if (e.code === "42501" || e.code === "PGRST301") return "Your session has ended. Sign in again.";
  if (e.code === "40P01" || e.code === "40001") return "Someone else was saving at the same moment. Try again.";
  console.error("Database error", e.code, e.message, e.details);
  return "This could not be saved. Nothing was changed. Try again, and check Settings if it keeps happening.";
}

/** Every write in the app goes through here. */
export async function run(op: Op, values: Record<string, unknown>, id?: string): Promise<Result> {
  const checked = check(op, values);
  if (!checked.ok) return checked;
  const db = await supabaseServer();
  try {
    if (op.startsWith("save:")) {
      const table = op.slice(5) as "customers";
      // empty form fields become NULL; low stock is a number that defaults to zero
      const row = Object.fromEntries(Object.entries(checked.data).map(([k, v]) => [k, v === "" ? (k === "low_stock_threshold" ? 0 : null) : v])) as { full_name: string };
      if (id !== undefined && !z.union([z.uuid(), z.literal("settings")]).safeParse(id).success) return { ok: false, message: "Unknown record" };
      const q = id ? db.from(table).update(row).eq("id", id === "settings" ? (true as never) : id) : db.from(table).insert(row);
      const { data, error } = await q.select("id").maybeSingle();
      if (error) return { ok: false, message: explain(error) };
      if (!data) return { ok: false, message: "This record could not be found. Reload the page." };
      revalidatePath("/", "layout");
      return { ok: true, id: String(data.id) };
    }
    const { data, error } = await db.rpc(op as "create_sale", { p: checked.data as never });
    if (error) return { ok: false, message: explain(error) };
    revalidatePath("/", "layout");
    return { ok: true, id: data == null ? null : String(data) };
  } catch (e) {
    console.error("Request failed", e);
    return { ok: false, message: "The shop database could not be reached. Check your connection and try again." };
  }
}

export async function deleteUnit(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Unknown unit" };
  const db = await supabaseServer();
  const { error, count } = await db.from("inventory_item_units").delete({ count: "exact" }).eq("id", id);
  if (error) return { ok: false, message: explain(error) };
  if (!count) return { ok: false, message: "This unit was already removed" };
  revalidatePath("/", "layout");
  return { ok: true, id };
}
