import { HomeCustomBlock, HomePageSettings, HomeSectionId } from '../types';
import { DEFAULT_MAIL_CLUB_SETTINGS } from './defaultMailClubSettings';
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
  clubFormulas: DEFAULT_MAIL_CLUB_SETTINGS.formulas.map((f) => ({
    ...f,
    contents: [...f.contents],
  })),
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
  showSnowfall: true,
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
  adventDoorSequence: 'sequential',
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
  updatedAt: 0,
};
