import { test, expect } from "@playwright/test";

/* Garde-fous de sécurité côté site public :
   - sans session, les routes Payload privées restent fermées (403) ;
   - /api/media/ reste lisible anonymement : décision assumée, les fichiers du
     site sont déjà publics et servis en direct sous /media/ ;
   - un titre d'actualité contenant « </script> » ne ferme pas la balise du
     JSON-LD : la page s'affiche entière et le JSON-LD reste analysable.
   Contrepartie du correctif `serializeJsonLd` (src/lib/jsonld.ts). */

const email = process.env.DEV_ADMIN_EMAIL;
const password = process.env.DEV_ADMIN_PASSWORD;

test.describe.configure({ mode: "serial" });

test("sans session, les collections privées répondent 403", async ({ browser }) => {
  const context = await browser.newContext();
  try {
    for (const slug of ["users", "submissions", "activityLog", "pages", "articles"]) {
      const res = await context.request.get(`/api/${slug}?limit=1`);
      expect(res.status(), `GET /api/${slug} sans session`).toBe(403);
    }
  } finally {
    await context.close();
  }
});

test("/api/media/ reste lisible publiquement (fichiers déjà publics)", async ({ browser }) => {
  const context = await browser.newContext();
  try {
    const res = await context.request.get("/api/media?limit=1&depth=0");
    expect(res.status(), "GET /api/media sans session").toBe(200);
    const { docs } = await res.json();
    expect(docs.length, "aucun média lu").toBeGreaterThan(0);
    expect(docs[0].url, "média sans URL publique").toBeTruthy();
  } finally {
    await context.close();
  }
});

test("un titre contenant </script> ne casse ni la page ni le JSON-LD", async ({ page, request }) => {
  test.skip(!email || !password, "identifiants de développement absents");

  const stamp = Date.now();
  const slug = `e2e-jsonld-${stamp}`;
  const title = `Essai </script> ${stamp}`;

  const login = await request.post("/api/users/login", { data: { email, password } });
  expect(login.ok()).toBeTruthy();
  const auth = { Authorization: `JWT ${(await login.json()).token}` };

  let id: number | string | undefined;
  try {
    const created = await request.post("/api/articles", {
      headers: auth,
      data: {
        title,
        slug,
        excerpt: "Actualité créée par le test de sécurité (titre avec </script>).",
        publishedDate: new Date().toISOString(),
        _status: "published",
      },
    });
    expect(created.ok(), `création refusée (${created.status()}) : ${await created.text()}`).toBeTruthy();
    id = (await created.json()).doc.id;

    await page.goto(`/actualites/${slug}/`);

    // La page s'affiche entière : titre et corps de l'article sont là.
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.locator("#article-corps")).toBeVisible();

    // Le « < » du titre est échappé, donc la balise script ne se ferme pas.
    const html = await page.content();
    expect(html).toContain("\\u003c/script");
    expect(html).not.toContain(title);

    // Chaque JSON-LD de la page est encore du JSON valide, avec le bon titre.
    const blocks = await page.evaluate(() =>
      [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent ?? ""),
    );
    expect(blocks.length, "JSON-LD attendu : fil d'Ariane et article").toBe(2);
    const parsed = blocks.map((b) => JSON.parse(b));
    const article = parsed.find((b) => b["@type"] === "NewsArticle");
    expect(article, "NewsArticle absent du JSON-LD").toBeTruthy();
    expect(article.headline).toBe(title.slice(0, 110));
    expect(parsed.some((b) => b["@type"] === "BreadcrumbList"), "BreadcrumbList absent du JSON-LD").toBeTruthy();
  } finally {
    if (id !== undefined) {
      const removed = await request.delete(`/api/articles/${id}`, { headers: auth });
      expect(removed.ok(), "suppression de l'actualité d'essai").toBeTruthy();
    }
  }
});
