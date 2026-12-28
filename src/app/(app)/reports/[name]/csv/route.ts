import type { NextRequest } from "next/server";
import { toCsv } from "@/lib/csv";
import { must, shop } from "@/lib/data";
import { readRange } from "@/lib/range";
import { pnlRows, reports } from "@/lib/reports";

export async function GET(request: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const def = Object.hasOwn(reports, name) ? reports[name] : undefined;
  if (!def) return new Response("Unknown report", { status: 404 });
  const q = request.nextUrl.searchParams;
  const range = readRange({ from: q.get("from") ?? undefined, to: q.get("to") ?? undefined });
  const db = await shop();
  const data = await must<Record<string, unknown>[] | Record<string, number>>(db.rpc("report", { p_name: name, p_from: range.from, p_to: range.to }));
  const rows = name === "fin_pnl" ? pnlRows(data as Record<string, number>) : (data as Record<string, unknown>[]);
  const file = `phool-power-${name.replaceAll("_", "-")}${def.undated ? "" : `-${range.from}-to-${range.to}`}.csv`;
  return new Response(toCsv(def.columns, rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "no-store" } });
}
