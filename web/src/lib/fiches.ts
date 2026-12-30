import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getPayload } from "payload";
import payloadConfig from "@payload-config";
import { joinPage } from "./page-sections";
import { mediaSrc } from "./media";
import { buildDetail, type DetailDoc, type DetailSource } from "@/components/detail/parse";

/* Les pages /services/{slug}/ et /projets/{slug}/ lisent leur fiche (collections
   Services et Projects) et non plus la page du même nom. La fiche porte les
   sections nommées qu'attendent les gabarits de détail. */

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
  /** Image de carte de la rubrique (bannière de la fiche). */
  cover?: string;
  /** Texte recomposé depuis les sections, comme la page d'origine. */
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
  return (docs as unknown as FicheRow[])
    .map((row) => {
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
        cover: row.cover && typeof row.cover === "object" ? mediaSrc(row.cover.url) : undefined,
        markdown: joinPage({ intro: "", sections }),
        sections,
      };
    })
    .sort((a, b) => rank(a.slug) - rank(b.slug));
});

/** Fiche obligatoire : si elle n'existe pas (ou plus) ou n'est pas publiée, la page répond 404. */
export async function mustFiche(collection: FicheKind, slug: string): Promise<DetailDoc> {
  const fiche = (await getFiches(collection)).find((f) => f.slug === slug);
  if (!fiche) notFound();
  const page: DetailSource = {
    title: fiche.title,
    description: fiche.mission,
    markdown: fiche.markdown,
    sections: fiche.sections.map((s) => ({ name: s.name, markdown: s.markdown.trim() })),
    cover: fiche.cover,
    acronym: fiche.acronym,
  };
  const doc = buildDetail(page);
  // Sans titre d'ouverture (fiche neuve sans sections), la mission sert de chapô.
  if (!doc.subtitle && fiche.mission) {
    doc.subtitle = fiche.mission.replace(/\s+/g, " ").trim().split(/(?<=\.)\s/)[0];
  }
  return doc;
}
