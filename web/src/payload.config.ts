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
import { Submissions } from './payload/collections/Submissions'

const dirname = path.dirname(fileURLToPath(import.meta.url))

// Ordre = ordre des groupes du tableau de bord : le contenu d'abord.
// - L'écran développeur « API » (/admin/.../api/) est désactivé sur toutes les
//   rubriques : il exposait les données brutes et les champs techniques masqués.
// - Chaque liste reçoit le bandeau d'explication commun CollectionIntro.
const collections = [Articles, Pages, Services, Projects, Submissions, Media, Users, ActivityLog].map(
  (collection) => ({
    ...collection,
    admin: {
      ...collection.admin,
      hideAPIURL: true,
      components: {
        ...collection.admin?.components,
        beforeListTable: collection.admin?.components?.beforeListTable ?? [
          '/payload/components/CollectionIntro#CollectionIntro',
        ],
      },
    },
  }),
)

export default buildConfig({
  // Le secret signe les jetons de session. Obligatoire en production
  // (fourni par l'environnement) ; valeur de repli non sécurisée pour dev/test.
  secret: process.env.PAYLOAD_SECRET || 'dev-only-insecure-secret-change-me',
  admin: {
    user: Users.slug,
    meta: { titleSuffix: ' · CIAPOL' },
    // Dates à la française : « 29 novembre 2026 à 13:11 ».
    dateFormat: "d MMMM yyyy 'à' HH:mm",
    // Thème clair aux couleurs du site (src/app/(payload)/custom.css).
    theme: 'light',
    // Les chemins de composants ('/payload/components/…') partent de src/.
    importMap: { baseDir: dirname },
    components: {
      graphics: {
        Logo: '/payload/components/Brand#Logo',
        Icon: '/payload/components/Brand#Icon',
      },
      // Indicateur de chargement dans le bouton cliqué.
      providers: [
        '/payload/components/BusyButtons#BusyButtons',
        '/payload/components/PasswordToggle#PasswordToggle',
        '/payload/components/AdminAlerts#AdminAlerts',
      ],
      // Accueil : action principale, chiffres réels, dernières modifications.
      beforeDashboard: ['/payload/components/Welcome#Welcome'],
      beforeLogin: ['/payload/components/Brand#LoginIntro', '/payload/components/PasswordToggle#PasswordToggle'],
      // Menu latéral : identité, tableau de bord, action principale, lien vers le site.
      beforeNavLinks: ['/payload/components/NavExtras#NavTop'],
      afterNavLinks: ['/payload/components/NavExtras#NavBottom'],
    },
  },
  // Interface en français par défaut (imposé par src/proxy.ts) ;
  // chaque personne peut passer en anglais depuis sa page « Compte ».
  i18n: {
    supportedLanguages: { fr, en },
    fallbackLanguage: 'fr',
    // Formulations plus naturelles que la traduction générique de Payload.
    translations: {
      fr: {
        general: {
          createNew: 'Créer',
          createNewLabel: 'Créer : {{label}}',
          aboutToDelete: 'Supprimer « <1>{{title}}</1> » ({{label}}) ? Cette action est définitive.',
          aboutToPermanentlyDelete: 'Supprimer définitivement « <1>{{title}}</1> » ({{label}}) ?',
          creatingNewLabel: 'Nouveau : {{label}}',
          untitled: 'Sans titre',
          chooseFromExisting: 'Choisir dans la médiathèque',
        },
        upload: {
          selectFile: 'Choisir un fichier',
          dragAndDrop: 'glissez-le ici',
        },
      },
    },
  },
  collections,
  editor: lexicalEditor(),
  db: selectDatabase(),
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
