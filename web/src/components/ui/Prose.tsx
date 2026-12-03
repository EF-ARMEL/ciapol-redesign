import { sanitizeHtml } from "@/lib/sanitize";

/* Corps de texte issu du contenu officiel (Markdown converti au build).
   Le HTML provient exclusivement de web/content (contenu de ciapol.ci) ; il
   passe par la liste blanche (sanitize.ts) avant d'être affiché : ni script,
   ni gestionnaire on*, ni lien javascript:, ni iframe étrangère. */
export default function Prose({ html, className = "" }: { html: string; className?: string }) {
  return <div className={`prose-ciapol ${className}`} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
}
