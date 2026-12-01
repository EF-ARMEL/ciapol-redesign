import { handleReport } from "@/lib/forms/submissions";

/** Réception d'un signalement de pollution depuis le site public. */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleReport(request);
}
