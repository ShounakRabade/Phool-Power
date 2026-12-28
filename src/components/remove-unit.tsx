"use client";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { deleteUnit } from "@/lib/actions";

export function RemoveUnit({ id, name }: { id: string; name: string }) {
  const [busy, start] = useTransition();
  const router = useRouter();
  return (
    <button type="button" disabled={busy} aria-label={`Remove ${name}`} className="flex size-11 items-center justify-center text-soft hover:text-burgundy"
      onClick={() => start(async () => { const r = await deleteUnit(id).catch(() => ({ ok: false as const, message: "No connection. Try again." })); if (r.ok) toast.success("Unit removed"); else toast.error(r.message); router.refresh(); })}><X className="size-4" /></button>
  );
}
