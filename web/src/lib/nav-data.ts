import "server-only";
import { cache } from "react";
import { NAV, type NavItem } from "./nav";
import { getFiches } from "./fiches";

/* Menu du site : rubriques fixes de nav.ts, et pour « Services » et
   « Projets » la liste des fiches publiées dans l'administration. Un service
   ou un projet créé, publié, retiré ou supprimé apparaît ou disparaît ici. */

const MAX_LABEL = 90;

const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

export const getNav = cache(async (): Promise<NavItem[]> => {
  const [services, projects] = await Promise.all([getFiches("services"), getFiches("projects")]);

  // Libellés déjà rédigés dans nav.ts pour les fiches connues : on les garde.
  const curated = new Map(
    NAV.flatMap((n) => n.children ?? []).map((c) => [c.href, c] as const),
  );

  const children = (base: string, fiches: Awaited<ReturnType<typeof getFiches>>): NavItem[] =>
    fiches.map((f) => {
      const href = `${base}${f.slug}/`;
      const known = curated.get(href);
      if (known) return { ...known, href };
      const mission = clean(f.mission);
      return {
        code: f.acronym ?? f.title,
        label: mission && mission.length <= MAX_LABEL ? mission : f.title,
        href,
      };
    });

  return NAV.map((item) => {
    if (item.href === "/services/") return { ...item, children: children("/services/", services) };
    if (item.href === "/projets/") return { ...item, children: children("/projets/", projects) };
    return item;
  });
});
