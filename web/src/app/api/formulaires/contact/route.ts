import { handleContact } from "@/lib/forms/submissions";

/** Réception d'un message du formulaire de contact. */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleContact(request);
}
