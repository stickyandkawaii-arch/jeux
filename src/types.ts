export type GameCategory = 'Mots' | 'Mémoire' | 'Logique' | 'Quiz';

export type GameType = 
  | 'wordsearch' 
  | 'quiz' 
  | 'hangman' 
  | 'crossword' 
  | 'scramble' 
  | 'memory' 
  | 'flashcards'
  | 'association'
  | 'categorization'
  | 'sudoku'
  | 'mathpuzzle'
  | 'sorting'
  | 'cryptogram'
  | 'decomposer'
  | 'bingo'
  | 'typing'
  | 'slidingpuzzle'
  | 'logigramme';

export interface GameItem {
  id: string;
  title: string;
  description: string;
  gameType: GameType;
  category?: GameCategory;
  shortCode?: string;
  creatorName: string;
  themeColor: string;
  createdAt: number;
  updatedAt?: number;
  data: any; // specific content depending on gameType
  settings?: {
    timeLimit?: number; // seconds
    allowRetry?: boolean;
    showLeaderboard?: boolean;
  };
  stats?: {
    playsCount: number;
    completionsCount: number;
    averageScore?: number;
  };
}

export interface PlayerScore {
  id: string;
  gameId: string;
  playerName: string;
  score: number;
  maxScore: number;
  timeSpentSeconds: number;
  completedAt: number;
  moves?: number;
}

export interface UploadedImage {
  id: string;
  shortId: string;
  name: string;
  url: string;
  sizeFormatted: string;
  createdAt: number;
  description?: string;
}
