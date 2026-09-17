import { GameItem } from '../types';

export const DEFAULT_GAMES: GameItem[] = [
  {
    id: 'game-178868',
    shortCode: '178868',
    title: 'Gazette Septembre 2025',
    description: 'Édition spéciale de la Gazette de Septembre 2025 ! Reconstituez le puzzle coulissant interactif en déplaçant les pièces.',
    gameType: 'slidingpuzzle',
    category: 'Logique',
    creatorName: 'Sticky & Kawaii',
    themeColor: 'rose',
    createdAt: 1726488000000,
    updatedAt: 1726488000000,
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
    id: 'sample-quiz-1',
    title: 'Quiz Culture Générale & Science',
    description: 'Testez vos connaissances générales et scientifiques avec ce quiz rapide réservé à nos abonnés VIP !',
    gameType: 'quiz',
    creatorName: 'Studio Abonnés',
    themeColor: 'indigo',
    createdAt: Date.now() - 86400000 * 2,
    data: {
      questions: [
        {
          question: "Quel est l'élément chimique dont le symbole est 'O' ?",
          options: ["Or", "Oxygène", "Osmium", "Ozone"],
          correctIndex: 1,
          explanation: "L'oxygène a pour symbole chimique O et le numéro atomique 8."
        },
        {
          question: "En quelle année l'homme a-t-il marché sur la Lune pour la première fois ?",
          options: ["1965", "1969", "1972", "1975"],
          correctIndex: 1,
          explanation: "Apollo 11 s'est posé sur la Lune le 20 juillet 1969."
        },
        {
          question: "Quelle est la capitale de l'Australie ?",
          options: ["Sydney", "Melbourne", "Canberra", "Brisbane"],
          correctIndex: 2,
          explanation: "Canberra est la capitale fédérale de l'Australie, choisie comme compromis entre Sydney et Melbourne."
        },
        {
          question: "Quel auteur a écrit 'Les Misérables' ?",
          options: ["Émile Zola", "Albert Camus", "Victor Hugo", "Gustave Flaubert"],
          correctIndex: 2,
          explanation: "Victor Hugo a publié ce chef-d'œuvre de la littérature française en 1862."
        }
      ]
    },
    settings: {
      timeLimit: 60,
      allowRetry: true,
      showLeaderboard: true
    },
    stats: {
      playsCount: 0,
      completionsCount: 0,
      averageScore: 0
    }
  },
  {
    id: 'sample-wordsearch-1',
    title: 'Mots Mêlés : Animaux Sauvages',
    description: 'Retrouvez les 8 animaux sauvages cachés dans la grille interactive en ligne !',
    gameType: 'wordsearch',
    creatorName: 'Studio Abonnés',
    themeColor: 'emerald',
    createdAt: Date.now() - 86400000,
    data: {
      words: ["TIGRE", "LION", "ZEBRE", "GIRAFE", "OURS", "LOUP", "RENARD", "SINGE"],
      wordMedia: {
        "TIGRE": { definition: "Le plus grand félin sauvage d'Asie avec des rayures." },
        "LION": { definition: "Le roi de la savane avec sa crinière majestueuse." },
        "ZEBRE": { definition: "Équidé noir et blanc emblématique d'Afrique." },
        "GIRAFE": { definition: "Le plus grand mammifère terrestre au long cou." },
        "OURS": { definition: "Grand carnivore puissant friand de miel et de poissons." },
        "LOUP": { definition: "Canidé sauvage vivant et chassant en meute." },
        "RENARD": { definition: "Canidé rusé au pelage roux et à la queue touffue." },
        "SINGE": { definition: "Primate agile très habile dans les branches." }
      },
      hiddenWord: "SAFARI",
      hiddenWordClue: "Un grand voyage d'observation de la faune sauvage !",
      minGridSize: 12,
      shape: 'square',
      showFirstLetterClue: true,
      definitionsPosition: 'right',
      regenerateOnEachVisit: true
    },
    settings: {
      timeLimit: 120,
      allowRetry: true
    },
    stats: {
      playsCount: 0,
      completionsCount: 0
    }
  },
  {
    id: 'sample-hangman-1',
    title: 'Le Pendu : Les Merveilles du Monde',
    description: 'Devinez le nom des monuments et merveilles du monde lettre par lettre avant de perdre vos 6 vies.',
    gameType: 'hangman',
    creatorName: 'Studio Abonnés',
    themeColor: 'amber',
    createdAt: Date.now() - 3600000 * 5,
    data: [
      { word: "COLISEE", hint: "Amphithéâtre ovale situé au centre de Rome." },
      { word: "PYRAMIDE", hint: "Monument funéraire monumental de l'Égypte antique." },
      { word: "TOUR EIFFEL", hint: "Dame de fer emblématique de Paris." },
      { word: "TAJ MAHAL", hint: "Mausolée en marbre blanc situé en Inde." }
    ],
    settings: {
      allowRetry: true
    },
    stats: {
      playsCount: 0,
      completionsCount: 0
    }
  },
  {
    id: 'sample-memory-1',
    title: 'Memory : Capitales & Pays',
    description: 'Associez chaque capitale à son pays correspondant dans ce jeu de mémoire interactif.',
    gameType: 'memory',
    creatorName: 'Studio Abonnés',
    themeColor: 'violet',
    createdAt: Date.now() - 3600000 * 12,
    data: [
      { term: "France", match: "Paris" },
      { term: "Japon", match: "Tokyo" },
      { term: "Canada", match: "Ottawa" },
      { term: "Italie", match: "Rome" },
      { term: "Brésil", match: "Brasilia" },
      { term: "Espagne", match: "Madrid" }
    ],
    settings: {
      allowRetry: true
    },
    stats: {
      playsCount: 0,
      completionsCount: 0
    }
  },
  {
    id: 'sample-slidingpuzzle-1',
    title: 'Puzzle Coulissant : Ordre Numérique',
    description: 'Faites coulisser les pièces pour remettre les nombres dans le bon ordre de 1 à 8 !',
    gameType: 'slidingpuzzle',
    creatorName: 'Studio Abonnés',
    themeColor: 'orange',
    createdAt: Date.now() - 3600000 * 2,
    data: {
      items: ["1", "2", "3", "4", "5", "6", "7", "8"]
    },
    settings: {
      allowRetry: true
    },
    stats: {
      playsCount: 0,
      completionsCount: 0
    }
  }
];
