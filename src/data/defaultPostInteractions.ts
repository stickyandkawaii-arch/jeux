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
    title: 'Le Coffre de Janvier',
    monthLabel: 'Janvier',
    description:
      'Saisis le code secret à 4 chiffres décrypté dans ton courrier de Janvier pour déverrouiller le coffre et vérifier ton résultat.',
    interactionType: 'vault_code',
    accessType: 'public',
    isDraft: false,
    createdAt: 1767225600000,
    updatedAt: 1767225600000,
    config: {
      codeLength: 4,
      secretCode: '2026',
      maxAttempts: 0,
      wrongCodeMessage: 'Ce code ne correspond pas au coffre de Janvier. Vérifie ton décryptage et réessaie.',
      soundEnabled: true,
    },
    resultPage: {
      headline: 'Le coffre de Janvier est ouvert !',
      subtitle: 'Courrier du Mail Club · Édition de Janvier',
      body: "Félicitations ! Tu as trouvé la bonne combinaison du coffre postal.\n\nVoici ton contenu exclusif réservé aux lecteurs attentifs du Mail Club.",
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
];
