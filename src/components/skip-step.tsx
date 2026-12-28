"use client";
import { useSave } from "@/components/form";
import { button } from "@/components/ui";

export function SkipStep({ step, skipped }: { step: string; skipped: string[] }) {
  const { save, busy, error } = useSave("save:business_settings");
  const on = skipped.includes(step);
  return <button type="button" disabled={busy} className={button("quiet")} onClick={() => save({ skipped_setup_steps: on ? skipped.filter((s) => s !== step) : [...skipped, step] }, { id: "settings" })}>{error ? "Try again" : on ? "Bring back" : "Skip"}</button>;
}
