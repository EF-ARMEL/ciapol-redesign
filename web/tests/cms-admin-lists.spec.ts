import { test, expect } from "@playwright/test";

/* Chaque rubrique de l'administration affiche le bandeau d'explication commun
   (CollectionIntro) au-dessus de son tableau, et « Messages reçus » conserve
   sa légende des 4 statuts. */

const email = process.env.DEV_ADMIN_EMAIL;
const password = process.env.DEV_ADMIN_PASSWORD;

test.skip(!email || !password, "identifiants de développement absents");

const LISTS = [
  { slug: "articles", title: "Actualités du CIAPOL" },
  { slug: "pages", title: "Pages du site public" },
  { slug: "services", title: "Fiches des services" },
  { slug: "projects", title: "Fiches des projets" },
  { slug: "submissions", title: "Ce que le public nous envoie" },
  { slug: "media", title: "Images et documents du site" },
  { slug: "users", title: "Comptes et droits d’accès" },
  { slug: "activityLog", title: "Journal des modifications" },
] as const;

test("chaque liste de l'administration affiche son bandeau d'introduction", async ({ page }) => {
  test.setTimeout(120_000);

  await page.goto("/admin/login/");
  await page.locator('input[name="email"]').fill(email!);
  await page.locator('input[name="password"]').fill(password!);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.includes("/login")),
    page.locator('button[type="submit"]').click(),
  ]);

  for (const { slug, title } of LISTS) {
    await page.goto(`/admin/collections/${slug}/`);
    const intro = page.locator(".cs-intro");
    await expect(intro, `bandeau absent sur ${slug}`).toBeVisible();
    await expect(intro.locator(".cs-intro__title")).toHaveText(title);

    if (slug === "submissions") {
      await expect(intro.locator(".cs-legend__item")).toHaveCount(4);
    } else {
      await expect(intro.locator(".cs-legend")).toHaveCount(0);
    }
  }
});

test("les fiches Services et Projets sont remplies, plus de listes vides", async ({ page }) => {
  test.setTimeout(120_000);

  await page.goto("/admin/login/");
  await page.locator('input[name="email"]').fill(email!);
  await page.locator('input[name="password"]').fill(password!);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.includes("/login")),
    page.locator('button[type="submit"]').click(),
  ]);

  for (const { slug, minimum } of [
    { slug: "services", minimum: 5 },
    { slug: "projects", minimum: 5 },
  ] as const) {
    await page.goto(`/admin/collections/${slug}/`);
    const rows = page.locator(".table tbody tr");
    await expect(rows.first(), `liste ${slug} vide`).toBeVisible();
    expect(await rows.count(), `moins de ${minimum} fiches dans ${slug}`).toBeGreaterThanOrEqual(minimum);
  }
});
