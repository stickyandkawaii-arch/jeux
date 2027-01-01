import { PostInteraction, PostOfficeSettings } from '../types';

export const DEFAULT_POST_OFFICE_SETTINGS: PostOfficeSettings = {
  eyebrow: 'Mail Club · Sticky & Kawaii',
  heroTitle: 'Le Bureau de Poste Virtuel du Mail Club',
  heroSubtitle:
    'Prolonge l’expérience de ton courrier papier : ouvre les coffres à code du mois, décachette tes plis secrets et accède aux résultats réservés aux abonnés.',
  heroImageUrl: '',
};

export const DEFAULT_POST_INTERACTIONS: PostInteraction[] = [
  {
    id: 'post-janvier-coffre',
    shortCode: 'JANVIER',
    title: 'Le Coffre de Janvier 2027',
    monthLabel: 'Janvier 2027',
    description:
      'Saisis le code secret à 4 chiffres décrypté dans ton courrier de Janvier 2027 pour déverrouiller le coffre et vérifier ton résultat.',
    interactionType: 'vault_code',
    accessType: 'subscribers',
    accessTier: 'resident',
    isDraft: false,
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
    config: {
      codeLength: 4,
      secretCode: '2026',
      maxAttempts: 0,
      wrongCodeMessage: 'Ce code ne correspond pas au coffre de Janvier 2027. Vérifie ton décryptage et réessaie.',
      soundEnabled: true,
    },
    resultPage: {
      headline: 'Le coffre de Janvier 2027 est ouvert !',
      subtitle: 'Courrier du Mail Club · Édition de Janvier 2027',
      body: "Félicitations ! Tu as trouvé la bonne combinaison du coffre postal.\n\nVoici ton contenu exclusif réservé aux lecteurs attentifs du Mail Club.",
      stampTitle: 'Bureau de Poste Sticky & Kawaii · Janvier 2027',
    },
    stats: {
      visitsCount: 0,
      unlocksCount: 0,
    },
  },
  {
    id: 'post-fevrier-enveloppe',
    shortCode: 'FEVRIER',
    title: 'La Lettre Cachetée de Février',
    monthLabel: 'Février',
    description:
      'Brise le sceau de cire pour ouvrir l’enveloppe confidentielle déposée au guichet de Février.',
    interactionType: 'envelope_reveal',
    accessType: 'subscribers',
    isDraft: true,
    createdAt: 1769904000000,
    updatedAt: 1769904000000,
    config: {
      sealColor: 'crimson',
      envelopePrompt: 'Clique sur le cachet de cire rouge pour décacheter ta lettre du mois.',
      requireCodeForEnvelope: false,
      secretCode: '',
      soundEnabled: true,
    },
    resultPage: {
      headline: 'Ton pli confidentiel est décacheté',
      subtitle: 'Courrier du Mail Club · Édition de Février',
      body: "Bienvenue dans les coulisses du mois de Février ! Tu peux personnaliser ce message, ajouter une illustration ou un lien de téléchargement depuis ton espace créateur.",
      stampTitle: 'Cachet Officiel · Février',
    },
    stats: {
      visitsCount: 0,
      unlocksCount: 0,
    },
  },
  {
    id: 'post-valbrume-moulin-2027-02',
    shortCode: 'MOULIN2027',
    title: 'Les plans disparus du moulin',
    monthLabel: 'Février 2027',
    description:
      'Rapport d’enquête municipal commandité par Henri Delcourt, maire de Valbrume. Transmets tes conclusions à la mairie d’après les pièces du dossier.',
    interactionType: 'municipal_report',
    accessType: 'subscribers',
    accessTier: 'resident',
    isDraft: false,
    openButtonLabel: 'Rédiger mon rapport municipal',
    createdAt: 1801440000000, // 1er février 2027
    updatedAt: 1801443600000, // Bump so cached drafts upgrade cleanly
    config: {
      soundEnabled: true,
      reportSponsor: 'Henri Delcourt, maire de Valbrume',
      reportReference: 'MAIRIE DE VALBRUME · ARCHIVES · 02/2027',
      reportIntro:
        'Vous avez terminé l’examen des pièces du dossier ? Transmettez vos conclusions à la mairie. Prenez soin de vérifier chaque information et de vous appuyer sur les documents qui vous ont été confiés.',
      reportSubmitLabel: 'Transmettre mon rapport à la mairie',
      reportQuestions: [
        {
          id: 'q1',
          number: 1,
          section: 'Circonstances de la fermeture',
          prompt: 'Date de suspension de l’activité du moulin',
          kind: 'date_parts',
        },
        {
          id: 'q2',
          number: 2,
          section: 'Circonstances de la fermeture',
          prompt:
            'Quels problèmes ont conduit à la fermeture, et pourquoi le moulin n’a-t-il jamais rouvert ?',
          kind: 'textarea',
          placeholder: 'Rédigez votre synthèse à partir des pièces du dossier...',
        },
        {
          id: 'q3',
          number: 3,
          section: 'Recherche des plans',
          prompt: 'Date de la dernière livraison effective à la boulangerie',
          kind: 'date_parts',
        },
        {
          id: 'q4',
          number: 4,
          section: 'Recherche des plans',
          prompt: 'Date de dépôt des plans à la mairie',
          kind: 'date_parts',
        },
        {
          id: 'q5',
          number: 5,
          section: 'Recherche des plans',
          prompt: 'Numéros des deux caisses transportées avec les plans',
          kind: 'dual_number',
        },
        {
          id: 'q6',
          number: 6,
          section: 'Recherche des plans',
          prompt: 'Nom du voiturier',
          kind: 'text',
          placeholder: 'Nom du voiturier',
        },
        {
          id: 'q7',
          number: 7,
          section: 'Recherche des plans',
          prompt: 'Quel est le numéro de dépôt du tube en bois contenant les plans du moulin ?',
          kind: 'text',
          placeholder: 'Numéro de dépôt',
        },
        {
          id: 'q8',
          number: 8,
          section: 'Conclusion',
          prompt: 'Quelle est la cote actuelle des plans ?',
          kind: 'text',
          placeholder: 'Cote d’archives',
        },
        {
          id: 'q9',
          number: 9,
          section: 'Conclusion',
          prompt: 'À quelle date le dernier reclassement effectif a-t-il eu lieu ?',
          kind: 'date_parts',
        },
      ],
    },
    resultPage: {
      headline: 'Mission accomplie — Les plans du moulin ont été retrouvés',
      subtitle: 'MAIRIE DE VALBRUME',
      body: 'Madame, Monsieur,\n\nGrâce à votre rapport, les archives municipales ont pu retrouver les plans du mécanisme de l’ancien moulin de Valbrume. Ces documents nous permettront de mieux comprendre son fonctionnement et d’étudier les possibilités de préserver ce précieux patrimoine.\n\nEn remerciement de votre aide, j’ai demandé aux archives municipales de vous transmettre une reproduction du document retrouvé. Vous pourrez désormais la conserver dans votre collection personnelle.\n\nJe vous remercie pour votre contribution à la mémoire de notre village.',
      stampTitle: 'Archives municipales · Mairie de Valbrume',
      bodyFontStyle: 'standard',
      signatureName: 'Henri Delcourt',
      signatureTitle: 'Maire de Valbrume',
    },
    stats: {
      visitsCount: 0,
      unlocksCount: 0,
    },
  },
];
