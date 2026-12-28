// Every button the guide names must still exist in the app, and every link in it must lead somewhere.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
const walk = (d) => readdirSync(d).flatMap((f) => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(p) && !p.endsWith("lib/guide.ts") ? [p] : []; });
const app = walk("src").map((f) => readFileSync(f, "utf8")).join("\n"), guide = readFileSync("src/lib/guide.ts", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const missing = [...new Set([...guide.matchAll(/\*([A-Z][^*"]+)\*/g)].map((m) => m[1]))].filter((l) => !app.includes(l));
const lost = [...new Set([...guide.matchAll(/(?:href|path): "(\/[^"?]*)/g)].map((m) => m[1]))].filter((h) => !existsSync(`src/app/(app)${h === "/" ? "" : h}/page.tsx`));
const ids = new Set([...guide.matchAll(/\{ id: "([^"]+)"/g)].map((m) => m[1])), unknown = [...guide.matchAll(/topics: \[([^\]]*)\]/g)].flatMap((m) => m[1].split(",").map((x) => x.trim().replaceAll('"', ""))).filter((x) => x && !ids.has(x));
if (missing.length || lost.length || unknown.length) { console.error({ missing, lost, unknown }); process.exit(1); }
console.log("ok every button, page and topic in the guide exists");
