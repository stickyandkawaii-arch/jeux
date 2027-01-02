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
      id: 'formule-voyageur',
      badge: '01 · De passage à Valbrume',
      name: 'Voyageur',
      priceLabel: '12 € / mois',
      priceCents: 1200,
      oneMonthPriceCents: 1200,
      threeMonthsPriceCents: 3600,
      billingNote: 'Frais d’envoi inclus · Sans engagement',
      description:
        'Fais une halte à Valbrume et découvre chaque mois les nouvelles créations papier et les premiers bonus du courrier.',
      imageUrl: formulaLettreImg,
      contents: [
        '3 autocollants illustrés',
        '1 petite planche d’autocollants',
        '1 planche d’autocollants alphabet',
        '1 carte postale illustrée',
      ],
      ctaLabel: 'Devenir Voyageur',
      ctaUrl: '/mailclub',
      highlighted: false,
    },
    {
      id: 'formule-resident',
      badge: '02 · Habite à Valbrume',
      name: 'Résident',
      priceLabel: '16 € / mois',
      priceCents: 1600,
      oneMonthPriceCents: 1600,
      threeMonthsPriceCents: 4800,
      billingNote: 'Frais d’envoi inclus · Sans engagement',
      description:
        'Installe-toi à Valbrume ! En plus des créations de la formule Voyageur, je te réserve des exclusivités et une mission mensuelle.',
      imageUrl: formulaClubImg,
      contents: [
        'Tout le contenu de la formule Voyageur',
        '1 carte à colorier exclusive',
        '2 papiers de motifs',
        'Le journal le Valbrume Post',
        '1 carte de membre le 1er mois + son autocollant mensuel',
        'Des bonus numériques : fonds d’écran, jeux en ligne...',
      ],
      ctaLabel: 'Devenir Résident',
      ctaUrl: '/mailclub',
      highlighted: true,
    },
  ],
  spacesTitle: 'L’expérience continue en ligne !',
  spacesSubtitle:
    'Ton abonnement papier s’accompagne de trois espaces dédiés : le Bureau de Poste de Valbrume, le Salon des Jeux et ton Espace Privé Mail Club.',
};
