import { test, expect } from "@playwright/test";

/* Dans la liste « Messages reçus », la référence (première colonne) doit être
   un lien cliquable qui ouvre la fiche correspondante. */

const email = process.env.DEV_ADMIN_EMAIL;
const password = process.env.DEV_ADMIN_PASSWORD;

test.skip(!email || !password, "identifiants de développement absents");

test("cliquer sur une référence dans Messages reçus ouvre sa fiche", async ({ page }) => {
  await page.goto("/admin/login/");
  await page.locator('input[name="email"]').fill(email!);
  await page.locator('input[name="password"]').fill(password!);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.includes("/login")),
    page.locator('button[type="submit"]').click(),
  ]);

  await page.goto("/admin/collections/submissions/");
  const refLink = page.locator(".table tbody tr .cell-reference a").first();
  await expect(refLink).toBeVisible();

  const refText = (await refLink.innerText()).trim();
  await refLink.click();

  await expect(page).toHaveURL(/\/admin\/collections\/submissions\/\d+\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(refText);
});
