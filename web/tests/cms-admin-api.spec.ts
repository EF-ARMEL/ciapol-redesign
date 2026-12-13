import { test, expect } from "@playwright/test";

/* L'écran développeur « API » (/admin/collections/.../api/) est supprimé de
   l'administration (option `hideAPIURL: true` dans payload.config.ts), et les
   routes privées `/api/...` restent fermées sans connexion. */

const email = process.env.DEV_ADMIN_EMAIL;
const password = process.env.DEV_ADMIN_PASSWORD;

const VERSIONED = ["articles", "pages"] as const;
const UNVERSIONED = ["submissions", "media", "users", "activityLog"] as const;
const PRIVATE_COLLECTIONS = [
  "users",
  "submissions",
  "activityLog",
  "pages",
  "articles",
  "services",
  "projects",
] as const;

test("sans connexion, l'administration redirige et les routes privées /api/ refusent l'accès", async ({
  browser,
}) => {
  const context = await browser.newContext();
  try {
    for (const slug of PRIVATE_COLLECTIONS) {
      const res = await context.request.get(`/api/${slug}?limit=1`);
      expect(res.status(), `GET /api/${slug} sans session`).toBe(403);
    }

    const page = await context.newPage();
    for (const path of ["/admin/collections/submissions", "/admin/collections/users"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/login/);
    }
  } finally {
    await context.close();
  }
});

test.describe("suppression de l'onglet et de la vue API dans l'administration", () => {
  test.skip(!email || !password, "identifiants de développement absents");

  test("l'onglet et la sous-route /api/ sont absents de toutes les rubriques, sans casser Versions", async ({
    page,
  }) => {
    test.setTimeout(120_000);

    await page.goto("/admin/login/");
    await page.locator('input[name="email"]').fill(email!);
    await page.locator('input[name="password"]').fill(password!);
    await Promise.all([
      page.waitForURL((url) => !url.pathname.includes("/login")),
      page.locator('button[type="submit"]').click(),
    ]);

    for (const staticPath of [
      "/admin/",
      "/admin/account/",
      "/admin/collections/services/",
      "/admin/collections/projects/",
    ]) {
      await page.goto(staticPath);
      await expect(page.locator('.doc-tab[href*="/api/"]')).toHaveCount(0);
    }

    for (const slug of [...VERSIONED, ...UNVERSIONED]) {
      const res = await page.request.get(`/api/${slug}?limit=1&depth=0`);
      expect(res.ok(), `lecture de /api/${slug} refusée (${res.status()})`).toBeTruthy();
      const doc = (await res.json()).docs?.[0];
      expect(doc, `aucune fiche trouvée dans ${slug}`).toBeTruthy();

      await page.goto(`/admin/collections/${slug}/${doc.id}/`);
      await expect(page.locator('.doc-tab[href*="/api/"]')).toHaveCount(0);

      if ((VERSIONED as readonly string[]).includes(slug)) {
        await expect(page.locator(".doc-tab", { hasText: "Éditer" })).toBeVisible();
        await expect(page.locator('.doc-tab[href*="/versions/"]')).toBeVisible();
      } else {
        // Sans versions, Payload garde la barre avec un seul onglet « Éditer » :
        // elle ne doit proposer ni Versions ni API.
        await expect(page.locator(".doc-tabs .doc-tab")).toHaveCount(1);
        await expect(page.locator('.doc-tab[href*="/versions/"]')).toHaveCount(0);
      }

      // La sous-route /api/ elle-même ne doit plus exposer le JSON brut.
      await page.goto(`/admin/collections/${slug}/${doc.id}/api/`);
      await expect(page.getByRole("heading", { name: "Rien n’a été trouvé" })).toBeVisible();
      await expect(page.locator(".query-inspector, .api-preview")).toHaveCount(0);
    }
  });
});
