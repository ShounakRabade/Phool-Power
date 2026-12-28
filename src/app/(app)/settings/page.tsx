import { FormButton } from "@/components/form";
import { button, Figures, Notice, PageHeader, Rows, Section, Tag } from "@/components/ui";
import { me, must, partners, settings, shop } from "@/lib/data";
import { strings } from "@/lib/fields";
import { longDate, money, qty, today } from "@/lib/format";
import Link from "next/link";

export const metadata = { title: "Settings" };
export default async function Settings() {
  const [partner, db, info, owners] = await Promise.all([me(), shop(), settings(), partners()]);
  const [checks, reasons] = await Promise.all([
    must<{ check_name: string; ledger: number; records: number; ok: boolean }[]>(db.rpc("integrity_check")),
    must<{ id: number; reason: string | null }[]>(db.from("audit_logs").select("id, reason").eq("table_name", "business_settings").eq("action", "update").not("new_data->commencement_date", "is", null).limit(5)),
  ]);
  const wrong = checks.filter((c) => !c.ok);
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <div>
          <Section title="Shop" action={<FormButton tone="link" label="Edit" title="Edit shop details" op="save:business_settings" id="settings" submit="Save changes" success="Changes saved" initial={strings(info)} fields={[{ name: "business_name", label: "Name" }, { name: "phone", label: "Phone", type: "tel", optional: true }, { name: "address", label: "Address", type: "textarea", optional: true }, { name: "gstin", label: "GSTIN", optional: true }]} />}>
            <Figures items={[{ label: "Name", value: info.business_name }, { label: "Phone", value: info.phone ?? "Not added" }, { label: "Address", value: <span className="block max-w-56 whitespace-pre-line">{info.address ?? "Not added"}</span> }, { label: "GSTIN", value: info.gstin ?? "Not added" }]} />
          </Section>
          <Section title="Opening date" action={<FormButton tone="link" label="Change" title="Change the opening date" description="Every report starts from this day. Change it only to correct a mistake." op="change_commencement_date" submit="Change opening date" success="Opening date changed" initial={{ date: info.commencement_date }} fields={[{ name: "date", label: "Opening date", type: "date", max: today() }, { name: "reason", label: "Reason", type: "textarea" }]} />}>
            <p className="border-y border-line py-3"><strong>{longDate(info.commencement_date)}</strong>. Nothing can be dated before this day.{reasons.length > 0 && ` Changed ${reasons.length === 1 ? "once" : `${reasons.length} times`}, see History.`}</p>
          </Section>
          <Section title="Partners">
            <Rows rows={owners.map((p) => ({ key: p.id, title: <span className="flex gap-2">{p.full_name}{p.id === partner.id && <Tag tone="good">You</Tag>}</span>, meta: `${p.ownership_pct}% owner. ${p.phone ?? "No phone added"}`, action: <FormButton tone="quiet" className="px-3 text-sm" label="Edit" title="Edit partner" op="save:partners" id={p.id} submit="Save changes" success="Changes saved" initial={strings(p)} fields={[{ name: "full_name", label: "Name" }, { name: "phone", label: "Phone", type: "tel", optional: true }]} /> }))} />
          </Section>
          <Section title="Your login"><p className="border-y border-line py-3">{partner.email}. <Link href="/reset-password" className={button("link")}>Change password</Link></p></Section>
        </div>
        <div>
          <Section title="More settings"><Rows rows={[
            { key: "a", href: "/settings/accounts", title: "Accounts and transfers", meta: "Cash, UPI, bank, and moving money between them" }, { key: "l", href: "/settings/lists", title: "Categories", meta: "Stock and expense categories" },
            { key: "h", href: "/settings/history", title: "History", meta: "Who changed what, when and why" }, { key: "s", href: "/setup", title: "Shop setup", meta: "Go through the setup steps again" },
          ]} /></Section>
          <Section title="Do the books agree?">
            {wrong.length ? <Notice tone="bad">{wrong.length} {wrong.length === 1 ? "check does" : "checks do"} not match. Stop entering data and contact whoever maintains the app.</Notice> : <p className="mb-3">Yes. Every total matches the records behind it.</p>}
            <details className="border-y border-line py-3"><summary className="min-h-8 cursor-pointer font-semibold">See all {checks.length} checks</summary>
              <Figures className="mt-2 border-b-0" items={checks.map((c) => ({ label: c.check_name, value: <span className={c.ok ? undefined : "text-burgundy"}>{c.ok ? "" : `${qty(c.records)} against `}{c.check_name === "Stock quantity by batch" ? qty(c.ledger) : money(c.ledger)}</span> }))} /></details>
          </Section>
        </div>
      </div>
    </>
  );
}
