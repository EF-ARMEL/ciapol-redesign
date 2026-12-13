import { test, expect } from "./fixtures";

/* Les photos de la médiathèque : Payload renvoyait `/api/media/file/x.jpg/`
   (barre oblique finale, comme les pages du site), et Next répondait d'abord
   une redirection 308 avant l'image. Les cartes paraissaient vides en
   développement, le temps de ce détour. On vérifie que la source n'a plus de
   barre finale et que chaque photo se charge. */
test("les photos des autres projets se chargent sans redirection", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 932 });
  const redirected: string[] = [];
  page.on("response", (r) => {
    if (r.url().includes("/api/media/file/") && r.status() === 308) redirected.push(r.url());
  });
  await page.goto("/projets/one-health/");
  await page.locator(".sibs__track").scrollIntoViewIfNeeded();

  const srcs = await page
    .locator(".sibs__item img")
    .evaluateAll((imgs) => imgs.map((img) => img.getAttribute("src")));
  expect(srcs.length).toBeGreaterThan(1);
  for (const src of srcs) expect(src).not.toMatch(/\/$/);

  await expect
    .poll(() =>
      page.locator(".sibs__item img").evaluateAll((imgs) =>
        imgs.every((img) => {
          const image = img as HTMLImageElement;
          return image.complete && image.naturalWidth > 0;
        }),
      ),
      // Trois images lourdes, décodées pendant que la suite charge le site :
      // le délai par défaut de 8 s suffit seul, pas en charge.
      { timeout: 20_000 },
    )
    .toBe(true);
  expect(redirected).toEqual([]);
});
