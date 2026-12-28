import { Bloom, Wordmark } from "@/components/brand";

export const metadata = { title: "Offline" };
export default function Offline() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <Wordmark className="text-3xl" />
      <Bloom petals={2} className="mt-10 size-16 text-rose" />
      <h1 className="mt-4 text-3xl">You are offline</h1>
      <p className="mt-2 text-soft">Phool Power needs a connection so both partners always see the same stock and cash. Nothing you already saved is lost.</p>
      {/* a full page load on purpose: it retries the network */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <p className="mt-6"><a href="/" className="font-semibold text-green underline underline-offset-4">Try again</a></p>
    </main>
  );
}
