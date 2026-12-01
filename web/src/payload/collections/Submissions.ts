import type { CollectionConfig } from 'payload'

/**
 * Messages reçus depuis le site public : signalements de pollution et
 * messages du formulaire de contact.
 *
 * Rien n'est saisi à la main dans cette rubrique : les fiches sont créées par
 * les routes serveur (`/api/formulaires/…`), qui valident et filtrent les
 * envois. L'équipe les consulte et suit leur traitement ici.
 *
 * Deux champs purement techniques restent en base mais sont masqués à l'écran :
 * l'empreinte réseau (compteur anti-robot, jamais l'adresse en clair) et la page
 * d'origine de l'envoi. Ils n'ont aucune utilité pour le traitement.
 *
 * Droits : toute personne connectée peut lire et faire avancer le suivi
 * (statut) ; seule une personne super-admin peut supprimer une fiche.
 */
export const Submissions: CollectionConfig = {
  slug: 'submissions',
  labels: { singular: 'Message reçu', plural: 'Messages reçus' },
  admin: {
    useAsTitle: 'reference',
    defaultColumns: ['reference', 'kind', 'status', 'name', 'place', 'createdAt'],
    group: 'Terrain',
    description:
      'Signalements de pollution et messages du formulaire de contact, reçus depuis le site public. Ils ne sont jamais créés ici : le site les enregistre puis prévient les services par courriel.',
    listSearchableFields: ['reference', 'name', 'email', 'commune', 'place', 'description', 'message'],
    components: {
      beforeListTable: ['/payload/components/SubmissionsIntro#SubmissionsIntro'],
    },
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    // Création réservée au serveur (overrideAccess) : jamais depuis l'interface.
    create: () => false,
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean((req.user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin),
  },
  fields: [
    {
      name: 'reference',
      type: 'text',
      label: 'Référence',
      required: true,
      unique: true,
      index: true,
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'Numéro donné à la personne qui a écrit.',
        components: { Cell: '/payload/components/SubmissionCells#ReferenceCell' },
      },
    },
    {
      name: 'kind',
      type: 'select',
      label: 'Type de message',
      required: true,
      index: true,
      options: [
        { label: 'Signalement', value: 'signalement' },
        { label: 'Contact', value: 'contact' },
      ],
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'Signalement = pollution constatée sur le terrain. Contact = question ou demande.',
        components: { Cell: '/payload/components/SubmissionCells#KindCell' },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Où en est le traitement ?',
      required: true,
      index: true,
      defaultValue: 'nouveau',
      options: [
        { label: 'Nouveau', value: 'nouveau' },
        { label: 'En cours', value: 'en-cours' },
        { label: 'Traité', value: 'traite' },
        { label: 'Écarté', value: 'ecarte' },
      ],
      admin: {
        position: 'sidebar',
        description: 'À faire évoluer au fil du dossier : c’est le seul champ que vous modifiez ici.',
        components: { Cell: '/payload/components/SubmissionCells#StatusCell' },
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'place',
          type: 'text',
          label: 'Lieu précis',
          admin: {
            readOnly: true,
            condition: (data) => data?.kind === 'signalement',
            width: '60%',
            components: { Cell: '/payload/components/SubmissionCells#PlaceCell' },
          },
        },
        {
          name: 'commune',
          type: 'text',
          label: 'Commune / ville',
          admin: { readOnly: true, condition: (data) => data?.kind === 'signalement', width: '40%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'pollution',
          type: 'select',
          label: 'Pollution constatée',
          options: [
            { label: 'Hydrocarbures / produits chimiques', value: 'hydrocarbures' },
            { label: 'Rejet industriel', value: 'rejet-industriel' },
            { label: 'Nuisances olfactives / air', value: 'nuisance-olfactive' },
            { label: 'Mortalité de poissons', value: 'mortalite-poissons' },
            { label: 'Dépôt sauvage de déchets', value: 'depot-sauvage' },
            { label: 'Végétaux aquatiques envahissants', value: 'vegetaux' },
          ],
          admin: {
            readOnly: true,
            condition: (data) => data?.kind === 'signalement',
            width: '50%',
            components: { Cell: '/payload/components/SubmissionCells#PollutionCell' },
          },
        },
        {
          name: 'observedAt',
          type: 'date',
          label: 'Constaté le',
          admin: {
            readOnly: true,
            condition: (data) => data?.kind === 'signalement',
            width: '50%',
            date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd/MM/yyyy à HH:mm' },
            description: 'Date et heure indiquées par la personne qui a signalé.',
          },
        },
      ],
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description du constat',
      admin: { readOnly: true, condition: (data) => data?.kind === 'signalement' },
    },
    {
      name: 'subject',
      type: 'text',
      label: 'Objet',
      admin: { readOnly: true, condition: (data) => data?.kind === 'contact' },
    },
    {
      name: 'message',
      type: 'textarea',
      label: 'Message',
      admin: { readOnly: true, condition: (data) => data?.kind === 'contact' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'name',
          type: 'text',
          label: 'Nom et prénoms',
          admin: { readOnly: true, width: '40%', description: 'Facultatif pour un signalement.' },
        },
        {
          name: 'phone',
          type: 'text',
          label: 'Téléphone',
          admin: { readOnly: true, width: '30%' },
        },
        {
          name: 'email',
          type: 'text',
          label: 'Courriel',
          admin: { readOnly: true, width: '30%' },
        },
      ],
    },
    {
      name: 'consent',
      type: 'checkbox',
      label: 'La personne accepte la transmission de ces informations au CIAPOL',
      admin: { readOnly: true, condition: (data) => data?.kind === 'signalement' },
    },
    {
      name: 'notification',
      type: 'select',
      label: 'Alerte par courriel',
      index: true,
      options: [
        { label: 'Alerte envoyée aux services', value: 'envoyee' },
        { label: 'Envoi non configuré sur le serveur', value: 'non-configuree' },
        { label: "L'alerte n'a pas pu partir", value: 'echec' },
      ],
      admin: {
        readOnly: true,
        position: 'sidebar',
        description:
          'Le site prévient les services à chaque message. « Non configuré » signifie que le serveur n’a pas encore ses réglages d’envoi : le message reste ici, rien n’est perdu.',
      },
    },
    {
      name: 'notificationDetail',
      type: 'text',
      label: 'Détail technique de l’alerte',
      admin: { readOnly: true, hidden: true },
    },
    {
      // Compteur anti-robot : une empreinte salée, jamais l'adresse réseau.
      // Masqué : inutile pour le traitement, réservé à la maintenance.
      name: 'fingerprint',
      type: 'text',
      label: 'Empreinte réseau',
      admin: { readOnly: true, hidden: true },
    },
    {
      // Page d'où l'envoi est parti, pour la maintenance uniquement.
      name: 'origin',
      type: 'text',
      label: 'Page d’origine',
      admin: { readOnly: true, hidden: true },
    },
  ],
}
