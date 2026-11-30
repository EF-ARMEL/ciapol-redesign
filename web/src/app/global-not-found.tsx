import type { Metadata } from "next";
import { Anton, Inter, JetBrains_Mono } from "next/font/google";
import NotFoundContent from "@/components/chrome/NotFoundContent";
import { SITE } from "@/lib/site";
import "./(site)/globals.css";
import "./(site)/not-found.css";

/* 404 de toute l'application. L'application a deux root layouts
   ((site) et (payload)) : Next.js ne peut donc pas composer une 404 globale à
   partir d'un layout, d'où ce fichier, activé par experimental.globalNotFound.
   Il contourne la mise en page habituelle : il porte donc lui-même <html>,
   <body>, les polices et les styles globaux. */

const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: `Page introuvable · ${SITE.name}`,
  description: "La page demandée n'existe pas ou a été déplacée. Retrouvez le site du CIAPOL depuis l'accueil.",
  robots: { index: false, follow: true },
  icons: { icon: "/media/site/logo-ciapol.png" },
};

export default function GlobalNotFound() {
  return (
    <html lang="fr" className={`${anton.variable} ${inter.variable} ${mono.variable}`}>
      <body>
        <NotFoundContent />
      </body>
    </html>
  );
}
