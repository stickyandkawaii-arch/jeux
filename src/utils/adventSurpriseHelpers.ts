import {
  AdventArticleData,
  AdventDay,
  AdventEmojiGameData,
  AdventOrderGiftData,
  AdventPersonalityProfile,
  AdventPersonalityTestData,
  AdventQuizData,
  AdventRecipeData,
  AdventRewardType,
} from '../types';

export const NEW_SURPRISE_TYPES: AdventRewardType[] = [
  'article',
  'recipe',
  'quiz',
  'personality_test',
  'emoji_game',
  'order_gift',
];

export function getEffectiveAdventSurpriseType(dayItem: Partial<AdventDay>): AdventRewardType {
  if (
    dayItem.wheelEnabled ||
    dayItem.rewardType === 'fortune_wheel' ||
    dayItem.surpriseType === 'fortune_wheel'
  ) {
    return 'fortune_wheel';
  }
  const explicit = dayItem.surpriseType || dayItem.rewardType;
  if (
    explicit &&
    [
      'promo_code',
      'fortune_wheel',
      'article',
      'recipe',
      'quiz',
      'personality_test',
      'emoji_game',
      'order_gift',
    ].includes(explicit)
  ) {
    return explicit;
  }
  if (dayItem.rewardCode && String(dayItem.rewardCode).trim().length > 0) {
    return 'promo_code';
  }
  return 'standard';
}

export function getSurpriseTypeAdminLabel(type: AdventRewardType): string {
  switch (type) {
    case 'fortune_wheel':
      return 'Roue';
    case 'promo_code':
      return 'Code promo';
    case 'article':
      return 'Article';
    case 'recipe':
      return 'Recette';
    case 'quiz':
      return 'Quiz';
    case 'personality_test':
      return 'Test perso';
    case 'emoji_game':
      return 'Émojis';
    case 'order_gift':
      return 'Cadeau cmd';
    default:
      return 'Classique';
  }
}

export function createDefaultArticleData(): AdventArticleData {
  return {
    innerTitle: 'Petit secret d’atelier pour illuminer votre journée',
    richContent:
      '## Une pause douce et inspirante\n\nPrenez quelques minutes pour découvrir nos astuces créatives de saison.\n\n- **Astuce 1** : Choisissez un joli papier épais pour vos cartes.\n- **Astuce 2** : Associez deux couleurs pastel et une touche dorée.\n\nBelle découverte !',
    images: [],
  };
}

export function createDefaultRecipeData(): AdventRecipeData {
  return {
    name: 'Chocolat chaud guimauve & cannelle de l’atelier',
    photoUrl: '',
    servings: '2 tasses',
    prepTime: '5 min',
    cookTime: '10 min',
    ingredients: [
      { quantity: '40 cl', name: 'Lait entier ou boisson végétale' },
      { quantity: '80 g', name: 'Chocolat noir ou au lait pâtissier' },
      { quantity: '1 pincée', name: 'Cannelle moulue' },
      { quantity: '1 poignée', name: 'Mini guimauves' },
    ],
    steps: [
      'Faites chauffer doucement le lait dans une petite casserole avec la cannelle.',
      'Hors du feu, ajoutez le chocolat coupé en morceaux et mélangez jusqu’à obtenir une texture onctueuse.',
      'Versez dans vos plus jolies tasses et ajoutez les mini guimauves juste avant de servir.',
    ],
    tips: 'Pour encore plus de gourmandise, saupoudrez un nuage de cacao ou ajoutez un sucre d’orge en guise de cuillère !',
  };
}

export function createDefaultQuizData(): AdventQuizData {
  return {
    intro: 'Testez vos connaissances sur l’univers hivernal et kawaii !',
    questions: [
      {
        id: 'q1',
        question: 'Quel petit compagnon accompagne souvent les lettres du Mail Club ?',
        options: ['Un escargot facteur', 'Un pingouin aviateur', 'Un koala facteur'],
        correctIndex: 0,
        explanation: 'Notre escargot facteur adore prendre son temps pour livrer vos jolies enveloppes !',
      },
      {
        id: 'q2',
        question: 'Quelle épice parfume traditionnellement les biscuits sablés de décembre ?',
        options: ['Le basilic', 'La cannelle', 'Le paprika'],
        correctIndex: 1,
        explanation: 'La cannelle apporte cette odeur réconfortante si typique des fêtes d’hiver.',
      },
      {
        id: 'q3',
        question: 'Combien de cases compte un calendrier de l’Avent traditionnel ?',
        options: ['12 cases', '24 cases', '31 cases'],
        correctIndex: 1,
        explanation: 'Il compte 24 cases, du 1er au 24 décembre jusqu’à la veille de Noël.',
      },
    ],
    resultMessages: [
      {
        minPercentage: 80,
        title: 'Sans faute étincelant !',
        message: 'Bravo, vous connaissez tous les secrets de l’atelier par cœur !',
      },
      {
        minPercentage: 50,
        title: 'Joli score festif !',
        message: 'Vous êtes sur la bonne voie, encore un petit chocolat chaud et ce sera parfait !',
      },
      {
        minPercentage: 0,
        title: 'Belle tentative !',
        message: 'L’essentiel est de s’amuser : vous pouvez recommencer le quiz autant de fois que vous le souhaitez.',
      },
    ],
  };
}

export function createDefaultPersonalityTestData(): AdventPersonalityTestData {
  return {
    intro: 'Répondez spontanément à ces quelques questions pour découvrir votre profil d’hiver !',
    profiles: [
      {
        id: 'p_cocoon',
        title: 'Écureuil Cocooning',
        description: 'Vous adorez les plaids moelleux, les boissons chaudes et les moments créatifs bien au chaud.',
        imageUrl: '',
      },
      {
        id: 'p_artist',
        title: 'Lutin Créatif',
        description: 'Carnets, stickers, paillettes et courriers personnalisés : vous transformez chaque détail en magie !',
        imageUrl: '',
      },
      {
        id: 'p_gourmet',
        title: 'Ourson Gourmand',
        description: 'Pour vous, décembre rime avant tout avec sablés dorés, épices douces et plaisirs partagés.',
        imageUrl: '',
      },
    ],
    questions: [
      {
        id: 'pt_q1',
        question: 'Votre programme idéal un dimanche après-midi de décembre ?',
        options: [
          {
            id: 'pt_q1_a',
            text: 'Bouquiner sous un plaid avec une bougie parfumée',
            points: { p_cocoon: 3, p_artist: 1, p_gourmet: 1 },
          },
          {
            id: 'pt_q1_b',
            text: 'Décorer mes cartes et mon planner avec plein de stickers',
            points: { p_cocoon: 1, p_artist: 3, p_gourmet: 0 },
          },
          {
            id: 'pt_q1_c',
            text: 'Préparer une grande fournée de biscuits maison',
            points: { p_cocoon: 1, p_artist: 0, p_gourmet: 3 },
          },
        ],
      },
      {
        id: 'pt_q2',
        question: 'Quel petit objet emporteriez-vous partout avec vous ?',
        options: [
          {
            id: 'pt_q2_a',
            text: 'Des chaussettes tout doux et un thermos de thé',
            points: { p_cocoon: 3, p_artist: 0, p_gourmet: 1 },
          },
          {
            id: 'pt_q2_b',
            text: 'Mon carnet à croquis et mes stylos pailletés',
            points: { p_cocoon: 0, p_artist: 3, p_gourmet: 0 },
          },
          {
            id: 'pt_q2_c',
            text: 'Une jolie boîte de sablés à la vanille',
            points: { p_cocoon: 1, p_artist: 0, p_gourmet: 3 },
          },
        ],
      },
    ],
  };
}

export function createDefaultEmojiGameData(): AdventEmojiGameData {
  return {
    intro: 'Saurez-vous deviner les mots ou expressions cachés derrière ces suites d’émojis ?',
    items: [
      {
        id: 'eg_1',
        emojis: '☕🍫🔥',
        acceptedAnswers: ['chocolat chaud', 'un chocolat chaud'],
        hint: 'Une boisson réconfortante d’hiver',
        explanation: 'Un bon chocolat chaud fumant !',
      },
      {
        id: 'eg_2',
        emojis: '🎄🎁⭐',
        acceptedAnswers: ['sapin de noel', 'le sapin de noel', 'arbre de noel', 'noel'],
        hint: 'On dépose les paquets à son pied',
        explanation: 'Le sapin de Noël décoré de son étoile !',
      },
      {
        id: 'eg_3',
        emojis: '✉️❄️🐌',
        acceptedAnswers: ['mail club', 'escargot facteur', 'courrier d hiver', 'courrier dhiver', 'lettre d hiver'],
        hint: 'Le petit héros postal de Sticky & Kawaii',
        explanation: 'Notre escargot facteur du Mail Club !',
      },
    ],
  };
}

export function createDefaultOrderGiftData(): AdventOrderGiftData {
  return {
    giftName: 'Planche de mini-stickers Collector Hiver',
    giftDescription:
      'Pour célébrer cette journée de l’Avent, nous glissons une planche exclusive de stickers hivernaux dans votre colis.',
    giftImageUrl: '',
    minOrderAmount: '20 €',
    conditions: 'Offre valable une fois par commande sur la boutique en ligne, dans la limite des stocks disponibles.',
    validFrom: '2026-12-01',
    validTo: '2026-12-31',
    validityLabel: '',
    shopUrl: 'https://stickyandkawaii.eu',
    shopButtonLabel: 'Découvrir la boutique',
  };
}

export function normalizeEmojiAnswer(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`-]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingFrenchArticle(normalized: string): string {
  return normalized.replace(/^(le|la|les|l|un|une|des|du|de|d)\s+/, '').trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function isEmojiAnswerMatch(userInput: string, acceptedAnswers: string[]): boolean {
  const normUser = normalizeEmojiAnswer(userInput);
  if (!normUser) return false;
  const normUserNoArt = stripLeadingFrenchArticle(normUser);

  for (const candidate of acceptedAnswers) {
    const normCand = normalizeEmojiAnswer(candidate);
    if (!normCand) continue;
    const normCandNoArt = stripLeadingFrenchArticle(normCand);

    if (
      normUser === normCand ||
      normUserNoArt === normCand ||
      normUser === normCandNoArt ||
      (normUserNoArt && normUserNoArt === normCandNoArt)
    ) {
      return true;
    }

    const pairs: [string, string][] = [
      [normUser, normCand],
      [normUserNoArt, normCandNoArt],
    ];
    for (const [u, c] of pairs) {
      if (!u || !c) continue;
      const maxLen = Math.max(u.length, c.length);
      const allowedDist = maxLen >= 8 ? 2 : maxLen >= 4 ? 1 : 0;
      if (allowedDist > 0 && levenshteinDistance(u, c) <= allowedDist) {
        return true;
      }
    }
  }
  return false;
}

export function computeDominantPersonalityProfile(
  data: AdventPersonalityTestData,
  selectedOptionByQuestion: Record<string, string>
): { winner: AdventPersonalityProfile | null; scores: Record<string, number> } {
  const scores: Record<string, number> = {};
  data.profiles.forEach((p) => {
    scores[p.id] = 0;
  });

  data.questions.forEach((q) => {
    const chosenOptionId = selectedOptionByQuestion[q.id];
    const option = q.options.find((o) => o.id === chosenOptionId);
    if (!option || !option.points) return;
    Object.entries(option.points).forEach(([profileId, pts]) => {
      const num = Number(pts) || 0;
      scores[profileId] = (scores[profileId] || 0) + num;
    });
  });

  let winner: AdventPersonalityProfile | null = data.profiles[0] || null;
  let bestScore = -Infinity;
  data.profiles.forEach((p) => {
    const s = scores[p.id] || 0;
    if (s > bestScore) {
      bestScore = s;
      winner = p;
    }
  });

  return { winner, scores };
}
