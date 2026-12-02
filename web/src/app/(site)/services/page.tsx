import { getPage, loadPages } from "@/lib/content";
import { getFiches } from "@/lib/fiches";
import type { Metadata } from "next";
import PageHero from "@/components/ui/PageHero";
import SectionHeading from "@/components/ui/SectionHeading";
import UnitIndex, { type Unit } from "@/components/detail/UnitIndex";
import { DetailCta } from "@/components/detail/Detail";
import { officialSentenceIn } from "@/components/detail/parse";
import "@/components/detail/detail.css";
import "./services.css";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Les sous-directions techniques du CIAPOL : CIPOMAR, LCE, SDIIC, UNIPOL et SDGSP-VAE. Surveillance des milieux marins et lagunaires, analyses, police antipollution, installations classées et sites pollués.",
  alternates: { canonical: "/services/" },
};

/* Une phrase officielle par sous-direction, reprise de sa fiche (rubrique
   Services). Si le texte édité ne la contient plus, la carte s'affiche sans
   citation plutôt que d'inventer une phrase. */
const SENTENCES: Record<string, string> = {
  CIPOMAR: "La CIPOMAR effectue des travaux de faucardage",
  LCE: "Conformément au décret N°91-662 du 09 octobre 1991 portant création du CIAPOL,le LCE",
  SDIIC: "Le CIAPOL est attentif à cette politique nationale",
  UNIPOL: "Conformément à la loi n°96-766",
  "SDGSP-VAE": "Assurer la gestion des sites pollués",
};

export default async function ServicesPage() {
  await loadPages();
  // Le titre et le chapô de la rubrique restent une page ; les cartes des
  // sous-directions viennent de leurs fiches (collection Services).
  const page = getPage("services");
  const units: Unit[] = (await getFiches("services")).map((f) => {
    const sentence = SENTENCES[f.title];
    return {
      code: f.acronym ?? f.title,
      name: f.mission ?? f.title,
      sentence: sentence ? officialSentenceIn(f.markdown, sentence) : undefined,
      href: `/services/${f.slug}/`,
      img: f.cover ? { src: f.cover, alt: "" } : undefined,
    };
  });

  return (
    <>
      <PageHero
        eyebrow="Sous-directions du CIAPOL"
        title="Services"
        crumbs={[{ label: "Services" }]}
        lead={page?.description}
      >
        <p className="svc-count">
          <span className="display">{units.length}</span> sous-directions techniques, de la lagune au laboratoire.
        </p>
      </PageHero>

      <section className="surface section svc" aria-labelledby="svc-titre">
        <div className="shell">
          <SectionHeading
            id="svc-titre"
            tag="Organisation"
            title="Cinq sous-directions, une même mission"
            lead="Chaque sous-direction porte une part de la lutte contre la pollution : intervenir, analyser, contrôler, réprimer, assainir."
          />
          <UnitIndex units={units} label="Sous-directions du CIAPOL" />
        </div>
      </section>

      <DetailCta
        title="Une pollution constatée ?"
        lead="Déversement, rejet, dépôt sauvage, végétaux envahissants : signalez-le au CIAPOL."
        actions={[
          { href: "/signaler/", label: "Signaler une pollution", variant: "alert" },
          { href: "/contact/", label: "Nous contacter", variant: "light" },
        ]}
      />
    </>
  );
}
