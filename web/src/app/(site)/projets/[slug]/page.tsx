import { getFiches, mustFiche } from "@/lib/fiches";
import type { Metadata } from "next";
import UnitDetail from "@/components/detail/UnitDetail";
import { projectSiblings } from "../projects";
import "@/components/detail/detail.css";
import "../projets.css";

/* Projets dont la page a un rendu propre (dossiers fixes à côté de celui-ci).
   Un projet créé dans l'administration est servi par ce gabarit commun, à la
   première visite, puis mis à jour à chaque publication. */
const OWN_PAGE = ["giamsuc", "rno", "one-health", "ucp-lac-yakro", "ccac"] as const;

export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getFiches("projects"))
    .filter((f) => !(OWN_PAGE as readonly string[]).includes(f.slug))
    .map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = await mustFiche("projects", slug);
  return {
    title: doc.code,
    description: doc.page.description,
    alternates: { canonical: `/projets/${slug}/` },
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = await mustFiche("projects", slug);
  const href = `/projets/${slug}/`;
  return (
    <div className="detail detail--project">
      <UnitDetail
        unit={slug}
        doc={doc}
        kicker="Projet"
        crumbs={[{ label: "Projets", href: "/projets/" }, { label: doc.code }]}
        siblings={(await projectSiblings(href)).filter((s) => s.href !== href)}
        siblingsTitle="Autres projets"
      />
    </div>
  );
}
