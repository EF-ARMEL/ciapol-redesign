import type { ReactNode } from "react";
import { ImageReveal, Parallax, Reveal, SplitReveal } from "@/motion/primitives";
import Blocks from "./Blocks";
import { knowAccrocheProps, type KnowFigure } from "./KnowAccroche";
import { imagesIn, splitTitle, withoutImages, type Block, type Img, type Section } from "./parse";

/* Pages service : gabarit éditorial de la maquette.
   Un chapitre = « § n » + titre en Anton + filet ; la frise des années et le
   tableau des analyses restent dans les polices du site. Les mouvements
   habituels sont conservés : SplitReveal sur les titres, Reveal sur les
   listes, ImageReveal + Parallax sur les photos. */

export function SvcHead({ id, n, title }: { id: string; n: number; title: string }) {
  return (
    <header className="svch">
      <span className="svch__n" aria-hidden="true">
        §&nbsp;{n}
      </span>
      <SplitReveal as="h2" id={`${id}-titre`} className="display svch__title">
        {title}
      </SplitReveal>
    </header>
  );
}

/* Chapitre courant : texte à gauche, photo à droite (ou à gauche avec `flip`). */
export function ServiceSection({
  id,
  n,
  title,
  children,
  media,
  flip = false,
  wide = false,
}: {
  id: string;
  n: number;
  title: string;
  children: ReactNode;
  media?: Img | Img[];
  flip?: boolean;
  wide?: boolean;
}) {
  const imgs = media ? (Array.isArray(media) ? media : [media]) : [];
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titre`}
      className={`svcs ${imgs.length ? "svcs--split" : ""} ${flip ? "svcs--flip" : ""} ${wide ? "svcs--wide" : ""}`}
    >
      <div className="svcs__text">
        <SvcHead id={id} n={n} title={title} />
        <div className="svcs__body">{children}</div>
      </div>
      {imgs.length ? (
        <div className="svcs__media">
          {imgs.map((im, i) => (
            <ImageReveal key={im.src + i} className="svcs__frame" from={flip ? "left" : "right"}>
              <Parallax amount={8} scale={1.12}>
                <img src={im.src} alt={im.alt} loading="lazy" decoding="async" />
              </Parallax>
            </ImageReveal>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------ HISTORIQUE
   « Bon à savoir » : le texte officiel est découpé en phrases, jamais
   réécrit. Chaque phrase qui cite une année ouvre une entrée datée ; les
   phrases sans année restent en prose avant ou après la frise. */
type Entry = { year: string; text: string };

/* Fin de phrase : point d'interrogation ou d'exclamation, point suivi d'une
   majuscule, ou point collé au mot suivant (« nationale.Par »). Les points
   des sigles (« P.I.B. ») ne coupent pas. */
const SENT_END = /(?<=[.!?])\s+(?=[A-ZÀ-Ý«0-9])|(?<![A-ZÀ-Ý])\.(?=[A-ZÀ-Ý«])/g;
const YEAR = /\b((?:19|20)\d{2})\b/;

function sentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  SENT_END.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SENT_END.exec(text))) {
    const end = m[0].trim() === "" ? m.index : m.index + 1;
    const s = text.slice(start, end).trim();
    if (s) out.push(s);
    start = m.index + m[0].length;
  }
  const tail = text.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const asHtml = (text: string): Block => ({ kind: "html", html: `<p>${esc(text)}</p>`, text });

function splitHistory(blocks: Block[]): { intro: Block[]; entries: Entry[]; after: Block[] } {
  const intro: Block[] = [];
  const after: Block[] = [];
  const entries: Entry[] = [];
  let started = false;
  for (const b of blocks) {
    if (b.kind !== "html") {
      (started ? after : intro).push(b);
      continue;
    }
    let cur: Entry | null = null;
    const pre: string[] = [];
    const post: string[] = [];
    for (const sentence of sentences(b.text)) {
      const y = sentence.match(YEAR)?.[1];
      if (y && (!cur || cur.year !== y)) {
        if (cur) entries.push(cur);
        if (!started && pre.length) {
          intro.push(asHtml(pre.join(" ")));
          pre.length = 0;
        }
        cur = { year: y, text: sentence };
        started = true;
      } else if (cur) {
        cur.text += " " + sentence;
      } else if (started) {
        post.push(sentence);
      } else {
        pre.push(sentence);
      }
    }
    if (cur) entries.push(cur);
    if (pre.length) intro.push(asHtml(pre.join(" ")));
    if (post.length) after.push(asHtml(post.join(" ")));
  }
  return { intro, entries, after };
}

export default function ServiceHistory({
  id,
  n,
  section,
  code,
  title = "Bon à savoir",
  figures = false,
}: {
  id: string;
  n: number;
  section: Section;
  code: string;
  title?: string;
  figures?: boolean;
}) {
  const { rest } = splitTitle(section);
  const first = imagesIn(rest)[0];
  const img: Img | undefined = first
    ? { ...first, alt: first.alt || `${code} : illustration de la rubrique « ${title} »` }
    : undefined;
  const { intro, entries, after } = splitHistory(withoutImages(rest));
  const figs: KnowFigure[] = figures ? knowAccrocheProps(section, { code, figures: true }).figures : [];
  const lead = entries.length === 0 && intro.length && intro[0].kind === "html" ? intro[0] : undefined;
  const restIntro = lead ? intro.slice(1) : intro;

  return (
    <ServiceSection id={id} n={n} title={title} wide>
      <div className="svc-hist">
        {lead ? <p className="svc-hist__lead">{lead.text}</p> : null}
        {restIntro.length ? <Blocks blocks={restIntro} /> : null}
        {entries.length ? (
          <Reveal as="ol" className="svc-hist__entries" y={22} stagger={0.1}>
            {entries.map((e) => (
              <li key={e.year} className="svc-hist__entry" data-reveal-item>
                <span className="display svc-hist__year">{e.year}</span>
                <p className="svc-hist__text">{e.text}</p>
              </li>
            ))}
          </Reveal>
        ) : null}
        {after.length ? <Blocks blocks={after} /> : null}
        {img ? (
          <figure className="svc-hist__figwrap">
            <ImageReveal className="svc-hist__frame" from="bottom">
              <Parallax amount={6} scale={1.1}>
                <img src={img.src} alt={img.alt} loading="lazy" decoding="async" />
              </Parallax>
            </ImageReveal>
          </figure>
        ) : null}
        {figs.length ? (
          <ul className="svc-hist__figs">
            {figs.map((f) => (
              <li key={f.l} className="svc-hist__fig">
                <span className="display svc-hist__fig-n">{f.n}</span>
                <span className="svc-hist__fig-l">{f.l}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </ServiceSection>
  );
}
