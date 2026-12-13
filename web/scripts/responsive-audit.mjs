/* Audit responsive : débordement horizontal, images cassées ou sans source,
   éléments qui sortent de la fenêtre. Lancer : node scripts/responsive-audit.mjs
   BASE=http://localhost:3100 VIEWPORT=mobile|desktop */
import { chromium } from "@playwright/test";

const BASE = process.env.BASE ?? "http://localhost:3100";
const MODE = process.env.VIEWPORT ?? "mobile";
const VIEW = MODE === "mobile" ? { width: 390, height: 844 } : { width: 1366, height: 900 };

const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname))];
const extra = ["/services/sdiic/", "/projets/one-health/", "/videos/", "/mot-du-directeur/"];
const all = [...new Set([...paths, ...extra])];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: VIEW });
const problems = [];
let checked = 0;

for (const path of all) {
  try {
    await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 40_000 });
    await page.waitForTimeout(400);
    const found = await page.evaluate(() => {
      const vw = window.innerWidth;
      const docOverflow = document.documentElement.scrollWidth - vw;
      const broken = [...document.images]
        .filter((i) => !i.getAttribute("src") || (i.complete && i.naturalWidth === 0))
        .map((i) => `${i.getAttribute("src") ?? "(sans src)"} [${i.className || i.parentElement?.className || ""}]`);
      const wide = [...document.querySelectorAll("body *")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return false;
          const s = getComputedStyle(el);
          if (s.position === "fixed" || s.visibility === "hidden" || s.opacity === "0") return false;
          return r.right > vw + 2 || r.left < -2;
        })
        .slice(0, 6)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} (${Math.round(el.getBoundingClientRect().left)}→${Math.round(el.getBoundingClientRect().right)})`);
      return { docOverflow, broken, wide };
    });
    if (found.docOverflow > 1) problems.push(`${path} → débordement ${found.docOverflow}px`);
    if (found.broken.length) problems.push(`${path} → images: ${found.broken.slice(0, 4).join(" ; ")}`);
    if (found.wide.length) problems.push(`${path} → sort de l'écran: ${found.wide.join(" ; ")}`);
    checked++;
    console.log(`${checked} ${path}`);
  } catch (error) {
    problems.push(`${path} → échec: ${String(error).slice(0, 120)}`);
  }
}
await browser.close();
console.log(`\n${MODE} PAGES: ${checked}/${all.length} — PROBLEMES: ${problems.length}`);
for (const p of problems) console.log(`- ${p}`);
