import "server-only";
import { cache } from "react";
import { getPayload } from "payload";
import payloadConfig from "@payload-config";
import { renderMarkdown, type Page } from "./content";
import { joinPage } from "./page-sections";
import { buildDetail, type DetailDoc } from "@/components/detail/parse";

/* Les pages /services/{slug}/ et /projets/{slug}/ lisent leur fiche (collections
   Services et Projects) et non plus la page du même nom. La fiche a la même forme
   qu'une page (sections nommées) : les gabarits de détail ne changent pas. */

type FicheKind = "services" | "projects";

const PUBLISHED = { _status: { equals: "published" } } as const;

/* Ordre de présentation du site (les rubriques listent les unités dans cet ordre). */
const ORDER: Record<FicheKind, string[]> = {
  services: ["cipomar", "lce", "sdiic", "unipol", "sdgsp-vae"],
  projects: ["rno", "giamsuc", "one-health", "ucp-lac-yakro", "ccac"],
};

type MediaRow = { url?: string | null };
type SectionRow = { name: string; marker?: string | null; markdown?: string | null };
type FicheRow = {
  slug: string;
  title?: string | null;
  acronym?: string | null;
  mission?: string | null;
  cover?: MediaRow | number | null;
  sections?: SectionRow[] | null;
};

type Fiche = {
  slug: string;
  title: string;
  acronym?: string;
  mission?: string;
  /** Bannière (image de fond du hero de la page). */
  cover?: string;
  /** Texte complet recomposé depuis les sections, comme la page d'origine. */
  markdown: string;
  sections: { name: string; marker: string; markdown: string }[];
};

const cms = cache(async () => getPayload({ config: payloadConfig }));

/** Les fiches publiées d'une rubrique, dans l'ordre de présentation du site. */
export const getFiches = cache(async (collection: FicheKind): Promise<Fiche[]> => {
  const payload = await cms();
  const { docs } = await payload.find({
    collection,
    where: PUBLISHED,
    pagination: false,
    depth: 1,
    // Lecture côté serveur uniquement, filtrée sur « publié » : jamais de brouillon.
    overrideAccess: true,
    draft: false,
  });
  const order = ORDER[collection];
  const rank = (slug: string) => {
    const i = order.indexOf(slug);
    return i < 0 ? order.length : i;
  };
  return (docs as unknown as FicheRow[]).map(toFiche).sort((a, b) => rank(a.slug) - rank(b.slug));
});

/** Une fiche, présentée comme la page que lisent les gabarits de détail. */
const getFiche = cache(
  async (collection: FicheKind, slug: string): Promise<DetailDoc | undefined> => {
    const fiche = (await getFiches(collection)).find((f) => f.slug === slug);
    return fiche ? buildDetail(toPage(collection, fiche)) : undefined;
  },
);

/** Fiche obligatoire : une page du site dont la fiche manque ne s'affiche pas. */
export async function mustFiche(collection: FicheKind, slug: string): Promise<DetailDoc> {
  const doc = await getFiche(collection, slug);
  if (!doc) throw new Error(`Fiche introuvable : ${collection}/${slug}`);
  return doc;
}

function coverUrl(cover: FicheRow["cover"]): string | undefined {
  if (!cover || typeof cover !== "object" || !cover.url) return undefined;
  return cover.url;
}

function toFiche(row: FicheRow): Fiche {
  const sections = (row.sections ?? []).map((s) => ({
    name: s.name,
    marker: s.marker ?? "",
    markdown: s.markdown ?? "",
  }));
  return {
    slug: row.slug,
    title: row.title ? String(row.title) : row.slug,
    acronym: row.acronym ? String(row.acronym) : undefined,
    mission: row.mission ? String(row.mission) : undefined,
    cover: coverUrl(row.cover),
    markdown: joinPage({ intro: "", sections }),
    sections,
  };
}

function toPage(collection: FicheKind, fiche: Fiche): Page {
  const markdown = (s: string) => s.trim();
  return {
    slug: fiche.slug,
    title: fiche.title,
    route: `/${collection === "services" ? "services" : "projets"}/${fiche.slug}/`,
    description: fiche.mission,
    images: fiche.cover ? [fiche.cover] : [],
    data: {},
    markdown: fiche.markdown,
    html: renderMarkdown(fiche.markdown),
    sections: fiche.sections.map((s) => ({
      name: s.name,
      markdown: markdown(s.markdown),
      html: renderMarkdown(markdown(s.markdown)),
    })),
  };
}
