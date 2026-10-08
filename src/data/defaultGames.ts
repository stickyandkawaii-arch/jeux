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
    updatedAt: 1726505000000,
    accessType: 'public',
    isDraft: false,
    featuredInHome: false,
    data: {
      playerEmoji: "🐌",
      goalEmoji: "🥬"
    },
    settings: { allowRetry: true, showLeaderboard: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  {
    id: 'game-phrase01',
    shortCode: 'CODE01',
    title: 'Phrase Codée : Le Secret du Jardin',
    description: 'Chaque symbole correspond à une lettre. Décodez le message secret de la Gazette !',
    gameType: 'coded_phrase',
    category: 'Mots',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'amber',
    createdAt: 1726506000000,
    updatedAt: 1726506000000,
    accessType: 'public',
    isDraft: false,
    featuredInHome: true,
    data: {
      text: "LE PETIT ESCARGOT SE PROMENE TRANQUILLEMENT DANS LE JARDIN FLEURI",
      author: "The Snail's Gazette",
      codedLetters: ['E', 'L', 'P', 'T', 'S', 'C', 'A', 'R', 'G', 'O', 'M', 'N', 'D', 'J', 'F', 'U', 'I'],
      symbolMap: {
        'A': '🌸',
        'C': '🍄',
        'D': '💎',
        'E': '🐌',
        'F': '🌿',
        'G': '🍀',
        'I': '⭐',
        'J': '🔑',
        'L': '☀️',
        'M': '🧁',
        'N': '🎀',
        'O': '🌙',
        'P': '🍓',
        'Q': '🎈',
        'R': '🐱',
        'S': '🍩',
        'T': '🥑',
        'U': '🌼'
      }
    },
    settings: { allowRetry: true, showLeaderboard: true, allowPngDownload: true },
    stats: { playsCount: 0, completionsCount: 0 }
  },
  {
    id: 'game-valbrume01',
    shortCode: 'VALBRU',
    title: 'Phrase Codée : Valbrume, le village caché',
    description: 'Déchiffrez les symboles mystérieux pour découvrir Valbrume, le village caché entre montagne et forêt !',
    gameType: 'coded_phrase',
    category: 'Mots',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'emerald',
    createdAt: 1726507000000,
    updatedAt: 1726507000000,
    accessType: 'public',
    isDraft: false,
    featuredInHome: true,
    data: {
      text: "VALBRUME, LE VILLAGE CACHÉ ENTRE MONTAGNE ET FORÊT",
      author: "Les Chroniques de Valbrume",
      codedLetters: ['A', 'B', 'C', 'E', 'F', 'G', 'H', 'I', 'L', 'M', 'N', 'O', 'R', 'T', 'U', 'V'],
      symbolMap: {
        'A': '🌸',
        'B': '🌫️',
        'C': '🌰',
        'E': '🍄',
        'F': '🌲',
        'G': '🍀',
        'H': '🌿',
        'I': '⭐',
        'L': '🍃',
        'M': '⛰️',
        'N': '🌙',
        'O': '💎',
        'R': '🦊',
        'T': '🏕️',
        'U': '🦉',
        'V': '🏡'
      },
      showHiddenLettersClue: true
    },
    settings: { allowRetry: true, showLeaderboard: true, allowPngDownload: true },
    stats: { playsCount: 0, completionsCount: 0 }
  }
];

export const DEFAULT_GAMES: GameItem[] = RAW_DEFAULT_GAMES.map(g => {
  return {
    ...g,
    isDraft: g.isDraft ?? false
  };
});

export const GAZETTE_178868_GAME = DEFAULT_GAMES.find(g => g.id === 'game-178868') || DEFAULT_GAMES[1];
