const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const paise = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantity = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

/** ₹1,23,456 with paise only when there are some. */
export function money(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  const abs = Math.abs(n);
  return `${n < 0 ? "−" : ""}₹${Number.isInteger(abs) ? whole.format(abs) : paise.format(abs)}`;
}
export const qty = (value: number | string | null | undefined) => quantity.format(Number(value ?? 0));

const units: Record<string, string> = { stem: "stems", bunch: "bunches", pack: "packs", piece: "pieces", roll: "rolls", sheet: "sheets", box: "boxes" };
export function withUnit(value: number | string | null | undefined, unit: string): string {
  return `${qty(value)} ${Number(value) === 1 ? unit : (units[unit] ?? unit)}`;
}

/** What to call someone in a sentence or on a button: the whole name when it is short, as nicknames are, or else the first word. */
export const called = (name: string | null | undefined) => { const n = (name ?? "").trim(); return n.length <= 12 ? n : n.split(" ")[0]; };

// ---- dates are plain YYYY-MM-DD strings in shop time (Asia/Kolkata), never Date objects with a zone
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const monthStart = (date: string) => `${date.slice(0, 7)}-01`;
export const monthEnd = (date: string) => addDays(monthStart(addDays(monthStart(date), 32)), -1);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

const dateFmt = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...o });
  return (date: string | null | undefined) => (date ? f.format(new Date(`${date.slice(0, 10)}T00:00:00Z`)) : "");
};
export const shortDate = dateFmt({ day: "numeric", month: "short" });
export const longDate = dateFmt({ day: "numeric", month: "short", year: "numeric" });
export const weekday = dateFmt({ weekday: "long", day: "numeric", month: "long" });
export const monthName = dateFmt({ month: "long", year: "numeric" });
export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
/** The shop-time calendar day of a timestamp, for telling back-dated entries apart. */
export const dayOf = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(iso));

export function expiryText(days: number | null): string {
  if (days === null) return "Does not expire";
  if (days < -1) return `Expired ${-days} days ago`;
  if (days === -1) return "Expired yesterday";
  if (days === 0) return "Expires today";
  if (days === 1) return "Expires tomorrow";
  return `Expires in ${days} days`;
}
