import { Bloom, Wordmark } from "@/components/brand";
import { FloraSprite } from "@/components/flora";

export const metadata = { title: "Offline" };
export default function Offline() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <FloraSprite />
      <Wordmark className="text-3xl" />
      <Bloom petals={2} className="mt-10 size-16 text-rani" />
      <h1 className="mt-4 text-3xl">You are offline</h1>
      <p className="mt-2 text-soft">Phool Power needs a connection so everyone sees the same stock and cash. Sales you had already logged are kept on this phone and are sent when you are back.</p>
      <ul className="mt-4 list-disc space-y-1.5 pl-5 text-soft">
        <li>Turn mobile data off and on, or join the shop&apos;s wifi.</li>
        <li>Customers waiting? Write the amount and Cash or UPI on paper. Log them when you are back, with the right day.</li>
        <li>Do not clear the browser or remove the app. Unsent sales live on this phone.</li>
      </ul>
      {/* a full page load on purpose: it retries the network */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <p className="mt-6"><a href="/" className="font-semibold text-rani underline underline-offset-4">Try again</a></p>
    </main>
  );
}
