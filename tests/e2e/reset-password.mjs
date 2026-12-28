// Forgot password, all the way through the email (Mailpit, local stack) and back in.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright"); } catch { return createRequire("/")("playwright"); } })();
const base = "http://127.0.0.1:3000", who = "two@example.com", fresh = "New-Marigold-2027!";
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
page.setDefaultTimeout(8000);
await page.goto(`${base}/forgot-password`);
await page.getByLabel("Email").fill(who); await page.getByRole("button", { name: "Send reset link" }).click(); await page.getByText("a link is on its way").waitFor();
const mail = async (p) => (await fetch(`http://127.0.0.1:54324/api/v1/${p}`)).json();
let link;
for (let i = 0; i < 20 && !link; i++) { const m = (await mail("messages")).messages.find((m) => m.To[0].Address === who); if (m) link = (await mail(`message/${m.ID}`)).HTML.match(/href="([^"]+)"/)?.[1].replaceAll("&amp;", "&"); else await new Promise((r) => setTimeout(r, 250)); }
await page.goto(link); await page.waitForURL(/reset-password/);
const boxes = page.locator("input[type=password]");
await boxes.nth(0).fill("short"); await boxes.nth(1).fill("short"); await page.locator("form").evaluate((f) => { f.noValidate = true; }); await page.locator("form button").last().click(); await page.getByText("Use at least 10 characters").waitFor();
await boxes.nth(0).fill(fresh); await boxes.nth(1).fill(fresh); await page.locator("form button").last().click(); await page.getByRole("status").first().waitFor();
await page.context().clearCookies();
await page.goto(`${base}/login`); await page.getByLabel("Email").fill(who); await page.getByLabel("Password").fill(fresh); await page.getByRole("button", { name: "Sign in" }).click(); await page.waitForURL(`${base}/`);
await page.goto(`${base}/login`); assert.equal(new URL(page.url()).pathname, "/");
await page.context().clearCookies(); await page.goto(link); assert.match(page.url(), /login\?link=expired/);
// installable
const m = await (await page.request.get(`${base}/manifest.webmanifest`)).json(); assert(m.icons.length >= 2 && m.display === "standalone");
for (const i of m.icons) assert.equal((await page.request.get(base + i.src)).status(), 200, i.src);
assert.equal((await page.request.get(`${base}/sw.js`)).status(), 200);
await browser.close(); console.log("ok password reset by email, used links are refused, app is installable");
