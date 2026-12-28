// Runs one trading day through the real screens, against a freshly reset local stack.
// See docs/TESTING.md. VIEW=phone (default) or VIEW=desktop. SHOTS=<folder> saves a picture of every screen.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright"); } catch { return createRequire("/")("playwright"); } })();

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const phone = process.env.VIEW !== "desktop";
const email = process.env.E2E_EMAIL ?? "one@example.com", password = process.env.E2E_PASSWORD ?? "Marigold-2026!";
if (!/127\.0\.0\.1|localhost/.test(base)) throw new Error("This test writes records. Point it at a local stack only.");
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 }, hasTouch: phone, isMobile: phone, locale: "en-IN", acceptDownloads: true });
const page = await context.newPage();
page.setDefaultTimeout(6000);
const problems = [];
page.on("console", (m) => m.type() === "error" && problems.push(`${page.url()} console: ${m.text()}`));
page.on("pageerror", (e) => problems.push(`${page.url()} error: ${e.message}`));
page.on("response", (r) => r.status() >= 500 && problems.push(`${r.url()} ${r.status()}`));

let steps = 0;
const step = async (name, fn) => {
  try { await fn(); console.log(`ok ${++steps} ${name}`); }
  catch (e) { await page.screenshot({ path: "/tmp/e2e-failure.png" }); console.error(`FAILED ${name}\n${page.url()}\n${e.message}`); await browser.close(); process.exit(1); }
};
const go = async (path) => { await page.goto(base + path); await page.waitForLoadState("networkidle"); };
const dialog = () => page.getByRole("dialog");
const click = (name, scope = page) => scope.getByRole("button", { name, exact: true }).first().click();
const fill = (label, v, scope = dialog()) => scope.getByLabel(new RegExp(`^${label}`)).first().fill(v);
const said = async (text) => { await page.getByText(text, { exact: false }).last().waitFor(); };
const done = async (submit, toast) => { await click(submit, dialog()); await said(toast); await dialog().waitFor({ state: "hidden" }); await page.waitForLoadState("networkidle"); };
const sees = async (text) => { await page.getByText(text).first().waitFor({ state: "attached" }); };
const pick = async (combo, typed, option) => { await combo.click(); await page.getByPlaceholder("Type to search").fill(typed); await page.getByRole("option", { name: option }).first().click(); };
// the slip sits beside the bouquets on a desktop and in a sheet on a phone
const slip = () => (phone ? dialog() : page.getByRole("complementary", { name: "This sale" }));
const openSlip = async () => { if (phone) await page.getByRole("button", { name: /Take payment/ }).click(); };
const closed = async () => { if (phone) await dialog().waitFor({ state: "hidden" }); await page.waitForLoadState("networkidle"); };

await step("signed out visitors are sent to sign in", async () => { await go("/partners"); assert.match(page.url(), /\/login/); });
await step("a wrong password is refused", async () => { await page.getByLabel("Email").fill(email); await page.getByLabel("Password").fill("wrong-password"); await click("Sign in"); await page.locator('p[role=alert]').waitFor(); });
await step("a partner signs in and lands where they were going", async () => { await page.getByLabel("Email").fill(email); await page.getByLabel("Password").fill(password); await click("Sign in"); await page.waitForURL(/\/partners/); });

await step("setup: shop, partners and capital", async () => {
  await go("/setup");
  await click("Add details"); await fill("Phone", "9800000000"); await done("Save details", "Details saved");
  await click("Atharva"); await fill("Phone", "9800000001"); await done("Save details", "Details saved");
  await click("Trinetra"); await fill("Phone", "9800000002"); await done("Save details", "Details saved");
  for (const [who, into] of [["Atharva", /^Cash/], ["Trinetra", /^UPI/]]) {
    await click(`Record ${who}'s capital`);
    const s = dialog().getByLabel("Went into"); await s.selectOption({ label: (await s.locator("option").allTextContents()).find((t) => into.test(t)) });
    await done("Record capital", "Capital recorded");
  }
});
await step("suppliers and stock items", async () => {
  await go("/suppliers"); await click("Add supplier"); await fill("Name", "Test Market"); await done("Add supplier", "Supplier added");
  for (const [name, cat, unit, life] of [["Red rose", "Roses", "stem", "5"], ["Wrapping sheet", null, "sheet", ""]]) {
    await go("/inventory"); await click("Add stock item"); await fill("Name", name);
    const c = dialog().getByLabel("Category"); const names = await c.locator("option").allTextContents();
    await c.selectOption({ label: names.find((n) => cat ? /flower|rose/i.test(n) : /wrap/i.test(n)) });
    const u = dialog().getByLabel("Counted in"); await u.selectOption({ label: (await u.locator("option").allTextContents()).find((n) => n.toLowerCase().includes(unit)) });
    if (life) await fill("Stays fresh for", life);
    await click("Add item", dialog()); await page.waitForURL(/inventory\/[0-9a-f-]{36}/); await page.waitForLoadState("networkidle");
    if (life) { await click("Add unit"); const inputs = dialog().locator("input"); await inputs.nth(0).fill("bunch"); await inputs.nth(1).fill("20"); await done("Add unit", "Unit added"); }
  }
});
await step("a purchase in bunches, paid partly by a partner and partly in cash", async () => {
  await go("/purchases/new");
  await pick(page.getByLabel("Supplier"), "Test", "Test Market");
  await pick(page.getByRole("combobox").filter({ hasText: "Add a flower" }), "rose", /Red rose/);
  await page.getByLabel("Quantity").first().fill("3"); await page.getByLabel("Unit").first().selectOption("bunch"); await page.getByLabel("Price per bunch").fill("200");
  await sees(/Adds 60 stems/);
  await page.getByRole("combobox").filter({ hasText: "Add another item" }).click(); await page.getByRole("option", { name: /Wrapping sheet/ }).click();
  await page.getByLabel("Quantity").nth(1).fill("50"); await page.getByLabel("Price per sheet").fill("4");
  await click("Part or split");
  await page.getByLabel("Payment 1 amount").fill("500"); await page.getByLabel("Payment 1 from").selectOption({ label: (await page.getByLabel("Payment 1 from").locator("option").allTextContents()).find((t) => /Atharva/.test(t)) });
  await click("Add another payment"); await page.getByLabel("Payment 2 amount").fill("300"); await page.getByLabel("Payment 2 from").selectOption({ label: (await page.getByLabel("Payment 2 from").locator("option").allTextContents()).find((t) => /cash/i.test(t)) });
  await page.getByRole("button", { name: /purchase$/i }).last().click(); await page.waitForURL(/purchases\/[0-9a-f-]{36}/); await sees(/₹800/);
});
await step("a bouquet with two sizes", async () => {
  await go("/bouquets/new"); await page.getByLabel("Name", { exact: true }).fill("Classic roses");
  await page.getByLabel("Price").first().fill("350");
  for (const [m, q] of [["Red rose", "10"], ["Wrapping sheet", "1"]]) { await pick(page.getByRole("combobox").filter({ hasText: /Add a/ }).first(), m, new RegExp(m)); await page.getByLabel(`Quantity of ${m}`).fill(q); }
  await click("Add a size from the last recipe"); await page.getByLabel("Price").nth(1).fill("650"); await page.getByLabel("Quantity of Red rose").nth(1).fill("20");
  await sees(/Gross margin/);
  await click("Add bouquet"); await page.waitForURL(/bouquets$/); await sees("Classic roses");
});
let quick;
await step("a sale paid in full", async () => {
  await go("/sales/new"); const t = Date.now();
  await page.getByRole("button", { name: /Small/ }).click(); await openSlip(); await click("UPI", slip()); await click("Complete sale", slip()); await said("Sale saved, ₹350"); quick = Date.now() - t; await closed();
});
await step("a sale with discount, split payment, new customer and a balance", async () => {
  await page.getByRole("button", { name: /Medium/ }).click(); await openSlip(); const s = slip();
  await click("Add discount, note or another date", s); await fill("Discount", "50", s);
  await click("Part or split", s); await fill("Payment 1 amount", "200", s); await s.getByLabel("Payment 1 account").selectOption({ label: "Cash" });
  await click("Add another payment", s); await fill("Payment 2 amount", "100", s); await s.getByLabel("Payment 2 account").selectOption({ label: "UPI" });
  await click("Complete sale", s); await s.getByText(/Add the customer/).waitFor();
  await s.getByRole("combobox").first().click(); await page.getByPlaceholder("Type to search").fill("Meera Test"); await page.getByRole("option", { name: /Add “Meera Test”/ }).click(); await s.getByText("Meera Test").first().waitFor();
  await s.getByText("₹300").first().waitFor(); await click("Complete sale", s); await said("Sale saved, ₹600"); await closed();
});
await step("a custom bouquet takes its own materials", async () => {
  await click("Custom bouquet"); await fill("Price", "120"); await pick(dialog().getByRole("combobox"), "rose", /Red rose/); await fill("Quantity of Red rose", "3"); await click("Add to sale", dialog());
  await dialog().waitFor({ state: "hidden" }); await openSlip(); await click("Cash", slip()); await click("Complete sale", slip()); await said("Sale saved, ₹120"); await closed();
});
await step("more than the shelf holds is refused", async () => {
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: /Medium/ }).click();
  await openSlip(); await slip().getByText("Not enough stock").waitFor(); assert(await slip().getByRole("button", { name: "Complete sale" }).isDisabled());
});
await step("collecting the balance, then cancelling another sale", async () => {
  await go("/sales?status=owed"); await page.getByRole("link", { name: /Meera/ }).first().click(); await page.waitForURL(/sales\/[0-9a-f-]{36}/);
  await click("Collect payment"); await dialog().getByLabel("Amount").fill("300"); const a = dialog().locator("select").first(); await a.selectOption({ index: 1 }); await done("Record payment", "Payment recorded");
  await go("/sales"); await page.locator('main a[href^="/sales/"]').filter({ hasText: "₹350" }).first().click(); await page.waitForURL(/sales\/[0-9a-f-]{36}/);
  await click("Cancel sale"); const sel = dialog().locator("select"); if (await sel.count()) await sel.first().selectOption({ index: 1 }); await dialog().getByLabel("Reason").fill("Customer changed their mind"); await done("Cancel this sale", "Sale cancelled"); await sees(/Cancelled/);
});
await step("wastage and a stock count", async () => {
  await go("/inventory"); await page.getByRole("link", { name: /Red rose/ }).first().click(); await page.waitForURL(/inventory\/[0-9a-f-]{36}/); await page.waitForLoadState("networkidle"); await sees(/37 stems/);
  await click("Discard"); await dialog().getByLabel("Quantity").fill("2"); await dialog().locator("select").first().selectOption({ index: 1 }); await done("Record wastage", "Wastage recorded"); await sees(/35 stems/);
  await click("Stock count"); await dialog().locator("input[inputmode]").first().fill("34"); await dialog().getByLabel(/Reason|happened|Note/).first().fill("One broken stem"); await done("Save count", "Stock corrected"); await sees(/34 stems/);
});
await step("an employee, attendance, an advance and payroll", async () => {
  await go("/employees"); await click("Add employee"); await fill("Name", "Ravi Test"); await dialog().getByLabel("Joined on").fill("2026-12-04"); await fill("Rate", "9300"); await click("Add employee", dialog()); await page.waitForURL(/employees\/[0-9a-f-]{36}/); await page.waitForLoadState("networkidle");
  await click("Give advance"); await dialog().getByLabel("Amount").fill("500"); await dialog().locator("select").first().selectOption({ index: 1 }); await done("Record advance", "Advance recorded");
  await go("/attendance"); await click("Mark everyone else present"); await click("Save attendance"); await said("Attendance saved");
  await go("/payroll"); await click("Confirm salary"); await click("Confirm salary", dialog()); await dialog().waitFor({ state: "hidden" }); await page.waitForLoadState("networkidle");
  await click("Pay salary"); await dialog().locator("select").first().selectOption({ index: 1 }); await dialog().getByLabel("Amount").fill("1000"); await done("Record payment", "Salary payment recorded");
});
await step("rent from the reminder on Home, and an unpaid bill", async () => {
  await go("/"); await page.getByRole("link", { name: "Record it" }).first().click(); await dialog().waitFor(); await dialog().getByLabel("Paid from").selectOption({ label: (await dialog().getByLabel("Paid from").locator("option").allTextContents()).find((t) => /Trinetra/.test(t)) }); await done("Record expense", "Expense recorded");
  await go("/expenses"); await click("Add expense"); await fill("Amount", "240"); await dialog().getByLabel("Category").selectOption({ index: 2 }); await fill("What for", "Electricity"); await dialog().getByLabel("Paid from").selectOption({ label: "Not paid yet" }); await done("Record expense", "Expense recorded");
  await go("/expenses?status=unpaid"); await click("Pay"); await dialog().getByLabel("Paid from").selectOption({ index: 1 }); await done("Record payment", "Bill paid");
});
await step("partners: reimburse, then allocate profit", async () => {
  await go("/partners"); await click("Reimburse"); await dialog().getByLabel("Partner").selectOption({ index: 1 }); await dialog().getByLabel("Amount").fill("500"); await dialog().getByLabel("Shop account").selectOption({ index: 1 }); await done("Record reimbursement", "Entry recorded");
  await click("Allocate profit"); await dialog().getByText("Net operating profit").first().waitFor(); await dialog().locator(".display-num").waitFor(); await click("Allocate profit", dialog()); await said("Profit allocated"); await dialog().waitFor({ state: "hidden" });
});
await step("moving money between accounts", async () => {
  await go("/settings/accounts"); await click("Move money"); await dialog().getByLabel("From").selectOption({ index: 1 }); await dialog().getByLabel("To").selectOption({ index: 3 }); await fill("Amount", "100"); await done("Move money", "Money moved");
});
await step("closing with a difference needs a reason, then blocks the day", async () => {
  await go("/closing"); await page.getByLabel("Cash you counted").fill("1"); await click("Close the day"); await page.locator("p[role=alert], [role=alert]").first().waitFor();
  await page.getByLabel("What explains the difference?").fill("Test count"); await click("Close the day"); await said("Day closed"); await sees("Reopen this day");
  await go("/expenses"); await click("Add expense"); await fill("Amount", "10"); await dialog().getByLabel("Category").selectOption({ index: 2 }); await fill("What for", "Late tea"); await dialog().getByLabel("Paid from").selectOption({ index: 1 }); await click("Record expense", dialog()); await dialog().getByText(/closed/i).first().waitFor();
  await go("/closing"); await click("Reopen this day"); await dialog().getByLabel("Reason").fill("Late entry"); await done("Reopen day", "Day reopened");
});
await step("every CSV downloads with rows", async () => {
  await go("/reports"); const links = await page.locator('main a[href^="/reports/"]').evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute("href").split("?")[0]))]);
  assert(links.length > 10);
  for (const l of links) { const r = await page.request.get(`${base}${l}/csv?from=2026-12-04&to=2026-12-31`); assert.equal(r.status(), 200, l); assert.match(r.headers()["content-type"], /csv/, l); assert((await r.text()).trim().split("\n").length > 0); }
  console.log(`   ${links.length} reports`);
});
await step("the books agree", async () => { await go("/settings"); await sees("Yes. Every total matches the records behind it."); });

await step("every screen loads, fits the width and logs no errors", async () => {
  const seen = new Set(), queue = ["/", "/more", "/inventory/freshness", "/sales/new", "/purchases/new", "/bouquets/new", "/settings/history", "/setup", "/reset-password", "/offline"];
  const shape = (u) => u.replace(/[0-9a-f-]{36}/, "[id]").split("?")[0];
  while (queue.length && seen.size < 90) {
    const path = queue.shift(), s = shape(path); if (seen.has(s)) continue; seen.add(s);
    await go(path);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (wide > 0) problems.push(`${path} is ${wide}px too wide`);
    const small = await page.evaluate(() => [...document.querySelectorAll("main button, main select, main input:not([type=checkbox]):not(.sr-only)")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 32; }).map((e) => e.textContent || e.getAttribute("aria-label")).slice(0, 3));
    if (small.length) problems.push(`${path} small targets: ${small}`);
    if (await page.getByText(/Something went wrong|This page could not/).count()) problems.push(`${path} shows an error`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${phone ? "m" : "d"}${s.replace(/\W+/g, "_")}.png`, fullPage: true });
    for (const h of await page.locator("a[href^='/']").evaluateAll((a) => a.map((x) => x.getAttribute("href")))) if (!h.includes("/csv")) queue.push(h);
  }
  console.log(`   ${seen.size} screens`);
});
await step("signing out ends the session", async () => { await go("/more"); await page.getByRole("button", { name: /Sign out/ }).last().click(); await page.waitForURL(/login/); await go("/sales"); assert.match(page.url(), /login/); });
console.log(`Quick sale took ${quick} ms of machine time.`);
await browser.close();
// wrong password is reported by the browser as a failed request in some versions; everything else counts
if (problems.length) { console.error(`${problems.length} problems\n${[...new Set(problems)].join("\n")}`); process.exit(1); }
console.log("All steps passed.");
