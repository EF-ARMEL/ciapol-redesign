import { test, expect } from "@playwright/test";

/* Les pages /services/{slug}/ et /projets/{slug}/ lisent leur fiche (collections
   Services et Projects) et non plus la page du même nom. Modifier le texte d'une
   fiche dans l'administration doit donc changer la page publique.
   Le texte d'origine est toujours remis à la fin du test. */

const email = process.env.DEV_ADMIN_EMAIL;
const password = process.env.DEV_ADMIN_PASSWORD;

test.skip(!email || !password, "identifiants de développement absents");

const CASES = [
  { collection: "services", slug: "cipomar", path: "/services/cipomar/" },
  { collection: "projects", slug: "rno", path: "/projets/rno/" },
] as const;

for (const { collection, slug, path } of CASES) {
  test(`modifier la fiche ${slug} met la page ${path} à jour`, async ({ page, request }) => {
    test.setTimeout(180_000);

    const login = await request.post("/api/users/login", { data: { email, password } });
    expect(login.ok()).toBeTruthy();
    const auth = { Authorization: `JWT ${(await login.json()).token}` };

    const found = await request.get(`/api/${collection}?where[slug][equals]=${slug}&depth=0`, { headers: auth });
    expect(found.ok(), `lecture de la fiche refusée (${found.status()})`).toBeTruthy();
    const doc = (await found.json()).docs[0];
    expect(doc, `fiche ${slug} absente`).toBeTruthy();

    const original = doc.sections as { name: string; markdown?: string | null }[];
    const index = original.findIndex((s) => s.name === "bon-a-savoir");
    expect(index, `section « bon-a-savoir » absente de ${slug}`).toBeGreaterThanOrEqual(0);

    const marque = `Marque de test ${Date.now()}`;
    const sections = original.map((s, i) =>
      i === index ? { ...s, markdown: `${s.markdown ?? ""}\n\n${marque}` } : s,
    );

    try {
      const saved = await request.patch(`/api/${collection}/${doc.id}`, {
        headers: auth,
        data: { sections, _status: "published" },
      });
      expect(saved.ok(), `enregistrement refusé (${saved.status()})`).toBeTruthy();

      // Le texte doit être dans la page servie. Certaines sections ne deviennent
      // visibles qu'à l'animation de révélation : on vérifie donc sa présence.
      await expect(async () => {
        await page.goto(path);
        await expect(page.getByText(marque)).toHaveCount(1, { timeout: 2_000 });
      }).toPass({ timeout: 30_000 });
    } finally {
      await request.patch(`/api/${collection}/${doc.id}`, {
        headers: auth,
        data: { sections: original, _status: "published" },
      });
    }

    await expect(async () => {
      await page.goto(path);
      await expect(page.getByText(marque)).toHaveCount(0, { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  });
}
