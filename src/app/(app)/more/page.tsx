import { LogOut } from "lucide-react";
import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { button, Section } from "@/components/ui";
import { me } from "@/lib/data";
import { signOut } from "@/lib/auth-actions";
import { groups, pending } from "@/lib/links";

export const metadata = { title: "More" };
export default async function More() {
  const who = await me();
  const shown = who.role === "worker" ? [{ title: "Selling", links: [pending] }] : groups;
  return (
    <>
      <div className="mb-8 flex items-center justify-between gap-4">
        <div><Wordmark className="text-3xl" /><p className="mt-2 text-soft">{who.role === "admin" ? "Admin" : `${who.full_name}, ${who.role}`}</p></div>
        <form action={signOut}><button className={button("quiet")}><LogOut className="size-4" aria-hidden="true" />Sign out</button></form>
      </div>
      <div className="grid gap-x-8 md:grid-cols-2">
        {shown.map((g) => (
          <Section key={g.title} title={g.title} className="mt-6 first:mt-0 md:nth-2:mt-0">
            <ul className="grid grid-cols-2 gap-2">
              {g.links.map(({ href, label, about, icon: Icon }) => (
                <li key={href}><Link href={href} className="press panel flex h-full min-h-28 flex-col p-4 hover:border-field"><Icon className="mb-3 size-6 text-rani" strokeWidth={1.75} aria-hidden="true" /><span className="font-semibold leading-tight">{label}</span><span className="mt-1 text-sm leading-snug text-soft">{about}</span></Link></li>
              ))}
            </ul>
          </Section>
        ))}
      </div>
      <p className="mt-8 text-soft">Signed in as {who.role === "admin" ? "the admin" : who.email}. <Link href="/reset-password" className={button("link")}>Change password</Link></p>
    </>
  );
}
