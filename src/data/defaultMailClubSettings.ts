import { MailClubPageSettings, MailClubSectionId } from '../types';
import heroMailClubImg from '../assets/images/post_office_counter_1795943877340.jpg';
import formulaLettreImg from '../assets/images/musketeer_snail_1789732501420.jpg';
import formulaClubImg from '../assets/images/gazette_three_musketeers_badge_1789733760238.jpg';

export const DEFAULT_MAIL_CLUB_SECTION_ORDER: MailClubSectionId[] = [
  'hero',
  'what_is',
  'principle',
  'formulas',
  'spaces',
];

export const DEFAULT_MAIL_CLUB_IMAGES = {
  hero: heroMailClubImg,
  formula1: formulaLettreImg,
  formula2: formulaClubImg,
};

export const DEFAULT_MAIL_CLUB_SETTINGS: MailClubPageSettings = {
  sectionsOrder: DEFAULT_MAIL_CLUB_SECTION_ORDER,
  hiddenSections: [],
  heroEyebrow: 'Le Mail Club · Courrier mensuel illustré',
  heroTitle: 'Chaque mois, une enveloppe illustrée et ses surprises dans ta boîte aux lettres.',
  heroSubtitle:
    'Rejoins le courrier papier Sticky & Kawaii : papeterie exclusive dessinée à l’atelier, gazette mensuelle et accès privilégié aux expériences en ligne du Bureau de Poste et du Salon des Jeux.',
  heroImageUrl: heroMailClubImg,
  whatIsTitle: 'Qu’est-ce qu’un Mail Club ?',
  whatIsText:
    'Un Mail Club est un abonnement de courrier postal créatif. Plutôt que de tout recevoir uniquement sur écran, tu reçois chaque mois une véritable enveloppe affranchie contenant des créations papier inédites : planches de stickers, cartes illustrées, gazette imprimée et petits trésors exclusifs introuvables ailleurs.',
  whatIsHighlightsTitle: 'Ce que tu aimes dans le courrier du mois',
  whatIsHighlights: [
    'Un courrier réel expédié chaque mois directement chez toi',
    'Des illustrations inédites et séries limitées pensées autour d’un thème mensuel',
    'Un code secret glissé dans ton pli pour prolonger l’expérience en ligne',
    'Abonnement libre sans engagement, modifiable ou résiliable à tout moment',
  ],
  principleTitle: 'Comment fonctionne l’abonnement ?',
  principleSubtitle: 'Trois étapes simples entre l’atelier, ta boîte aux lettres et nos espaces interactifs.',
  principleSteps: [
    {
      title: '01. Choisis ta formule jusqu’au dernier jour du mois',
      description:
        'Tu sélectionnes l’une des deux formules avant la clôture mensuelle (le dernier jour du mois en cours) pour recevoir le courrier du mois suivant.',
    },
    {
      title: '02. Ton enveloppe est préparée et postée',
      description:
        'Chaque pli est imprimé, découpé, scellé avec soin à l’atelier et expédié par la poste dès les premiers jours du mois.',
    },
    {
      title: '03. Débloque les bonus numériques du mois',
      description:
        'À la réception de ta lettre, utilise ton code confidentiel au Bureau de Poste Virtuel et retrouve tous les jeux du club au Salon des Jeux.',
    },
  ],
  formulasTitle: 'Les deux formules du Mail Club',
  formulasSubtitle: 'Deux façons de recevoir l’univers Sticky & Kawaii chaque mois chez soi.',
  formulas: [
    {
      id: 'formule-lettre',
      badge: '01 · Essentielle',
      name: 'La Lettre & Stickers',
      priceLabel: '9 € / mois',
      billingNote: 'Frais d’envoi inclus · Sans engagement',
      description:
        'L’enveloppe illustrée du mois pour découvrir les créations papier et les premiers bonus du courrier.',
      imageUrl: formulaLettreImg,
      contents: [
        'La lettre illustrée mensuelle imprimée sur papier texturé',
        '1 planche de stickers kawaii exclusive du thème du mois',
        '1 carte postale collectionnable format A6',
        'L’accès au pli secret du mois au Bureau de Poste Virtuel',
      ],
      ctaLabel: 'Choisir cette formule',
      ctaUrl: 'https://www.patreon.com/c/Stickyandkawaii62',
      highlighted: false,
    },
    {
      id: 'formule-mousquetaires',
      badge: '02 · Complète',
      name: 'Le Mail Club Sticky',
      priceLabel: '16 € / mois',
      billingNote: 'Frais d’envoi inclus · Sans engagement',
      description:
        'L’expérience complète du Mail Club Sticky avec toute la papeterie collector et l’accès intégral aux jeux secrets.',
      imageUrl: formulaClubImg,
      contents: [
        'La Gazette imprimée complète et la lettre illustrée du mois',
        '2 planches de stickers + stickers die-cut vinyle collector',
        '1 tirage d’art, marque-page ou surprise papeterie inédite',
        'Code secret donnant accès à tous les jeux du Salon des Jeux & au Bureau de Poste',
      ],
      ctaLabel: 'Rejoindre le Mail Club Sticky',
      ctaUrl: 'https://www.patreon.com/c/Stickyandkawaii62',
      highlighted: true,
    },
  ],
  spacesTitle: 'L’expérience continue en ligne !',
  spacesSubtitle:
    'Ton abonnement papier s’accompagne de trois espaces dédiés : le Bureau de Poste de Valbrume, le Salon des Jeux et ton Espace Privé Mail Club.',
};
