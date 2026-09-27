import { GameItem } from '../types';

const RAW_DEFAULT_GAMES: GameItem[] = [
  {
    id: "game-344015",
    shortCode: "344015",
    title: "Mots mêlés de la grande récolte de Maelle",
    description: "Jeu interactif en ligne pour nos abonnés.",
    gameType: "wordsearch",
    category: "Mots",
    creatorName: "Créateur",
    themeColor: "sky",
    createdAt: 1790411131612,
    updatedAt: 1790411131612,
    accessType: "public",
    isDraft: false,
    featuredInHome: true,
    data: {
      words: [
        "SEPTEMBRE",
        "RÉCOLTE",
        "MAËLLE",
        "HÉRISSON",
        "CHAMPIGNON",
        "AUTOMNE",
        "POMME",
        "PANIER",
        "FEUILLE",
        "SABLÉS"
      ],
      wordMedia: {},
      clueMode: "words",
      hiddenWord: "MILADY",
      hiddenWordClue: "",
      minGridSize: 12,
      allowedDirections: ["NW", "N", "NE", "E", "SW", "S", "SE"],
      shape: "circle",
      definitionsPosition: "right",
      showFirstLetterClue: false,
      letterCase: "upper",
      removeAccents: true,
      highlightTheme: "pastel",
      regenerateOnEachVisit: true,
      emptyCellsMode: "colored_empty",
      emptyCellColor: "amber",
      savedGrid: {
        grid: [
          [null, null, null, null, "N", "", "", null, null, null, null],
          [null, null, "S", "N", "O", "A", "M", "I", "", null, null],
          [null, "", "E", "O", "N", "U", "P", "", "", "", null],
          [null, "R", "P", "S", "G", "T", "O", "E", "R", "S", null],
          ["L", "E", "T", "S", "I", "O", "M", "L", "E", "A", ""],
          ["", "I", "E", "O", "S", "C", "P", "A", "H", "B", "R"],
          ["E", "S", "S", "A", "I", "A", "H", "I", "O", "L", "E"],
          [null, "I", "S", "U", "S", "I", "N", "L", "S", "E", null],
          [null, "", "O", "C", "S", "N", "O", "L", "I", "", null],
          [null, null, "N", "R", "E", "E", "N", "E", "", null, null],
          [null, null, null, null, "S", "", "", null, null, null, null]
        ]
      }
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  {
    id: 'game-178868',
    shortCode: '178868',
    title: 'Gazette Septembre 2026',
    description: 'Édition spéciale de la Gazette de Septembre 2026 ! Reconstitue le puzzle coulissant interactif en déplaçant les pièces.',
    gameType: 'slidingpuzzle',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'rose',
    createdAt: 1726488000000,
    updatedAt: 1726488000000,
    accessType: 'members',
    isDraft: false,
    data: {
      gridSize: 3,
      imageUrl: "/assets/logo.png",
      items: ["1", "2", "3", "4", "5", "6", "7", "8"]
    },
    settings: {
      allowRetry: true,
      showLeaderboard: true
    },
    stats: {
      playsCount: 0,
      completionsCount: 0
    }
  },
  // 1. NONOGRAMME
  {
    id: 'game-nono01',
    shortCode: 'NONO01',
    title: 'Nonogramme : Le Petit Escargot',
    description: 'Dévoile l’adorable pixel art escargot en noircissant les bonnes cases selon les indices de lignes et de colonnes !',
    gameType: 'nonogram',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'purple',
    createdAt: 1726500000000,
    accessType: 'public',
    featuredInHome: true,
    data: {
      gridSize: 5,
      revealTitle: "Un Adorable Petit Escargot !",
      revealEmoji: "🐌",
      solution: [
        [0, 1, 1, 0, 0],
        [1, 1, 1, 1, 0],
        [1, 0, 1, 1, 1],
        [1, 1, 1, 1, 1],
        [0, 1, 1, 1, 1]
      ]
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 2. TAKUZU
  {
    id: 'game-taku01',
    shortCode: 'TAKU01',
    title: 'Takuzu : Le Jardin Binaire',
    description: 'Complète la grille 6x6 avec autant de 0 que de 1 (ou ☀️ et 🌙), sans jamais aligner trois chiffres identiques consécutifs !',
    gameType: 'takuzu',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'sky',
    createdAt: 1726501000000,
    accessType: 'members',
    data: {
      gridSize: 6,
      theme: 'numbers',
      initialGrid: [
        [null, 0, null, null, 1, null],
        [null, null, 1, null, 1, null],
        [1, null, null, 0, null, 0],
        [null, 1, null, null, null, null],
        [0, null, 0, null, 1, null],
        [null, null, null, 1, null, 1]
      ],
      solution: [
        [1, 0, 0, 1, 1, 0],
        [0, 0, 1, 0, 1, 1],
        [1, 1, 0, 0, 0, 1],
        [0, 1, 1, 0, 0, 1],
        [0, 1, 0, 1, 1, 0],
        [1, 0, 1, 1, 0, 0]
      ]
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 3. KAKURO
  {
    id: 'game-kaku01',
    shortCode: 'KAKU01',
    title: 'Kakuro : Les Sommes de la Gazette',
    description: 'Remplis chaque case blanche avec des chiffres de 1 à 9 sans répétition pour égaler les sommes diagonales indiquées !',
    gameType: 'kakuro',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'amber',
    createdAt: 1726502000000,
    data: {
      grid: [
        [
          { type: 'block' },
          { type: 'clue', downSum: 11 },
          { type: 'clue', downSum: 4 },
          { type: 'block' },
          { type: 'block' }
        ],
        [
          { type: 'clue', rightSum: 3 },
          { type: 'play', solution: 2 },
          { type: 'play', solution: 1 },
          { type: 'clue', downSum: 10 },
          { type: 'clue', downSum: 4 }
        ],
        [
          { type: 'clue', rightSum: 16 },
          { type: 'play', solution: 9 },
          { type: 'play', solution: 3 },
          { type: 'play', solution: 4 },
          { type: 'block' }
        ],
        [
          { type: 'block' },
          { type: 'clue', rightSum: 8 },
          { type: 'block' },
          { type: 'play', solution: 6 },
          { type: 'play', solution: 2 }
        ],
        [
          { type: 'block' },
          { type: 'block' },
          { type: 'clue', rightSum: 5 },
          { type: 'play', solution: 1 },
          { type: 'play', solution: 4 }
        ]
      ]
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 4. MOTS MÊLÉS
  {
    id: 'game-words01',
    shortCode: 'MOTS01',
    title: 'Mots Mêlés : L’Univers de la Gazette',
    description: 'Retrouve les 8 mots cachés célébrant l’univers doux et réconfortant de The Snail’s Gazette !',
    gameType: 'wordsearch',
    category: 'Mots',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'rose',
    createdAt: 1726503000000,
    accessType: 'public',
    featuredInHome: true,
    data: {
      words: ["ESCARGOT", "GAZETTE", "KAWAII", "JARDIN", "SALADE", "COQUILLE", "FLEURS", "AMITIE"],
      gridSize: 12,
      minGridSize: 12,
      allowedDirections: ['E', 'S', 'SE', 'NE', 'W', 'SW']
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 5. CODE SECRET
  {
    id: 'game-code01',
    shortCode: 'CODE01',
    title: 'Code Secret : Le Coffre de Karine',
    description: 'Déduis la combinaison secrète de 4 symboles en un maximum de 12 essais grâce aux indices de couleur !',
    gameType: 'secret_code',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'rose',
    createdAt: 1726504000000,
    accessType: 'members',
    data: {
      theme: 'kawaii',
      difficulty: 'easy',
      allowPlayerSelectDifficulty: true,
      codeLength: 4,
      symbolsCount: 6,
      maxAttempts: 12,
      codeMode: 'random'
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 6. LABYRINTHE
  {
    id: 'game-maze01',
    shortCode: 'LABY01',
    title: 'Labyrinthe : La Course de l’Escargot',
    description: 'Guide le petit escargot 🐌 à travers le dédale végétal jusqu’à la savoureuse feuille de salade dorée 🥬 !',
    gameType: 'maze',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'emerald',
    createdAt: 1726505000000,
    accessType: 'public',
    featuredInHome: false,
    data: {
      playerEmoji: "🐌",
      goalEmoji: "🥬"
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 7. INTRUS
  {
    id: 'game-intrus01',
    shortCode: 'INTR01',
    title: 'Trouver l’Intrus : Les Séries Kawaii',
    description: 'Repère l’élément qui ne fait pas partie du groupe parmi 5 manches amusantes aux explications enrichissantes !',
    gameType: 'odd_one_out',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'purple',
    createdAt: 1726506000000,
    accessType: 'members',
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 8. MEMORY
  {
    id: 'game-memo01',
    shortCode: 'MEMO01',
    title: 'Memory Kawaii : Les Compagnons du Jardin',
    description: 'Reconstitue toutes les paires d’amis et de douceurs kawaii en retournant les cartes !',
    gameType: 'memory',
    category: 'Mémoire',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'purple',
    createdAt: 1726507000000,
    accessType: 'public',
    featuredInHome: true,
    data: [
      { term: "🐌 Escargot", match: "🐌 Escargot" },
      { term: "🍓 Fraise", match: "🍓 Fraise" },
      { term: "🌸 Cerisier", match: "🌸 Cerisier" },
      { term: "🍄 Champi", match: "🍄 Champi" },
      { term: "⭐ Étoile", match: "⭐ Étoile" },
      { term: "🍀 Trèfle", match: "🍀 Trèfle" }
    ],
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 9. CHERCHE-ET-TROUVE
  {
    id: 'game-find01',
    shortCode: 'FIND01',
    title: 'Cherche & Trouve : Le Jardin Enchanté',
    description: 'Ouvre grand les yeux et déniche les escargots dorés, trèfles magiques et fraises dissimulés dans le décor !',
    gameType: 'hidden_objects',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'amber',
    createdAt: 1726508000000,
    data: {
      sceneTitle: "Le Jardin Enchanté de Karine",
      items: [
        { id: 'snail_gold_1', name: 'Escargot Doré', emoji: '🐌', x: 18, y: 32 },
        { id: 'snail_gold_2', name: 'Escargot Doré', emoji: '🐌', x: 74, y: 68 },
        { id: 'snail_gold_3', name: 'Escargot Doré', emoji: '🐌', x: 86, y: 22 },
        { id: 'clover_1', name: 'Trèfle Magique', emoji: '🍀', x: 35, y: 78 },
        { id: 'clover_2', name: 'Trèfle Magique', emoji: '🍀', x: 52, y: 44 },
        { id: 'star_1', name: 'Étoile Céleste', emoji: '⭐', x: 12, y: 15 },
        { id: 'star_2', name: 'Étoile Céleste', emoji: '⭐', x: 62, y: 18 },
        { id: 'strawberry_1', name: 'Fraise Kawaii', emoji: '🍓', x: 28, y: 55 },
        { id: 'strawberry_2', name: 'Fraise Kawaii', emoji: '🍓', x: 82, y: 82 }
      ]
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 10. SUDOKU
  {
    id: 'game-sudo01',
    shortCode: 'SUDO01',
    title: 'Sudoku Kawaii : Grille du Jardin',
    description: 'Complète chaque ligne, colonne et sous-grille 2x2 avec les chiffres de 1 à 4 sans aucune répétition !',
    gameType: 'sudoku',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'sky',
    createdAt: 1726509000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 11. TROUVE LES DIFFÉRENCES
  {
    id: 'game-diff01',
    shortCode: 'DIFF01',
    title: 'Trouve les 5 Différences : Le Pique-Nique',
    description: 'Compare attentivement les deux illustrations jumelles et repère les 5 anomalies dissimulées !',
    gameType: 'spot_difference',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'rose',
    createdAt: 1726510000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 12. CODE SECRET / CRYPTOGRAMME
  {
    id: 'game-crypto01',
    shortCode: 'CRYP01',
    title: 'Code Secret : Déchiffre la Phrase Mystère',
    description: 'Chaque lettre de l’alphabet correspond à un nombre unique. Décrypte le message secret !',
    gameType: 'cryptogram',
    category: 'Mots',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'amber',
    createdAt: 1726511000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 13. SUITE LOGIQUE
  {
    id: 'game-seq01',
    shortCode: 'SEQ001',
    title: 'Suite Logique : Retrouve l’Élément Suivant',
    description: 'Analyse l’enchaînement des motifs, des couleurs ou des rotations pour deviner la prochaine étape !',
    gameType: 'logical_sequence',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'purple',
    createdAt: 1726512000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 14. VRAI OU FAUX
  {
    id: 'game-vf01',
    shortCode: 'VF0001',
    title: 'Vrai ou Faux : Les Secrets des Escargots',
    description: 'Démêle le vrai du faux à travers des faits surprenants et amusants sur les escargots et la nature !',
    gameType: 'true_false',
    category: 'Quiz',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'emerald',
    createdAt: 1726513000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 15. QUI SUIS-JE ?
  {
    id: 'game-who01',
    shortCode: 'WHO001',
    title: 'Qui suis-je ? : Les Enigmes à Indices',
    description: 'Découvre qui se cache derrière ces énigmes en dévoilant les indices un par un !',
    gameType: 'who_am_i',
    category: 'Quiz',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'amber',
    createdAt: 1726514000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 16. BATAILLE NAVALE SOLO
  {
    id: 'game-bat01',
    shortCode: 'BAT001',
    title: 'Bataille Navale Solo : Flotte dans l’Étang',
    description: 'Place tes bateaux selon les totaux par ligne et colonne sans qu’aucun ne se touche !',
    gameType: 'battleship',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'sky',
    createdAt: 1726515000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 17. CARRÉ MAGIQUE
  {
    id: 'game-mag01',
    shortCode: 'MAG001',
    title: 'Carré Magique : La Somme de 15',
    description: 'Dispose les chiffres de 1 à 9 pour que chaque ligne, colonne et diagonale fasse exactement 15 !',
    gameType: 'magic_square',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'amber',
    createdAt: 1726516000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 18. HITORI
  {
    id: 'game-hito01',
    shortCode: 'HIT001',
    title: 'Hitori : Élimine les Doublons',
    description: 'Noircis les cases répétées sur une ligne ou colonne tout en gardant les cases blanches connectées !',
    gameType: 'hitori',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'purple',
    createdAt: 1726517000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 19. FUTOSHIKI
  {
    id: 'game-futo01',
    shortCode: 'FUT001',
    title: 'Futoshiki : Inégalités Kawaii',
    description: 'Remplis la grille latine 4x4 tout en respectant scrupuleusement les signes plus grand (>) et plus petit (<) !',
    gameType: 'futoshiki',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'purple',
    createdAt: 1726518000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 20. HASHI (BRIDGES)
  {
    id: 'game-hashi01',
    shortCode: 'HAS001',
    title: 'Hashi : Les Ponts entre les Îles',
    description: 'Relie chaque île par des ponts horizontaux ou verticaux selon le nombre exact de connexions exigé !',
    gameType: 'hashi',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'sky',
    createdAt: 1726519000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 21. SLITHERLINK
  {
    id: 'game-slith01',
    shortCode: 'SLI001',
    title: 'Slitherlink : La Grande Boucle Fermée',
    description: 'Trace une unique boucle continue en respectant les indices numériques de chaque case !',
    gameType: 'slitherlink',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'purple',
    createdAt: 1726520000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 22. JEU DES OMBRES
  {
    id: 'game-shadow01',
    shortCode: 'SHA001',
    title: 'Jeu des Ombres : Retrouve la Bonne Silhouette',
    description: 'Observe bien le modèle kawaii et désigne la seule silhouette parfaitement identique !',
    gameType: 'shadow_match',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'rose',
    createdAt: 1726521000000,
    data: {},
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  // 23. LOGIGRAMME
  {
    id: 'game-logi01',
    shortCode: 'LOG001',
    title: 'Logigramme du Club : Qui a quel compagnon ?',
    description: 'Utilise la logique déductive et coche les cases de la grille pour découvrir quel compagnon et quelle couleur correspondent à chaque ami !',
    gameType: 'logigramme',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'purple',
    createdAt: 1726522000000,
    data: {
      categories: [
        { name: "Prénom", items: ["Léa", "Hugo", "Mia"] },
        { name: "Animal", items: ["Escargot", "Lapin", "Chat"] },
        { name: "Couleur", items: ["Rose", "Bleu", "Vert"] }
      ],
      clues: [
        "Léa a adopté l'animal qui a une coquille protectrice.",
        "La personne qui aime le bleu n'a pas de chat.",
        "Hugo a choisi la couleur verte pour son compagnon.",
        "Mia préfère le lapin aux grandes oreilles."
      ]
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  }
];

export const DEFAULT_GAMES: GameItem[] = RAW_DEFAULT_GAMES.map(g => {
  const isGazetteSept = g.id === 'game-178868' || g.shortCode === '178868' || g.title.toLowerCase().includes('gazette septembre');
  const isRecolte = g.id === 'game-344015' || g.shortCode === '344015' || g.title.toLowerCase().includes('récolte');
  
  if (isGazetteSept || isRecolte || (g as any).isDraft === false) {
    return {
      ...g,
      isDraft: false
    };
  }
  return {
    ...g,
    isDraft: (g as any).isDraft !== undefined ? (g as any).isDraft : false
  };
});

