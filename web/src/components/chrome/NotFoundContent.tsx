import Link from "next/link";

/* Contenu commun des deux pages 404 du site :
   - src/app/(site)/not-found.tsx, quand une page du site appelle notFound() ;
   - src/app/global-not-found.tsx, quand l'URL ne correspond à aucune route.
   <Link> plutôt que TransitionLink : la 404 globale est rendue hors de la mise
   en page habituelle, donc sans le rideau de transition. */

export default function NotFoundContent({ compact = false }: { compact?: boolean }) {
  return (
    <section className="nf" aria-labelledby="nf-titre">
      <div className="shell nf__inner">
        <p className="eyebrow">Erreur 404</p>
        <p className="display nf__code" aria-hidden="true">
          404
        </p>
        <h1 id="nf-titre" className="display nf__title">
          Cette page n&apos;existe pas
        </h1>
        <p className="nf__lead">
          L&apos;adresse demandée est introuvable, ou la page a été déplacée. Le site du CIAPOL reste
          accessible depuis l&apos;accueil.
        </p>
        <div className="nf__links">
          <Link className="btn btn--light" href="/">
            <span className="btn__fill" aria-hidden="true" />
            <span className="btn__label">Retour à l&apos;accueil</span>
          </Link>
          <Link className="btn btn--ghost" href="/actualites/">
            <span className="btn__fill" aria-hidden="true" />
            <span className="btn__label">Actualités</span>
          </Link>
          {compact ? null : (
            <Link className="btn btn--alert" href="/signaler/">
              <span className="btn__fill" aria-hidden="true" />
              <span className="btn__label">Signaler une pollution</span>
            </Link>
          )}
        </div>
        <p className="nf__note">
          Besoin d&apos;un renseignement ?{" "}
          <Link href="/contact/">Contactez le CIAPOL</Link> ou consultez le{" "}
          <Link href="/plan-du-site/">plan du site</Link>.
        </p>
      </div>
    </section>
  );
}
