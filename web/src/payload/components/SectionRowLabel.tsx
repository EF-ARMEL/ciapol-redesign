'use client'

import { useRowLabel } from '@payloadcms/ui'

/* Titre de chaque section repliée : son nom lisible (« contact-colonne » → « Contact colonne »). */
export function SectionRowLabel() {
  const { data, rowNumber } = useRowLabel<{ name?: string }>()
  const raw = (data?.name ?? '').replace(/[-_]+/g, ' ').trim()
  const label = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : `Section ${(rowNumber ?? 0) + 1}`
  return <span>{label}</span>
}
