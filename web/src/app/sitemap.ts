import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { CTA, NAV, type NavItem } from "@/lib/nav";
import { getArticleMetas, getPage, listPages, loadPages } from "@/lib/content";
import { getFiches } from "@/lib/fiches";

/* Plan du site pour les moteurs de recherche.
   Mêmes sources que le site : arborescence de navigation (src/lib/nav.ts),
   pages du CMS et actualités publiées. Tout est régénéré quand le contenu
   change (voir src/payload/hooks/revalidateSite.ts). */

/** URL absolue canonique : barre oblique initiale et finale (trailingSlash). */
const abs = (href: string) => {
  const path = href.startsWith("/") ? href : `/${href}`;
  return new URL(path === "/" || path.endsWith("/") ? path : `${path}/`, SITE.url).toString();
};

type Entry = MetadataRoute.Sitemap[number];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await loadPages();

  /* Les mêmes adresses arrivent par plusieurs chemins (menu, route du CMS,
     actualités) : on ne garde qu'une entrée par URL finale. */
  const entries = new Map<string, Entry>();
  const add = (href: string, entry: Omit<Entry, "url"> = {}) => {
    const url = abs(href);
    if (!entries.has(url)) entries.set(url, { url, ...entry });
  };

  const addNav = (items: NavItem[]) => {
    for (const item of items) {
      add(item.href);
      if (item.children) addNav(item.children);
    }
  };
  add("/");
  addNav(NAV);

  // Rubriques hors menu principal.
  for (const href of [CTA.href, "/videos/", "/galerie/", "/plan-du-site/"]) add(href);

  // Pages du CMS (sous-pages GIAMSUC notamment) : leur route officielle y figure.
  for (const slug of listPages()) {
    const page = getPage(slug);
    if (page?.route) add(page.route);
  }

  // Services et projets du CMS : y compris ceux créés dans l'administration.
  for (const fiche of await getFiches("services")) add(`/services/${fiche.slug}/`);
  for (const fiche of await getFiches("projects")) add(`/projets/${fiche.slug}/`);

  const articles = await getArticleMetas();
  for (const article of articles) {
    add(`/actualites/${article.slug}/`, {
      lastModified: article.date,
      changeFrequency: "yearly",
      priority: 0.6,
    });
  }

  // Articles du sous-site GIAMSUC : une section « article <slug> » par article.
  const archive = getPage("projets-giamsuc-actualites");
  for (const section of archive?.sections ?? []) {
    if (!section.name.startsWith("article ")) continue;
    add(`/projets/giamsuc/actualites/${section.name.slice("article ".length).trim()}/`, {
      changeFrequency: "yearly",
      priority: 0.4,
    });
  }

  return [...entries.values()].map((entry) => ({
    ...entry,
    priority: entry.priority ?? (entry.url === abs("/") ? 1 : 0.7),
  }));
}
