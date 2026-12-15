// Re-capture public reference screenshots of the product we model (public marketing site only; no sign-up).
// Usage: node scripts/fetch-references.mjs [outDir=references]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "references";
mkdirSync(out, { recursive: true });
const URL = "https://nenbase.ai/";
const hideCookies = async (p) => {
  await p.addStyleTag({ content: "[class*=cookie],[id*=cookie],[aria-label*=ookie]{display:none!important}" });
  await p.evaluate(() => {
    for (const e of document.querySelectorAll("*"))
      if (/Your cookie choices/.test(e.textContent ?? "") && e.children.length < 12 && e.offsetHeight > 50 && e.offsetHeight < 300) e.style.display = "none";
  });
};

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(URL, { waitUntil: "networkidle", timeout: 60000 });
for (let y = 0; y < 20000; y += 800) { await p.evaluate((v) => window.scrollTo(0, v), y); await p.waitForTimeout(250); } // load lazy sections
await p.evaluate(() => window.scrollTo(0, 0));
await hideCookies(p);
await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/nb-home-full.png`, fullPage: true });
for (const id of ["top", "crm", "tracking", "how-it-works", "business-ai"]) {
  const el = await p.$("#" + id);
  if (!el) { console.log("missing", id); continue; }
  await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(1500);
  await el.screenshot({ path: `${out}/nb-${id}.png` }); console.log("ok", id);
}
const m = await b.newPage({ viewport: { width: 390, height: 844 } });
await m.goto(URL, { waitUntil: "networkidle", timeout: 60000 });
await hideCookies(m); await m.waitForTimeout(1500);
await m.screenshot({ path: `${out}/nb-home-mobile-top.png` });
await b.close();
