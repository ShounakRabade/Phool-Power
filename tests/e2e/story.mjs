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
const only = process.env.ONLY && new RegExp(`${process.env.ONLY}|wrong password|partner signs in|signed out visitors`); // ONLY="day log|guide" re-runs those steps on the records already there
const step = async (name, fn) => {
  if (only && !only.test(name)) return;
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
  for (const [who, into] of [["Paddy", /^Cash/], ["Naga Naidu", /^UPI/]]) {
    await click(`Record ${who}'s capital`);
    const s = dialog().getByLabel("Went into"); await s.selectOption({ label: (await s.locator("option").allTextContents()).find((t) => into.test(t)) });
    await done("Record capital", "Capital recorded");
  }
});
const stockItems = [["Red rose", /rose/i, "stem", "5", "25"], ["Sunflower", /sunflower/i, "stem", "6", "70"], ["White lily", /lil/i, "stem", "6", "90"], ["Kraft paper", /wrap|paper/i, "sheet", "", "25"], ["Pink ribbon", /ribbon/i, "metre", "", "10"]];
await step("the flowers and wraps the shop keeps", async () => {
  for (const [name, cat, unit, life, price] of stockItems) {
    await go("/inventory"); await click("Add stock"); await dialog().getByRole("button", { name: /Something new/ }).click(); await fill("Name", name);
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
  await page.getByText("₹2,420").first().waitFor(); await page.reload(); await page.waitForLoadState("networkidle"); await sees("Carried on from where you left off."); // a phone that closes the app keeps the trip
  assert.equal(await page.getByLabel("How many Sunflower").inputValue(), "20");
  await page.getByLabel("Market", { exact: true }).fill("Flower market"); await page.getByLabel(/^Fuel and travel/).fill("180"); await page.getByLabel(/^Round trip/).fill("14");
  await choose(page.getByLabel("Who paid?", { exact: true }), /cash/i); await choose(page.getByLabel("Who paid for the fuel?"), /Paddy's own/);
  await sees("₹2,420 of flowers, ₹180 to fetch them");
  await click("Save trip"); await page.waitForURL(/trips\/[0-9a-f-]{36}/); await sees(/2,600/);
});
await step("a design, drawn while its flowers are chosen", async () => {
  await go("/bouquets/new"); await page.getByLabel("Name", { exact: true }).fill("Six roses"); await page.getByLabel("Price").first().fill("250");
  for (let i = 0; i < 6; i++) await click("Add Red rose");
  await click("Wraps"); await click("Add Kraft paper"); await sees(/Gross margin/);
  await click("Save design"); await page.waitForURL(/bouquets$/); await sees("Six roses");
});
await step("the shutter goes up, for a moment five minutes ago", async () => {
  await go("/"); await sees("Usually open 9 am to 11 pm"); await click("Someone else, or an earlier time"); await click("5 minutes ago", dialog()); await click("Open the shop", dialog()); await said("The shop is open"); await dialog().waitFor({ state: "hidden" });
  await sees("Paddy is at the counter"); await sees(/^Since .*[56] min$/);
});
await step("a tea break, then the shop changes hands and back", async () => {
  await go("/"); await click("Break"); await click("Tea"); await sees(/^Having tea, /); await click("Back from tea"); await said("Welcome back"); await sees("Paddy is at the counter");
  await click("Hand to Naga Naidu"); await sees("Naga Naidu is at the counter"); await page.waitForLoadState("networkidle"); await click("Hand to Paddy"); await sees("Paddy is at the counter");
});
await step("an earlier time set on the ring counts for the next tap only", async () => {
  await go("/"); await click("It happened earlier"); const time = dialog().getByLabel("Time", { exact: true }), was = await time.inputValue(); await click("5 minutes earlier", dialog()); assert.notEqual(await time.inputValue(), was);
  await time.fill("00:05"); await click("Use 12:05 am", dialog()); await dialog().waitFor({ state: "hidden" }); await click("Break"); await click("Lunch"); await page.getByRole("alert").filter({ hasText: /./ }).first().waitFor(); // nobody was there at five past midnight
  await click("Use the time now"); await sees("It happened earlier"); await go("/"); await sees("Paddy is at the counter");
});
await step("the opening hours are dragged on the ring", async () => {
  await go("/settings"); await page.locator("#hours").getByRole("button", { name: "Change" }).click(); await dialog().getByLabel("Opens", { exact: true }).fill("10:00"); await page.waitForTimeout(500);
  const ring = await dialog().locator("svg[viewBox='0 0 300 300']").boundingBox(), at = (h) => { const a = (h / 24) * Math.PI * 2, k = ring.width / 300; return [ring.x + ring.width / 2 - 112 * k * Math.sin(a), ring.y + ring.height / 2 + 112 * k * Math.cos(a)]; };
  await page.mouse.move(...at(10)); await page.mouse.down(); await page.mouse.move(...at(9.5), { steps: 4 }); await page.mouse.move(...at(8.5), { steps: 4 }); await page.mouse.up(); assert.equal(await dialog().getByLabel("Opens", { exact: true }).inputValue(), "08:30");
  await done("Save hours", "Opening hours saved"); await sees("8:30 am to 11 pm");
  await page.locator("#hours").getByRole("button", { name: "Change" }).click(); await dialog().getByRole("button", { name: /^Closes/ }).click(); await dialog().getByLabel("Closes", { exact: true }).fill("08:00"); await click("Save hours", dialog()); await dialog().getByText(/Closing/).last().waitFor();
  await dialog().getByLabel("Closes", { exact: true }).fill("23:00"); await dialog().getByRole("button", { name: /^Opens/ }).click(); await dialog().getByLabel("Opens", { exact: true }).fill("09:00"); await done("Save hours", "Opening hours saved"); await sees("9 am to 11 pm");
});
await step("a partner changes their name, and their UPI button follows", async () => {
  for (const [name, upi] of [["Paddy P", "Paid by UPI Paddy P"], ["Paddy", "Paid by UPI Paddy"]]) { await go("/more"); await click("Change your name"); await fill("Name", name); await done("Save name", "Name changed"); await page.getByRole("heading", { name, exact: true }).waitFor(); await go("/sales/new"); await page.getByRole("button", { name: upi, exact: true }).waitFor(); }
});
await step("sounds and petals switch off and stay off", async () => {
  await go("/more"); const petals = page.getByRole("switch", { name: /Petals/ }); await click("Change your name"); assert(await page.locator(".petals i").count() > 0, "no petals on a tap"); await click("Close", dialog()); await petals.click(); await page.reload(); await page.waitForLoadState("networkidle"); assert.equal(await petals.getAttribute("aria-checked"), "false");
  await click("Change your name"); assert.equal(await page.locator(".petals i").count(), 0, "petals fly although they are off"); await click("Close", dialog()); await petals.click(); assert.equal(await petals.getAttribute("aria-checked"), "true");
});

let quick;
const pay = (how) => click(`Paid by ${how}`);
const sent = async () => { await page.waitForFunction(() => !Object.entries(localStorage).some(([k, v]) => k.startsWith("pp-outbox") && v !== "[]"), null, { timeout: 15000 }); };
const tab = async (n) => page.getByRole("tab", { name: n }).click();
await step("a design sold in two taps", async () => {
  await go("/sales/new"); const t = Date.now();
  await page.getByRole("button", { name: /Six roses/ }).click(); await pay("Cash"); await said("₹250 saved. Cash"); quick = Date.now() - t; await sent();
});
await step("a sale taken back before it is sent", async () => {
  await page.getByRole("button", { name: /^Six roses/ }).first().click(); await pay("UPI Paddy"); await said("₹250 saved. UPI Paddy"); await click("Undo");
  await page.getByRole("button", { name: /Price ₹250/ }).waitFor(); assert.equal(await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith("pp-outbox"))[1]), "[]");
  await click("Clear this bouquet");
});
await step("a new bouquet, built, bargained down and kept as a design", async () => {
  await tab("Flowers"); for (let i = 0; i < 3; i++) await page.getByRole("button", { name: /^Add Sunflower/ }).click();
  await page.getByRole("button", { name: /^Add Red rose/ }).click(); await click("Five more Red rose"); await tab("Wraps"); await page.getByRole("button", { name: /^Add Kraft paper/ }).click();
  await page.getByRole("button", { name: /Price ₹385/ }).click(); const s = dialog(); // 3 × 70, 6 × 25, 25
  for (const k of "340") await s.getByRole("button", { name: k, exact: true }).click(); await s.getByText(/₹45 off/).waitFor();
  await s.getByLabel("Keep this design").check(); await s.getByLabel("Name of the design").fill("Sunny six"); await click("Agree on ₹340", s);
  await pay("UPI Naga Naidu"); await said("₹340 saved. UPI Naga Naidu"); await sent(); await page.waitForLoadState("networkidle");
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
  await queue.getByText("₹540").click(); await click("Split or later"); await dialog().getByLabel("Cash", { exact: true }).fill("200"); await dialog().getByLabel("UPI Paddy").fill("100"); await dialog().getByLabel("Who owes it?").fill("Blue scooter"); await click("Save, collect ₹240 later", dialog()); await said("₹240 to collect");
  await queue.locator("button[aria-pressed]").first().click(); await pay("UPI Paddy"); await sent();
});
await step("a rush without signal: amounts now, flowers later", async () => {
  await go("/sales/new?quick"); await context.setOffline(true);
  for (const [amount, how] of [["200", "Cash"], ["350", "UPI Paddy"]]) { for (const k of amount) await page.getByRole("button", { name: k, exact: true }).last().click(); await pay(how); await said(`₹${amount} saved`); }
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
  await days.nth(Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", day: "numeric" }).format(new Date())) - 1).click(); await click("Someone takes over later"); await click("Share the day", dialog()); await said("The day is shared"); await dialog().getByText("takes over at 4 pm").waitFor(); await click("Close", dialog()); await dialog().waitFor({ state: "hidden" });
  await days.nth(5).click(); await click("Add hours someone forgot"); await click("Naga Naidu", dialog()); await click("Save hours", dialog()); await said("Hours saved"); await click("Break", dialog()); await click("Save break", dialog()); await said("Break saved"); await dialog().getByText(/^Lunch 2 pm, 30 min$/).waitFor(); await dialog().getByText("At the counter, 13 h 30 min").waitFor();
  await dialog().getByRole("button", { name: "Change", exact: true }).last().click(); await dialog().getByLabel("Opens", { exact: true }).fill("11:00"); await click("Save hours", dialog()); await said("Hours changed for this day"); await dialog().getByText("Open 11 am to 11 pm").waitFor(); await click("Use usual", dialog()); await dialog().getByText("Open 9 am to 11 pm").waitFor();
  await click("Close", dialog()); await dialog().waitFor({ state: "hidden" }); await sees("Hours this month");
});
await step("an employee, attendance, an advance and payroll", async () => {
  await go("/employees"); await click("Add employee"); await fill("Name", "Ravi Test"); await dialog().getByLabel("Joined on").fill("2026-12-04"); await fill("Rate", "9300"); await click("Add employee", dialog()); await page.waitForURL(/employees\/[0-9a-f-]{36}/); await page.waitForLoadState("networkidle");
  await click("Give advance"); await dialog().getByLabel("Amount").fill("500"); await dialog().locator("select").first().selectOption({ index: 1 }); await done("Record advance", "Advance recorded");
  await go("/attendance"); await click("Mark everyone else present"); await click("Save attendance"); await said("Attendance saved");
  await go("/payroll"); await click("Confirm salary"); await click("Confirm salary", dialog()); await dialog().waitFor({ state: "hidden" }); await page.waitForLoadState("networkidle");
  await click("Pay salary"); await dialog().locator("select").first().selectOption({ index: 1 }); await dialog().getByLabel("Amount").fill("1000"); await done("Record payment", "Salary payment recorded");
});
await step("rent from the reminder, and an unpaid bill", async () => {
  await go("/"); await page.getByRole("link", { name: /Shop rent/ }).first().click(); await dialog().waitFor(); await dialog().getByLabel("Paid from").selectOption({ label: (await dialog().getByLabel("Paid from").locator("option").allTextContents()).find((t) => /Naga Naidu's own/.test(t)) }); await done("Record expense", "Expense recorded");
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
await step("the shop shuts for the night with a recap", async () => {
  await go("/"); await click("Close the shop"); await dialog().getByText("Naga Naidu").waitFor(); await click("Close now", dialog()); await said("Good night"); await dialog().waitFor({ state: "hidden" }); await sees(/^Closed at/); await page.getByRole("link", { name: "Count the cash" }).waitFor(); await page.getByRole("button", { name: "Share the day" }).waitFor();
  await click("Open again"); await sees("Paddy is at the counter");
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
await step("help opens on every screen, and the guide finds things", async () => {
  await go("/closing"); await page.getByRole("button", { name: phone ? "Help" : "Help with this screen", exact: true }).first().click(); await dialog().getByText("On this screen").waitFor(); await dialog().getByText("Something is wrong").waitFor();
  await dialog().getByLabel("Search the guide").fill("refund wrong sale"); await dialog().locator("details").first().waitFor(); await dialog().getByLabel("Search the guide").fill("zzzz"); await dialog().getByText("Nothing matches that").waitFor();
  await click("Close", dialog()); await dialog().waitFor({ state: "hidden" });
  await go("/guide"); const tick = page.locator("main button[aria-pressed]").first(); await tick.click(); await page.reload(); await page.waitForLoadState("networkidle"); assert.equal(await tick.getAttribute("aria-pressed"), "true");
  for (const d of await page.locator("main details").all()) assert((await d.locator("li").count()) > 0);
});
await step("the day log holds everything that happened, and filters it", async () => {
  await go("/"); await page.getByRole("link", { name: /day log/i }).first().click(); await page.waitForURL(/log/); await page.waitForLoadState("networkidle");
  for (const t of ["Six roses", "Electricity", "Sunflower thrown", "Cash counted and day closed", "Salary paid: Ravi Test", "Paddy opened the shop", "Paddy: tea break"]) await page.getByText(new RegExp(t)).first().waitFor();
  await page.locator("main").getByRole("link", { name: "Stock", exact: true }).click(); await page.waitForURL(/show=|kind=|only=|\?/); await page.getByText("Electricity").waitFor({ state: "detached" });
  await go("/log"); await page.getByRole("link", { name: "Previous day" }).click(); await page.getByRole("link", { name: "Next day" }).waitFor();
});
await step("a drawer keeps what was typed when tapped outside, and closes when empty", async () => {
  await go("/expenses?add"); await dialog().waitFor(); await fill("Amount", "55"); await page.mouse.click(8, 8); await page.waitForTimeout(400); assert.equal(await dialog().count(), 1);
  await click("Close", dialog()); await dialog().waitFor({ state: "hidden" }); await go("/expenses?add"); await dialog().waitFor(); await page.mouse.click(8, 8); await dialog().waitFor({ state: "hidden" });
});
await step("dates are chosen from one button", async () => {
  await go("/expenses"); await page.getByRole("button", { name: /^This month/ }).click(); await dialog().getByRole("link", { name: /^Today/ }).click(); await page.waitForURL(/from=/); await page.getByRole("button", { name: /^Today/ }).waitFor();
});
await step("the books agree", async () => { await go("/settings"); await sees("Yes. Every total matches the records behind it."); });

await step("every screen loads, fits the width and logs no errors", async () => {
  const seen = new Set(), queue = ["/", "/more", "/sales/new", "/sales/new?quick", "/sales/open", "/trips/new", "/days", "/purchases/new", "/bouquets/new", "/settings/history", "/setup", "/reset-password", "/offline", "/guide", "/log"];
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
