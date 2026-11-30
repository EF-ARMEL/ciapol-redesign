/**
 * Transforme un titre en identifiant d'URL : « Visite d'entreprise à San-Pédro »
 * devient « visite-d-entreprise-a-san-pedro ». Minuscules, sans accents,
 * mots séparés par des tirets.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}
