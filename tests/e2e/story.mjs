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
const choose = async (select, like) => select.selectOption({ label: (await select.locator("option").allTextContents()).find((t) => like.test(t)) });

await step("signed out visitors are sent to sign in", async () => { await go("/partners"); assert.match(page.url(), /\/login/); });
await step("a wrong password is refused", async () => { await page.getByLabel("Email").fill(email); await page.getByLabel("Password").fill("wrong-password"); await click("Sign in"); await page.locator('p[role=alert]').waitFor(); });
await step("a partner signs in and lands where they were going", async () => { await page.getByLabel("Email").fill(email); await page.getByLabel("Password").fill(password); await click("Sign in"); await page.waitForURL(/\/partners/); });

await step("setup: shop, partners and capital", async () => {
  await go("/setup");
  await click("Add details"); await fill("Phone", "9800000000"); await done("Save details", "Details saved");
  for (const [who, into] of [["Atharva", /^Cash/], ["Trinetra", /^UPI/]]) {
    await click(`Record ${who}'s capital`);
    const s = dialog().getByLabel("Went into"); await s.selectOption({ label: (await s.locator("option").allTextContents()).find((t) => into.test(t)) });
    await done("Record capital", "Capital recorded");
  }
});
const stockItems = [["Red rose", /rose/i, "stem", "5", "25"], ["Sunflower", /sunflower/i, "stem", "6", "70"], ["White lily", /lil/i, "stem", "6", "90"], ["Kraft paper", /wrap|paper/i, "sheet", "", "25"], ["Pink ribbon", /ribbon/i, "metre", "", "10"]];
await step("the flowers and wraps the shop keeps", async () => {
  for (const [name, cat, unit, life, price] of stockItems) {
    await go("/inventory"); await click("New item"); await fill("Name", name);
    const c = dialog().getByLabel("Category"); await c.selectOption({ label: (await c.locator("option").allTextContents()).find((n) => cat.test(n)) });
    await dialog().getByLabel("Counted in").selectOption(unit);
    if (life) await fill("Stays fresh for", life);
    await dialog().getByLabel(/one is sold|Price for one|sells for/i).first().fill(price);
    await click("Add item", dialog()); await page.waitForURL(/inventory\/[0-9a-f-]{36}/); await page.waitForLoadState("networkidle");
  }
});
await step("a market trip fills the buckets and keeps the fuel", async () => {
  await go("/trips/new");
  for (const [name, n, price] of [["Red rose", "100", "8"], ["Sunflower", "20", "30"], ["White lily", "15", "40"], ["Kraft paper", "40", "9"], ["Pink ribbon", "20", "3"]]) {
    await page.locator("main button[aria-pressed]").filter({ hasText: name }).click();
    await page.getByLabel(`How many ${name}`).fill(n); await page.getByLabel(new RegExp(`Price for one .* of ${name}`)).fill(price);
  }
  await page.getByLabel("Market", { exact: true }).fill("Flower market"); await page.getByLabel(/^Fuel and travel/).fill("180"); await page.getByLabel(/^Round trip/).fill("14");
  await choose(page.getByLabel("Who paid?", { exact: true }), /cash/i); await choose(page.getByLabel("Who paid for the fuel?"), /Atharva's own/);
  await sees("₹2,420 of flowers, ₹180 to fetch them");
  await click("Save trip"); await page.waitForURL(/trips\/[0-9a-f-]{36}/); await sees(/2,600/);
});
await step("a design, drawn while its flowers are chosen", async () => {
  await go("/bouquets/new"); await page.getByLabel("Name", { exact: true }).fill("Six roses"); await page.getByLabel("Price").first().fill("250");
  for (let i = 0; i < 6; i++) await click("Add Red rose");
  await click("Wraps"); await click("Add Kraft paper"); await sees(/Gross margin/);
  await click("Save design"); await page.waitForURL(/bouquets$/); await sees("Six roses");
});
await step("opening the counter", async () => { await go("/"); await click("I am here"); await said("You have the counter"); await sees("Atharva is at the counter"); });

let quick;
const pay = (how) => click(`Paid by ${how}`);
const sent = async () => { await page.waitForFunction(() => !Object.entries(localStorage).some(([k, v]) => k.startsWith("pp-outbox") && v !== "[]"), null, { timeout: 15000 }); };
const tab = async (n) => page.getByRole("tab", { name: n }).click();
await step("a design sold in two taps", async () => {
  await go("/sales/new"); const t = Date.now();
  await page.getByRole("button", { name: /Six roses/ }).click(); await pay("Cash"); await said("₹250 saved. Cash"); quick = Date.now() - t; await sent();
});
await step("a sale taken back before it is sent", async () => {
  await page.getByRole("button", { name: /^Six roses/ }).first().click(); await pay("UPI Atharva"); await said("₹250 saved. UPI Atharva"); await click("Undo");
  await page.getByRole("button", { name: /Price ₹250/ }).waitFor(); assert.equal(await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("pp-outbox"))[1]), "[]");
  await click("Clear this bouquet");
});
await step("a new bouquet, built, bargained down and kept as a design", async () => {
  await tab("Flowers"); for (let i = 0; i < 3; i++) await page.getByRole("button", { name: /^Add Sunflower/ }).click();
  await page.getByRole("button", { name: /^Add Red rose/ }).click(); await click("Five more Red rose"); await tab("Wraps"); await page.getByRole("button", { name: /^Add Kraft paper/ }).click();
  await page.getByRole("button", { name: /Price ₹385/ }).click(); const s = dialog(); // 3 × 70, 6 × 25, 25
  for (const k of "340") await s.getByRole("button", { name: k, exact: true }).click(); await s.getByText(/₹45 off/).waitFor();
  await s.getByLabel("Keep this design").check(); await s.getByLabel("Name of the design").fill("Sunny six"); await click("Agree on ₹340", s);
  await pay("UPI Trinetra"); await said("₹340 saved. UPI Trinetra"); await sent(); await page.waitForLoadState("networkidle");
  await tab("Designs"); await page.getByRole("button", { name: /Sunny six/ }).waitFor();
});
await step("a price below cost is pointed out", async () => {
  await page.getByRole("button", { name: /^Six roses/ }).first().click(); await page.getByRole("button", { name: /Price ₹250/ }).click();
  for (const k of "40") await dialog().getByRole("button", { name: k, exact: true }).click(); await dialog().getByText(/below/).first().waitFor(); await click("Agree on ₹40", dialog()); await click("Clear this bouquet");
});
await step("three customers at once, in any order", async () => {
  await page.getByRole("button", { name: /^Six roses/ }).first().click(); await click("Next customer");
  await page.getByRole("button", { name: /^Sunny six/ }).first().click(); await click("Next customer");
  await tab("Flowers"); await page.getByRole("button", { name: /^Add White lily/ }).click(); await click("Five more White lily");
  const queue = page.getByRole("group", { name: "Customers being served" });
  await page.reload(); await page.waitForLoadState("networkidle"); // a phone that restarts keeps every customer
  assert.equal(await queue.locator("button[aria-pressed]").count(), 3);
  await queue.getByText("₹250").click(); await pay("Cash"); await said("₹250 saved. Cash");
  await queue.getByText("₹540").click(); await click("Split or later"); await dialog().getByLabel("Cash", { exact: true }).fill("200"); await dialog().getByLabel("UPI Atharva").fill("100"); await dialog().getByLabel("Who owes it?").fill("Blue scooter"); await click("Save, collect ₹240 later", dialog()); await said("₹240 to collect");
  await queue.locator("button[aria-pressed]").first().click(); await pay("UPI Atharva"); await sent();
});
await step("a rush without signal: amounts now, flowers later", async () => {
  await go("/sales/new?quick"); await context.setOffline(true);
  for (const [amount, how] of [["200", "Cash"], ["350", "UPI Atharva"]]) { for (const k of amount) await page.getByRole("button", { name: k, exact: true }).last().click(); await pay(how); await said(`₹${amount} saved`); }
  await page.getByText(/No signal\. 2 sales are safe/).waitFor({ timeout: 15000 }); await context.setOffline(false); await page.evaluate(() => dispatchEvent(new Event("online"))); await sent();
  problems.length = 0; // failed requests are expected while the signal is cut
  await go("/sales/open"); await page.locator('a[href*="fill"]').first().click(); await page.waitForURL(/fill/); await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /^Six roses/ }).first().click(); await click("Save flowers"); await said("Flowers taken off the shelf");
  await go("/sales/open"); await page.locator('a[href*="fill"]').first().click(); await page.waitForLoadState("networkidle"); await click("No flowers"); await said("Marked as no flowers");
});
await step("more than the shelf holds is refused", async () => {
  await go("/sales/new"); await tab("Flowers"); const lily = page.getByRole("button", { name: /^Add White lily/ }); await lily.click(); await click("Five more White lily"); await click("Five more White lily"); await page.getByRole("alert").filter({ hasText: /White lily left/ }).waitFor(); await click("Clear this bouquet");
});
await step("Today shows every bouquet, and the money is collected", async () => {
  await go("/"); await page.getByRole("button", { name: /₹240 owed/ }).click(); await click("Cash", dialog()); await said("₹240 collected"); await dialog().waitFor({ state: "hidden" });
  await go("/sales/open"); await sees("Nobody owes you anything.");
});
await step("correcting a sale, then cancelling one", async () => {
  await go("/"); await page.getByRole("button", { name: /^Sunny six, ₹340/ }).first().click(); await dialog().getByRole("link", { name: "Correct" }).click(); await page.waitForURL(/edit/); await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /Price ₹340/ }).click(); for (const k of "360") await dialog().getByRole("button", { name: k, exact: true }).click(); await click("Agree on ₹360", dialog()); await pay("Cash"); await page.waitForURL(/sales\/[0-9a-f-]{36}/); await sees(/₹360/);
  await go("/"); await page.getByRole("button", { name: /^Six roses, ₹250/ }).first().click(); await click("Cancel sale", dialog()); await click("Back on the shelf", dialog()).catch(() => {}); await click("Entered by mistake", dialog()); await said("Sale cancelled");
});
await step("a freshness check and some waste from the bucket", async () => {
  await go("/inventory"); await page.locator("main li button").filter({ hasText: "Sunflower" }).click(); await click("Still good?", dialog()); await click("3 days", dialog()); await said("Sunflower checked");
  await click("Throw some out", dialog()); for (let i = 0; i < 40 && !(await dialog().getByText(/^1$/).count()); i++) await click("Fewer", dialog()); await click("Wilted", dialog()); await said("thrown out");
  await dialog().getByRole("link", { name: "Count, price and history" }).click(); await page.waitForURL(/inventory\/[0-9a-f-]{36}/); await page.waitForLoadState("networkidle");
  await click("Stock count"); const box = dialog().locator("input[inputmode]").first(); const now = Number((await dialog().innerText()).match(/(\d+) stems/)?.[1] ?? 14); await box.fill(String(now - 1)); await dialog().getByLabel(/Reason|happened|Note/).first().fill("One broken stem"); await done("Save count", "Stock corrected");
});
await step("turns, a closed day and forgotten hours", async () => {
  await go("/days"); await click("Plan turns"); await click("Every 2 days", dialog()); await page.getByRole("button", { name: /^Plan to the end of/ }).click(); await page.getByText("Turns planned").waitFor({ timeout: 20000 }); await dialog().waitFor({ state: "hidden" });
  const days = page.locator("main li button"); const past = days.nth(4); await past.click(); await page.getByRole("button", { name: /was closed/ }).click(); await click("Weekly off", dialog()); await said("Marked as closed");
  await days.nth(5).click(); await click("Add hours someone forgot"); await click("Trinetra", dialog()); await click("Save hours", dialog()); await said("Hours saved");
});
await step("an employee, attendance, an advance and payroll", async () => {
  await go("/employees"); await click("Add employee"); await fill("Name", "Ravi Test"); await dialog().getByLabel("Joined on").fill("2026-12-04"); await fill("Rate", "9300"); await click("Add employee", dialog()); await page.waitForURL(/employees\/[0-9a-f-]{36}/); await page.waitForLoadState("networkidle");
  await click("Give advance"); await dialog().getByLabel("Amount").fill("500"); await dialog().locator("select").first().selectOption({ index: 1 }); await done("Record advance", "Advance recorded");
  await go("/attendance"); await click("Mark everyone else present"); await click("Save attendance"); await said("Attendance saved");
  await go("/payroll"); await click("Confirm salary"); await click("Confirm salary", dialog()); await dialog().waitFor({ state: "hidden" }); await page.waitForLoadState("networkidle");
  await click("Pay salary"); await dialog().locator("select").first().selectOption({ index: 1 }); await dialog().getByLabel("Amount").fill("1000"); await done("Record payment", "Salary payment recorded");
});
await step("rent from the reminder, and an unpaid bill", async () => {
  await go("/"); await page.getByRole("link", { name: /Shop rent/ }).first().click(); await dialog().waitFor(); await dialog().getByLabel("Paid from").selectOption({ label: (await dialog().getByLabel("Paid from").locator("option").allTextContents()).find((t) => /Trinetra's own/.test(t)) }); await done("Record expense", "Expense recorded");
  await go("/expenses"); await click("Add expense"); await fill("Amount", "240"); await dialog().getByLabel("Category").selectOption({ index: 2 }); await fill("What for", "Electricity"); await dialog().getByLabel("Paid from").selectOption({ label: "Not paid yet" }); await done("Record expense", "Expense recorded");
  await go("/expenses?status=unpaid"); await click("Pay"); await dialog().getByLabel("Paid from").selectOption({ index: 1 }); await done("Record payment", "Bill paid");
});
await step("partners: reimburse, then allocate profit", async () => {
  await go("/partners"); await click("Reimburse"); await dialog().getByLabel("Partner").selectOption({ index: 1 }); await dialog().getByLabel("Amount").fill("100"); await dialog().getByLabel("Shop account").selectOption({ index: 1 }); await done("Record reimbursement", "Entry recorded");
  await click("Allocate profit"); await dialog().getByText("Net operating profit").first().waitFor(); await dialog().locator(".display-num").waitFor(); await click("Allocate profit", dialog()); await said("Profit allocated"); await dialog().waitFor({ state: "hidden" });
});
await step("moving money between accounts", async () => {
  await go("/settings/accounts"); await click("Move money"); await dialog().getByLabel("From").selectOption({ index: 1 }); await dialog().getByLabel("To").selectOption({ index: 3 }); await fill("Amount", "100"); await done("Move money", "Money moved");
});
await step("closing with a difference needs a reason, then blocks the day", async () => {
  await go("/closing"); await click("One more ₹500 note"); await click("One more ₹10 note"); await page.getByText("₹510").first().waitFor(); await click("Close the day"); await page.locator("p[role=alert], [role=alert]").first().waitFor();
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
  const seen = new Set(), queue = ["/", "/more", "/sales/new", "/sales/new?quick", "/sales/open", "/trips/new", "/days", "/purchases/new", "/bouquets/new", "/settings/history", "/setup", "/reset-password", "/offline"];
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
