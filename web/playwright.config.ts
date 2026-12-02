import { defineConfig, devices } from "@playwright/test";

// Identifiants du compte local (test de publication CMS) ; absent en CI : le test est ignoré.
try {
  process.loadEnvFile(".env.local");
} catch {}

/* Tests de parcours sur le build de production (`next start`), comme en ligne.
   Lancer `npm run build` avant `npm test` : les tests vérifient ce qui sera
   réellement mis en ligne (site public + administration Payload). */
export default defineConfig({
  testDir: "tests",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    // BASE_URL=https://… permet de tester le site en ligne.
    baseURL: process.env.BASE_URL ?? "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "ordinateur", use: { ...devices["Desktop Chrome"] }, testIgnore: /cms-.*\.spec\.ts/ },
    { name: "mobile", use: { ...devices["iPhone 13"] }, testIgnore: /cms-.*\.spec\.ts/ },
    // Écritures dans le CMS : elles régénèrent tout le site, donc jouées après les autres
    // tests (sinon elles les ralentissent en parallèle) et une seule fois.
    {
      name: "cms",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /cms-.*\.spec\.ts/,
      dependencies: ["ordinateur", "mobile"],
      timeout: 120_000,
      // Un test à la fois : deux connexions simultanées au même compte se disputent
      // la liste des sessions Payload (l'une invalide l'autre).
      workers: 1,
    },
  ],
  webServer: {
    command: "npx next start -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
  },
});
