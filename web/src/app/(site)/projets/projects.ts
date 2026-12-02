import "server-only";
import { getArticleMetas, type ArticleMeta } from "@/lib/content";
import { getFiches } from "@/lib/fiches";
import { officialSentenceIn } from "@/components/detail/parse";
import type { Unit } from "@/components/detail/UnitIndex";
import type { Sibling } from "@/components/detail/Siblings";

const ONE_HEALTH_ARTICLES = [
  "installation-dune-equipe-one-health-au-ciapol-quand-la-protection-de-lenvironnement-devient-un-enjeu-de-sante-publique-en-cote-divoire",
  "celebration-de-la-6eme-journee-nationale-une-seule-sante-en-cote-divoire",
];

/* Articles liés à ONE HEALTH : ceux de la catégorie officielle + ceux cités
   par la page (slugs tolérants : les slugs longs ont pu être raccourcis). */
export async function getOneHealthArticles(): Promise<ArticleMeta[]> {
  const metas = await getArticleMetas();
  const match = (s: string) => metas.find((m) => m.slug === s || s.startsWith(m.slug) || m.slug.startsWith(s));
  const out: ArticleMeta[] = metas.filter((m) => m.categories.includes("ONE HEALTH"));
  for (const s of ONE_HEALTH_ARTICLES) {
    const m = match(s);
    if (m && !out.includes(m)) out.push(m);
  }
  return out;
}

/* Phrase officielle de chaque projet, reprise de sa fiche. Si le texte édité ne
   la contient plus, la carte s'affiche sans citation. */
const SENTENCES: Record<string, string> = {
  rno: "Le Réseau National d’Observation de la qualité des eaux (RNO) est un outil",
  giamsuc: "Le projet GIAMSUC est une initiative majeure",
  ccac: "La Coalition pour le Climat et l’Air Pur (CCAC) est un partenariat volontaire",
};

/* Les cinq projets, lus dans leurs fiches (collection Projects). */
export async function getProjects(): Promise<Unit[]> {
  const oh = (await getOneHealthArticles())[0];
  return (await getFiches("projects")).map((f) => {
    const quote = SENTENCES[f.slug];
    // ONE HEALTH n'a pas de page à lui : sa carte reprend le premier article.
    const cover = f.cover
      ? { src: f.cover, alt: "" }
      : f.slug === "one-health" && oh?.cover
        ? { src: oh.cover, alt: "" }
        : undefined;
    return {
      code: f.title,
      name: f.mission ?? f.title,
      sentence: f.slug === "one-health" ? oh?.title : quote ? officialSentenceIn(f.markdown, quote) : undefined,
      href: `/projets/${f.slug}/`,
      img: cover,
    };
  });
}

export async function projectSiblings(current: string): Promise<Sibling[]> {
  return (await getProjects())
    .filter((p) => p.href !== current)
    .map((p) => ({ code: p.code, text: p.name, href: p.href, img: p.img }));
}
