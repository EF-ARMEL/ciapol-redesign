import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Notification des services du CIAPOL à chaque message reçu.
 *
 * L'envoi passe par le serveur SMTP du Centre (variables SMTP_HOST, SMTP_PORT,
 * SMTP_USER, SMTP_PASS, SMTP_FROM) vers les adresses de MAIL_TO. Sans
 * configuration, le message est quand même enregistré dans l'administration :
 * la fiche indique alors « Notification : non configurée ».
 */

type NotifyResult = {
  /** `envoye`, `non-configure` (pas de SMTP) ou `echec` (SMTP en erreur). */
  reason: "envoye" | "non-configure" | "echec";
  detail: string;
};

type MailSettings = {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  from: string;
  to: string[];
};

function settings(): MailSettings | null {
  const host = process.env.SMTP_HOST?.trim();
  const to = (process.env.MAIL_TO ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
  if (!host || to.length === 0) return null;

  const rawPort = Number(process.env.SMTP_PORT ?? "587");
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 587;
  const user = process.env.SMTP_USER?.trim() || undefined;

  return {
    host,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    user,
    pass: process.env.SMTP_PASS || undefined,
    from: process.env.SMTP_FROM?.trim() || user || "site@ciapol.ci",
    to,
  };
}

let transporter: Transporter | null = null;
let transporterKey = "";

function mailer(s: MailSettings): Transporter {
  const key = `${s.host}:${s.port}:${s.user ?? ""}:${s.secure}`;
  if (transporter && transporterKey === key) return transporter;
  transporter = nodemailer.createTransport({
    host: s.host,
    port: s.port,
    secure: s.secure,
    auth: s.user ? { user: s.user, pass: s.pass } : undefined,
  });
  transporterKey = key;
  return transporter;
}

/**
 * Envoie l'alerte aux services. Ne lève jamais : l'échec est enregistré sur la
 * fiche pour que le message reste consultable même si le courriel n'est pas parti.
 */
export async function notifyStaff(input: {
  subject: string;
  text: string;
  replyTo?: string;
}): Promise<NotifyResult> {
  const s = settings();
  if (!s) {
    return {
      reason: "non-configure",
      detail: "SMTP_HOST et MAIL_TO absents de la configuration du serveur.",
    };
  }

  try {
    await mailer(s).sendMail({
      from: s.from,
      to: s.to.join(", "),
      subject: input.subject,
      text: input.text,
      replyTo: input.replyTo,
    });
    return { reason: "envoye", detail: `Alerte envoyée à ${s.to.join(", ")}.` };
  } catch (error) {
    // Le message d'erreur SMTP ne contient pas le contenu du formulaire :
    // il est conservé sur la fiche pour aider la personne qui administre.
    const detail = error instanceof Error ? error.message.slice(0, 300) : "Erreur d'envoi inconnue.";
    return { reason: "echec", detail };
  }
}
