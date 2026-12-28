import clsx from "clsx";
import { dateTime, longDate, money, monthName, qty } from "@/lib/format";
import type { Column } from "@/lib/reports";

const words: Record<string, string> = { sale_payment: "Customer payments", purchase_payment: "Supplier payments", expense_payment: "Expenses", salary_payment: "Salaries", advance: "Employee advances", initial_capital: "Starting capital", additional_capital: "Added capital", withdrawal: "Partner withdrawals", reimbursement: "Partner reimbursements", profit_distribution: "Profit paid out", transfer: "Moved between accounts", cash_difference: "Cash count differences", quality: "Quality issue", stable: "Keeps", partial: "Part paid" };
const word = (v: string) => words[v] ?? (v ? v[0].toUpperCase() + v.slice(1).replaceAll("_", " ") : "");

function show(v: unknown, type: Column["type"]) {
  if (v === null || v === undefined || v === "") return "";
  switch (type) {
    case "money": return money(v as number);
    case "qty": case "int": return qty(v as number);
    case "percent": return `${v}%`;
    case "date": return longDate(String(v));
    case "month": return monthName(String(v));
    case "datetime": return dateTime(String(v));
    case "word": return word(String(v));
    default: return String(v);
  }
}
const right = (t: Column["type"]) => t === "money" || t === "qty" || t === "int" || t === "percent";

export function ReportTable({ columns, rows, strong = [] }: { columns: Column[]; rows: Record<string, unknown>[]; strong?: string[] }) {
  const totals = rows.length > 1 && columns.some((c) => c.total);
  return (
    <div className="scroll-quiet -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0" tabIndex={0} role="region" aria-label="Report table, scrolls sideways">
      <table className="w-full border-y border-line">
        <thead><tr>{columns.map((c) => <th key={c.key} scope="col" className={clsx("whitespace-nowrap py-2.5 pr-5 text-sm font-semibold text-soft last:pr-0", right(c.type) ? "text-right" : "text-left")}>{c.label}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i} className={clsx("border-t border-line", strong.includes(String(r[columns[0].key])) && "font-bold")}>{columns.map((c) => <td key={c.key} className={clsx("py-2.5 pr-5 align-top last:pr-0", right(c.type) ? "whitespace-nowrap text-right" : c.type ? "whitespace-nowrap" : "min-w-24")}>{show(r[c.key], c.type)}</td>)}</tr>
        ))}</tbody>
        {totals && <tfoot><tr className="border-t-2 border-forest font-bold">{columns.map((c, i) => <td key={c.key} className={clsx("whitespace-nowrap py-2.5 pr-5 last:pr-0", right(c.type) && "text-right")}>{c.total ? show(Math.round(rows.reduce((s, r) => s + Number(r[c.key] ?? 0), 0) * 1000) / 1000, c.type) : i === 0 ? "Total" : ""}</td>)}</tr></tfoot>}
      </table>
    </div>
  );
}
