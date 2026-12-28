import { FormButton } from "@/components/form";
import { PageHeader, Rows, Section, Tag } from "@/components/ui";
import { must, shop } from "@/lib/data";

export const metadata = { title: "Categories" };
export default async function Lists() {
  const db = await shop();
  const [stock, expense] = await Promise.all([
    must<{ id: string; name: string; kind: string }[]>(db.from("inventory_categories").select("id, name, kind").order("sort").order("name")),
    must<{ id: string; name: string; is_payroll: boolean; is_active: boolean }[]>(db.from("expense_categories").select("id, name, is_payroll, is_active").order("sort").order("name")),
  ]);
  const edit = (op: "save:inventory_categories" | "save:expense_categories", c: { id: string; name: string; is_active?: boolean }) => <FormButton tone="quiet" className="px-3 text-sm" label="Edit" title={`Edit ${c.name}`} op={op} id={c.id} submit="Save changes" success="Changes saved" initial={{ name: c.name, is_active: c.is_active ?? true }} fields={[{ name: "name", label: "Name" }, ...(c.is_active === undefined ? [] : [{ name: "is_active", label: "In use", type: "check" as const }])]} />;
  return (
    <>
      <PageHeader title="Categories" back={{ href: "/settings", label: "Settings" }} />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <Section className="mt-0" title="Flowers and materials" action={<FormButton tone="link" label="Add category" title="Add a stock category" op="save:inventory_categories" submit="Add category" success="Category added" fields={[{ name: "name", label: "Name" }, { name: "kind", label: "Kind", type: "select", options: [{ value: "flower", label: "Flower, needs an expiry date" }, { value: "material", label: "Material" }] }]} />}>
          <Rows rows={stock.map((c) => ({ key: c.id, title: c.name, meta: c.kind === "flower" ? "Flower" : "Material", action: edit("save:inventory_categories", c) }))} />
        </Section>
        <Section className="mt-0" title="Expenses" action={<FormButton tone="link" label="Add category" title="Add an expense category" op="save:expense_categories" submit="Add category" success="Category added" fields={[{ name: "name", label: "Name" }]} />}>
          <Rows rows={expense.map((c) => ({ key: c.id, faded: !c.is_active, title: <span className="flex gap-2">{c.name}{!c.is_active && <Tag>Hidden</Tag>}</span>, meta: c.is_payroll ? "Filled in by Payroll" : undefined, action: c.is_payroll ? undefined : edit("save:expense_categories", c) }))} />
        </Section>
      </div>
    </>
  );
}
