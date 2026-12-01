import type { NextConfig } from "next";
import { withPayload } from "@payloadcms/next/withPayload";

/* Le site tourne désormais sur un serveur Node (Next.js + Payload CMS) :
   l'administration et l'API du CMS ne peuvent pas être exportées en statique. */
const nextConfig: NextConfig = {
  trailingSlash: true,
  images: { unoptimized: true },
  // Nodemailer (notification des formulaires) reste un module Node externe.
  serverExternalPackages: ["nodemailer"],
  turbopack: { root: __dirname },
  // Pas de bouton flottant Next.js pendant le développement.
  devIndicators: false,
  experimental: {
    // Deux root layouts ((site) et (payload)) : la 404 des URL inconnues passe
    // par src/app/global-not-found.tsx, sinon Next sert sa page par défaut.
    globalNotFound: true,
  },
};

export default withPayload(nextConfig);
