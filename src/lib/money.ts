// Screen arithmetic in whole paise, so previews match the database to the paisa. The database always recalculates.
export function paise(value: string | number | null | undefined): number {
  const n = Number(value === "" || value == null ? 0 : value);
  return Number.isFinite(n) ? Math.round((n + Number.EPSILON * Math.sign(n)) * 100) : 0;
}
export const rupees = (p: number) => p / 100;
export const lineTotal = (quantity: string | number, price: string | number) => Math.round((Number(quantity) || 0) * paise(price));

export type Line = { quantity: string | number; unit_price: string | number };
export function saleTotals(lines: Line[], discount: string | number, payments: { amount: string | number }[]) {
  const subtotal = lines.reduce((s, l) => s + lineTotal(l.quantity, l.unit_price), 0);
  const off = paise(discount);
  const total = subtotal - off;
  const paid = payments.reduce((s, p) => s + paise(p.amount), 0);
  return { subtotal: rupees(subtotal), discount: rupees(off), total: rupees(total), paid: rupees(paid), balance: rupees(total - paid) };
}
