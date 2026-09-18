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
  }
];

