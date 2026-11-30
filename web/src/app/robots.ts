import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/* L'administration n'a rien à faire dans un moteur de recherche,
   et l'API du CMS encore moins. Le reste du site est public. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/api/"],
      },
    ],
    sitemap: new URL("/sitemap.xml", SITE.url).toString(),
    host: SITE.url,
  };
}
