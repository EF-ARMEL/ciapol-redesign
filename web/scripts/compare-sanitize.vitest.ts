/* Comparaison avant/après du filtre HTML sur TOUT le contenu réel :
 * 130 articles (Lexical -> HTML) + 138 sections Markdown -> HTML.
 * Le texte rendu doit être identique avant et après sanitizeHtml.
 * Les commentaires HTML (notes de scraping) ne sont pas du contenu :
 * on les retire avant de comparer, le filtre les retire aussi. */
import { test, expect } from "vitest";
import pg from "pg";
import { marked } from "marked";
import { convertLexicalToHTML, type HTMLConvertersFunction } from "@payloadcms/richtext-lexical/html";
import { sanitizeHtml } from "../src/lib/sanitize";

const converters: HTMLConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  upload: () => "",
});

const decode = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<")
   .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

const textOf = (html: string) => {
  const noComments = html.replace(/<!--[\s\S]*?-->/g, " ");
  return decode(noComments.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
};

const SECTIONS_SQL = `
  SELECT source || ':' || slug AS id, markdown FROM (
    SELECT 'page' AS source, p.slug, s.markdown
      FROM pages_sections s JOIN pages p ON p.id = s._parent_id
    UNION ALL
    SELECT 'project', p.slug, s.markdown
      FROM projects_sections s JOIN projects p ON p.id = s._parent_id
    UNION ALL
    SELECT 'service', p.slug, s.markdown
      FROM services_sections s JOIN services p ON p.id = s._parent_id
  ) s
  WHERE markdown IS NOT NULL AND markdown <> ''`;

test("le filtre ne perd aucun texte sur tout le contenu réel", async () => {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URI ?? "postgres://ciapol:ciapol_local@127.0.0.1:5433/ciapol",
  });
  await client.connect();
  const articles = (await client.query("SELECT slug, content FROM articles")).rows;
  const sections = (await client.query(SECTIONS_SQL)).rows;
  await client.end();

  const blocks: { id: string; html: string }[] = [];
  for (const a of articles) {
    if (!a.content?.root) continue;
    const html = convertLexicalToHTML({
      data: a.content, converters, disableContainer: true, disableIndent: true, disableTextAlign: true,
    });
    if (html) blocks.push({ id: `article:${a.slug}`, html });
  }
  for (const s of sections) {
    const html = marked.parse(s.markdown, { async: false }) as string;
    if (html) blocks.push({ id: s.id, html });
  }

  const failures: string[] = [];
  for (const b of blocks) {
    const before = textOf(b.html);
    const after = textOf(sanitizeHtml(b.html));
    if (before !== after) failures.push(`${b.id} (${before.length} -> ${after.length})`);
  }
  const nA = blocks.filter((b) => b.id.startsWith("article:")).length;
  console.log(`blocs comparés : ${blocks.length} (articles ${nA}, sections ${blocks.length - nA}), écarts : ${failures.length}`);
  if (failures.length) console.log(failures.join("\n"));
  expect(failures).toEqual([]);
}, 600_000);
