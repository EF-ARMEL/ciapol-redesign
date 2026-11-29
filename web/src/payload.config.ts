import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import sharp from 'sharp'
import { fr } from '@payloadcms/translations/languages/fr'
import { en } from '@payloadcms/translations/languages/en'

import { selectDatabase } from './payload/db'
import { Users } from './payload/collections/Users'
import { Media } from './payload/collections/Media'
import { Articles } from './payload/collections/Articles'
import { Pages } from './payload/collections/Pages'
import { Services } from './payload/collections/Services'
import { Projects } from './payload/collections/Projects'
import { ActivityLog } from './payload/collections/ActivityLog'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default buildConfig({
  // Le secret signe les jetons de session. Obligatoire en production
  // (fourni par l'environnement) ; valeur de repli non sécurisée pour dev/test.
  secret: process.env.PAYLOAD_SECRET || 'dev-only-insecure-secret-change-me',
  admin: {
    user: Users.slug,
    meta: { titleSuffix: ' · CIAPOL' },
    // Dates à la française : « 29 novembre 2026 à 13:11 ».
    dateFormat: "d MMMM yyyy 'à' HH:mm",
  },
  // Interface en français par défaut (imposé par src/proxy.ts) ;
  // chaque personne peut passer en anglais depuis sa page « Compte ».
  i18n: {
    supportedLanguages: { fr, en },
    fallbackLanguage: 'fr',
    // Formulations plus naturelles que la traduction générique de Payload.
    translations: {
      fr: { general: { createNew: 'Créer', createNewLabel: 'Créer : {{label}}' } },
    },
  },
  collections: [Users, Media, Articles, Pages, Services, Projects, ActivityLog],
  editor: lexicalEditor(),
  db: selectDatabase(),
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
