import "server-only";
import { createHash, randomInt } from "node:crypto";
import { getPayload } from "payload";
import payloadConfig from "@payload-config";
import { notifyStaff } from "./notify";

/**
 * Réception des formulaires du site public (contact et signalement).
 *
 * Un envoi est :
 *  1. filtré (même origine, taille bornée, anti-spam) ;
 *  2. validé champ par champ, côté serveur (le navigateur ne fait que pré-valider) ;
 *  3. enregistré dans la collection « Messages reçus » de l'administration ;
 *  4. notifié par courriel aux services du CIAPOL (si SMTP est configuré).
 *
 * Les erreurs d'envoi sont renvoyées en JSON ; le contenu du formulaire n'est
 * jamais journalisé (données personnelles).
 */

const MAX = {
  name: 120,
  email: 200,
  phone: 40,
  place: 200,
  commune: 120,
  description: 4000,
  message: 5000,
  subject: 160,
  page: 200,
} as const;

const MAX_BODY_BYTES = 32_000;
const MIN_FILL_MS = 2_500;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;

/** Types de pollution proposés à l'étape 1 du formulaire (identifiants du site). */
const POLLUTION_LABELS: Record<string, string> = {
  hydrocarbures: "Hydrocarbures / produits chimiques",
  "rejet-industriel": "Rejet industriel",
  "nuisance-olfactive": "Nuisances olfactives / air",
  "mortalite-poissons": "Mortalité de poissons",
  "depot-sauvage": "Dépôt sauvage de déchets",
  vegetaux: "Végétaux aquatiques envahissants",
};

type Kind = "signalement" | "contact";

/* ------------------------------------------------------------------ */
/* Anti-spam                                                          */
/* ------------------------------------------------------------------ */

const hits = new Map<string, number[]>();

/** Limite le nombre d'envois par empreinte réseau (mémoire du processus). */
function rateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);

  // Ménage : la table ne doit pas grandir indéfiniment sur un serveur qui vit.
  if (hits.size > 5_000) {
    for (const [k, v] of hits) {
      if (!v.some((t) => now - t < RATE_WINDOW_MS)) hits.delete(k);
    }
  }
  return recent.length > RATE_MAX;
}

/** Empreinte anonyme de l'adresse réseau : salée, jamais conservée en clair. */
function fingerprint(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip")?.trim() || "";
  if (!ip) return null;
  return createHash("sha256")
    .update(`${ip}|${process.env.PAYLOAD_SECRET ?? "ciapol"}`)
    .digest("hex")
    .slice(0, 20);
}

/** Un robot remplit le champ leurre ou envoie le formulaire instantanément. */
function looksLikeBot(body: Record<string, unknown>): boolean {
  const trap = typeof body.site === "string" ? body.site.trim() : "";
  if (trap !== "") return true;

  const started = Number(body.startedAt);
  if (!Number.isFinite(started) || started <= 0) return false;
  const elapsed = Date.now() - started;
  return elapsed >= 0 && elapsed < MIN_FILL_MS;
}

/** Même origine (protection CSRF simple, sans jeton à gérer). */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Lecture et validation                                              */
/* ------------------------------------------------------------------ */

const text = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[0-9()#&+*\-=.\s]+$/;
const URL_RE = /https?:\/\/|www\./gi;

function countLinks(value: string): number {
  return (value.match(URL_RE) ?? []).length;
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) return null;
  try {
    const value: unknown = await request.json();
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function badRequest(message: string, status = 422): Response {
  return json({ ok: false, error: message }, status);
}

type Validated = {
  name: string;
  email: string;
  phone: string;
  pollution?: string;
  place?: string;
  commune?: string;
  observedAt?: string;
  description?: string;
  subject?: string;
  message?: string;
  consent?: boolean;
};

function validateContact(body: Record<string, unknown>): Validated | string {
  const name = text(body.name, MAX.name);
  const email = text(body.email, MAX.email);
  const phone = text(body.phone, MAX.phone);
  const message = text(body.message, MAX.message);
  const subject = text(body.subject, MAX.subject);

  if (name.length < 2) return "Indiquez votre nom et prénom.";
  if (!EMAIL_RE.test(email)) return "Indiquez une adresse électronique valide.";
  if (phone.length < 4) return "Indiquez votre numéro de téléphone.";
  if (!PHONE_RE.test(phone)) return "Le téléphone ne doit contenir que des chiffres et les caractères ( ) # & + * - = .";
  if (message.length < 10) return "Écrivez votre message (10 caractères minimum).";
  if (countLinks(message) > 4) return "Votre message contient trop de liens : retirez-en quelques-uns puis réessayez.";

  return { name, email, phone, message, subject };
}

function validateReport(body: Record<string, unknown>): Validated | string {
  const pollution = text(body.pollution, 60);
  const place = text(body.place, MAX.place);
  const commune = text(body.commune, MAX.commune);
  const description = text(body.description, MAX.description);
  const name = text(body.name, MAX.name);
  const phone = text(body.phone, MAX.phone);
  const email = text(body.email, MAX.email);
  const consent = body.consent === true;

  if (!POLLUTION_LABELS[pollution]) return "Choisissez le type de pollution constatée.";
  if (place.length < 3) return "Indiquez le lieu (quartier, site, repère).";
  if (commune.length < 2) return "Indiquez la commune ou la ville.";
  if (description.length < 15) return "Décrivez la situation en quelques phrases (15 caractères minimum).";
  if (countLinks(description) > 4) return "Votre description contient trop de liens : retirez-en quelques-uns puis réessayez.";
  if (email && !EMAIL_RE.test(email)) return "L'adresse électronique indiquée est invalide.";
  if (phone && !PHONE_RE.test(phone)) return "Le téléphone ne doit contenir que des chiffres et les caractères ( ) # & + * - = .";
  if (!consent) return "Votre accord est nécessaire pour transmettre le signalement.";

  let observedAt: string | undefined;
  const rawDate = text(body.observedAt, 40);
  if (rawDate) {
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) return "La date du constat est invalide.";
    observedAt = date.toISOString();
  }

  return { name, email, phone, pollution, place, commune, observedAt, description, consent };
}

/* ------------------------------------------------------------------ */
/* Enregistrement et notification                                     */
/* ------------------------------------------------------------------ */

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeReference(kind: Kind): string {
  let suffix = "";
  for (let i = 0; i < 5; i += 1) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `${kind === "signalement" ? "SIG" : "MSG"}-${new Date().getFullYear()}-${suffix}`;
}

function contactMail(v: Validated, reference: string): string {
  return [
    `Référence : ${reference}`,
    `Nom : ${v.name}`,
    `Courriel : ${v.email}`,
    `Téléphone : ${v.phone}`,
    v.subject ? `Objet : ${v.subject}` : "",
    "",
    v.message ?? "",
    "",
    "— Message reçu depuis le formulaire de contact du site.",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

function reportMail(v: Validated, reference: string): string {
  return [
    `Référence : ${reference}`,
    `Pollution : ${POLLUTION_LABELS[v.pollution ?? ""] ?? v.pollution}`,
    `Lieu : ${v.place}, ${v.commune}`,
    v.observedAt ? `Constaté le : ${new Date(v.observedAt).toLocaleString("fr-FR")}` : "",
    "",
    "Description :",
    v.description ?? "",
    "",
    `Signalé par : ${v.name || "anonyme"}${v.phone ? ` · ${v.phone}` : ""}${v.email ? ` · ${v.email}` : ""}`,
    "",
    "— Signalement reçu depuis le site. À traiter dans l'administration (rubrique « Messages reçus »).",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

async function store(kind: Kind, v: Validated, request: Request): Promise<string> {
  const payload = await getPayload({ config: await payloadConfig });
  const reference = makeReference(kind);
  const page = text(request.headers.get("referer") ?? "", MAX.page);

  const doc = await payload.create({
    collection: "submissions",
    overrideAccess: true,
    data: {
      reference,
      kind,
      status: "nouveau",
      ...v,
      origin: page || undefined,
      fingerprint: fingerprint(request) ?? undefined,
      notification: "non-configuree",
    },
  });

  const mail = await notifyStaff({
    subject:
      kind === "signalement"
        ? `[CIAPOL] Signalement ${reference} — ${POLLUTION_LABELS[v.pollution ?? ""] ?? "pollution"}`
        : `[CIAPOL] Contact ${reference} — ${v.name}`,
    text: kind === "signalement" ? reportMail(v, reference) : contactMail(v, reference),
    replyTo: v.email || undefined,
  });

  await payload.update({
    collection: "submissions",
    id: doc.id,
    overrideAccess: true,
    data: {
      notification: mail.reason === "envoye" ? "envoyee" : mail.reason === "echec" ? "echec" : "non-configuree",
      notificationDetail: mail.detail,
    },
  });

  return reference;
}

/* ------------------------------------------------------------------ */
/* Routes publiques                                                   */
/* ------------------------------------------------------------------ */

async function handle(kind: Kind, request: Request): Promise<Response> {
  if (!sameOrigin(request)) return badRequest("Origine de la requête refusée.", 403);

  const body = await readBody(request);
  if (!body) return badRequest("Le formulaire envoyé est vide ou illisible.", 400);

  // Robot repéré : on répond comme si tout allait bien, sans rien enregistrer.
  if (looksLikeBot(body)) return json({ ok: true }, 202);

  const key = fingerprint(request);
  if (key && rateLimited(key)) {
    return badRequest("Trop d'envois depuis cette connexion. Attendez quelques minutes ou téléphonez au CIAPOL.", 429);
  }

  const validated = kind === "signalement" ? validateReport(body) : validateContact(body);
  if (typeof validated === "string") return badRequest(validated);

  try {
    const reference = await store(kind, validated, request);
    return json({ ok: true, reference });
  } catch (error) {
    // Journal serveur uniquement : le visiteur reçoit un message générique.
    // Le contenu du formulaire n'est jamais journalisé (données personnelles).
    console.error('[formulaires] échec de l’enregistrement :', error instanceof Error ? error.message : error);
    return badRequest("L'enregistrement a échoué. Réessayez dans un instant ou téléphonez au CIAPOL.", 500);
  }
}

export const handleContact = (request: Request) => handle("contact", request);
export const handleReport = (request: Request) => handle("signalement", request);
