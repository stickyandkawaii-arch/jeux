import {
  HomeGiftFinderConfig,
  HomeGiftFinderProfile,
  HomeGiftFinderQuestion,
  ShopProduct,
  SiteThemeMode,
} from '../types';

export const DEFAULT_GIFT_FINDER_PROFILES_BY_THEME: Record<SiteThemeMode, HomeGiftFinderProfile[]> = {
  noel: [
    {
      id: 'creatif',
      name: 'L’Esprit Créatif',
      tagline: 'Fan de stickers, de carnets décorés et d’ateliers créatifs',
      recommendationPitch:
        'Un concentré de douceur illustrée pour embellir carnets, agendas et petits projets créatifs pendant les fêtes.',
      productId: '',
      fallbackAction: 'shop',
    },
    {
      id: 'cocooning',
      name: 'L’Âme Cocooning',
      tagline: 'Aime les moments doux, un chocolat chaud et la jolie papeterie',
      recommendationPitch:
        'La création parfaite pour accompagner ses pauses d’hiver bien au chaud sous un plaid.',
      productId: '',
      fallbackAction: 'shop',
    },
    {
      id: 'postal',
      name: 'L’Amoureux des Petits Mots',
      tagline: 'Adore envoyer des cartes, collectionner de jolies enveloppes et surprendre',
      recommendationPitch:
        'Un cadeau poétique qui prolonge la magie de Noël jusque dans la boîte aux lettres.',
      productId: '',
      fallbackAction: 'mailclub',
    },
    {
      id: 'surprise',
      name: 'Le Cadeau Sans Faute',
      tagline: 'Envie de faire plaisir à coup sûr ou de laisser choisir sa pépite',
      recommendationPitch:
        'L’attention idéale pour offrir tout l’univers Sticky & Kawaii avec la liberté de choisir ses coups de cœur.',
      productId: '',
      fallbackAction: 'giftcard',
    },
  ],
  hiver: [
    {
      id: 'creatif',
      name: 'L’Atelier Givré',
      tagline: 'Aime créer, coller et personnaliser ses carnets d’hiver',
      recommendationPitch:
        'Une création illustrée pensée pour illuminer ses pages et projets créatifs toute la saison.',
      productId: '',
      fallbackAction: 'shop',
    },
    {
      id: 'cocooning',
      name: 'Douceur Polaire',
      tagline: 'Chaleur, lecture, papeterie poétique et moments calmes',
      recommendationPitch:
        'Un petit trésor d’atelier pour rendre chaque journée d’hiver plus douce et inspirante.',
      productId: '',
      fallbackAction: 'shop',
    },
    {
      id: 'postal',
      name: 'Courrier d’Hiver',
      tagline: 'Aime recevoir et partager de jolies surprises illustrées',
      recommendationPitch:
        'Une attention pleine de charme à glisser dans une enveloppe ou à recevoir chaque mois.',
      productId: '',
      fallbackAction: 'mailclub',
    },
    {
      id: 'surprise',
      name: 'Liberté & Coup de Cœur',
      tagline: 'Laisser le plaisir de choisir parmi toutes les collections',
      recommendationPitch:
        'La solution simple et lumineuse pour faire plaisir sans risque de se tromper.',
      productId: '',
      fallbackAction: 'giftcard',
    },
  ],
  classique: [
    {
      id: 'creatif',
      name: 'L’Esprit Créatif',
      tagline: 'Adore les stickers, le journaling et la papeterie originale',
      recommendationPitch:
        'Une pépite illustrée pour donner vie à ses carnets, planners et envies créatives.',
      productId: '',
      fallbackAction: 'shop',
    },
    {
      id: 'cocooning',
      name: 'L’Âme Poétique',
      tagline: 'Sensible aux jolis détails, aux couleurs douces et aux petits bonheurs',
      recommendationPitch:
        'Une création délicate qui apporte une touche de poésie à son bureau ou son quotidien.',
      productId: '',
      fallbackAction: 'shop',
    },
    {
      id: 'postal',
      name: 'L’Abonné des Courriers',
      tagline: 'Fan de cartes illustrées et de surprises dans la boîte aux lettres',
      recommendationPitch:
        'Un rendez-vous illustré pensé pour retrouver le plaisir du vrai courrier créatif.',
      productId: '',
      fallbackAction: 'mailclub',
    },
    {
      id: 'surprise',
      name: 'Le Choix Libre',
      tagline: 'Offrir toute la boutique Sticky & Kawaii en un clin d’œil',
      recommendationPitch:
        'La valeur sûre pour faire plaisir à coup sûr à un(e) fan de papeterie kawaii.',
      productId: '',
      fallbackAction: 'giftcard',
    },
  ],
};

export const DEFAULT_GIFT_FINDER_QUESTIONS_BY_THEME: Record<SiteThemeMode, HomeGiftFinderQuestion[]> = {
  noel: [
    {
      id: 'q1',
      question: 'À qui souhaites-tu faire plaisir ?',
      options: [
        { id: 'q1_a', label: 'À une personne créative qui adore décorer ses carnets', profileId: 'creatif' },
        { id: 'q1_b', label: 'À quelqu’un de doux qui aime les ambiances cosy', profileId: 'cocooning' },
        { id: 'q1_c', label: 'À un(e) fan de courriers et de belles surprises', profileId: 'postal' },
        { id: 'q1_d', label: 'Je ne sais pas encore, je veux viser juste !', profileId: 'surprise' },
      ],
    },
    {
      id: 'q2',
      question: 'Quelle soirée d’hiver lui ressemble le plus ?',
      options: [
        { id: 'q2_a', label: 'Customiser son agenda avec des stickers et des couleurs', profileId: 'creatif' },
        { id: 'q2_b', label: 'Un thé brûlant, un plaid et un joli carnet', profileId: 'cocooning' },
        { id: 'q2_c', label: 'Écrire des cartes de vœux pleines d’attentions', profileId: 'postal' },
        { id: 'q2_d', label: 'Ouvrir un paquet mystère plein de pépites', profileId: 'surprise' },
      ],
    },
    {
      id: 'q3',
      question: 'Quel type d’attention fera briller ses yeux ?',
      options: [
        { id: 'q3_a', label: 'Des stickers ou papeterie illustrée originale', profileId: 'creatif' },
        { id: 'q3_b', label: 'Un objet délicat et plein de tendresse', profileId: 'cocooning' },
        { id: 'q3_c', label: 'Une surprise qui se prolonge même après Noël', profileId: 'postal' },
        { id: 'q3_d', label: 'La liberté de choisir ses propres coups de cœur', profileId: 'surprise' },
      ],
    },
  ],
  hiver: [
    {
      id: 'q1',
      question: 'Quelle envie guide ta recherche aujourd’hui ?',
      options: [
        { id: 'q1_a', label: 'Décorer un carnet ou un planner', profileId: 'creatif' },
        { id: 'q1_b', label: 'S’offrir une pause papeterie toute douce', profileId: 'cocooning' },
        { id: 'q1_c', label: 'Recevoir ou offrir du joli courrier', profileId: 'postal' },
        { id: 'q1_d', label: 'Faire plaisir sans hésiter', profileId: 'surprise' },
      ],
    },
    {
      id: 'q2',
      question: 'Son univers préféré en hiver ?',
      options: [
        { id: 'q2_a', label: 'Créer et bricoler bien au chaud', profileId: 'creatif' },
        { id: 'q2_b', label: 'Cocooning, lecture et petits détails poétiques', profileId: 'cocooning' },
        { id: 'q2_c', label: 'Envoyer des cartes et petits mots tendres', profileId: 'postal' },
        { id: 'q2_d', label: 'Explorer toutes les collections à son rythme', profileId: 'surprise' },
      ],
    },
    {
      id: 'q3',
      question: 'Quel format préfères-tu ?',
      options: [
        { id: 'q3_a', label: 'Une création illustrée à collectionner', profileId: 'creatif' },
        { id: 'q3_b', label: 'Un indispensable doux pour le bureau', profileId: 'cocooning' },
        { id: 'q3_c', label: 'Un rendez-vous mensuel dans la boîte aux lettres', profileId: 'postal' },
        { id: 'q3_d', label: 'Une carte cadeau prête à offrir', profileId: 'surprise' },
      ],
    },
  ],
  classique: [
    {
      id: 'q1',
      question: 'Pour quelle occasion cherches-tu une idée ?',
      options: [
        { id: 'q1_a', label: 'Gâter un(e) passionné(e) de stickers & carnets', profileId: 'creatif' },
        { id: 'q1_b', label: 'Une attention poétique qui fait sourire', profileId: 'cocooning' },
        { id: 'q1_c', label: 'Offrir la magie d’un vrai courrier illustré', profileId: 'postal' },
        { id: 'q1_d', label: 'Laisser le plaisir de choisir en boutique', profileId: 'surprise' },
      ],
    },
    {
      id: 'q2',
      question: 'Son style au quotidien ?',
      options: [
        { id: 'q2_a', label: 'Créatif, coloré et organisé', profileId: 'creatif' },
        { id: 'q2_b', label: 'Doux, rêveur et kawaii', profileId: 'cocooning' },
        { id: 'q2_c', label: 'Attentionné et amoureux des jolis mots', profileId: 'postal' },
        { id: 'q2_d', label: 'Curieux et difficile à cerner !', profileId: 'surprise' },
      ],
    },
    {
      id: 'q3',
      question: 'La petite touche qui fait la différence ?',
      options: [
        { id: 'q3_a', label: 'Des illustrations originales fabriquées avec soin', profileId: 'creatif' },
        { id: 'q3_b', label: 'Un bel objet à garder près de soi', profileId: 'cocooning' },
        { id: 'q3_c', label: 'Une surprise mensuelle à découvrir', profileId: 'postal' },
        { id: 'q3_d', label: 'Un cadeau instantané et 100 % sûr', profileId: 'surprise' },
      ],
    },
  ],
};

export function getDefaultGiftFinderConfig(theme: SiteThemeMode): HomeGiftFinderConfig {
  const copyByTheme: Record<
    SiteThemeMode,
    { badge: string; title: string; subtitle: string; ctaLabel: string }
  > = {
    noel: {
      badge: 'L’ATELIER DES LUTINS',
      title: 'Pas d’idée de cadeau ?',
      subtitle:
        'Réponds à 3 petites questions de personnalité et dénoue le ruban pour découvrir la création idéale de l’atelier !',
      ctaLabel: 'Lancer le quiz cadeau',
    },
    hiver: {
      badge: 'LA BOUSSOLE D’HIVER',
      title: 'En manque d’inspiration ?',
      subtitle:
        '3 questions rapides pour trouver la création illustrée qui correspond le mieux à tes envies du moment.',
      ctaLabel: 'Trouver ma création',
    },
    classique: {
      badge: 'L’ORACLE DE L’ATELIER',
      title: 'Pas d’idée de cadeau ?',
      subtitle:
        'Réponds à 3 questions de personnalité et découvre quelle pépite Sticky & Kawaii est faite pour toi ou tes proches.',
      ctaLabel: 'Découvrir mon idée',
    },
  };

  const c = copyByTheme[theme] || copyByTheme.noel;
  return {
    enabled: true,
    badge: c.badge,
    title: c.title,
    subtitle: c.subtitle,
    ctaLabel: c.ctaLabel,
    profiles: (DEFAULT_GIFT_FINDER_PROFILES_BY_THEME[theme] || DEFAULT_GIFT_FINDER_PROFILES_BY_THEME.noel).map(
      (p) => ({ ...p })
    ),
    questions: (
      DEFAULT_GIFT_FINDER_QUESTIONS_BY_THEME[theme] || DEFAULT_GIFT_FINDER_QUESTIONS_BY_THEME.noel
    ).map((q) => ({
      ...q,
      options: q.options.map((o) => ({ ...o })),
    })),
  };
}

export function resolveGiftFinderConfig(
  theme: SiteThemeMode,
  giftFinderByTheme?: Partial<Record<SiteThemeMode, HomeGiftFinderConfig>>
): HomeGiftFinderConfig {
  const defaults = getDefaultGiftFinderConfig(theme);
  const saved = giftFinderByTheme?.[theme];
  if (!saved) return defaults;

  return {
    enabled: saved.enabled !== false,
    badge: (saved.badge || defaults.badge).trim(),
    title: (saved.title || defaults.title).trim(),
    subtitle: (saved.subtitle || defaults.subtitle).trim(),
    ctaLabel: (saved.ctaLabel || defaults.ctaLabel).trim(),
    profiles:
      Array.isArray(saved.profiles) && saved.profiles.length > 0
        ? saved.profiles
        : defaults.profiles,
    questions:
      Array.isArray(saved.questions) && saved.questions.length > 0
        ? saved.questions
        : defaults.questions,
  };
}

export function resolveRecommendedProductForProfile(
  profile: HomeGiftFinderProfile,
  products: ShopProduct[],
  profileIndex: number
): ShopProduct | null {
  const activeProducts = products.filter(
    (p) => p && p.status === 'active' && p.id !== 'gift-card-virtual'
  );
  if (profile.productId) {
    const exact = products.find(
      (p) => p.id === profile.productId || p.slug === profile.productId
    );
    if (exact) return exact;
  }
  if (profile.fallbackAction === 'giftcard' || profile.fallbackAction === 'mailclub') {
    return null;
  }
  if (activeProducts.length === 0) return null;
  return activeProducts[profileIndex % activeProducts.length] || activeProducts[0];
}
