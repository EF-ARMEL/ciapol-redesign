import type { CollectionConfig, Field } from 'payload'
import type { Resource } from '../access/permissions'
import { makeContentCollection } from './makeContentCollection'
import { keepSectionList } from './Pages'
import { revalidateAfterChange, revalidateAfterDelete } from '../hooks/revalidateSite'

/* Le texte d'une fiche est découpé en sections nommées, comme une page : les
   gabarits du site lisent chaque section par son nom (src/components/detail/parse.ts).
   Le nom d'une section ne change pas, le site s'y accroche. */
const sectionsField: Field = {
  name: 'sections',
  type: 'array',
  label: 'Sections de la fiche',
  labels: { singular: 'Section', plural: 'Sections' },
  admin: {
    isSortable: false,
    initCollapsed: true,
    description:
      'Chaque section correspond à un bloc de la page publique. Modifiez son texte ; ne renommez pas et ne supprimez pas une section, le site en a besoin.',
    components: { RowLabel: '/payload/components/SectionRowLabel#SectionRowLabel' },
  },
  fields: [
    { name: 'name', type: 'text', label: 'Section', required: true, admin: { readOnly: true } },
    { name: 'marker', type: 'text', admin: { hidden: true } },
    {
      name: 'markdown',
      type: 'textarea',
      label: 'Texte',
      admin: {
        rows: 14,
        description:
          'Mise en forme : # Titre, **gras**, *italique*, - liste, [texte du lien](adresse). Pour une image, placez le curseur puis « Insérer une image ». Les lignes <!-- … --> sont des réglages : laissez-les.',
        components: { Field: '/payload/components/SectionMarkdownField#SectionMarkdownField' },
      },
    },
  ],
}

/**
 * Fiche d'un service ou d'un projet. Le site la lit avec les gabarits d'une page
 * (UnitDetail), section par section : c'est elle, et non plus la page du même nom,
 * qui fait foi pour /services/{slug}/ et /projets/{slug}/.
 */
export function makeFicheCollection(opts: {
  slug: string
  resource: Resource
  labels: { singular: string; plural: string }
  extraFields?: Field[]
}): CollectionConfig {
  const base = makeContentCollection({
    ...opts,
    extraFields: [...(opts.extraFields ?? []), sectionsField],
  })

  return {
    ...base,
    fields: base.fields.map((field): Field => {
      if (field.type !== 'text' || field.name !== 'slug') return field
      return {
        ...field,
        admin: {
          ...field.admin,
          // Le site retrouve la fiche par son identifiant d'URL : il ne change pas ici.
          readOnly: true,
          description: 'Fixé par le site : le site retrouve la fiche grâce à lui.',
        },
      }
    }),
    hooks: {
      ...base.hooks,
      beforeChange: [...(base.hooks?.beforeChange ?? []), keepSectionList],
      // Une fiche modifiée régénère sa page publique, comme une page.
      afterChange: [...(base.hooks?.afterChange ?? []), revalidateAfterChange],
      afterDelete: [...(base.hooks?.afterDelete ?? []), revalidateAfterDelete],
    },
  }
}
