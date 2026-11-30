"use client";

import Link from "next/link";
import "./not-found.css";

/* Erreur inattendue dans une page du site public. Même habillage que la 404,
   avec un bouton pour retenter le rendu (reset) et un retour à l'accueil. */
export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="nf" aria-labelledby="err-titre">
      <div className="shell nf__inner">
        <p className="eyebrow">Erreur</p>
        <p className="display nf__code" aria-hidden="true">
          Oups
        </p>
        <h1 id="err-titre" className="display nf__title">
          La page n&apos;a pas pu s&apos;afficher
        </h1>
        <p className="nf__lead">
          Une erreur inattendue est survenue. Vous pouvez réessayer, ou revenir à l&apos;accueil du
          site du CIAPOL.
        </p>
        <div className="nf__links">
          <button type="button" className="btn btn--light" onClick={reset}>
            <span className="btn__fill" aria-hidden="true" />
            <span className="btn__label">Réessayer</span>
          </button>
          <Link className="btn btn--ghost" href="/">
            <span className="btn__fill" aria-hidden="true" />
            <span className="btn__label">Retour à l&apos;accueil</span>
          </Link>
        </div>
        <p className="nf__note">
          Si le problème persiste, <Link href="/contact/">contactez le CIAPOL</Link>.
        </p>
      </div>
    </section>
  );
}
