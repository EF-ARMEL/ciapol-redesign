import { test, expect } from "./fixtures";
import { sanitizeHtml } from "../src/lib/sanitize";

/* Le filtre à liste blanche des articles : un script et un gestionnaire
   onerror ne s'exécutent pas, un lien javascript: disparaît, et le texte
   normal (ainsi que les balises légitimes) reste intact. */
test.describe("filtre HTML des articles", () => {
  test("script et onerror ne s'exécutent pas, le texte reste intact", async ({ page }) => {
    const html = sanitizeHtml(
      "<p>Le CIAPOL <strong>protège</strong> les lacs.</p>" +
        "<script>window.__pwned = 1</script>" +
        '<img src="/media/x.png" onerror="window.__pwned = 2" alt="photo">' +
        '<a href="javascript:window.__pwned = 3">lien piégé</a>' +
        "<ul><li>Premier point</li></ul>",
    );

    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("javascript:");

    await page.setContent(`<div class="prose-ciapol">${html}</div>`);
    const body = page.locator(".prose-ciapol");
    await expect(body).toContainText("Le CIAPOL protège les lacs.");
    await expect(body.locator("strong")).toHaveText("protège");
    await expect(body.locator("li")).toHaveText("Premier point");
    await expect(body.locator("img")).toHaveAttribute("alt", "photo");
    expect(await page.evaluate(() => (window as { __pwned?: number }).__pwned)).toBeUndefined();
  });

  test("une iframe étrangère est retirée, celle des cartes reste", async ({ page }) => {
    const html = sanitizeHtml(
      '<iframe src="https://evil.example/x"></iframe>' +
        '<iframe src="https://maps.google.com/maps?q=Abidjan&output=embed"></iframe>',
    );
    expect(html).not.toContain("evil.example");
    expect(html).toContain("maps.google.com");
    await page.setContent(`<div class="prose-ciapol">${html}</div>`);
    await expect(page.locator(".prose-ciapol iframe")).toHaveCount(1);
  });
});
