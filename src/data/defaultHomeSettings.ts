import { HomeCustomBlock, HomePageSettings, HomeSectionId } from '../types';
import {
  DEFAULT_MAIL_CLUB_IMAGES,
  DEFAULT_MAIL_CLUB_SETTINGS,
} from './defaultMailClubSettings';
import heroAtelierImg from '../assets/images/home_atelier_hero_1796659008338.jpg';
import stampsImg from '../assets/images/product_vintage_stamps_1796659008104.jpg';
import discoveryPouchImg from '../assets/images/product_discovery_pouch_1796659009225.jpg';
import afterChristmasImg from '../assets/images/product_after_christmas_calendar_1796659009160.jpg';

export const DEFAULT_HOME_SECTION_ORDER: HomeSectionId[] = [
  'vitrine',
  'advent',
  'novelties',
  'club_formulas',
  'hero',
  'pillars',
  'universes',
];

export const DEFAULT_CLUB_FORMULAS_BLOCK: HomeCustomBlock = {
  id: 'club_formulas',
  type: 'club_formulas',
  adminLabel: 'Les deux formules du club du mois',
  clubFormulasEyebrow: 'Le Club du mois · Abonnement papier',
  clubFormulasTitle: 'Les deux formules du club du mois',
  clubFormulasSubtitle:
    'Choisis l’enveloppe illustrée qui te ressemble pour recevoir chaque mois nos créations papier dans ta boîte aux lettres.',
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
      oneShotCtaUrl: 'https://stickyandkawaii.eu/produits',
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
      oneShotCtaUrl: 'https://stickyandkawaii.eu/produits',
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
  hiddenSections: [],
  heroEyebrow: '',
  heroTitle: 'Des créations papier douces et joyeuses, dessinées à l’atelier pour illuminer ton quotidien.',
  heroSubtitle:
    'Planches de stickers originales, pochettes surprises, papeterie de collection et courriers postaux mensuels : chaque création est imaginée, imprimée et préparée avec amour.',
  heroPrimaryCtaLabel: 'Découvrir toute la boutique',
  heroPrimaryCtaUrl: 'https://stickyandkawaii.eu/produits',
  heroSecondaryCtaLabel: 'Rejoindre Le Mail Club',
  heroSecondaryCtaAction: 'mailclub',
  heroSecondaryCtaUrl: 'https://stickyandkawaii.eu',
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
      productUrl: 'https://stickyandkawaii.eu/produits',
      tagColor: 'emerald',
      elevated: false,
    },
    {
      id: 'prod-pochette-decouverte',
      name: 'La pochette Découverte',
      subtitle: 'Le Courrier et l’Enquête du mois',
      priceLabel: '29,90 €',
      imageUrl: discoveryPouchImg,
      productUrl: 'https://stickyandkawaii.eu/produits',
      tagColor: 'rose',
      elevated: false,
    },
    {
      id: 'prod-calendrier-apres',
      name: 'Le calendrier d’après Noël',
      subtitle: '7 surprises à ouvrir après le réveillon',
      priceLabel: '24,90 €',
      imageUrl: afterChristmasImg,
      productUrl: 'https://stickyandkawaii.eu/produits',
      tagColor: 'teal',
      elevated: true,
    },
    {
      id: 'prod-carte-cadeau',
      name: 'La carte-cadeau',
      subtitle: 'Envoyée par e-mail, même le 24',
      priceLabel: 'Dès 10 €',
      imageUrl: '',
      productUrl: 'https://stickyandkawaii.eu/produits',
      tagColor: 'amber',
      elevated: false,
    },
  ],
  shopAllLabel: 'Voir toute la boutique Sticky & Kawaii',
  shopAllUrl: 'https://stickyandkawaii.eu/produits',
  noveltiesEyebrow: 'Fraîchement sorti de l’atelier',
  noveltiesTitle: 'Les Nouveautés de la boutique',
  noveltiesSubtitle:
    'Découvre nos dernières planches de stickers, papeterie illustrée et pochettes surprises tout juste arrivées en boutique.',
  noveltiesColumns: 4,
  noveltiesCtaLabel: 'Voir toutes les nouveautés',
  noveltiesCtaUrl: 'https://stickyandkawaii.eu/cat%C3%A9gorie/nouveautes',
  noveltiesProducts: [
    {
      id: 'nov-1',
      name: 'Planche Timbres & Cachets d’Atelier',
      description:
        'Une planche illustrée aux détails dorés pour décorer tes lettres, carnets et colis avec charme.',
      priceLabel: '5,50 €',
      imageUrl: stampsImg,
      productUrl: 'https://stickyandkawaii.eu/cat%C3%A9gorie/nouveautes',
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
      productUrl: 'https://stickyandkawaii.eu/cat%C3%A9gorie/nouveautes',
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
      productUrl: 'https://stickyandkawaii.eu/cat%C3%A9gorie/nouveautes',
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
      productUrl: 'https://stickyandkawaii.eu/cat%C3%A9gorie/nouveautes',
      ctaLabel: 'Voir la fiche produit',
      tagColor: 'teal',
      hideImage: false,
    },
  ],
  customBlocks: [DEFAULT_CLUB_FORMULAS_BLOCK],
  adventBlockBadge: 'LA DOUCEUR DU JOUR',
  adventBlockTitle: 'Ouvre la boule du jour pour découvrir ton petit rituel.',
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
    'En plus de nos créations papier, découvre le courrier mensuel du Mail Club, le Bureau de Poste Virtuel et le Salon des Jeux.',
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
