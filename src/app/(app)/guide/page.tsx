import { GuideBook } from "@/components/guide-book";
import { PageHeader } from "@/components/ui";
import { me } from "@/lib/data";

export const metadata = { title: "Guide" };
export default async function Guide() {
  const who = await me();
  return (
    <>
      <PageHeader title="How to do anything" note="Search, or tap a question. The ? at the top of every screen opens the part that belongs to it." />
      <GuideBook who={who.id} worker={who.role === "worker"} />
    </>
  );
}
