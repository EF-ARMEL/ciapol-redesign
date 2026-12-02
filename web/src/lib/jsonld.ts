/* JSON-LD injecté dans une balise <script> : JSON.stringify laisse passer « < ».
   Une valeur contenant « </script> » (titre d'actualité saisi au CMS, libellé de
   fil d'Ariane) fermerait donc le script avant la fin et casserait la page.
   On échappe « < » et les deux séparateurs de ligne Unicode, qui sont valides en
   JSON mais interdits tels quels dans un littéral JavaScript plus ancien. */
export function serializeJsonLd(data: unknown): string {
  return (JSON.stringify(data) ?? "")
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
