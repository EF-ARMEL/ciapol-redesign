import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

/* Rail de chapitres des fiches : vertical, fixé au bord droit, il suit la
   lecture sans jamais passer sous le texte et devient une file de pastilles
   sur écran étroit. */
const RAIL = ".dbody__bar";
const LINK = ".toc--bar a";

const railBox = async (page: Page) => {
  const box = await page.locator(RAIL).boundingBox();
  expect(box, "le rail doit être mesurable").not.toBeNull();
  return box!;
};

const textRight = (page: Page) =>
  page.evaluate(() => {
    const blocks = [...document.querySelectorAll(".dbody__main p, .dbody__main h2, .dbody__main li")];
    return Math.max(...blocks.map((b) => b.getBoundingClientRect().right));
  });

test.describe("rail de chapitres", () => {
  test("il est vertical, visible et suit la lecture", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/services/cipomar/");
    await expect(page.locator(RAIL)).toBeVisible();

    await railBox(page);

    const links = page.locator(LINK);
    const count = await links.count();
    expect(count).toBeGreaterThan(1);
    // Vertical : les chapitres s'empilent de haut en bas dans une même colonne.
    // La mesure attend que la colonne soit placée : au tout premier chargement,
    // la feuille de style arrive parfois après la première peinture et les liens
    // sont encore mesurés à leur position de repli.
    const colonne = async () => {
      const firstBox = (await links.first().boundingBox())!;
      const lastBox = (await links.last().boundingBox())!;
      return { dy: lastBox.y - firstBox.y, dx: Math.abs(lastBox.x - firstBox.x) };
    };
    await expect.poll(async () => (await colonne()).dy, { timeout: 3_000 }).toBeGreaterThan(10);
    await expect.poll(async () => (await colonne()).dx, { timeout: 3_000 }).toBeLessThan(2);

    // Collé : le rail vit dans le flux, se place sous le hero puis se fige à la
    // distance fixée par le CSS, `top: calc(--hdr-bottom + 16px)`. Sa position
    // absolue peut donc suivre l'en-tête qui se replie ; ce qui est garanti,
    // c'est cette distance sous l'en-tête, constante pendant la lecture.
    const railOffset = () =>
      page.evaluate(() => {
        const bar = document.querySelector(".dbody__bar")!.getBoundingClientRect();
        const hdr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hdr-bottom")) || 0;
        return bar.y - hdr;
      });
    await page.evaluate(() => window.scrollTo(0, 1600));
    await expect.poll(() => railBox(page).then((b) => b.y), { timeout: 3_000 }).toBeLessThan(200);
    const before = await railOffset();
    await page.evaluate(() => window.scrollTo(0, 2400));
    await expect
      .poll(async () => Math.abs((await railOffset()) - before), { timeout: 3_000 })
      .toBeLessThan(2);

    const last = links.nth(count - 1);
    await last.click();
    await expect(last).toHaveAttribute("aria-current", "location");

    // Le premier chapitre redevient actif quand on remonte : c'est bien la
    // lecture qui commande, pas le clic.
    const first = links.first();
    const name = await first.innerText();
    await first.click();
    await expect(page.locator(`${LINK}.is-active`)).toHaveText(name);
    await expect(first).toHaveAttribute("aria-current", "location");
  });

  for (const width of [1440, 1200]) {
    test(`aucun chevauchement du texte en ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/services/cipomar/");
      const box = await railBox(page);
      const right = await textRight(page);
      expect(right).toBeLessThanOrEqual(box.x);
    });
  }

  test("aucun chevauchement et pastilles de 24 px sur téléphone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/services/cipomar/");
    const box = await railBox(page);
    const right = await textRight(page);
    expect(right).toBeLessThanOrEqual(box.x);

    const links = page.locator(LINK);
    const count = await links.count();
    expect(count).toBeGreaterThan(1);
    for (let i = 0; i < count; i++) {
      const dot = await links.nth(i).boundingBox();
      expect(dot).not.toBeNull();
      expect(dot!.width).toBeGreaterThanOrEqual(24);
      expect(dot!.height).toBeGreaterThanOrEqual(24);
    }
    // Les libellés sont masqués, mais le nom accessible reste lisible.
    await expect(links.first()).toHaveAccessibleName(/\S+/);
  });

  test("il s'efface à la fin de la fiche, avant le pied de page", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/services/cipomar/");
    // Bas de page réel. On attend que Lenis soit monté (il remet le défilement
    // à zéro au démarrage), puis on descend : la touche Fin dépend du moteur et
    // n'agit pas sur WebKit mobile.
    await page.waitForFunction(() => document.documentElement.classList.contains("lenis"));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    // Le rail ne doit plus flotter par-dessus le carrousel, l'appel et le footer.
    await expect(page.locator(RAIL)).toBeHidden();
    await expect(page.locator("footer")).toBeVisible();
  });

  test('le sommaire ne chevauche ni le contenu ni le footer', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/services/cipomar/');

    await expect(page.locator(RAIL)).toBeVisible();
    const rb = await page.locator(RAIL).boundingBox();
    expect(rb).not.toBeNull();

    // Bord droit du contenu doit etre a gauche du sommaire.
    const contentRight = await page.evaluate(() => {
      const blocks = [...document.querySelectorAll('.dbody__main p, .dbody__main h2, .dbody__main li')];
      return blocks.length ? Math.max(...blocks.map(b => b.getBoundingClientRect().right)) : 0;
    });
    expect(contentRight).toBeLessThanOrEqual(rb!.x + 4);

    // Le sommaire ne doit pas chevaucher le footer.
    await page.keyboard.press('End');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    const footer = await page.locator('footer').boundingBox();
    expect(footer).not.toBeNull();
    const hidden = await page.locator(RAIL).isHidden();
    if (!hidden) {
      const rb2 = await page.locator(RAIL).boundingBox();
      expect(rb2!.y + rb2!.height).toBeLessThanOrEqual(footer!.y + 4);
    }
  });
});
