'use client'

import { DefaultCell } from '@payloadcms/ui'
import type { DefaultCellComponentProps } from 'payload'

/**
 * Affichage des colonnes de la rubrique « Messages reçus ».
 * Le statut devient une pastille colorée (bleu = nouveau, ambre = en cours,
 * vert = traité, gris = écarté) ; le type, un badge discret.
 * Couleurs et rayons viennent du thème de l'administration (voir custom.css).
 */

const STATUS: Record<string, string> = {
  nouveau: 'Nouveau',
  'en-cours': 'En cours',
  traite: 'Traité',
  ecarte: 'Écarté',
}

const KIND: Record<string, string> = {
  signalement: 'Signalement',
  contact: 'Contact',
}

export function StatusCell({ cellData }: DefaultCellComponentProps) {
  const value = typeof cellData === 'string' ? cellData : ''
  if (!value) return null
  return <span className={`cs-pill cs-pill--${value}`}>{STATUS[value] ?? value}</span>
}

export function KindCell({ cellData }: DefaultCellComponentProps) {
  const value = typeof cellData === 'string' ? cellData : ''
  if (!value) return null
  return <span className={`cs-kind cs-kind--${value}`}>{KIND[value] ?? value}</span>
}

const POLLUTION: Record<string, string> = {
  hydrocarbures: 'Hydrocarbures',
  'rejet-industriel': 'Rejet industriel',
  'nuisance-olfactive': 'Nuisances olfactives',
  'mortalite-poissons': 'Mortalité de poissons',
  'depot-sauvage': 'Dépôt sauvage',
  vegetaux: 'Végétaux envahissants',
}

export function PollutionCell({ cellData }: DefaultCellComponentProps) {
  const value = typeof cellData === 'string' ? cellData : ''
  if (!value) return null
  return <span className="cs-pollution">{POLLUTION[value] ?? value}</span>
}

/** Référence : chiffres alignés, jamais coupée en deux lignes, avec le lien Payload vers la fiche. */
export function ReferenceCell(props: DefaultCellComponentProps) {
  if (typeof props.cellData !== 'string' || !props.cellData) return null
  return <DefaultCell {...props} className="cs-ref" />
}

/** Lieu : rien à afficher pour un message de contact (pas de lieu). */
export function PlaceCell({ cellData }: DefaultCellComponentProps) {
  const value = typeof cellData === 'string' ? cellData : ''
  if (!value) return null
  return <span>{value}</span>
}
