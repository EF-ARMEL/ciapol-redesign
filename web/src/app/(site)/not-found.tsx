import type { Metadata } from "next";
import NotFoundContent from "@/components/chrome/NotFoundContent";
import "./not-found.css";

export const metadata: Metadata = {
  title: "Page introuvable",
  description: "La page demandée n'existe pas ou a été déplacée. Retrouvez le site du CIAPOL depuis l'accueil.",
  robots: { index: false, follow: true },
};

/* Page affichée quand une page du site appelle notFound() (adresse d'actualité
   ou de service inconnue). Les URL sans route passent par global-not-found.tsx. */
export default function NotFoundPage() {
  return <NotFoundContent />;
}
