import type { APIRequestContext } from "@playwright/test";

/* Supprimer une fiche déclenche la régénération de tout le site (hook
   `revalidateAfterDelete`). Pendant cette régénération, Next coupe parfois la
   connexion alors que la suppression est déjà faite : le client reçoit
   « socket hang up » (ECONNRESET). On réessaie, puis on vérifie l'effet
   attendu (la fiche n'existe plus) plutôt que le code de la réponse. */
export async function supprimerArticle(
  request: APIRequestContext,
  auth: Record<string, string>,
  id: string | number,
) {
  for (let essai = 0; essai < 3; essai++) {
    try {
      const res = await request.delete(`/api/articles/${id}`, { headers: auth });
      if (res.ok() || res.status() === 404) return;
    } catch {
      // Connexion coupée : la vérification ci-dessous dira si c'est passé.
    }
    const check = await request.get(`/api/articles/${id}`, { headers: auth });
    if (check.status() === 404) return;
  }
  throw new Error(`L'actualité d'essai ${id} est toujours présente après trois suppressions.`);
}
