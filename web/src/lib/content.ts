import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { marked } from "marked";
import { cache } from "react";
import { mediaSrc } from "./media";
import { getPayload } from "payload";
import payloadConfig from "@payload-config";
import { splitPage, joinPage } from "./page-sections";
import { convertLexicalToHTML, type HTMLConvertersFunction } from "@payloadcms/richtext-lexical/html";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";

/* Contenu du site public.
   - Actualités : lues dans le CMS Payload (seules les publiées).
   - Pages : lues dans le CMS, découpées en sections.
   - Réglages du site (site.json) : encore lus dans web/content. */

const ROOT = path.join(process.cwd(), "content");

/* Fins de ligne normalisées : sous Windows, Git peut extraire le contenu en
   CRLF, ce qui cassait le découpage en paragraphes (lignes vides). */
const readText = (file: string) => fs.readFileSync(file, "utf8").replace(/\r\n?/g, "\n");

type ArticleDoc = { label: string; url: string };

export type Article = {
  slug: string;
  title: string;
  date: string;
  updated?: string;
  author?: string;
  categories: string[];
  tags: string[];
  excerpt: string;
  cover?: string;
  /** Format réel de la couverture (largeur / hauteur), connu grâce au CMS. */
  coverRatio?: number;
  images: string[];
  videos: string[];
  documents: ArticleDoc[];
  sourceUrl?: string;
  html: string;
  readingMinutes: number;
};

export type ArticleMeta = Omit<Article, "html">;

type Page = {
  slug: string;
  title: string;
  route?: string;
  description?: string;
  sourceUrl?: string;
  images: string[];
  data: Record<string, unknown>;
  markdown: string;
  html: string;
  sections: { name: string; markdown: string; html: string }[];
};

marked.setOptions({ gfm: true, breaks: false });

/* Liens internes de l'ancien site → routes de la refonte. */
const ROUTE_MAP: [RegExp, string][] = [
  [/^https?:\/\/(www\.)?ciapol\.ci\/?$/i, "/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/presentation\/?$/i, "/presentation/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/services\/?$/i, "/services/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/(cipomar|lce|unipol|sdiic|sdgsp-vae)\/?$/i, "/services/$2/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/rno\/?$/i, "/projets/rno/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/ucp-lac-yakro\/?$/i, "/projets/ucp-lac-yakro/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/ciapol\/?$/i, "/projets/ccac/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/qualite-de-lair\/?$/i, "/qualite-de-lair/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/contactez-nous\/?$/i, "/contact/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/gallerie\/?$/i, "/galerie/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/nos-articles\/?$/i, "/actualites/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/decret-de-creation\/?$/i, "/decret-de-creation/"],
  [/^https?:\/\/(www\.)?ciapol\.ci\/(le-)?mot-du-directeur(-2)?\/?$/i, "/mot-du-directeur/"],
];

function mapHref(href: string, articleSlugs: Set<string>, originalToSlug: Map<string, string>): string {
  for (const [re, to] of ROUTE_MAP) if (re.test(href)) return href.replace(re, to);
  const m = href.match(/^https?:\/\/(www\.)?ciapol\.ci\/([^/?#]+)\/?$/i);
  if (m) {
    const raw = decodeURIComponent(m[2]);
    const slug = originalToSlug.get(raw) ?? raw;
    if (articleSlugs.has(slug)) return `/actualites/${slug}/`;
  }
  return href;
}

/* Cache invalidé par une signature (nombre de fichiers + date de modification
   la plus récente) : en développement le contenu reste à jour sans relire
   les 130 articles à chaque rendu ; au build tout est lu une seule fois. */
type Raw = { file: string; data: Record<string, unknown>; content: string };
let _raw: { sig: string; list: Raw[] } | null = null;
let _derived: { sig: string; slugs: Set<string>; orig: Map<string, string> } | null = null;

const PROD = process.env.NODE_ENV === "production";

function signature(dir: string): string {
  if (!fs.existsSync(dir)) return "0";
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
  if (PROD) return String(files.length);
  let max = 0;
  for (const f of files) max = Math.max(max, fs.statSync(path.join(dir, f)).mtimeMs);
  return `${files.length}:${max}`;
}

function articlesSig(): string {
  if (PROD && _raw) return _raw.sig;
  return signature(path.join(ROOT, "articles"));
}

function readArticlesRaw(): Raw[] {
  const sig = articlesSig();
  if (_raw && _raw.sig === sig) return _raw.list;
  const dir = path.join(ROOT, "articles");
  const list = !fs.existsSync(dir)
    ? []
    : fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".md"))
        .map((f) => {
          const { data, content } = matter(readText(path.join(dir, f)));
          return { file: f, data, content };
        });
  _raw = { sig, list };
  return list;
}

function linkMaps() {
  const raw = readArticlesRaw();
  const sig = _raw!.sig;
  if (_derived && _derived.sig === sig) return _derived;
  const slugs = new Set<string>();
  const orig = new Map<string, string>();
  for (const a of raw) {
    const slug = String(a.data.slug ?? a.file.replace(/\.md$/, ""));
    slugs.add(slug);
    if (a.data.originalSlug) orig.set(String(a.data.originalSlug), slug);
    orig.set(slug, slug);
  }
  _derived = { sig, slugs, orig };
  return _derived;
}

function toISO(d: unknown): string {
  if (!d) return "1970-01-01T00:00:00Z";
  const date = d instanceof Date ? d : new Date(String(d));
  return isNaN(date.getTime()) ? "1970-01-01T00:00:00Z" : date.toISOString();
}

function renderMarkdown(md: string): string {
  return postProcessHtml(marked.parse(md, { async: false }) as string);
}

/* Liens de l'ancien site réécrits, liens externes en nouvel onglet, images différées. */
function postProcessHtml(input: string): string {
  const { slugs, orig } = linkMaps();
  let html = input;
  html = html.replace(/href="([^"]+)"/g, (_, h: string) => `href="${mapHref(h, slugs, orig)}"`);
  // Liens externes : nouvel onglet, sans fuite de référent.
  html = html.replace(/<a href="(https?:\/\/[^"]+)"/g, '<a href="$1" target="_blank" rel="noopener noreferrer"');
  // Images : chargement différé.
  html = html.replace(/<img /g, '<img loading="lazy" decoding="async" ');
  // Reste du blog WordPress : « Étiquettes:[LIBELLÉ](https://ciapol.ci/tag/…) »
  // collé à la fin du texte. Les étiquettes sont déjà dans le champ « tags »
  // de l'administration : on retire la ligne, pour qu'aucun lien du texte ne
  // renvoie sur l'ancien site.
  html = html.replace(/<p>\s*Étiquettes?\s*:[\s\S]*?<\/p>/gi, "");
  return html;
}

/* ------------------------------------------------------------- ACTUALITÉS
   Lues dans le CMS (Payload) : seules les actualités publiées apparaissent.
   La forme des données est restée celle de l'époque Markdown : les gabarits
   n'ont pas changé. */

type MediaDoc = { url?: string | null; alt?: string | null; mimeType?: string | null; filename?: string | null; width?: number | null; height?: number | null };
type ArticleRow = {
  id?: number;
  slug: string;
  title: string;
  publishedDate?: string | null;
  updatedAt?: string | null;
  author?: string | null;
  excerpt?: string | null;
  cover?: MediaDoc | number | null;
  images?: (MediaDoc | number)[] | null;
  categories?: string[] | null;
  tags?: string[] | null;
  videos?: { url: string }[] | null;
  documents?: { label: string; url: string }[] | null;
  content?: SerializedEditorState | null;
};

const mediaUrl = (m: unknown) =>
  m && typeof m === "object" && (m as MediaDoc).url
    ? mediaSrc(String((m as MediaDoc).url))
    : undefined;

/* Images du texte : même balisage que l'ancien Markdown (<p><img></p>), avec
   l'adresse d'origine du média, pour que le gabarit les reconnaisse (galerie). */
const htmlConverters: HTMLConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  upload: ({ node }) => {
    const doc = (node as { value?: unknown }).value as MediaDoc | undefined;
    const url = mediaUrl(doc);
    if (!url) return "";
    if (doc?.mimeType && !doc.mimeType.startsWith("image")) {
      return `<p><a href="${escapeAttr(url)}">${escapeAttr(doc.filename ?? "Document")}</a></p>`;
    }
    return `<p><img src="${escapeAttr(url)}" alt="${escapeAttr(doc?.alt ?? "")}"></p>`;
  },
});

const escapeAttr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function richTextToHtml(data: SerializedEditorState | null | undefined): string {
  if (!data?.root) return "";
  const raw = convertLexicalToHTML({ data, converters: htmlConverters, disableContainer: true, disableIndent: true, disableTextAlign: true });
  return postProcessHtml(raw);
}

function toMeta(row: ArticleRow): ArticleMeta {
  // Sans couverture choisie dans l'administration, la première photo de
  // l'article sert de vignette : la carte n'affiche plus une tuile « CIAPOL »
  // qui ressemble à une image qui ne charge pas.
  const coverMedia = row.cover ?? (row.images ?? [])[0];
  return {
    slug: row.slug,
    title: row.title || "Sans titre",
    date: toISO(row.publishedDate ?? row.updatedAt),
    updated: undefined,
    author: row.author || undefined,
    // Comme sur l'ancien site : sans catégorie, une actualité est « Non classé » (sinon elle n'apparaît dans aucun filtre).
    categories: row.categories?.length ? row.categories : ["Non classé"],
    tags: row.tags ?? [],
    excerpt: row.excerpt ?? "",
    cover: mediaUrl(coverMedia),
    coverRatio: ratioOf(coverMedia),
    images: (row.images ?? []).map(mediaUrl).filter((u): u is string => Boolean(u)),
    videos: (row.videos ?? []).map((v) => v.url).filter(Boolean),
    documents: (row.documents ?? []).map((d) => ({ label: d.label, url: d.url })),
    sourceUrl: undefined,
    readingMinutes: 1,
  };
}

const ratioOf = (m: unknown) => {
  const d = m && typeof m === "object" ? (m as MediaDoc) : undefined;
  return d?.width && d?.height ? d.width / d.height : undefined;
};

const PUBLISHED = { _status: { equals: "published" } } as const;

async function cms() {
  return getPayload({ config: await payloadConfig });
}

/* Première image du texte enrichi : elle sert de vignette aux actualités qui
   n'ont ni couverture ni galerie, pour qu'aucune carte n'affiche une tuile
   vide à la place d'une photo. */
function firstUpload(html: string): string | undefined {
  return html.match(/<img[^>]+src="([^"]+)"/)?.[1];
}

/** Toutes les actualités publiées, sans leur texte (listes, accueil, filtres). */
export const getArticleMetas = cache(async (): Promise<ArticleMeta[]> => {
  const payload = await cms();
  const { docs } = await payload.find({
    collection: "articles",
    where: PUBLISHED,
    sort: "-publishedDate",
    pagination: false,
    depth: 1,
    // Le texte complet est inutile ici ; les médias liés (couverture, galerie)
    // sont rendus entiers par `depth` : `populate` les renvoyait sans `url`.
    select: { content: false },
    // Lecture côté serveur uniquement, filtrée sur « publié » : jamais de brouillon.
    overrideAccess: true,
    draft: false,
  });
  const rows = docs as unknown as ArticleRow[];
  const metas = rows.map(toMeta);

  // Quelques actualités n'ont pas de couverture ni de galerie : leur photo est
  // dans le texte. On ne relit le texte que pour celles-là (jamais les 130).
  const bare = rows.filter((r) => !mediaUrl(r.cover) && !(r.images ?? []).length && r.id);
  if (bare.length) {
    const { docs: withText } = await payload.find({
      collection: "articles",
      where: { id: { in: bare.map((r) => r.id as number) } },
      pagination: false,
      depth: 1,
      select: { content: true },
      overrideAccess: true,
      draft: false,
    });
    for (const row of withText as unknown as ArticleRow[]) {
      const url = firstUpload(richTextToHtml(row.content));
      const meta = metas.find((m) => m.slug === row.slug);
      if (url && meta) meta.cover = url;
    }
  }
  return metas;
});

/** Une actualité publiée avec son texte en HTML. */
export const getArticle = cache(async (slug: string): Promise<Article | undefined> => {
  const payload = await cms();
  const { docs } = await payload.find({
    collection: "articles",
    where: { and: [PUBLISHED, { slug: { equals: slug } }] },
    limit: 1,
    depth: 2,
    // Lecture côté serveur uniquement, filtrée sur « publié » : jamais de brouillon.
    overrideAccess: true,
    draft: false,
  });
  const row = docs[0] as unknown as ArticleRow | undefined;
  if (!row) return undefined;
  const html = richTextToHtml(row.content);
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return { ...toMeta(row), html, readingMinutes: Math.max(1, Math.round(words / 220)) };
});

/* ------------------------------------------------------------- PAGES
   Lues dans le CMS : en-tête + introduction + sections. Le texte complet est
   recomposé à l'identique (page-sections.ts) puis traité comme avant, si bien
   que les gabarits reçoivent exactement les mêmes données qu'avec les fichiers. */

type PageRow = {
  slug: string;
  title?: string | null;
  route?: string | null;
  description?: string | null;
  sourceUrl?: string | null;
  images?: { path?: string | null }[] | null;
  intro?: string | null;
  sections?: { name: string; marker?: string | null; markdown?: string | null }[] | null;
};

/** Transforme l'en-tête et le texte d'une page en données pour les gabarits. */
function buildPage(slug: string, data: Record<string, unknown>, content: string): Page {
  const sections: Page["sections"] = splitPage(content).sections.map((s) => {
    const md = s.markdown.trim();
    return { name: s.name, markdown: md, html: renderMarkdown(md) };
  });
  return {
    slug,
    title: String(data.title ?? slug),
    route: data.route ? String(data.route) : undefined,
    description: data.description ? String(data.description) : undefined,
    sourceUrl: data.sourceUrl ? String(data.sourceUrl) : undefined,
    images: Array.isArray(data.images) ? data.images.map(String) : [],
    data,
    markdown: content,
    html: renderMarkdown(content),
    sections,
  };
}

/** Champs du CMS → en-tête (mêmes clés que l'ancien en-tête des fichiers) et texte complet. */
function pageSource(row: PageRow): { data: Record<string, unknown>; content: string } {
  const data: Record<string, unknown> = {
    title: row.title ?? row.slug,
    route: row.route ?? undefined,
    sourceUrl: row.sourceUrl ?? undefined,
    description: row.description ?? undefined,
    images: (row.images ?? []).map((i) => i.path).filter(Boolean),
  };
  const content = joinPage({
    intro: row.intro ?? "",
    sections: (row.sections ?? []).map((x) => ({ name: x.name, marker: x.marker ?? "", markdown: x.markdown ?? "" })),
  });
  return { data, content };
}

const findPages = cache(async (): Promise<PageRow[]> => {
  const payload = await cms();
  const { docs } = await payload.find({
    collection: "pages",
    where: PUBLISHED,
    pagination: false,
    depth: 0,
    select: { content: false, cover: false, excerpt: false },
    // Lecture côté serveur uniquement, filtrée sur « publié » : jamais de brouillon.
    overrideAccess: true,
    draft: false,
  });
  return docs as unknown as PageRow[];
});

/* Les 26 pages sont chargées d'un coup au début du rendu de chaque page du site
   (await loadPages()), puis lues de façon synchrone : les nombreux assistants
   des gabarits (home.ts, parse.ts, giamsuc.ts…) restent inchangés.
   Oublier loadPages() lève une erreur claire au build, jamais une page vide. */
let pagesStore: Map<string, Page> | null = null;

export const loadPages = cache(async (): Promise<void> => {
  const rows = await findPages();
  const next = new Map<string, Page>();
  for (const row of rows) {
    const { data, content } = pageSource(row);
    next.set(row.slug, buildPage(row.slug, data, content));
  }
  pagesStore = next;
});

function pages(): Map<string, Page> {
  if (!pagesStore) throw new Error("Pages du CMS non chargées : ajouter `await loadPages()` au début du rendu.");
  return pagesStore;
}

export function getPage(slug: string): Page | undefined {
  return pages().get(slug);
}

export function listPages(): string[] {
  return [...pages().keys()];
}

/* ------------------------------------------------------------- SITE */
export function getSite<T = Record<string, unknown>>(): T {
  const file = path.join(ROOT, "site.json");
  if (!fs.existsSync(file)) return {} as T;
  return JSON.parse(readText(file)) as T;
}

export const formatDate = (iso: string, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "long", year: "numeric" }) =>
  new Intl.DateTimeFormat("fr-FR", opts).format(new Date(iso));
