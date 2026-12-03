import { test, expect } from "./fixtures";

/* Page UCP LAC YAKRO : la photo de tête est chargée, le chapô garde une
   graisse d'au moins 500, et les articles sans photo affichent la vignette
   dessinée du site au lieu d'une image cassée. */
test.describe("page UCP LAC YAKRO", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/projets/ucp-lac-yakro/");
  });

  test("la photo de tête est chargée", async ({ page }) => {
    const img = page.locator(".uhero__media img");
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("src", /.+/);
    await expect
      .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth), { timeout: 10_000 })
      .toBeGreaterThan(0);
  });

  test("le chapô n'est pas trop fin", async ({ page }) => {
    const lead = page.locator(".ucp__lead");
    await expect(lead).toBeVisible();
    const weight = await lead.evaluate((el) => parseInt(getComputedStyle(el).fontWeight, 10));
    expect(weight).toBeGreaterThanOrEqual(500);
  });

  test("aucune image cassée dans la grille", async ({ page }) => {
    const media = page.locator(".ucp__grid .acard__media");
    const count = await media.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const cell = media.nth(i);
      // Les cartes ont un léger parallaxe : on centre la carte sans attendre
      // une stabilité que l'animation ne donne pas, puis on laisse charger.
      await cell.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const img = cell.locator("img");
      if ((await img.count()) > 0) {
        await expect
          .poll(() => img.first().evaluate((el) => (el as HTMLImageElement).naturalWidth), { timeout: 10_000 })
          .toBeGreaterThan(0);
      } else {
        await expect(cell.locator(".acard__placeholder")).toHaveCount(1);
      }
    }
  });
});
