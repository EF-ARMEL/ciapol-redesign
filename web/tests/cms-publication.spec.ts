import { test, expect } from "@playwright/test";
import { supprimerArticle } from "./suppression";

/* Le site public suit le CMS : une actualité publiée dans l'administration
   apparaît sur le site, sa modification est reprise, sa suppression la retire.
   Testé sur le build de production (next start), comme en ligne.
   Identifiants du compte local de développement : DEV_ADMIN_EMAIL / DEV_ADMIN_PASSWORD
   (lus dans .env.local par playwright.config.ts). */

const email = process.env.DEV_ADMIN_EMAIL;
const password = process.env.DEV_ADMIN_PASSWORD;

test.describe.configure({ mode: "serial" });
test.skip(!email || !password, "identifiants de développement absents");

test("publier, modifier puis supprimer une actualité met le site à jour", async ({ page, request }) => {
  const stamp = Date.now();
  const slug = `e2e-publication-${stamp}`;
  const title = `Essai de publication ${stamp}`;

  const login = await request.post("/api/users/login", { data: { email, password } });
  expect(login.ok()).toBeTruthy();
  const { token } = await login.json();
  const auth = { Authorization: `JWT ${token}` };

  let id: number | string | undefined;
  try {
    // 1. Publication : visible sur la fiche et dans la liste.
    const created = await request.post("/api/articles", {
      headers: auth,
      data: { title, slug, excerpt: "Actualité créée par le test de bout en bout.", publishedDate: new Date().toISOString(), _status: "published" },
    });
    expect(created.ok(), `création refusée (${created.status()}) : ${await created.text()}`).toBeTruthy();
    id = (await created.json()).doc.id;

    await page.goto(`/actualites/${slug}/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await page.goto("/actualites/");
    // La plus récente ouvre la liste, en grande carte (titre découpé pour l'animation).
    await expect(page.getByRole("article", { name: title })).toBeVisible();

    // 2. Modification : le nouveau titre remplace l'ancien.
    const renamed = `${title} (modifiée)`;
    const updated = await request.patch(`/api/articles/${id}`, { headers: auth, data: { title: renamed, _status: "published" } });
    expect(updated.ok()).toBeTruthy();
    await expect(async () => {
      await page.goto(`/actualites/${slug}/`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(renamed, { timeout: 2_000 });
    }).toPass({ timeout: 20_000 });

    // 3. Suppression : la fiche disparaît (404).
    if (id === undefined) throw new Error("identifiant de l'actualité d'essai manquant");
    await supprimerArticle(request, auth, id);
    id = undefined;
    await expect(async () => {
      const res = await page.goto(`/actualites/${slug}/`);
      expect(res?.status()).toBe(404);
    }).toPass({ timeout: 20_000 });
  } finally {
    // Ne jamais laisser l'actualité d'essai en base si une étape échoue.
    if (id !== undefined) await supprimerArticle(request, auth, id);
  }
});

test("modifier une page dans le CMS met le site à jour", async ({ page, request }) => {
  const login = await request.post("/api/users/login", { data: { email, password } });
  expect(login.ok()).toBeTruthy();
  const auth = { Authorization: `JWT ${(await login.json()).token}` };

  const found = await request.get("/api/pages?where[slug][equals]=decret-de-creation&depth=0", { headers: auth });
  const doc = (await found.json()).docs[0];
  const original: string = doc.description;
  const marque = `Texte modifié par le test ${Date.now()}`;

  try {
    const updated = await request.patch(`/api/pages/${doc.id}`, { headers: auth, data: { description: marque, _status: "published" } });
    expect(updated.ok()).toBeTruthy();
    await expect(async () => {
      await page.goto("/decret-de-creation/");
      await expect(page.getByText(marque).first()).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
  } finally {
    // Toujours remettre le texte officiel.
    await request.patch(`/api/pages/${doc.id}`, { headers: auth, data: { description: original, _status: "published" } });
  }

  await expect(async () => {
    await page.goto("/decret-de-creation/");
    await expect(page.getByText(original).first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
});
