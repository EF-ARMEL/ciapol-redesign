"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";

/* Formulaire « Contactez nous » : reprend les champs du formulaire officiel
   (archive ciapol.ci) : Name, Email, Téléphone, Message, bouton « Envoyer ».
   À l'envoi, le message part au serveur du site (route /api/formulaires/contact/),
   qui le valide, l'enregistre dans l'administration et prévient les services
   du CIAPOL par courriel. Le navigateur ne fait qu'une pré-validation. */

type Data = { name: string; email: string; phone: string; message: string };
const EMPTY: Data = { name: "", email: "", phone: "", message: "" };

const PHONE_RE = /^[0-9()#&+*\-=.\s]+$/;
const PHONE_MSG = "Only numbers and phone characters (#, -, *, etc) are accepted.";

export default function ContactForm() {
  const [d, setD] = useState<Data>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Data, string>>>({});
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState("");
  const [reference, setReference] = useState("");
  const [done, setDone] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  // Horodatage du premier rendu et champ leurre : deux filtres anti-robots.
  const startedAt = useRef(0);
  const trap = useRef<HTMLInputElement>(null);
  // Horodatage posé au montage (jamais pendant le rendu : Date.now est impur).
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;

  const set = (k: keyof Data, v: string) => setD((s) => ({ ...s, [k]: v }));

  const validate = () => {
    const e: Partial<Record<keyof Data, string>> = {};
    if (!d.name.trim()) e.name = "Indiquez votre nom et prénom.";
    if (!d.email.trim()) e.email = "Indiquez votre adresse électronique.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = "Adresse électronique invalide.";
    if (!d.phone.trim()) e.phone = "Indiquez votre numéro de téléphone.";
    else if (!PHONE_RE.test(d.phone.trim())) e.phone = PHONE_MSG;
    setErrors(e);
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    const first = (Object.keys(e) as (keyof Data)[])[0];
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id(first))}`)?.focus();
      return;
    }

    setSending(true);
    setFormError("");
    try {
      const res = await fetch("/api/formulaires/contact/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...d, site: trap.current?.value ?? "", startedAt: startedAt.current }),
      });
      const payload: { ok?: boolean; reference?: string; error?: string } = await res.json().catch(() => ({}));
      if (!res.ok || !payload.ok) {
        setFormError(payload.error ?? "L'envoi a échoué. Réessayez dans un instant.");
        return;
      }
      setReference(payload.reference ?? "");
      setDone(true);
      requestAnimationFrame(() => doneRef.current?.focus());
    } catch {
      setFormError("Le serveur n'a pas répondu. Vérifiez votre connexion puis réessayez.");
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className="ctf ctf--done">
        <h2 ref={doneRef} tabIndex={-1} className="display ctf__h">
          Message envoyé
        </h2>
        <p className="ctf__p">
          Votre message est enregistré et les services du CIAPOL en sont informés.
          {reference ? <> Référence : <b>{reference}</b>.</> : null} Une réponse vous sera adressée à <b>{d.email.trim()}</b>.
        </p>
        <div className="ctf__actions">
          <button
            type="button"
            className="inst-btn inst-btn--quiet"
            onClick={() => {
              setD(EMPTY);
              setReference("");
              setDone(false);
              startedAt.current = Date.now();
            }}
          >
            Écrire un autre message
          </button>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} className="ctf" onSubmit={submit} noValidate>
      <p className="ctf__req">
        Les champs marqués d&apos;un astérisque <span aria-hidden="true">*</span> sont obligatoires.
      </p>
      <div className="ctf__grid">
        <Field id={id("name")} label={<span lang="en">Name</span>} required error={errors.name}>
          <input
            id={id("name")}
            name="name"
            type="text"
            placeholder="Nom et prenom"
            required
            autoComplete="name"
            value={d.name}
            onChange={(e) => set("name", e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? `${id("name")}-err` : undefined}
          />
        </Field>
        <Field id={id("email")} label="Email" required error={errors.email}>
          <input
            id={id("email")}
            name="email"
            type="email"
            placeholder="Email"
            required
            autoComplete="email"
            inputMode="email"
            value={d.email}
            onChange={(e) => set("email", e.target.value)}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? `${id("email")}-err` : undefined}
          />
        </Field>
        <Field id={id("phone")} label="Téléphone" required error={errors.phone}>
          <input
            id={id("phone")}
            name="phone"
            type="tel"
            placeholder="Téléphone"
            required
            autoComplete="tel"
            inputMode="tel"
            value={d.phone}
            onChange={(e) => set("phone", e.target.value)}
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? `${id("phone")}-err` : undefined}
          />
        </Field>
      </div>
      <Field id={id("message")} label="Message">
        <textarea
          id={id("message")}
          name="message"
          rows={4}
          placeholder="Message"
          value={d.message}
          onChange={(e) => set("message", e.target.value)}
        />
      </Field>

      {/* Champ leurre, masqué et hors du parcours clavier : seuls les robots le remplissent. */}
      <div style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }} aria-hidden="true">
        <label htmlFor={id("site")}>Site</label>
        <input id={id("site")} ref={trap} name="site" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <p className="ctf__note">Votre message est transmis directement au CIAPOL depuis ce site.</p>
      {formError ? (
        <p className="ctf__err ctf__err--form" role="alert">
          {formError}
        </p>
      ) : null}
      <div className="ctf__actions">
        <button type="submit" className="inst-btn" disabled={sending}>
          {sending ? "Envoi…" : "Envoyer"}
        </button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  required,
  error,
  children,
}: {
  id: string;
  label: ReactNode;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={`ctf__field ${error ? "has-err" : ""}`}>
      <label htmlFor={id}>
        {label}
        {required ? (
          <span className="ctf__star" aria-hidden="true">
            {" "}*
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} className="ctf__err">
          {error}
        </p>
      ) : null}
    </div>
  );
}
