import type { ReactNode } from "react";
import { imagesIn, splitTitle, withoutImages, type Block, type Img, type Section } from "./parse";

/* « Bon à savoir » : le modèle accroche, commun à toutes les pages service.
   La première phrase du texte officiel s'affiche en grand, la suite en
   colonne étroite, la photo en portrait arrondi et, si la fiche en donne,
   les chiffres en pied. Aucun cadre, aucune ombre. */

export type KnowFigure = { n: string; l: string };

/* Fin de la première phrase : un point suivi d'une majuscule (ou la fin du
   paragraphe), sans couper sur les initiales comme « P.I.B. ». */
const FIN_PHRASE = /(?<![A-ZÀ-Ý])\.(?=\s*[A-ZÀ-Ý])|\.\s*$/;

export function knowAccrocheProps(s: Section, opts: { code?: string; legal?: boolean; figures?: boolean } = {}) {
  const { code = "CIAPOL", legal = false, figures: withFigures = false } = opts;
  const { rest } = splitTitle(s);
  const first = imagesIn(rest)[0];
  const blocs = withoutImages(rest) as Block[];

  let lead: string | undefined;
  let restText: string | undefined;
  let blocks = blocs;
  const i = blocs.findIndex((b) => b.kind === "html" && b.text.length > 40);
  if (i >= 0) {
    const t = (blocs[i] as Extract<Block, { kind: "html" }>).text;
    const m = FIN_PHRASE.exec(t);
    if (m && m.index >= 40 && m.index < t.length - 1) {
      lead = t.slice(0, m.index + 1);
      restText = t.slice(m.index + 1).trim() || undefined;
      blocks = blocs.filter((_, k) => k !== i);
    } else if (!m && blocs.length > 1) {
      /* Paragraphe d'introduction sans point (souvent suivi d'une liste) :
         il tient lieu d'accroche. */
      lead = t;
      blocks = blocs.filter((_, k) => k !== i);
    }
  }

  const plat = s.markdown.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const chiffre = (re: RegExp) => plat.match(re)?.[1];
  const figures: KnowFigure[] = withFigures
    ? [
        { n: chiffre(/\b(500)\s*km de côtes/i), l: "km de côtes" },
        { n: chiffre(/\b(300)\s*km de lagune/i), l: "km de lagune intérieure" },
        { n: chiffre(/(1[.,]?200)\s*km2/i), l: "km² de lagune" },
        { n: chiffre(/(210[.,]?000)\s*km2/i), l: "km² de superficie" },
      ].filter((f): f is KnowFigure => Boolean(f.n))
    : [];

  return {
    lead,
    restText,
    blocks,
    figures,
    decret: legal ? plat.match(/décret\s*n°\s*([\d-]+)/i)?.[1] : undefined,
    date: legal ? plat.match(/(\d{1,2}\s+[a-zéûô]+\s+\d{4})/i)?.[1] : undefined,
    img: first ? { ...first, alt: first.alt || `${code} : illustration de la rubrique « Bon à savoir »` } : undefined,
  };
}

export default function KnowAccroche({
  id,
  decret,
  date,
  figures = [],
  img,
  lead,
  restText,
  children,
}: {
  id: string;
  decret?: string;
  date?: string;
  figures?: KnowFigure[];
  img?: Img;
  lead?: string;
  restText?: string;
  children?: ReactNode;
}) {
  const ref = [decret ? `Décret n°${decret}` : null, date].filter(Boolean).join(" · ");

  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="kc kc--e">
      <header className="kc__top">
        <h2 id={`${id}-titre`} className="eyebrow kc__kicker">
          Bon à savoir
        </h2>
        {ref ? <p className="kc__ref">{ref}</p> : null}
      </header>
      {lead ? <p className="kc__lead">{lead}</p> : null}
      <div className="kc__duo">
        <div className="kc__body">
          {restText ? <p>{restText}</p> : null}
          {children}
        </div>
        {img ? (
          <figure className="kc__inset">
            <img src={img.src} alt={img.alt} loading="lazy" decoding="async" />
          </figure>
        ) : null}
      </div>
      {figures.length ? (
        <ul className="kc__figs">
          {figures.map((f) => (
            <li key={f.l} className="kc__fig">
              <span className="kc__fig-n display">{f.n}</span>
              <span className="kc__fig-l">{f.l}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
