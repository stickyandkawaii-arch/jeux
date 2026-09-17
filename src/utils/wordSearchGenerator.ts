export type WordSearchDirection = 'NW' | 'N' | 'NE' | 'W' | 'E' | 'SW' | 'S' | 'SE';

export type WordSearchShape = 'square' | 'circle' | 'x' | 'diamond' | 'pyramid' | 'smiley' | 'star' | 'cross';

export type EmptyCellsMode = 'colored_empty' | 'random_letters';

export type EmptyCellColor = 'amber' | 'slate' | 'sky' | 'lavender' | 'rose' | 'emerald';

export const EMPTY_CELL_STYLES: Record<string, {
  name: string;
  bgClass: string;
  borderClass: string;
  hexBg: string;
  hexBorder: string;
}> = {
  amber: {
    name: 'Ambre Doré',
    bgClass: 'bg-amber-100/70',
    borderClass: 'border-amber-200/80',
    hexBg: '#FEF3C7',
    hexBorder: '#FDE68A'
  },
  slate: {
    name: 'Ardoise Douce',
    bgClass: 'bg-slate-100/80',
    borderClass: 'border-slate-200/90',
    hexBg: '#F1F5F9',
    hexBorder: '#CBD5E1'
  },
  sky: {
    name: 'Bleu Ciel',
    bgClass: 'bg-sky-100/70',
    borderClass: 'border-sky-200/80',
    hexBg: '#E0F2FE',
    hexBorder: '#BAE6FD'
  },
  lavender: {
    name: 'Lavande Douce',
    bgClass: 'bg-purple-100/70',
    borderClass: 'border-purple-200/80',
    hexBg: '#F3E8FF',
    hexBorder: '#E9D5FF'
  },
  rose: {
    name: 'Rose Poudré',
    bgClass: 'bg-rose-100/70',
    borderClass: 'border-rose-200/80',
    hexBg: '#FFE4E6',
    hexBorder: '#FECDD3'
  },
  emerald: {
    name: 'Menthe Fraîche',
    bgClass: 'bg-emerald-100/70',
    borderClass: 'border-emerald-200/80',
    hexBg: '#D1FAE5',
    hexBorder: '#A7F3D0'
  },
};

export interface DirectionVector {
  dr: number;
  dc: number;
  label: string;
  arrow: string;
}

export const DIRECTION_MAP: Record<WordSearchDirection, DirectionVector> = {
  NW: { dr: -1, dc: -1, label: 'Haut-Gauche', arrow: '↖' },
  N:  { dr: -1, dc:  0, label: 'Haut',        arrow: '↑' },
  NE: { dr: -1, dc:  1, label: 'Haut-Droite', arrow: '↗' },
  W:  { dr:  0, dc: -1, label: 'Gauche',     arrow: '←' },
  E:  { dr:  0, dc:  1, label: 'Droite',     arrow: '→' },
  SW: { dr:  1, dc: -1, label: 'Bas-Gauche',  arrow: '↙' },
  S:  { dr:  1, dc:  0, label: 'Bas',         arrow: '↓' },
  SE: { dr:  1, dc:  1, label: 'Bas-Droite',  arrow: '↘' },
};

export const ALL_DIRECTIONS: WordSearchDirection[] = ['NW', 'N', 'NE', 'W', 'E', 'SW', 'S', 'SE'];

export const HIGHLIGHT_COLORS = [
  { bg: 'rgba(59, 130, 246, 0.45)', border: '#2563EB', text: '#1D4ED8' },  // Blue
  { bg: 'rgba(168, 85, 247, 0.45)', border: '#9333EA', text: '#7E22CE' }, // Purple
  { bg: 'rgba(236, 72, 153, 0.45)', border: '#DB2777', text: '#BE185D' }, // Pink
  { bg: 'rgba(16, 185, 129, 0.45)', border: '#059669', text: '#047857' }, // Emerald
  { bg: 'rgba(245, 158, 11, 0.45)', border: '#D97706', text: '#B45309' }, // Amber
  { bg: 'rgba(6, 182, 212, 0.45)',  border: '#0891B2', text: '#0E7490' }, // Cyan
  { bg: 'rgba(239, 68, 68, 0.45)',  border: '#DC2626', text: '#B91C1C' }, // Red
  { bg: 'rgba(139, 92, 246, 0.45)', border: '#7C3AED', text: '#6D28D9' }, // Violet
  { bg: 'rgba(20, 184, 166, 0.45)', border: '#0D9488', text: '#0F766E' }, // Teal
  { bg: 'rgba(249, 115, 22, 0.45)', border: '#EA580C', text: '#C2410C' }, // Orange
];

/**
 * Normalizes a word: upper case, optionally removing accents
 */
export function normalizeWord(word: string, removeAccents: boolean = true): string {
  if (!word) return '';
  let str = word.toUpperCase().trim();
  if (removeAccents) {
    str = str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  return str.replace(/[^A-ZÀ-ÖØ-ß]/g, '');
}

/**
 * Checks if a cell at (r, c) is inside the given shape mask for a grid of size x size
 */
export function isCellInShape(r: number, c: number, size: number, shape: WordSearchShape = 'square'): boolean {
  if (shape === 'square') return true;

  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const rx = Math.max(cx, 1);
  const ry = Math.max(cy, 1);
  const dx = (c - cx) / rx;
  const dy = (r - cy) / ry;

  switch (shape) {
    case 'circle': {
      return dx * dx + dy * dy <= 1.05;
    }
    case 'diamond': {
      return Math.abs(dx) + Math.abs(dy) <= 1.08;
    }
    case 'cross': {
      return Math.abs(dx) <= 0.38 || Math.abs(dy) <= 0.38;
    }
    case 'x': {
      return Math.abs(Math.abs(dx) - Math.abs(dy)) <= 0.38;
    }
    case 'pyramid': {
      if (dy < -0.95 || dy > 0.95) return false;
      const widthAtY = (dy + 1.05) * 0.55;
      return Math.abs(dx) <= widthAtY;
    }
    case 'smiley': {
      if (dx * dx + dy * dy > 1.05) return false;
      const leftEye = Math.hypot(dx - (-0.35), dy - (-0.3)) <= 0.16;
      const rightEye = Math.hypot(dx - 0.35, dy - (-0.3)) <= 0.16;
      if (leftEye || rightEye) return false;
      return true;
    }
    case 'star': {
      const dist = Math.hypot(dx, dy);
      if (dist > 1.05) return false;
      const angle = Math.atan2(dy, dx);
      const rMax = 0.58 + 0.42 * Math.cos(5 * angle - Math.PI / 2);
      return dist <= rMax * 1.15;
    }
    default:
      return true;
  }
}

export interface PlacedWordInfo {
  word: string;
  originalWord: string;
  cells: { r: number; c: number }[];
  start: { r: number; c: number };
  end: { r: number; c: number };
  direction: WordSearchDirection;
  color: { bg: string; border: string; text: string };
}

export interface GeneratedGridResult {
  grid: (string | null)[][];
  size: number;
  mask: boolean[][];
  placedWords: PlacedWordInfo[];
  unplacedWords: string[];
  hiddenWordCells: { r: number; c: number; letter: string; index: number }[];
  hiddenWord: string;
  uselessCells: { r: number; c: number }[];
  emptyCellsMode: EmptyCellsMode;
  emptyCellColor: EmptyCellColor;
}

export interface GenerateOptions {
  minGridSize?: number;
  allowedDirections?: WordSearchDirection[];
  shape?: WordSearchShape;
  hiddenWord?: string;
  removeAccents?: boolean;
  emptyCellsMode?: EmptyCellsMode;
  emptyCellColor?: EmptyCellColor;
}

/**
 * Generates a complete word search grid.
 * Because Math.random() is used throughout for position and direction selection,
 * every call generates a NEW, FRESH, UNIQUE version of the grid, with the words hidden in different places!
 */
export function generateWordSearchGrid(
  rawWords: string[],
  options: GenerateOptions = {}
): GeneratedGridResult {
  const removeAccents = options.removeAccents !== false;
  const emptyCellsMode: EmptyCellsMode = options.emptyCellsMode ?? (options.hiddenWord && options.hiddenWord.trim().length > 0 ? 'colored_empty' : 'colored_empty');
  const emptyCellColor: EmptyCellColor = options.emptyCellColor ?? 'amber';
  
  // Deduplicate and filter words
  const cleanWordObjects = rawWords
    .map(w => ({
      original: w.trim(),
      normalized: normalizeWord(w, removeAccents)
    }))
    .filter(o => o.normalized.length > 0);

  const cleanHiddenWord = normalizeWord(options.hiddenWord || '', removeAccents);
  const hasHiddenWord = cleanHiddenWord.length > 0;
  const allowedDirections = (options.allowedDirections && options.allowedDirections.length > 0)
    ? options.allowedDirections
    : ALL_DIRECTIONS;
  const shape = options.shape || 'square';

  // Total letters calculation
  const wordsLettersCount = cleanWordObjects.reduce((acc, w) => acc + w.normalized.length, 0);
  const totalLettersNeeded = wordsLettersCount + cleanHiddenWord.length;
  const maxWordLen = cleanWordObjects.reduce((max, w) => Math.max(max, w.normalized.length), 0);

  // Determine minimal starting grid size
  // Requirement: "Quand je fais avec mot caché, il faut que la taille s'adapte comme sur l'exemple pour éviter trop de cases inutiles (jamais plus de 15 cases inutiles)"
  let minStartSize: number;
  if (hasHiddenWord) {
    if (shape === 'square') {
      // In a square grid, minimal theoretical size is max(longestWord, ceil(sqrt(totalLettersNeeded)))
      minStartSize = Math.max(maxWordLen, Math.ceil(Math.sqrt(totalLettersNeeded)));
    } else {
      // Find smallest size for non-square shape that has enough active cells
      minStartSize = maxWordLen;
      while (minStartSize <= 25) {
        let active = 0;
        for (let r = 0; r < minStartSize; r++) {
          for (let c = 0; c < minStartSize; c++) {
            if (isCellInShape(r, c, minStartSize, shape)) active++;
          }
        }
        if (active >= totalLettersNeeded) break;
        minStartSize++;
      }
    }
  } else {
    // When no hidden word, respect options.minGridSize or default to reasonable size
    const requested = options.minGridSize || 10;
    minStartSize = Math.max(requested, maxWordLen + 1);
    if (shape !== 'square' && minStartSize < 10) {
      minStartSize = Math.max(minStartSize, 10);
    }
  }

  let currentSize = minStartSize;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const MAX_SIZE = 25;

  let bestResult: GeneratedGridResult | null = null;
  let bestUselessCount = Infinity;

  while (currentSize <= MAX_SIZE) {
    // If we already found a valid placement with <= 15 useless cells, return it
    if (hasHiddenWord && bestResult && bestResult.unplacedWords.length === 0 && bestResult.uselessCells.length <= 15) {
      return bestResult;
    }

    const attemptsForSize = hasHiddenWord ? 80 : 30;

    for (let attempt = 0; attempt < attemptsForSize; attempt++) {
      // 1. Build mask
      const mask: boolean[][] = [];
      let activeCellCount = 0;
      for (let r = 0; r < currentSize; r++) {
        mask[r] = [];
        for (let c = 0; c < currentSize; c++) {
          const inShape = isCellInShape(r, c, currentSize, shape);
          mask[r][c] = inShape;
          if (inShape) activeCellCount++;
        }
      }

      if (activeCellCount < totalLettersNeeded) {
        break; // Grid physically too small
      }

      // 2. Initialize empty grid
      const grid: (string | null)[][] = [];
      for (let r = 0; r < currentSize; r++) {
        grid[r] = [];
        for (let c = 0; c < currentSize; c++) {
          grid[r][c] = mask[r][c] ? '' : null;
        }
      }

      // Sort words by length descending for best packing
      const sortedWords = [...cleanWordObjects].sort((a, b) => b.normalized.length - a.normalized.length);
      const placedWordsList: PlacedWordInfo[] = [];
      const unplacedWordsList: string[] = [];

      for (let wordIdx = 0; wordIdx < sortedWords.length; wordIdx++) {
        const { original, normalized: word } = sortedWords[wordIdx];
        let placed = false;
        const maxTries = 200;

        for (let tryIdx = 0; tryIdx < maxTries; tryIdx++) {
          const dirKey = allowedDirections[Math.floor(Math.random() * allowedDirections.length)];
          const { dr, dc } = DIRECTION_MAP[dirKey];

          const startR = Math.floor(Math.random() * currentSize);
          const startC = Math.floor(Math.random() * currentSize);

          const endR = startR + dr * (word.length - 1);
          const endC = startC + dc * (word.length - 1);

          if (endR < 0 || endR >= currentSize || endC < 0 || endC >= currentSize) {
            continue;
          }

          let fits = true;
          const wordCells: { r: number; c: number }[] = [];
          for (let i = 0; i < word.length; i++) {
            const r = startR + dr * i;
            const c = startC + dc * i;
            if (!mask[r][c]) {
              fits = false;
              break;
            }
            const currentLetter = grid[r][c];
            if (currentLetter !== '' && currentLetter !== word[i]) {
              fits = false;
              break;
            }
            wordCells.push({ r, c });
          }

          if (fits) {
            for (let i = 0; i < word.length; i++) {
              grid[wordCells[i].r][wordCells[i].c] = word[i];
            }
            const color = HIGHLIGHT_COLORS[placedWordsList.length % HIGHLIGHT_COLORS.length];
            placedWordsList.push({
              word,
              originalWord: original,
              cells: wordCells,
              start: { r: startR, c: startC },
              end: { r: endR, c: endC },
              direction: dirKey,
              color
            });
            placed = true;
            break;
          }
        }

        if (!placed) {
          unplacedWordsList.push(original);
        }
      }

      // If all words successfully placed
      if (unplacedWordsList.length === 0) {
        // Collect empty active cells in natural reading order (left to right, top to bottom)
        const emptyCells: { r: number; c: number }[] = [];
        for (let r = 0; r < currentSize; r++) {
          for (let c = 0; c < currentSize; c++) {
            if (grid[r][c] === '') {
              emptyCells.push({ r, c });
            }
          }
        }

        // Place hidden word letters and handle empty/useless cells
        const hiddenWordCells: { r: number; c: number; letter: string; index: number }[] = [];
        const uselessCells: { r: number; c: number }[] = [];

        if (cleanHiddenWord.length > 0) {
          if (emptyCells.length >= cleanHiddenWord.length) {
            // Place hidden word letters in natural reading order into empty cells (as in image.png)
            for (let i = 0; i < cleanHiddenWord.length; i++) {
              const cell = emptyCells[i];
              grid[cell.r][cell.c] = cleanHiddenWord[i];
              hiddenWordCells.push({
                r: cell.r,
                c: cell.c,
                letter: cleanHiddenWord[i],
                index: i
              });
            }

            // Remaining cells outside placed words and hidden word become useless cells
            for (let i = cleanHiddenWord.length; i < emptyCells.length; i++) {
              const cell = emptyCells[i];
              if (emptyCellsMode === 'colored_empty') {
                grid[cell.r][cell.c] = ''; // Blank cell = useless colored cell!
              } else {
                grid[cell.r][cell.c] = alphabet[Math.floor(Math.random() * alphabet.length)];
              }
              uselessCells.push({ r: cell.r, c: cell.c });
            }

            const candidateResult: GeneratedGridResult = {
              grid,
              size: currentSize,
              mask,
              placedWords: placedWordsList,
              unplacedWords: [],
              hiddenWordCells,
              hiddenWord: cleanHiddenWord,
              uselessCells,
              emptyCellsMode,
              emptyCellColor
            };

            // Requirement: "jamais plus de 15 cases inutiles"
            // If uselessCells <= 15, we have found the optimal compact grid!
            if (uselessCells.length <= 15) {
              return candidateResult;
            }

            // Keep track of the best attempt with fewest useless cells
            if (uselessCells.length < bestUselessCount) {
              bestUselessCount = uselessCells.length;
              bestResult = candidateResult;
            }
          } else {
            // Need larger grid
            break;
          }
        } else {
          // No hidden word: all remaining cells handled according to emptyCellsMode
          for (let idx = 0; idx < emptyCells.length; idx++) {
            const cell = emptyCells[idx];
            if (emptyCellsMode === 'colored_empty') {
              grid[cell.r][cell.c] = '';
              uselessCells.push({ r: cell.r, c: cell.c });
            } else {
              grid[cell.r][cell.c] = alphabet[Math.floor(Math.random() * alphabet.length)];
            }
          }

          return {
            grid,
            size: currentSize,
            mask,
            placedWords: placedWordsList,
            unplacedWords: [],
            hiddenWordCells: [],
            hiddenWord: '',
            uselessCells,
            emptyCellsMode,
            emptyCellColor
          };
        }
      }

      // Track best attempt if some words unplaced
      if (!bestResult || unplacedWordsList.length < bestResult.unplacedWords.length) {
        bestResult = {
          grid,
          size: currentSize,
          mask,
          placedWords: placedWordsList,
          unplacedWords: unplacedWordsList,
          hiddenWordCells: [],
          hiddenWord: cleanHiddenWord,
          uselessCells: [],
          emptyCellsMode,
          emptyCellColor
        };
      }
    }

    // If we found a valid result with <= 15 useless cells, return it
    if (bestResult && bestResult.unplacedWords.length === 0 && bestResult.uselessCells.length <= 15) {
      return bestResult;
    }

    currentSize++;
  }

  // Fallback if max size exceeded: return best attempt with remaining cells filled
  if (bestResult) {
    for (let r = 0; r < bestResult.size; r++) {
      for (let c = 0; c < bestResult.size; c++) {
        if (bestResult.grid[r][c] === '') {
          bestResult.grid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
        }
      }
    }
    return bestResult;
  }

  // Emergency grid
  const fallbackSize = 10;
  const fallbackGrid: (string | null)[][] = Array(fallbackSize)
    .fill(null)
    .map(() => Array(fallbackSize).fill('A'));
  return {
    grid: fallbackGrid,
    size: fallbackSize,
    mask: Array(fallbackSize).fill(null).map(() => Array(fallbackSize).fill(true)),
    placedWords: [],
    unplacedWords: rawWords,
    hiddenWordCells: [],
    hiddenWord: cleanHiddenWord,
    uselessCells: [],
    emptyCellsMode,
    emptyCellColor
  };
}
