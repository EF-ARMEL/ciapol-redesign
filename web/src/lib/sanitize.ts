import DOMPurify from "isomorphic-dompurify";

/* Liste blanche du HTML des articles et pages, relevée sur tout le contenu
   existant (balises et attributs réellement employés). Tout le reste est
   retiré : script, gestionnaires on*, liens javascript:, iframes d'un autre
   domaine. Les cartes doivent rester entières (aucune perte de contenu). */

const TAGS = [
  "p", "br", "strong", "b", "em", "i", "u", "s", "del", "mark", "small", "sup", "sub",
  "a", "ul", "ol", "li", "dl", "dt", "dd",
  "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "q", "cite", "abbr",
  "figure", "figcaption", "img", "hr",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "colgroup", "col",
  "span", "div", "code", "pre", "iframe",
];

const ATTR = [
  "href", "src", "alt", "title", "width", "height", "colspan", "rowspan", "scope",
  "value", "start", "reversed",
  "target", "rel", "loading", "decoding", "class", "allow", "allowfullscreen",
  "frameborder", "referrerpolicy", "sandbox",
];

/* Hôtes d'iframes présents dans le contenu officiel (cartes, suivi de l'air). */
const IFRAME_HOSTS = [
  "https://maps.google.com/",
  "https://www.google.com/",
  "https://monitoring.atmoivoir.com/",
];

const IFRAME = /<iframe\b[^>]*?(?:\/>|>[\s\S]*?<\/iframe>)/gi;

/* Une iframe gardée seulement si sa source est un hôte autorisé. */
const keepIframe = (tag: string) => {
  const src = /\bsrc="([^"]*)"/i.exec(tag)?.[1] ?? "";
  return IFRAME_HOSTS.some((host) => src.startsWith(host));
};

export function sanitizeHtml(html: string) {
  const prefiltered = html.replace(IFRAME, (tag) => (keepIframe(tag) ? tag : ""));
  return DOMPurify.sanitize(prefiltered, {
    ALLOWED_TAGS: TAGS,
    ALLOWED_ATTR: ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: true,
    FORBID_TAGS: ["style"],
    FORBID_ATTR: ["style", "srcdoc"],
    ADD_ATTR: ["target"],
  });
}
