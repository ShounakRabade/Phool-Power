import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";
import { addDays, dayOf, expiryText, money, monthEnd, withUnit } from "@/lib/format";
import { paise, saleTotals } from "@/lib/money";

describe("money on screen", () => {
  it("groups the Indian way and hides empty paise", () => {
    expect(money(123456)).toBe("₹1,23,456");
    expect(money("99.5")).toBe("₹99.50");
    expect(money(-10)).toBe("−₹10");
  });
  it("adds without floating point drift", () => {
    expect(paise(1.005)).toBe(101);
    expect(saleTotals([{ quantity: 3, unit_price: 0.1 }, { quantity: 1, unit_price: 0.2 }], "", [{ amount: 0.5 }])).toEqual({ subtotal: 0.5, discount: 0, total: 0.5, paid: 0.5, balance: 0 });
    expect(saleTotals([{ quantity: 2, unit_price: "299.99" }], "50", [{ amount: "100" }, { amount: "" }])).toMatchObject({ total: 549.98, balance: 449.98 });
  });
});
describe("dates in shop time", () => {
  it("knows month ends and rolls over years", () => {
    expect(monthEnd("2026-12-04")).toBe("2026-12-31");
    expect(monthEnd("2028-02-10")).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("puts a late-night UTC timestamp on the next Indian day", () => expect(dayOf("2026-12-04T19:00:00Z")).toBe("2026-12-05"));
  it("describes expiry in words", () => expect([-3, -1, 0, 1, 5, null].map(expiryText)).toEqual(["Expired 3 days ago", "Expired yesterday", "Expires today", "Expires tomorrow", "Expires in 5 days", "Does not expire"]));
  it("pluralises units", () => expect([withUnit(1, "bunch"), withUnit(2.5, "bunch"), withUnit(3, "kg")]).toEqual(["1 bunch", "2.5 bunches", "3 kg"]));
});
describe("CSV", () => {
  it("quotes, escapes and defuses formulas while leaving negative numbers alone", () => {
    const csv = toCsv([{ key: "a", label: "Name" }, { key: "b", label: "Amount" }], [{ a: 'Rose, "red"', b: -5 }, { a: "=HYPERLINK(1)", b: null }]);
    expect(csv).toBe('\uFEFFName,Amount\r\n"Rose, ""red""",-5\r\n\'=HYPERLINK(1),\r\n');
  });
});
