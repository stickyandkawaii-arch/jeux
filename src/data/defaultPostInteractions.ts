import { PostInteraction, PostOfficeSettings } from '../types';

export const DEFAULT_POST_OFFICE_SETTINGS: PostOfficeSettings = {
  eyebrow: 'Mail Club · Sticky & Kawaii',
  heroTitle: 'Le Bureau de Poste Virtuel du Mail Club',
  heroSubtitle:
    'Prolongez l’expérience de votre courrier papier : ouvrez les coffres à code du mois, décachetez vos plis secrets et accédez aux résultats réservés aux abonnés.',
  heroImageUrl: '',
};

export const DEFAULT_POST_INTERACTIONS: PostInteraction[] = [
  {
    id: 'post-janvier-coffre',
    shortCode: 'JANVIER',
    title: 'Le Coffre de Janvier',
    monthLabel: 'Janvier',
    description:
      'Saisissez le code secret à 4 chiffres décrypté dans votre courrier de Janvier pour déverrouiller le coffre et vérifier votre résultat.',
    interactionType: 'vault_code',
    accessType: 'public',
    isDraft: false,
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
    config: {
      codeLength: 4,
      secretCode: '2026',
      maxAttempts: 0,
      wrongCodeMessage: 'Ce code ne correspond pas au coffre de Janvier. Vérifiez votre décryptage et réessayez.',
      soundEnabled: true,
    },
    resultPage: {
      headline: 'Le coffre de Janvier est ouvert !',
      subtitle: 'Courrier du Mail Club · Édition de Janvier',
      body: "Félicitations ! Vous avez trouvé la bonne combinaison du coffre postal.\n\nVoici votre contenu exclusif réservé aux lecteurs attentifs du Mail Club : gardez précieusement ce code souvenir pour la suite de vos aventures postales.",
      rewardLabel: 'Code privilège découvert',
      rewardCode: 'MAILCLUB-JAN26',
      ctaLabel: 'Visiter la boutique Sticky & Kawaii',
      ctaUrl: 'https://stickyandkawaii.eu',
      stampTitle: 'Bureau de Poste Sticky & Kawaii · Janvier',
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
      'Brisez le sceau de cire pour ouvrir l’enveloppe confidentielle déposée au guichet de Février.',
    interactionType: 'envelope_reveal',
    accessType: 'subscribers',
    isDraft: true,
    createdAt: 1769904000000,
    updatedAt: 1769904000000,
    config: {
      sealColor: 'crimson',
      envelopePrompt: 'Cliquez sur le cachet de cire rouge pour décacheter votre lettre du mois.',
      requireCodeForEnvelope: false,
      secretCode: '',
      soundEnabled: true,
    },
    resultPage: {
      headline: 'Votre pli confidentiel est décacheté',
      subtitle: 'Courrier du Mail Club · Édition de Février',
      body: "Bienvenue dans les coulisses du mois de Février ! Vous pouvez personnaliser ce message, ajouter une illustration ou un lien de téléchargement depuis votre espace créateur.",
      stampTitle: 'Cachet Officiel · Février',
    },
    stats: {
      visitsCount: 0,
      unlocksCount: 0,
    },
  },
];
