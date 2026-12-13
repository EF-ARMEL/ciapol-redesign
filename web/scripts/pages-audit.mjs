/* Audit de toutes les pages du site : statut HTTP, texte d'erreur visible,
   erreurs JavaScript et images cassées. Lancer : node scripts/pages-audit.mjs */
import { chromium } from "@playwright/test";

const BASE = process.env.BASE ?? "http://localhost:3100";
const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const extra = ["/services/sdiic/", "/projets/one-health/", "/admin", "/page-inexistante/"];
const all = [...new Set([...paths, ...extra])];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 932 } });
const problems = [];
let checked = 0;
for (const path of all) {
  const errors = [];
  const onError = (e) => errors.push(String(e));
  const onConsole = (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 160));
  };
  page.on("pageerror", onError);
  page.on("console", onConsole);
  let status = 0;
  try {
    const res = await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 30_000 });
    status = res?.status() ?? 0;
    await page.waitForSelector("html.is-ready", { timeout: 2500 }).catch(() => {});
    await page.waitForTimeout(150);
    const bad = await page.evaluate(() => {
      const text = document.body.innerText;
      const markers = ["Internal Server Error", "Application error", "LA PAGE N'A PAS PU S'AFFICHER"].filter((m) => text.includes(m));
      const brokenImages = [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute("src"));
      return { markers, brokenImages, title: document.title };
    });
    if (status >= 400 && path !== "/page-inexistante/") problems.push(`${path} → ${status}`);
    if (bad.markers.length) problems.push(`${path} → ${bad.markers.join(", ")}`);
    if (bad.brokenImages.length) problems.push(`${path} → images cassées: ${bad.brokenImages.slice(0, 4).join(", ")}`);
    if (errors.length) problems.push(`${path} → JS: ${[...new Set(errors)].slice(0, 3).join(" | ")}`);
    checked++;
    if (!path.startsWith("/_")) console.log(`${status} ${path}`);
  } catch (error) {
    problems.push(`${path} → échec: ${String(error).slice(0, 120)}`);
  }
  page.off("pageerror", onError);
  page.off("console", onConsole);
}
await browser.close();
console.log(`\nPAGES: ${checked}/${all.length}`);
console.log(`PROBLEMES: ${problems.length}`);
for (const p of problems) console.log(`- ${p}`);
