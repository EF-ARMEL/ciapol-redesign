import { describe, it, expect } from 'vitest'
import { slugify } from './slugify'

describe('slugify', () => {
  it('retire accents, apostrophes et majuscules', () => {
    expect(slugify("Visite d'entreprise à San-Pédro")).toBe('visite-d-entreprise-a-san-pedro')
  })

  it('gère les ligatures et la ponctuation en bord de titre', () => {
    expect(slugify('  VŒUX DE NOUVEL AN !  ')).toBe('voeux-de-nouvel-an')
  })

  it('renvoie une chaîne vide pour un titre sans lettre ni chiffre', () => {
    expect(slugify('« — »')).toBe('')
  })
})
