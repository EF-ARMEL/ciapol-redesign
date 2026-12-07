"use client";

import Link from "next/link";
import { useEffect } from "react";
import "./not-found.css";

const RELOAD_KEY = "ciapol:erreur-rechargement";
const RELOAD_COOLDOWN_MS = 10_000;

/* Échecs transitoires : chunk JS de l'ancienne version après un redémarrage du
   site, ou serveur momentanément injoignable. Ces cas se règlent par un simple
   rechargement, sans intervention de l'internaute. */
const isTransientFailure = (error: Error) =>
  /ChunkLoadError|Loading chunk|dynamically imported module|Importing a module script failed|Failed to fetch|NetworkError|Load failed/i.test(
    `${error.name ?? ""} ${error.message ?? ""}`,
  );

/* Erreur inattendue dans une page du site public. Même habillage que la 404,
   avec un bouton pour retenter le rendu (reset) et un retour à l'accueil. */
export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (!isTransientFailure(error)) return;

    // Un seul rechargement automatique par tranche de dix secondes : si le
    // serveur est réellement en panne, l'écran reste affiché au lieu de
    // recharger en boucle.
    let lastAttempt = 0;
    try {
      lastAttempt = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    } catch {
      // sessionStorage indisponible (navigation privée stricte) : on recharge.
    }

    if (Number.isFinite(lastAttempt) && Date.now() - lastAttempt < RELOAD_COOLDOWN_MS) return;

    try {
      window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
      // Idem : sans stockage, le rechargement reste la bonne réponse.
    }

    window.location.reload();
  }, [error]);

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
