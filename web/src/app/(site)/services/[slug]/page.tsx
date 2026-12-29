import { getFiches, mustFiche } from "@/lib/fiches";
import type { Metadata } from "next";
import UnitDetail, { altFor, type SectionRender } from "@/components/detail/UnitDetail";
import Blocks from "@/components/detail/Blocks";
import { ServiceSection } from "@/components/detail/ServiceChapter";
import SpillScene from "@/components/detail/scenes/SpillScene";
import MilieuxTabs from "@/components/detail/scenes/MilieuxTabs";
import {
  cardsOf,
  groupBy,
  imagesIn,

  nestedGroups,
  sectionOf,
  splitTitle,
  type Block,
} from "@/components/detail/parse";
import "@/components/detail/detail.css";
import "../services.css";

/* Services dont la page a un rendu ou une bannière propre. Un service créé dans
   l'administration (nouvel identifiant d'URL) est servi par le gabarit commun,
   à la première visite, puis mis à jour à chaque publication. */
const SLUGS = ["cipomar", "lce", "unipol", "sdiic", "sdgsp-vae"] as const;
type Slug = (typeof SLUGS)[number];

export const dynamicParams = true;
export async function generateStaticParams() {

  return (await getFiches("services")).map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {

  const { slug } = await params;
  const doc = await mustFiche("services", slug);
  const description = doc.page.description
    ? `${doc.code}, ${doc.page.description}. Sous-direction du Centre Ivoirien Antipollution (CIAPOL).`
    : `${doc.code}, sous-direction du Centre Ivoirien Antipollution (CIAPOL).`;
  return {
    title: `${doc.code} · ${doc.page.description ?? ""}`,
    description,
    alternates: { canonical: `/services/${slug}/` },
  };
}

/* ------------------------------------------------------------------ rendus propres à chaque sujet */

/* CIPOMAR : Lutte / Perspectives accompagnés du confinement d'une nappe. */
const cipomarLutte: SectionRender = (s, { n }) => (
  <ServiceSection id={s.id} n={n} title="Lutte et perspectives" wide>
    <SpillScene>
      {groupBy(s.blocks).map((g) => (
        <div key={g.title}>
          <h3 className="display duo__title">{g.title}</h3>
          <Blocks blocks={g.blocks} />
        </div>
      ))}
    </SpillScene>
  </ServiceSection>
);

/* LCE : le tableau officiel des analyses, en tableau sobre (une ligne par
   analyse, une colonne par famille). */
const lceTable: SectionRender = (s, { n, title }) => {
  const t = s.blocks.find((b): b is Extract<Block, { kind: "table" }> => b.kind === "table");
  if (!t) return null;
  const strip = (h: string) => h.replace(/<[^>]+>/g, "").trim();
  const columns = t.header.map((h, i) => ({
    title: strip(h),
    items: t.rows
      .flatMap((r) => r[i].split(/<br\s*\/?>/i))
      .map((x) => strip(x).replace(/^•\s*/, ""))
      .filter(Boolean),
  }));
  const rows = Math.max(0, ...columns.map((c) => c.items.length));
  return (
    <ServiceSection id={s.id} n={n} title={title ?? "Liste des analyses offertes"} wide>
      <div className="svc-table-wrap">
        <table className="svc-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.title} scope="col">
                  {c.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, r) => (
              <tr key={r}>
                {columns.map((c, k) => (
                  <td key={k} className={k === 0 ? "svc-table__lead" : undefined}>
                    {c.items[r] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ServiceSection>
  );
};

/* UNIPOL : les milieux récepteurs en onglets. */
const unipolMissions: SectionRender = (s, { n, flip }) => {
  const { rest } = splitTitle(s);
  const intro = rest.filter((b) => b.kind === "html");
  const img = imagesIn(rest)[0];
  return (
    <ServiceSection id={s.id} n={n} title="Missions" media={img ? { ...img, alt: altFor("UNIPOL", "Missions") } : undefined} flip={flip}>
      <Blocks blocks={intro} />
      <MilieuxTabs milieux={nestedGroups(s.markdown)} />
    </ServiceSection>
  );
};

/* SDIIC : les deux procédures côte à côte, sur deux colonnes séparées. */
const sdiicProcedures: SectionRender = (s, { n }) => (
  <ServiceSection id={s.id} n={n} title="Déclaration ou autorisation" wide>
    <div className="procs">
      {groupBy(s.blocks).map((g) => (
        <article key={g.title} className="procs__card">
          <h3 className="display procs__title">{g.title}</h3>
          <Blocks blocks={g.blocks} />
        </article>
      ))}
    </div>
  </ServiceSection>
);

/* SDGSP-VAE : les deux services en regard. */
const sdgspServices: SectionRender = (s, { n }) => (
  <ServiceSection id={s.id} n={n} title="Les services" wide>
    <div className="duo">
      {groupBy(s.blocks).map((g) => (
        <div key={g.title}>
          <h3 className="display duo__title">{g.title}</h3>
          <Blocks blocks={g.blocks} />
        </div>
      ))}
    </div>
  </ServiceSection>
);

const CONFIG: Record<Slug, { renders?: Record<string, SectionRender>; labels?: Record<string, string> }> = {
  cipomar: {
    renders: { "lutte-et-perspectives": cipomarLutte },
    labels: { "lutte-et-perspectives": "Lutte et perspectives" },
  },
  lce: { renders: { "tableau-analyses": lceTable }, labels: { "tableau-analyses": "Liste des analyses" } },
  unipol: { renders: { missions: unipolMissions } },
  sdiic: { renders: { procedures: sdiicProcedures }, labels: { procedures: "Procédures" } },
  "sdgsp-vae": { renders: { services: sdgspServices }, labels: { services: "Les services" } },
};

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {

  const { slug } = await params;
  const doc = await mustFiche("services", slug);
  const cfg = CONFIG[slug as Slug] ?? {};

  /* Image de chaque carte « Autres services » : la bannière officielle portant
     le nom du service visé. Le site d'origine réutilisait par erreur celle du
     LCE pour SDGSP-VAE, qui n'en a pas : on prend sa photo officielle. */
  const BANNER: Record<Slug, string> = {
    cipomar: "/media/pages/services-lce/banner3.jpg",
    unipol: "/media/pages/services-lce/banner4.jpg",
    lce: "/media/pages/services-cipomar/banner5.jpg",
    sdiic: "/media/pages/services-lce/banner6.jpg",
    "sdgsp-vae": "/media/pages/services-sdgsp-vae/services-sdgsp-vae-1-1.jpg",
  };
  const bannerOf = (href: string, fallback?: { src: string; alt: string }) => {
    const target = SLUGS.find((x) => href.replace(/\/+$/, "").endsWith(`/${x}`));
    return target ? { src: BANNER[target], alt: "" } : fallback;
  };
  const siblings = cardsOf(sectionOf(doc, "autres-services")).map((c) => ({
    code: c.code,
    text: c.text,
    href: c.href,
    img: bannerOf(c.href, c.img),
  }));

  return (
    <div className="detail detail--service">
      <UnitDetail
        unit={slug}
        doc={doc}
        kicker="Sous-direction du CIAPOL"
        crumbs={[{ label: "Services", href: "/services/" }, { label: doc.code }]}
        siblings={siblings}
        siblingsTitle="Autres services du CIAPOL"
        renders={cfg.renders}
        labels={cfg.labels}
        variant="service"
      />
    </div>
  );
}

