import path from 'path'
import { fileURLToPath } from 'url'
import { buildConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import sharp from 'sharp'

import { selectDatabase } from './payload/db'
import { Users } from './payload/collections/Users'
import { Articles } from './payload/collections/Articles'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default buildConfig({
  // Le secret signe les jetons de session. Obligatoire en production
  // (fourni par l'environnement) ; valeur de repli non sécurisée pour dev/test.
  secret: process.env.PAYLOAD_SECRET || 'dev-only-insecure-secret-change-me',
  admin: {
    user: Users.slug,
  },
  collections: [Users, Articles],
  editor: lexicalEditor(),
  db: selectDatabase(),
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
