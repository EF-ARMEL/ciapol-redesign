import { test, expect } from "./fixtures";

/* Les deux cartes « Procédures » de la fiche SDIIC : la seconde est sombre et
   ses listes sont des tuiles blanches. Le texte y était blanc sur blanc, donc
   invisible ; il doit rester lisible (contraste ≥ 4,5:1) sur les deux écrans. */
const rgb = (value: string) => value.match(/\d+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
const luminance = (value: string) => {
  const [r, g, b] = rgb(value).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

test("le texte de la carte sombre des procédures reste lisible", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 932 });
  await page.goto("/services/sdiic/");
  const card = page.locator(".procs__card").nth(1);
  await card.scrollIntoViewIfNeeded();

  const samples = await card.locator(".rows__item").evaluateAll((items) =>
    items.map((item) => {
      const style = getComputedStyle(item);
      return { text: item.textContent?.trim() ?? "", color: style.color, bg: style.backgroundColor };
    }),
  );
  expect(samples.length).toBeGreaterThan(1);
  for (const sample of samples) {
    expect(sample.text.length).toBeGreaterThan(0);
    expect(contrast(sample.color, sample.bg)).toBeGreaterThanOrEqual(4.5);
  }
  await expect(card).toBeVisible();
});
