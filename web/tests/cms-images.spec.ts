import { test, expect } from "@playwright/test";

/* Une image choisie dans la médiathèque depuis une section de page
   (bouton « Insérer une image » / « Remplacer l'image ») apparaît sur le site.
   Parcours réel dans l'administration, puis texte d'origine remis. */

const email = process.env.DEV_ADMIN_EMAIL;
const password = process.env.DEV_ADMIN_PASSWORD;

test.skip(!email || !password, "identifiants de développement absents");

test("remplacer l'image d'une section depuis la médiathèque met le site à jour", async ({ page }) => {
  test.setTimeout(240_000);
  const login = await page.request.post("/api/users/login", { data: { email, password } });
  expect(login.ok()).toBeTruthy();
  const auth = { Authorization: `JWT ${(await login.json()).token}` };

  const found = await page.request.get("/api/pages?where[slug][equals]=mot-du-directeur&depth=0", { headers: auth });
  expect(found.ok(), `lecture de la page refusée (${found.status()})`).toBeTruthy();
  const doc = (await found.json()).docs[0];
  const original = doc.sections;
  // Image de la médiathèque que la section n'utilise pas encore.
  const media = (await (await page.request.get("/api/media?limit=1&sort=-id&where[mimeType][contains]=image&depth=0", { headers: auth })).json()).docs[0];
  // Le bouton insère la version 1600 px quand elle existe (plus légère), sinon l'original.
  const src: string = media.sizes?.hero?.url || media.url;

  try {
    await page.goto(`/admin/collections/pages/${doc.id}`);
    const row = page.locator(".array-field__row").filter({ hasText: "Presentation rubrique" }).first();
    const field = row.locator(".section-images");
    await expect(row).toBeVisible();
    // Payload mémorise l'état ouvert/replié des sections : ouvrir seulement si besoin.
    if (!(await field.isVisible())) await row.getByRole("button", { name: "Bloc bascule" }).click();
    await expect(field.getByRole("button", { name: "Insérer une image" })).toBeVisible();
    await page.screenshot({ path: "test-results/cms-images-1-section.png", fullPage: false });

    // Sélectionner l'image existante : le bouton propose de la remplacer.
    await field.locator(".section-images__thumb").first().click();
    await field.getByRole("button", { name: "Remplacer l’image" }).click();

    // Médiathèque : rechercher le média par son nom de fichier, puis le choisir.
    const drawer = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Médias" }) });
    await drawer.getByRole("textbox", { name: "Rechercher par Nom du fichier" }).fill(media.filename);
    await drawer.getByRole("row").filter({ hasText: media.filename }).getByRole("button").first().click();

    const textarea = row.locator("textarea");
    await expect(textarea).toHaveValue(new RegExp(`\\]\\(${src.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    await page.screenshot({ path: "test-results/cms-images-2-remplacee.png", fullPage: false });

    // Attendre la réponse réelle de l'enregistrement (le texte « Publié » est déjà à l'écran).
    const saved = page.waitForResponse(
      (r) => r.url().includes(`/api/pages/${doc.id}`) && r.request().method() === "PATCH",
      { timeout: 60_000 },
    );
    await page.getByRole("button", { name: /Publier les modifications/ }).click();
    expect((await saved).ok()).toBeTruthy();

    await expect(async () => {
      await page.goto("/mot-du-directeur/");
      await expect(page.locator(`.mdd-rub__img img[src='${src}']`)).toHaveCount(1, { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  } finally {
    // Toujours remettre les sections d'origine.
    await page.request.patch(`/api/pages/${doc.id}`, { headers: auth, data: { sections: original, _status: "published" } });
  }
});
