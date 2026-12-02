import { test, expect } from "./fixtures";

/* Parcours complet du signalement citoyen en 3 étapes.
   Depuis la reprise des formulaires côté serveur, l'envoi doit réellement
   atteindre `/api/formulaires/signalement/` : le test vérifie la réponse, la
   référence affichée, puis supprime la fiche d'essai de l'administration. */

const email = process.env.DEV_ADMIN_EMAIL;
const password = process.env.DEV_ADMIN_PASSWORD;

test("signaler une pollution de bout en bout", async ({ page, request }) => {
  test.setTimeout(90_000);
  await page.goto("/signaler/");
  // Le formulaire est un composant client : on attend l'hydratation (classe posée
  // par le préchargeur), sinon un clic trop tôt n'est traité par personne.
  await page.waitForFunction(() => document.documentElement.classList.contains("is-ready"), null, {
    timeout: 20_000,
  });
  const form = page.locator("form.sig");
  const next = form.getByRole("button", { name: "Continuer" });

  // Étape 1 : impossible d'avancer sans choisir un type.
  await next.click();
  await expect(form.getByRole("alert")).toContainText("type de pollution");
  await form.getByText("Rejet industriel").click();
  await next.click();

  // Étape 2 : champs obligatoires, le focus va au premier champ fautif.
  await expect(form.getByText("Où et quand ?")).toBeVisible();
  await next.click();
  await expect(form.locator("#lieu")).toBeFocused();
  await form.locator("#lieu").fill("Berge de la lagune, près du pont");
  await form.locator("#commune").fill("Marcory");
  await form.locator("#description").fill("Effluent coloré et mousse rejetés directement dans la lagune.");

  // Retour puis Continuer ne doit jamais envoyer le formulaire.
  await next.click();
  await form.getByRole("button", { name: "Retour" }).click();
  await expect(form.getByText("Où et quand ?")).toBeVisible();
  await next.click();
  await expect(form.getByText("Vos coordonnées")).toBeVisible();
  await expect(page.getByText("Signalement transmis")).toHaveCount(0);

  // Étape 3 : l'accord est requis.
  const submit = form.getByRole("button", { name: "Envoyer le signalement" });
  await submit.click();
  await expect(form.getByRole("alert")).toContainText("accord");
  await form.getByRole("checkbox").check();

  // L'envoi part vraiment au serveur, qui l'accepte et renvoie une référence.
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes("/api/formulaires/signalement/") && r.request().method() === "POST",
    ),
    submit.click(),
  ]);
  expect(response.status()).toBe(200);
  const body = (await response.json()) as { ok?: boolean; reference?: string };
  expect(body.ok).toBe(true);
  expect(body.reference).toMatch(/^SIG-\d{4}-[A-Z2-9]{5}$/);

  // Écran final : confirmation, référence conservée, plus de récapitulatif à envoyer soi-même.
  await expect(page.getByRole("heading", { name: "Signalement transmis" })).toBeVisible();
  const done = page.locator(".sig--done");
  await expect(done).toContainText(body.reference as string);
  await expect(done).toContainText("enregistré");

  // Nettoyage : la fiche d'essai ne reste pas dans l'administration.
  // Sans compte local (CI), la vérification s'arrête à la confirmation.
  if (!email || !password) return;
  const login = await request.post("/api/users/login/", { data: { email, password } });
  expect(login.ok()).toBeTruthy();
  const { token } = (await login.json()) as { token: string };
  const found = await request.get(
    `/api/submissions/?where[reference][equals]=${body.reference}&limit=1`,
    { headers: { Authorization: `JWT ${token}` } },
  );
  expect(found.ok()).toBeTruthy();
  const { docs } = (await found.json()) as { docs: { id: number | string }[] };
  expect(docs).toHaveLength(1);
  const removed = await request.delete(`/api/submissions/${docs[0].id}/`, {
    headers: { Authorization: `JWT ${token}` },
  });
  expect(removed.ok()).toBeTruthy();
});
