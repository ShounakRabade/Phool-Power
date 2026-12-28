import Link from "next/link";
import { button } from "@/components/ui";
import { setupLeft, setupSteps, type SetupStatus } from "@/lib/setup";

export function SetupProgress({ status }: { status: SetupStatus }) {
  const left = setupLeft(status);
  if (!left.length) return null;
  return (
    <section className="mb-8 flex flex-wrap items-center justify-between gap-5 rounded-lg bg-pollen p-6" aria-labelledby="setup">
      <div>
        <h2 id="setup" className="text-xl">Set up the shop</h2>
        <p className="mt-1">{setupSteps.length - left.length} of {setupSteps.length} done. Next: {left[0].title.toLowerCase()}.</p>
      </div>
      <Link href="/setup" className={button("primary")}>{left.length === setupSteps.length ? "Start setup" : "Continue setup"}</Link>
    </section>
  );
}
