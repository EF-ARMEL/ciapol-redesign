/* Découpage d'une page Markdown en introduction + sections, et l'inverse.
   Une section commence par un marqueur `<!-- section: nom -->` ; son texte
   court jusqu'au marqueur suivant. Rien n'est retouché (espaces compris) :
   joinPage(splitPage(texte)) === texte, ce qui permet de stocker les pages
   dans le CMS sans changer un caractère de ce que lisent les gabarits. */

export type PageSection = { name: string; marker: string; markdown: string };
export type PageParts = { intro: string; sections: PageSection[] };

const MARKER = /<!--\s*section:\s*([^>]+?)\s*-->/g;

export function splitPage(content: string): PageParts {
  const marks = [...content.matchAll(MARKER)];
  if (marks.length === 0) return { intro: content, sections: [] };
  const intro = content.slice(0, marks[0].index ?? 0);
  const sections = marks.map((m, i) => {
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < marks.length ? (marks[i + 1].index ?? content.length) : content.length;
    return { name: m[1], marker: m[0], markdown: content.slice(start, end) };
  });
  return { intro, sections };
}

export function joinPage({ intro, sections }: PageParts): string {
  // Le marqueur est recréé s'il manque (section ajoutée à la main).
  return intro + sections.map((s) => (s.marker || `<!-- section: ${s.name} -->`) + s.markdown).join("");
}
