import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { FloraSprite } from "@/components/flora";
import { button } from "@/components/ui";
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center px-6">
      <FloraSprite /><Wordmark className="text-3xl" />
      <h1 className="mt-8 text-3xl">Nothing here</h1>
      <p className="mb-5 mt-2 text-soft">This page does not exist, or the record was never saved.</p>
      <Link href="/" className={button()}>Go to Today</Link>
    </main>
  );
}
