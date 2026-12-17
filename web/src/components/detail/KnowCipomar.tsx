import type { ReactNode } from "react";
import { imagesIn, splitTitle, withoutImages, type Block, type Img, type Section } from "./parse";

/* « Bon à savoir » de CIPOMAR, piste retenue : l'accroche.
   La première phrase du texte officiel s'affiche en grand, la suite en
   colonne étroite, la photo en portrait arrondi et les chiffres en pied.
   Aucun cadre, aucune ombre : le texte officiel est passé tel quel (`children`). */

export type KnowFigure = { n: string; l: string };

/* Lit la section officielle : texte, photo, référence légale et chiffres.
   Les chiffres sont repris du texte lui-même ; s'ils disparaissent de la
   fiche, la ligne de chiffres s'affiche simplement sans eux. */
export function cipomarKnowProps(s: Section, code = "CIPOMAR") {
  const { rest } = splitTitle(s);
  const first = imagesIn(rest)[0];
  const plat = s.markdown.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const chiffre = (re: RegExp) => plat.match(re)?.[1];
  const figures: KnowFigure[] = [
    { n: chiffre(/\b(500)\s*km de côtes/i), l: "km de côtes" },
    { n: chiffre(/\b(300)\s*km de lagune/i), l: "km de lagune intérieure" },
    { n: chiffre(/(1[.,]?200)\s*km2/i), l: "km² de lagune" },
    { n: chiffre(/(210[.,]?000)\s*km2/i), l: "km² de superficie" },
  ].filter((f): f is KnowFigure => Boolean(f.n));
  const blocks = withoutImages(rest) as Block[];
  /* Première phrase du texte officiel, puis la suite : même texte, coupé
     après le premier point. */
  const premier = blocks.find((b) => b.kind === "html") as Extract<Block, { kind: "html" }> | undefined;
  const phrase = premier?.text ?? "";
  const coupe = phrase.indexOf(".");
  return {
    decret: plat.match(/décret\s*n°\s*([\d-]+)/i)?.[1],
    date: plat.match(/(\d{1,2}\s+[a-zéûô]+\s+\d{4})/i)?.[1],
    figures,
    img: first ? { ...first, alt: first.alt || `${code} : illustration de la rubrique « Bon à savoir »` } : undefined,
    blocks,
    lead: coupe > 40 ? phrase.slice(0, coupe + 1) : undefined,
    rest: coupe > 40 ? phrase.slice(coupe + 1).trim() : undefined,
  };
}

export default function KnowCipomar({
  id,
  decret,
  date,
  figures,
  img,
  lead,
  rest,
  children,
}: {
  id: string;
  decret?: string;
  date?: string;
  figures: KnowFigure[];
  img?: Img;
  lead?: string;
  rest?: string;
  children: ReactNode;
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
        {rest ? <p className="kc__rest">{rest}</p> : <div className="kc__body">{children}</div>}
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
