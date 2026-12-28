import { ChevronRight, LogOut } from "lucide-react";
import Link from "next/link";
import { FeelSwitches } from "@/components/feel";
import { FormButton } from "@/components/form";
import { button, Section } from "@/components/ui";
import { me } from "@/lib/data";
import { called } from "@/lib/format";
import { signOut } from "@/lib/auth-actions";
import { groups, guide, pending } from "@/lib/links";

export const metadata = { title: "More" };
export default async function More() {
  const who = await me();
  const shown = who.role === "worker" ? [{ title: "Selling", links: [pending] }] : groups;
  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="min-w-0"><h1 className="text-[1.75rem]">{who.role === "admin" ? "Admin" : called(who.full_name)}</h1>{who.role !== "admin" && <p className="flex flex-wrap items-center gap-x-3 text-soft"><span className="capitalize">{who.role}</span><FormButton tone="link" label="Change your name" title="Your name in the app" description="Everyone sees this name on sales, hours and the money page. Your sign-in email stays the same." op="set_my_name" submit="Save name" success="Name changed" initial={{ full_name: who.full_name }} fields={[{ name: "full_name", label: "Name" }]} /></p>}</div>
        <form action={signOut}><button className={button("quiet")}><LogOut className="size-4" aria-hidden="true" />Sign out</button></form>
      </div>
      <Link href={guide.href} className="press on-dark mb-7 flex items-center gap-4 rounded-lg bg-wine p-4 text-white"><guide.icon className="size-7 shrink-0 text-blush" strokeWidth={1.75} aria-hidden="true" /><span className="min-w-0 flex-1"><span className="block text-lg font-semibold leading-tight">How to do anything</span><span className="block text-sm text-blush">Search, or see what to do when something goes wrong</span></span><ChevronRight className="size-5 shrink-0 text-blush" aria-hidden="true" /></Link>
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
        {shown.map((g) => (
          <Section key={g.title} title={g.title} className="mt-0">
            <ul className="panel divide-y divide-line px-2">
              {g.links.map(({ href, label, about, icon: Icon }) => (
                <li key={href}><Link href={href} className="press flex min-h-15 items-center gap-3.5 rounded-sm px-2 py-2 hover:bg-mist/60"><Icon className="size-[1.375rem] shrink-0 text-rani" strokeWidth={1.75} aria-hidden="true" /><span className="min-w-0 flex-1"><span className="block font-semibold leading-tight">{label}</span><span className="block text-sm leading-snug text-soft">{about}</span></span><ChevronRight className="size-4 shrink-0 text-field" aria-hidden="true" /></Link></li>
              ))}
            </ul>
          </Section>
        ))}
      </div>
      <Section title="Sounds and petals"><div className="max-w-xl"><FeelSwitches /></div></Section>
      <p className="mt-8 text-soft">Signed in as {who.role === "admin" ? "the admin" : who.email}. <Link href="/reset-password" className={button("link")}>Change password</Link></p>
    </>
  );
}
