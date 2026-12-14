import { HomeCustomBlock, HomePageSettings, HomeSectionId } from '../types';
import {
  DEFAULT_MAIL_CLUB_IMAGES,
  DEFAULT_MAIL_CLUB_SETTINGS,
} from './defaultMailClubSettings';
import heroAtelierImg from '../assets/images/home_atelier_hero_1796659008338.jpg';
import stampsImg from '../assets/images/product_vintage_stamps_1796659008104.jpg';
import discoveryPouchImg from '../assets/images/product_discovery_pouch_1796659009225.jpg';
import afterChristmasImg from '../assets/images/product_after_christmas_calendar_1796659009160.jpg';

import atelierLetterImg from '../assets/images/atelier_contact_letter_1796814329092.jpg';

export const DEFAULT_HOME_SECTION_ORDER: HomeSectionId[] = [
  'vitrine',
  'advent',
  'novelties',
  'club_formulas',
  'hero',
  'pillars',
  'community_wall',
  'universes',
];

export const DEFAULT_COMMUNITY_WALL_BLOCK: HomeCustomBlock = {
  id: 'community_wall',
  type: 'community_wall',
  adminLabel: 'Vos petits mots, photos & vidéos',
  communityWallEyebrow: 'Arrivé dans vos boîtes aux lettres',
  communityWallTitle: 'Vos petits mots, photos & déballages',
  communityWallSubtitle:
    'Tes retours, photos d’ouverture et vidéos d’unboxing illuminent l’atelier chaque semaine.',
  communityWallAutoScroll: true,
  communityWallSpeed: 'normal',
  communityWallItems: [
    {
      id: 'cw-1',
      type: 'text',
      author: 'Camille L.',
      subtitle: 'Planches de stickers & papeterie',
      quote:
        'Un vrai petit bonheur à l’ouverture ! Le papier de soie, les couleurs des stickers et la petite carte glissée dans l’enveloppe font toute la différence.',
      rating: 5,
      tapeColor: 'crimson',
    },
    {
      id: 'cw-2',
      type: 'image',
      author: 'Léa M.',
      subtitle: 'Pochette Découverte',
      caption: 'Mon petit coin carnet prêt pour le mois',
      mediaUrl: discoveryPouchImg,
      tapeColor: 'pine',
    },
    {
      id: 'cw-3',
      type: 'text',
      author: 'Solène R.',
      subtitle: 'Le Courrier du Mois',
      quote:
        'Ça vient de refaire ma journée. Les illustrations sont encore plus belles en vrai et la qualité d’impression est impeccable.',
      rating: 5,
      tapeColor: 'gold',
    },
    {
      id: 'cw-4',
      type: 'video',
      author: 'Chloé B.',
      subtitle: 'Unboxing · Courrier d’atelier',
      caption: 'Ouverture de mon enveloppe illustrée',
      mediaUrl: '',
      posterUrl: atelierLetterImg,
      quote:
        'Ajoute ici le lien d’une vidéo d’ouverture (.mp4, YouTube, Shorts ou Vimeo) depuis l’éditeur de la page d’accueil.',
      tapeColor: 'crimson',
    },
    {
      id: 'cw-5',
      type: 'image',
      author: 'Manon D.',
      subtitle: 'Timbres & Cachets d’Atelier',
      caption: 'Parfaits pour décorer mon journal',
      mediaUrl: stampsImg,
      tapeColor: 'rose',
    },
    {
      id: 'cw-6',
      type: 'text',
      author: 'Inès P.',
      subtitle: 'Calendrier d’Après Noël',
      quote:
        'Tout est tellement bien pensé et soigné ! On sent tout le cœur mis derrière chaque dessin et chaque enveloppe.',
      rating: 5,
      tapeColor: 'pine',
    },
  ],
};

export const DEFAULT_CLUB_FORMULAS_BLOCK: HomeCustomBlock = {
  id: 'club_formulas',
  type: 'club_formulas',
  adminLabel: 'Les deux formules du club du mois',
  clubFormulasEyebrow: 'Le Club du mois · Abonnement papier',
  clubFormulasTitle: 'Les deux formules du club du mois',
  clubFormulasSubtitle:
    'Choisis l’enveloppe illustrée qui te ressemble pour recevoir chaque mois mes créations papier dans ta boîte aux lettres.',
  clubFormulasCtaLabel: 'Découvrir tout le Mail Club',
  clubFormulas: [
    {
      id: 'courrier-du-mois',
      colorTheme: 'crimson',
      giftTagLabel: 'À offrir ou à s’offrir',
      badge: '01 · LE RENDEZ-VOUS COCOONING',
      name: 'Le Courrier du Mois',
      description:
        'Une lettre illustrée tout en douceur, des stickers, une activité et les petits bonus de Noup.',
      imageUrl: DEFAULT_MAIL_CLUB_IMAGES.formula1,
      subscriptionBadge: 'ABONNEMENT',
      priceLabel: '11,90 € / mois',
      billingNote: 'Un nouveau courrier chaque mois',
      ctaLabel: "Je m'abonne",
      ctaUrl: 'https://www.patreon.com/c/Stickyandkawaii62',
      oneShotBadge: 'SANS ABONNEMENT',
      oneShotOptions: [
        { label: 'À l’unité', price: '11,90 €' },
        { label: 'Pack 3 mois', price: '32,90 €' },
      ],
      oneShotNote: '',
      oneShotCtaLabel: 'Je choisis',
      oneShotCtaUrl: '/boutique',
      contents: [...(DEFAULT_MAIL_CLUB_SETTINGS.formulas[0]?.contents || [])],
      highlighted: false,
      hideImage: false,
    },
    {
      id: 'enquete-du-mois',
      colorTheme: 'pine',
      giftTagLabel: 'À offrir ou à s’offrir',
      badge: '02 · LE RENDEZ-VOUS DES ENQUÊTEURS',
      name: 'L’Enquête du Mois',
      description:
        'Un mystère, des personnages, des documents à fouiller et une solution bien cachée.',
      imageUrl: DEFAULT_MAIL_CLUB_IMAGES.formula2,
      subscriptionBadge: 'ABONNEMENT',
      priceLabel: '15,90 € / mois',
      billingNote: 'Une nouvelle enquête chaque mois',
      ctaLabel: "Je m'abonne",
      ctaUrl: 'https://www.patreon.com/c/Stickyandkawaii62',
      oneShotBadge: 'SANS ABONNEMENT',
      oneShotOptions: [{ label: 'À l’unité', price: '15,90 €' }],
      oneShotNote: 'L’enquête de décembre seule',
      oneShotCtaLabel: 'Je l’achète',
      oneShotCtaUrl: '/boutique',
      contents: [...(DEFAULT_MAIL_CLUB_SETTINGS.formulas[1]?.contents || [])],
      highlighted: false,
      hideImage: false,
    },
  ],
};

export const DEFAULT_HOME_IMAGES = {
  hero: heroAtelierImg,
  product1: stampsImg,
  product2: discoveryPouchImg,
  product3: afterChristmasImg,
  product4: '',
};

export const DEFAULT_HOME_SETTINGS: HomePageSettings = {
  seasonalTheme: 'christmas_winter',
  showSnowfall: false,
  sectionsOrder: DEFAULT_HOME_SECTION_ORDER,
  hiddenSections: ['vitrine'],
  heroEyebrow: '',
  heroTitle: 'Des créations papier douces et joyeuses, dessinées à l’atelier pour illuminer ton quotidien.',
  heroSubtitle:
    'Planches de stickers originales, pochettes surprises, papeterie de collection et courriers postaux mensuels : chaque création est imaginée, imprimée et préparée avec amour.',
  heroPrimaryCtaLabel: 'Découvrir toute la boutique',
  heroPrimaryCtaUrl: '/boutique',
  heroSecondaryCtaLabel: 'Rejoindre Le Mail Club',
  heroSecondaryCtaAction: 'mailclub',
  heroSecondaryCtaUrl: '/boutique',
  heroImageUrl: heroAtelierImg,
  hideHeroImage: false,
  heroImagePosition: 'right',
  vitrineEyebrow: 'La vitrine de la boutique',
  vitrineTitle: 'Nos coups de cœur du moment',
  vitrineSubtitle:
    'Clique sur une création pour ouvrir directement sa fiche produit et commander.',
  showGarland: true,
  enablePriceTagSwing: true,
  products: [
    {
      id: 'prod-timbres-vintage',
      name: 'Timbres vintage',
      subtitle: 'Le petit plus à glisser avec',
      priceLabel: '6,00 €',
      imageUrl: stampsImg,
      productUrl: '/boutique',
      tagColor: 'emerald',
      elevated: false,
    },
    {
      id: 'prod-pochette-decouverte',
      name: 'La pochette Découverte',
      subtitle: 'Le Courrier et l’Enquête du mois',
      priceLabel: '29,90 €',
      imageUrl: discoveryPouchImg,
      productUrl: '/boutique',
      tagColor: 'rose',
      elevated: false,
    },
    {
      id: 'prod-calendrier-apres',
      name: 'Le calendrier d’après Noël',
      subtitle: '7 surprises à ouvrir après le réveillon',
      priceLabel: '24,90 €',
      imageUrl: afterChristmasImg,
      productUrl: '/boutique',
      tagColor: 'teal',
      elevated: true,
    },
    {
      id: 'prod-carte-cadeau',
      name: 'La carte-cadeau',
      subtitle: 'Envoyée par e-mail, même le 24',
      priceLabel: 'Dès 10 €',
      imageUrl: '',
      productUrl: '/boutique',
      tagColor: 'amber',
      elevated: false,
    },
  ],
  shopAllLabel: 'Voir toute la boutique Sticky & Kawaii',
  shopAllUrl: '/boutique',
  noveltiesEyebrow: 'Fraîchement sorti de l’atelier',
  noveltiesTitle: 'Les Nouveautés de la boutique',
  noveltiesSubtitle:
    'Découvre mes dernières planches de stickers, papeterie illustrée et pochettes surprises tout juste arrivées en boutique.',
  noveltiesColumns: 4,
  noveltiesMaxItems: 4,
  noveltiesCtaLabel: 'Voir toutes les nouveautés',
  noveltiesCtaUrl: '/boutique/collections-actuelles',
  noveltiesProducts: [
    {
      id: 'nov-1',
      name: 'Planche Timbres & Cachets d’Atelier',
      description:
        'Une planche illustrée aux détails dorés pour décorer tes lettres, carnets et colis avec charme.',
      priceLabel: '5,50 €',
      imageUrl: stampsImg,
      productUrl: '/boutique/collections-actuelles',
      ctaLabel: 'Voir la fiche produit',
      tagColor: 'emerald',
      hideImage: false,
    },
    {
      id: 'nov-2',
      name: 'Coffret Papeterie Douceur',
      description:
        'Un assortiment inédit de cartes postales illustrées et stickers assortis prêt à poster ou offrir.',
      priceLabel: '16,90 €',
      imageUrl: heroAtelierImg,
      productUrl: '/boutique/collections-actuelles',
      ctaLabel: 'Voir la fiche produit',
      tagColor: 'rose',
      hideImage: false,
    },
    {
      id: 'nov-3',
      name: 'Pochette Mystère de Saison',
      description:
        'Un condensé de petites créations exclusives choisies avec soin pour prolonger la magie à la maison.',
      priceLabel: '24,90 €',
      imageUrl: discoveryPouchImg,
      productUrl: '/boutique/collections-actuelles',
      ctaLabel: 'Voir la fiche produit',
      tagColor: 'amber',
      hideImage: false,
    },
    {
      id: 'nov-4',
      name: 'Le Calendrier d’Après Noël',
      description:
        'Prolonge les fêtes avec sept enveloppes illustrées remplies de papeterie surprise à ouvrir chaque jour.',
      priceLabel: '24,90 €',
      imageUrl: afterChristmasImg,
      productUrl: '/boutique/collections-actuelles',
      ctaLabel: 'Voir la fiche produit',
      tagColor: 'teal',
      hideImage: false,
    },
  ],
  customBlocks: [DEFAULT_CLUB_FORMULAS_BLOCK, DEFAULT_COMMUNITY_WALL_BLOCK],
  adventBlockBadge: 'CALENDRIER DE L’AVENT',
  adventBlockTitle: 'C’est le calendrier de l’Avent ! Ouvre la boule du jour sur le sapin pour découvrir ta surprise.',
  adventBlockCtaLabel: '',
  adventDoorSequence: 'scrambled',
  pillarsTitle: 'Pourquoi commander chez Sticky & Kawaii ?',
  pillars: [
    {
      title: '01. Illustrations 100 % originales',
      description:
        'Chaque sticker, carte postale et enveloppe est dessiné et mis en page à la main dans l’atelier, en séries soignées.',
    },
    {
      title: '02. Préparé comme un vrai cadeau',
      description:
        'Tes commandes sont emballées avec du papier de soie, des petites attentions et beaucoup de soin pour un vrai plaisir à l’ouverture.',
    },
    {
      title: '03. Envois rapides & suivis',
      description:
        'Expédition soignée depuis la France vers ta boîte aux lettres, plus des bonus interactifs en ligne à débloquer.',
    },
  ],
  spacesTitle: 'Prolonge la magie en ligne',
  spacesSubtitle:
    'En plus de mes créations papier, découvre le courrier mensuel du Mail Club, le Bureau de Poste Virtuel et le Salon des Jeux.',
  universeCards: [
    {
      id: 'mailclub',
      title: 'Le Mail Club Mensuel',
      description:
        'Reçois chaque mois une enveloppe illustrée remplie de stickers, cartes et surprises exclusives directement dans ta boîte aux lettres.',
      ctaLabel: 'Découvrir le Mail Club',
      action: 'mailclub',
      themeColor: 'crimson',
      popupEyebrow: 'Courrier créatif · Abonnement mensuel',
    },
    {
      id: 'poste',
      title: 'Bureau de Poste Virtuel',
      description:
        'Décachette les coffres secrets grâce aux codes de tes courriers et télécharge tes bonus numériques du mois.',
      ctaLabel: 'Ouvrir le Bureau de Poste',
      action: 'poste',
      themeColor: 'pine',
      popupEyebrow: 'Coffres secrets · Bonus abonnés',
    },
    {
      id: 'games',
      title: 'Salon des Jeux en ligne',
      description:
        'Amuse-toi avec nos puzzles, mots croisés, roues à cadeaux et mini-jeux illustrés créés à l’atelier.',
      ctaLabel: 'Entrer au Salon des Jeux',
      action: 'games',
      themeColor: 'violet',
      popupEyebrow: 'Puzzles & roues · Mini-jeux d’atelier',
    },
  ],
  updatedAt: 0,
};
