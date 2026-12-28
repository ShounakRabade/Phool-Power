import { FormButton, type FieldSpec } from "@/components/form";
import { AutoOpen } from "@/components/auto-open";
import { RangePicker } from "@/components/range-picker";
import { button, Empty, PageHeader, Rows, Section, Tabs, Tag } from "@/components/ui";
import { accounts, fileUrls, must, partners, settings, shop } from "@/lib/data";
import { dateField, paidFromField, reasonField, strings } from "@/lib/fields";
import { dayOf, longDate, money, monthName, monthStart, shortDate, today } from "@/lib/format";
import { describeRange, readRange } from "@/lib/range";

export const metadata = { title: "Expenses" };
type E = { id: string; expense_no: string; expense_date: string; description: string; amount: number; payment_status: string; status: string; receipt_path: string | null; recurring_month: string | null; entered_at: string; cancel_reason: string | null; category: { name: string }; account: { name: string } | null; partner: { full_name: string } | null; by: { full_name: string } };
type Bill = { id: string; category_id: string; description: string; amount: number; starts_on: string; ends_on: string | null; due_day: number; is_active: boolean; category: { name: string } };

export default async function Expenses({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; status?: string; tab?: string; record?: string; month?: string; add?: string }> }) {
  const [db, accts, owners, info, q] = await Promise.all([shop(), accounts(), partners(), settings(), searchParams]);
  const t = today(), range = readRange(q), unpaid = q.status === "unpaid", cancelled = q.status === "cancelled", regular = q.tab === "recurring";
  let query = db.from("expenses").select("id, expense_no, expense_date, description, amount, payment_status, status, receipt_path, recurring_month, entered_at, cancel_reason, category:expense_categories(name), account:cash_accounts(name), partner:partners!partner_id(full_name), by:members!entered_by(full_name)").eq("status", cancelled ? "cancelled" : "active").order("expense_date", { ascending: false }).order("entered_at", { ascending: false }).limit(500);
  query = unpaid ? query.eq("payment_status", "unpaid") : query.gte("expense_date", range.from).lte("expense_date", range.to);
  const [rows, categories, bills, due] = await Promise.all([
    must<E[]>(query),
    must<{ id: string; name: string; is_payroll: boolean }[]>(db.from("expense_categories").select("id, name, is_payroll").eq("is_active", true).order("sort").order("name")),
    must<Bill[]>(db.from("recurring_expenses").select("*, category:expense_categories(name)").order("is_active", { ascending: false }).order("description")),
    must<{ recurring_id: string; month: string; category_id: string; description: string; amount: number; due_on: string }[]>(db.from("recurring_due").select("*").order("due_on")),
  ]);
  const urls = await fileUrls("receipts", rows.map((r) => r.receipt_path));
  const cats = categories.filter((c) => !c.is_payroll).map((c) => ({ value: c.id, label: c.name }));
  const fields: FieldSpec[] = [
    { name: "amount", label: "Amount", type: "money", half: true }, { name: "category_id", label: "Category", type: "select", options: cats, half: true }, { name: "description", label: "What for" },
    dateField("expense_date", "Date", info.commencement_date, t), paidFromField(accts, owners, { unpaid: "Not paid yet" }), { name: "receipt_path", label: "Receipt", type: "file", bucket: "receipts", optional: true },
  ];
  const record = (d: (typeof due)[number]) => ({
    title: `${d.description}, ${monthName(d.month)}`, op: "create_expense" as const, submit: "Record expense", success: "Expense recorded", fields, extra: { recurring_id: d.recurring_id, recurring_month: d.month },
    initial: { amount: String(d.amount), category_id: d.category_id, description: `${d.description}, ${monthName(d.month)}`, expense_date: d.due_on > t ? t : d.due_on },
  });
  const opened = due.find((d) => d.recurring_id === q.record && d.month === q.month);
  const billFields: FieldSpec[] = [{ name: "description", label: "Bill" }, { name: "amount", label: "Amount each month", type: "money", half: true }, { name: "category_id", label: "Category", type: "select", options: cats, half: true }, { name: "due_day", label: "Due on day", type: "number", half: true, hint: "1 to 28" }];
  const add = <FormButton label="Add expense" title="Add an expense" description="For running costs. Flowers and materials go under Purchases, salaries under Payroll." op="create_expense" submit="Record expense" success="Expense recorded" fields={fields} initial={{ expense_date: t }} />;

  return (
    <>
      <PageHeader title="Expenses">{add}</PageHeader>
      {q.add !== undefined && !opened && <AutoOpen title="Add an expense" op="create_expense" submit="Record expense" success="Expense recorded" fields={fields} initial={{ expense_date: t }} />}
      {opened && <AutoOpen {...record(opened)} />}
      <Tabs label="Expenses" items={[{ href: "/expenses", label: "All expenses", active: !q.status && !regular }, { href: "/expenses?status=unpaid", label: "Unpaid bills", active: unpaid }, { href: "/expenses?tab=recurring", label: "Regular bills", active: regular }, { href: "/expenses?status=cancelled", label: "Cancelled", active: cancelled }]} />
      {regular ? (
        <>
          {due.length > 0 && <Section title="To record"><Rows rows={due.map((d) => ({ key: d.recurring_id + d.month, title: d.description, meta: `${monthName(d.month)}, due ${shortDate(d.due_on)}`, value: money(d.amount), action: <FormButton label="Record" className="px-3 text-sm" {...record(d)} /> }))} /></Section>}
          <Section title="Regular bills" action={<FormButton tone="link" label="Add a regular bill" title="Add a regular bill" description="You will be reminded each month. It counts as an expense only when you record it." op="save:recurring_expenses" submit="Add bill" success="Bill added" initial={{ starts_on: t < info.commencement_date ? info.commencement_date : monthStart(t), due_day: "1" }} fields={[...billFields, { name: "starts_on", label: "Starting", type: "date", half: true }]} />}>
            <Rows empty={<Empty title="No regular bills" />} rows={bills.map((b) => ({ key: b.id, faded: !b.is_active, title: <span className="flex gap-2">{b.description}{!b.is_active && <Tag>Stopped</Tag>}</span>, meta: `${b.category.name}, day ${b.due_day} of each month since ${longDate(b.starts_on)}`, value: money(b.amount),
              action: <FormButton tone="quiet" className="px-3 text-sm" label="Edit" title={`Edit ${b.description}`} op="save:recurring_expenses" id={b.id} submit="Save changes" success="Changes saved" initial={strings(b)} fields={[...billFields, { name: "ends_on", label: "Ends on", type: "date", half: true, optional: true }, { name: "is_active", label: "Still active", type: "check" }]} /> }))} />
          </Section>
        </>
      ) : (
        <>
          {!unpaid && <RangePicker range={range} opened={info.commencement_date} path="/expenses" keep={q.status ? { status: q.status } : {}} />}
          {rows.length > 0 && <p className="mb-4">{unpaid ? "" : `${describeRange(range, info.commencement_date)}. `}<strong>{money(rows.reduce((s, r) => s + r.amount, 0))}</strong>{unpaid ? " waiting to be paid." : cancelled ? " cancelled." : ", not counting salaries and wastage."}</p>}
          <Rows empty={<Empty title={unpaid ? "No unpaid bills" : cancelled ? "No cancelled expenses" : "No expenses in these dates"} action={q.status ? undefined : add} />}
            rows={rows.map((e) => ({
              key: e.id, faded: cancelled, title: e.description,
              meta: <>{e.category.name}, {shortDate(e.expense_date)}, {e.expense_no}. {e.payment_status === "unpaid" ? "Not paid" : `Paid from ${e.account?.name ?? `${e.partner?.full_name.split(" ")[0]}'s own money`}`}. By {e.by.full_name.split(" ")[0]}{dayOf(e.entered_at) !== e.expense_date ? `, entered ${shortDate(dayOf(e.entered_at))}` : ""}.{e.cancel_reason ? ` ${e.cancel_reason}.` : ""}{e.receipt_path && urls[e.receipt_path] && <> <a href={urls[e.receipt_path]} target="_blank" rel="noreferrer" className={button("link", "text-sm")}>Receipt</a></>}</>,
              value: money(e.amount), sub: e.payment_status === "unpaid" && !cancelled ? <Tag tone="warn">Unpaid</Tag> : undefined,
              actions: cancelled ? undefined : (
                <>
                  {e.payment_status === "unpaid" && <FormButton className="min-h-10 px-3 text-sm" label="Pay" title={`Pay ${e.description}`} op="pay_expense" submit="Record payment" success="Bill paid" extra={{ expense_id: e.id }} initial={{ paid_on: t }} fields={[paidFromField(accts, owners), dateField("paid_on", "Date paid", e.expense_date, t)]} />}
                  <FormButton tone="quiet" className="min-h-10 px-3 text-sm" label="Edit" title="Edit expense" description="To change the amount, date or who paid, cancel this entry and add it again." op="update_expense_details" submit="Save changes" success="Changes saved" extra={{ expense_id: e.id }} initial={{ description: e.description, receipt_path: e.receipt_path ?? "" }} fields={[{ name: "description", label: "What for" }, { name: "receipt_path", label: "Receipt", type: "file", bucket: "receipts", optional: true }]} />
                  <FormButton tone="quiet" className="min-h-10 px-3 text-sm" label="Cancel" title={`Cancel ${e.expense_no}`} op="cancel_expense" danger submit="Cancel this expense" success="Expense cancelled" extra={{ expense_id: e.id }} initial={{ date: t }} fields={[reasonField, dateField("date", "Date cancelled", e.expense_date, t)]} />
                </>
              ),
            }))} />
        </>
      )}
    </>
  );
}
