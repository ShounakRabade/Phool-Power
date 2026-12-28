import { describe, expect, it } from "vitest";
import { atharva, balance, booksAgree, capital, cash, day, fails, one, pnl, rpc, trinetra } from "./harness";

const hire = (basis: string, rate: number, joined_on = "2026-12-04") => rpc("save_employee", { full_name: "Kavya", role: "Florist", joined_on, basis, rate });
const mark = (employee_id: string, n: number, status: string, extra = {}) => rpc("mark_attendance", { date: day(n), rows: [{ employee_id, status, ...extra }] });
const confirm = (employee_id: string, extra = {}) => rpc("confirm_payroll", { employee_id, month: "2026-12-01", ...extra });

describe("payroll", () => {
  it.each([
    // 28 of 31 days employed, less one absence, one unpaid leave and half a day
    ["monthly", 31000, 25500],
    ["daily", 500, 1250], // present + paid leave + half
    ["hourly", 100, 1200],
    ["per_shift", 400, 1000],
  ])("works out %s pay from attendance", async (basis, rate, expected) => {
    const e = await hire(basis, rate);
    await mark(e, 0, "present", { hours: 8, shifts: 1.5 });
    await mark(e, 1, "half_day", { hours: 4, shifts: 1 });
    await mark(e, 2, "absent");
    await mark(e, 3, "unpaid_leave");
    await mark(e, 4, "paid_leave");
    const { r } = await one<{ r: { calc: { base: number } }[] }>("select payroll_sheet('2026-12-15') r");
    expect(r[0].calc.base).toBe(expected);
  });

  it("recognises salary once: at payroll, not when paid", async () => {
    await capital(atharva.partner, 50000);
    const e = await hire("custom", 0);
    const id = await confirm(e, { base_amount: 9000, bonus: 500, deduction: 200, adjustment: -300 });
    expect(await pnl("2026-12-04", "2026-12-31")).toMatchObject({ salaries: 9000 });
    expect(await balance("2100")).toBe(-9000);
    const { posted_on } = await one<{ posted_on: string }>("select posted_on from payroll_records");
    const pay = (p: object) => rpc("pay_salary", { record_id: id, paid_on: posted_on, ...p });
    await pay({ amount: 4000, cash_account_id: cash.cash });
    await fails(() => pay({ amount: 5001, cash_account_id: cash.cash }), /Only ₹5000.00 is still owed/);
    const second = await pay({ amount: 5000, partner_id: trinetra.partner });
    expect(await balance("2200", trinetra.partner)).toBe(-5000);
    expect(await balance("2100")).toBe(0);
    expect(await pnl("2026-12-04", "2026-12-31")).toMatchObject({ salaries: 9000, operating_expenses: 0 });
    await fails(() => rpc("reverse_payroll", { record_id: id, reason: "wrong bonus" }), /Reverse the payment first/);
    await rpc("reverse_salary_payment", { payment_id: second, reason: "Wrong person", date: posted_on });
    expect(await balance("2200", trinetra.partner)).toBe(0);
    await booksAgree();
  });

  it("treats an advance as money owed back, then nets it off salary", async () => {
    await capital(atharva.partner, 50000);
    const e = await hire("custom", 0);
    const adv = await rpc("give_advance", { employee_id: e, amount: 2000, cash_account_id: cash.cash, date: day(3) });
    expect(await pnl()).toMatchObject({ salaries: 0, net_profit: 0 });
    await fails(() => confirm(e, { base_amount: 9000, advance_recovered: 2001 }), /Only ₹2000.00 of advance/);
    await confirm(e, { base_amount: 9000, advance_recovered: 2000 });
    expect(await pnl("2026-12-04", "2026-12-31")).toMatchObject({ salaries: 9000 });
    expect(await one("select net_payable from payroll_records")).toEqual({ net_payable: 7000 });
    expect(await balance("1300")).toBe(0);
    await fails(() => rpc("reverse_advance", { advance_id: adv, reason: "never given", date: day(24) }), /already been recovered/);
    await booksAgree();
  });

  it("confirms each month once and locks its attendance", async () => {
    const e = await hire("daily", 500);
    await mark(e, 0, "present");
    const id = await confirm(e);
    await fails(() => confirm(e), /already confirmed for December 2026/);
    await fails(() => mark(e, 0, "absent"), /already confirmed/);
    await rpc("reverse_payroll", { record_id: id, reason: "Attendance was wrong" });
    await mark(e, 0, "half_day");
    await confirm(e);
    expect(await balance("2100")).toBe(-250);
    await booksAgree();
  });

  it("applies a raise only from its start date", async () => {
    const e = await hire("daily", 500);
    await mark(e, 0, "present");
    await mark(e, 5, "present");
    await rpc("save_employee", { id: e, full_name: "Kavya", role: "Florist", joined_on: "2026-12-04", basis: "daily", rate: 600, effective_from: day(5) });
    const { r } = await one<{ r: { calc: { base: number } }[] }>("select payroll_sheet('2026-12-15') r");
    expect(r[0].calc.base).toBe(1100);
  });

  it("refuses attendance before joining", async () => {
    const e = await hire("daily", 500, day(5));
    await fails(() => mark(e, 1, "present"), /was not working here/);
  });
});
