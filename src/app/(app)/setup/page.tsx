import clsx from "clsx";
import Link from "next/link";
import { Bloom } from "@/components/brand";
import { FormButton } from "@/components/form";
import { SkipStep } from "@/components/skip-step";
import { button, PageHeader } from "@/components/ui";
import { accounts, must, partners, settings, shop } from "@/lib/data";
import { accountOptions, dateField, strings } from "@/lib/fields";
import { today } from "@/lib/format";
import { setupLeft, setupSteps, type SetupStatus } from "@/lib/setup";
import type { PartnerSummary } from "@/lib/types";

export const metadata = { title: "Set up the shop" };
export default async function Setup() {
  const [db, info, owners, accts] = await Promise.all([shop(), settings(), partners(), accounts()]);
  const [status, summary] = await Promise.all([must<SetupStatus>(db.rpc("setup_status")), must<PartnerSummary[]>(db.from("partner_overview").select("*").order("slot"))]);
  const left = setupLeft(status), t = today();
  const own = (key: string) => {
    if (key === "business") return <FormButton tone={status.business ? "quiet" : "primary"} label={status.business ? "Edit details" : "Add details"} title="Shop details" op="save:business_settings" id="settings" submit="Save details" success="Details saved" initial={strings(info)} fields={[{ name: "business_name", label: "Name" }, { name: "phone", label: "Phone", type: "tel" }, { name: "address", label: "Address", type: "textarea", optional: true }, { name: "gstin", label: "GSTIN", optional: true }]} />;
    if (key === "partners") return owners.map((p) => <FormButton key={p.id} tone={p.phone ? "quiet" : "primary"} label={p.full_name.split(" ")[0]} title={p.full_name} op="save:partners" id={p.id} submit="Save details" success="Details saved" initial={strings(p)} fields={[{ name: "full_name", label: "Name" }, { name: "phone", label: "Phone", type: "tel" }]} />);
    if (key === "capital") return summary.filter((p) => p.contributed === 0).map((p) => <FormButton key={p.id} label={`Record ${p.full_name.split(" ")[0]}'s capital`} title={`${p.full_name}'s starting capital`} description="Check the amount, and choose where the money went." op="record_partner_transaction" submit="Record capital" success="Capital recorded" extra={{ partner_id: p.id, kind: "initial_capital" }} initial={{ amount: "10000", date: info.commencement_date }} fields={[{ name: "amount", label: "Amount", type: "money", half: true }, { name: "cash_account_id", label: "Went into", type: "select", options: accountOptions(accts), half: true }, dateField("date", "Date", info.commencement_date, t)]} />);
    return null;
  };
  return (
    <>
      <PageHeader title="Set up the shop" back={{ href: "/", label: "Home" }} note={left.length ? "Do these in any order. You can skip anything marked optional and come back later." : "Everything is ready. You can still come back and change any of it."} />
      <ol className="max-w-3xl divide-y divide-line border-y border-line">
        {setupSteps.map((s) => {
          const done = status[s.key], skipped = !done && status.skipped.includes(s.key);
          return (
            <li key={s.key} className={clsx("flex flex-wrap items-center gap-4 py-5", skipped && "opacity-70")}>
              <Bloom petals={done ? 6 : 0} className={clsx("size-9", done ? "text-green" : "text-field")} />
              <div className="min-w-0 flex-1 basis-60"><h2 className="text-lg">{s.title}<span className="sr-only">{done ? ", done" : ""}</span>{!s.required && !done && <span className="font-sans text-sm text-soft"> {skipped ? "skipped" : "optional"}</span>}</h2><p className="text-soft">{s.about}</p></div>
              <div className="flex flex-wrap items-center gap-2">{own(s.key) ?? <Link href={s.href!} className={button(done ? "quiet" : "primary")}>{s.action}</Link>}{!s.required && !done && <SkipStep step={s.key} skipped={status.skipped} />}</div>
            </li>
          );
        })}
      </ol>
      {!left.length && <Link href="/" className={button("primary", "mt-6")}>Go to Home</Link>}
    </>
  );
}
