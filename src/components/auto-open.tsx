"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionForm, Sheet, type FormProps } from "@/components/form";

/** Opens a form as soon as the page loads, for links like "Record it" on Home. */
export function AutoOpen({ title, ...form }: FormProps & { title: string }) {
  const [open, setOpen] = useState(true);
  const router = useRouter();
  const close = () => { setOpen(false); router.replace("/expenses", { scroll: false }); };
  return <Sheet open={open} onOpenChange={(o) => !o && close()} title={title}><ActionForm {...form} onDone={close} /></Sheet>;
}
