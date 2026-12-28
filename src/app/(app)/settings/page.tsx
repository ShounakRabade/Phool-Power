import { FormButton } from "@/components/form";
import { UsualHours } from "@/components/usual-hours";
import { button, Figures, Notice, PageHeader, Rows, Section, Tag } from "@/components/ui";
import { me, must, partners, settings, shop } from "@/lib/data";
import { strings } from "@/lib/fields";
import { dateTime, longDate, money, qty, today } from "@/lib/format";
import Link from "next/link";

export const metadata = { title: "Settings" };
type Access = { id: string; full_name: string; role: "partner" | "admin" | "worker"; is_active: boolean; email: string | null; has_login: boolean; last_seen: string | null };
const can = { partner: "Everything", admin: "Everything", worker: "Selling, stock levels and freshness. No costs, profit or partner money" };

export default async function Settings() {
  const [partner, db, info, owners] = await Promise.all([me(), shop(), settings(), partners()]);
  const [checks, reasons, people] = await Promise.all([
    must<{ check_name: string; ledger: number; records: number; ok: boolean }[]>(db.rpc("integrity_check")),
    must<{ id: number; reason: string | null }[]>(db.from("audit_logs").select("id, reason").eq("table_name", "business_settings").eq("action", "update").not("new_data->commencement_date", "is", null).limit(5)),
    must<Access[]>(db.rpc("member_list")),
  ]);
  const boss = partner.role === "admin", mayEdit = (p: Access) => p.role !== "admin" && (boss || p.role === "worker" || p.id === partner.id);
  const wrong = checks.filter((c) => !c.ok);
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <div>
          <Section title="Shop" action={<FormButton tone="link" label="Edit" title="Edit shop details" op="save:business_settings" id="settings" submit="Save changes" success="Changes saved" initial={strings(info)} fields={[{ name: "business_name", label: "Name" }, { name: "phone", label: "Phone", type: "tel", optional: true }, { name: "address", label: "Address", type: "textarea", optional: true }, { name: "gstin", label: "GSTIN", optional: true }]} />}>
            <Figures items={[{ label: "Name", value: info.business_name }, { label: "Phone", value: info.phone ?? "Not added" }, { label: "Address", value: <span className="block max-w-56 whitespace-pre-line">{info.address ?? "Not added"}</span> }, { label: "GSTIN", value: info.gstin ?? "Not added" }]} />
          </Section>
          <div id="hours" className="scroll-mt-20"><Section title="Opening hours"><UsualHours opens={info.opens_at.slice(0, 5)} closes={info.closes_at.slice(0, 5)} /></Section></div>
          <Section title="Opening date" action={<FormButton tone="link" label="Change" title="Change the opening date" description="Every report starts from this day. Change it only to correct a mistake." op="change_commencement_date" submit="Change opening date" success="Opening date changed" initial={{ date: info.commencement_date }} fields={[{ name: "date", label: "Opening date", type: "date", max: today() }, { name: "reason", label: "Reason", type: "textarea" }]} />}>
            <p className="panel px-4 py-3"><strong>{longDate(info.commencement_date)}</strong>. Nothing can be dated before this day.{reasons.length > 0 && ` Changed ${reasons.length === 1 ? "once" : `${reasons.length} times`}, see History.`}</p>
          </Section>
          <Section title="Who can sign in" action={<FormButton tone="link" label="Add a worker" title="Add a worker" description="They can sell, check freshness and see how much is in the buckets. They never see costs, profit or partner money." op="save_member" submit="Add worker" success="Worker added" fields={[{ name: "full_name", label: "Name" }, { name: "email", label: "Email they will sign in with", type: "email", hint: "Then create their login with this email. The setup guide shows how." }]} />}>
            <Rows rows={people.map((p) => ({ key: p.id, faded: !p.is_active, title: <span className="flex flex-wrap items-center gap-2">{p.full_name}{p.id === partner.id && <Tag tone="good">You</Tag>}{!p.is_active && <Tag>Switched off</Tag>}{p.is_active && !p.has_login && <Tag tone="warn">{p.email || p.role === "admin" ? "No login yet" : "No email yet"}</Tag>}</span>,
              meta: <>{p.role !== "admin" && <><span className="capitalize">{p.role}</span>{p.email ? `, ${p.email}` : ""}. </>}{p.role === "worker" ? `${can.worker}.` : p.last_seen ? `Last signed in ${dateTime(p.last_seen)}.` : `${can[p.role]}.`}</>,
              action: mayEdit(p) ? <FormButton tone="quiet" className="px-3 text-sm" label="Edit" title={`Edit ${p.full_name}`} description={p.id === partner.id ? "To change your own email, ask someone else who can." : "Changing the email stops the old login at once."} op="save_member" submit="Save changes" success="Changes saved" extra={{ id: p.id, ...(p.role === "partner" || p.id === partner.id ? { is_active: true } : {}), ...(p.id === partner.id ? { email: p.email ?? "" } : {}) }} initial={{ full_name: p.full_name, email: p.email ?? "", is_active: p.is_active }}
                fields={[{ name: "full_name", label: "Name" }, ...(p.id === partner.id ? [] : [{ name: "email", label: "Email", type: "email" as const, optional: true }]), ...(p.role === "partner" || p.id === partner.id ? [] : [{ name: "is_active", label: "Can sign in", type: "check" as const }])]} /> : undefined }))} />
          </Section>
          <Section title="Bargaining" action={<FormButton tone="link" label="Change" title="Lowest price" description="The till turns red below this. It never stops a sale: the seller decides." op="save:business_settings" id="settings" submit="Save" success="Saved" initial={{ min_margin_pct: String(info.min_margin_pct) }} fields={[{ name: "min_margin_pct", label: "At least this much above cost", type: "number", unit: "%" }]} />}>
            <p className="panel px-4 py-3">{info.min_margin_pct > 0 ? <>The till warns below <strong>cost plus {qty(info.min_margin_pct)}%</strong>. A worker sees that lowest price too, so they can bargain without you.</> : <>The till warns you below <strong>what the flowers cost</strong>. Workers get no warning until you set a margin, because the cost itself is hidden from them.</>}</p>
          </Section>
          <Section title="Ownership">
            <Rows rows={owners.map((p) => ({ key: p.id, title: <span className="flex gap-2">{p.full_name}{p.id === partner.partner_id && <Tag tone="good">You</Tag>}</span>, meta: `${p.legal_name && p.legal_name !== p.full_name ? `${p.legal_name}. ` : ""}${p.ownership_pct}% owner. ${p.phone ?? "No phone added"}`, action: <FormButton tone="quiet" className="px-3 text-sm" label="Edit" title="Edit partner" op="save:partners" id={p.id} submit="Save changes" success="Changes saved" initial={strings(p)} fields={[{ name: "full_name", label: "Name in the app" }, { name: "legal_name", label: "Full name on paper", optional: true }, { name: "phone", label: "Phone", type: "tel", optional: true }]} /> }))} />
          </Section>
          <Section title="Your login"><p className="panel px-4 py-3">{boss ? "Admin" : partner.email}. <Link href="/reset-password" className={button("link")}>Change password</Link></p></Section>
        </div>
        <div>
          <Section title="More settings"><Rows rows={[
            { key: "a", href: "/settings/accounts", title: "Accounts", meta: "Cash, whose UPI, bank, and which ones show when selling" }, { key: "l", href: "/settings/lists", title: "Categories", meta: "Stock and expense categories" },
            { key: "h", href: "/settings/history", title: "History", meta: "Who changed what, when and why" }, { key: "s", href: "/setup", title: "Shop setup", meta: "Go through the setup steps again" },
          ]} /></Section>
          <Section title="Do the books agree?">
            {wrong.length ? <Notice tone="bad">{wrong.length} {wrong.length === 1 ? "check does" : "checks do"} not match. Stop entering data and contact whoever maintains the app.</Notice> : <p className="mb-3">Yes. Every total matches the records behind it.</p>}
            <details className="panel px-4 py-3"><summary className="min-h-8 cursor-pointer font-semibold">See all {checks.length} checks</summary>
              <Figures className="mt-2 border-b-0" items={checks.map((c) => ({ label: c.check_name, value: <span className={c.ok ? undefined : "text-bad"}>{c.ok ? "" : `${qty(c.records)} against `}{c.check_name === "Stock quantity by batch" ? qty(c.ledger) : money(c.ledger)}</span> }))} /></details>
          </Section>
        </div>
      </div>
    </>
  );
}
