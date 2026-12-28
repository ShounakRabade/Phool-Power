import { PageHeader, Rows, Section } from "@/components/ui";
import { button } from "@/components/ui";
import { signOut } from "@/lib/auth-actions";
import { me } from "@/lib/data";
import { moreLinks } from "@/lib/links";

export const metadata = { title: "More" };
export default async function More() {
  const partner = await me();
  return (
    <>
      <PageHeader title="More" />
      <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">{moreLinks.map((g) => <Section key={g.title} title={g.title} className="mt-0"><Rows rows={g.links.map((l) => ({ key: l.href, href: l.href, title: l.label, meta: l.about }))} /></Section>)}</div>
      <div className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-5"><span>Signed in as <strong>{partner.full_name}</strong></span><form action={signOut}><button className={button("quiet")}>Sign out</button></form></div>
    </>
  );
}
