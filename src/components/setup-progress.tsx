import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { setupLeft, setupSteps, type SetupStatus } from "@/lib/setup";

export function SetupProgress({ status }: { status: SetupStatus }) {
  const left = setupLeft(status), done = setupSteps.length - left.length;
  if (!left.length) return null;
  return (
    <Link href="/setup" className="press panel flex items-center gap-4 p-4 hover:border-field">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Finish setting up the shop</span>
        <span className="block text-sm text-soft">{done} of {setupSteps.length} done. Next: {left[0].title.toLowerCase()}</span>
        <span className="mt-2 flex gap-1" aria-hidden="true">{setupSteps.map((s, i) => <span key={s.key} className={`h-1.5 flex-1 rounded-full ${i < done ? "bg-rani" : "bg-mist"}`} />)}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-field" aria-hidden="true" />
    </Link>
  );
}
