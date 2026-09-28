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
 * Normalizes allowed directions from user configuration or legacy format strings
 */
export function normalizeAllowedDirections(dirs?: any[]): WordSearchDirection[] {
  if (!dirs || !Array.isArray(dirs) || dirs.length === 0) return ALL_DIRECTIONS;
  const result: WordSearchDirection[] = [];
  for (const d of dirs) {
    if (typeof d !== 'string') continue;
    const upper = d.toUpperCase();
    if (ALL_DIRECTIONS.includes(upper as WordSearchDirection)) {
      result.push(upper as WordSearchDirection);
    } else {
      const lower = d.toLowerCase();
      if (lower === 'horizontal') {
        result.push('E', 'W');
      } else if (lower === 'vertical') {
        result.push('S', 'N');
      } else if (lower === 'diagonal') {
        result.push('SE', 'SW', 'NE', 'NW');
      }
    }
  }
  return result.length > 0 ? Array.from(new Set(result)) : ALL_DIRECTIONS;
}

/**
 * Checks if a candidate placement is parallel and immediately adjacent (side-by-side)
 * to an already placed word. This guarantees words are never trivial runs on adjacent rows or columns!
 */
export function isParallelOrAdjacentToExisting(
  candidateCells: { r: number; c: number }[],
  candidateDir: WordSearchDirection,
  placedWords: PlacedWordInfo[]
): boolean {
  const isHorizA = candidateDir === 'E' || candidateDir === 'W';
  const isVertA = candidateDir === 'S' || candidateDir === 'N';
  const isDiagSE_NW_A = candidateDir === 'SE' || candidateDir === 'NW';
  const isDiagNE_SW_A = candidateDir === 'NE' || candidateDir === 'SW';

  const rA_min = Math.min(...candidateCells.map(c => c.r));
  const rA_max = Math.max(...candidateCells.map(c => c.r));
  const cA_min = Math.min(...candidateCells.map(c => c.c));
  const cA_max = Math.max(...candidateCells.map(c => c.c));

  for (const placed of placedWords) {
    const isHorizB = placed.direction === 'E' || placed.direction === 'W';
    const isVertB = placed.direction === 'S' || placed.direction === 'N';
    const isDiagSE_NW_B = placed.direction === 'SE' || placed.direction === 'NW';
    const isDiagNE_SW_B = placed.direction === 'NE' || placed.direction === 'SW';

    const rB_min = Math.min(...placed.cells.map(c => c.r));
    const rB_max = Math.max(...placed.cells.map(c => c.r));
    const cB_min = Math.min(...placed.cells.map(c => c.c));
    const cB_max = Math.max(...placed.cells.map(c => c.c));

    // 1. Parallel Horizontal Words
    if (isHorizA && isHorizB) {
      const rA = candidateCells[0].r;
      const rB = placed.cells[0].r;
      const colOverlap = Math.max(cA_min, cB_min) <= Math.min(cA_max, cB_max) + 1;

      // Adjacent rows running side-by-side (e.g., row 2 and row 3)!
      if (Math.abs(rA - rB) === 1 && colOverlap) return true;

      // Same row without proper space
      if (rA === rB && Math.max(cA_min, cB_min) <= Math.min(cA_max, cB_max) + 1) {
        // Disallow touching on the same row unless clean single-letter cross (not possible for parallel)
        return true;
      }
    }

    // 2. Parallel Vertical Words
    if (isVertA && isVertB) {
      const cA = candidateCells[0].c;
      const cB = placed.cells[0].c;
      const rowOverlap = Math.max(rA_min, rB_min) <= Math.min(rA_max, rB_max) + 1;

      // Adjacent columns running side-by-side (e.g., col 4 and col 5)!
      if (Math.abs(cA - cB) === 1 && rowOverlap) return true;

      // Same column without space
      if (cA === cB && Math.max(rA_min, rB_min) <= Math.min(rA_max, rB_max) + 1) {
        return true;
      }
    }

    // 3. Parallel Diagonals (SE / NW)
    if (isDiagSE_NW_A && isDiagSE_NW_B) {
      const kA = candidateCells[0].r - candidateCells[0].c;
      const kB = placed.cells[0].r - placed.cells[0].c;
      if (Math.abs(kA - kB) <= 1) {
        const rowOverlap = Math.max(rA_min, rB_min) <= Math.min(rA_max, rB_max) + 1;
        if (rowOverlap) return true;
      }
    }

    // 4. Parallel Diagonals (NE / SW)
    if (isDiagNE_SW_A && isDiagNE_SW_B) {
      const kA = candidateCells[0].r + candidateCells[0].c;
      const kB = placed.cells[0].r + placed.cells[0].c;
      if (Math.abs(kA - kB) <= 1) {
        const rowOverlap = Math.max(rA_min, rB_min) <= Math.min(rA_max, rB_max) + 1;
        if (rowOverlap) return true;
      }
    }
  }

  return false;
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
  const seenWordKeys = new Set<string>();
  const cleanWordObjects = rawWords
    .map(w => ({
      original: w.trim(),
      normalized: normalizeWord(w, removeAccents)
    }))
    .filter(o => {
      if (o.normalized.length === 0) return false;
      const key = o.normalized.toUpperCase();
      if (seenWordKeys.has(key)) return false;
      seenWordKeys.add(key);
      return true;
    });

  const cleanHiddenWord = normalizeWord(options.hiddenWord || '', removeAccents);
  const hasHiddenWord = cleanHiddenWord.length > 0;
  const allowedDirections = normalizeAllowedDirections(options.allowedDirections);
  const shape = options.shape || 'square';

  // Total letters calculation
  const wordsLettersCount = cleanWordObjects.reduce((acc, w) => acc + w.normalized.length, 0);
  const totalLettersNeeded = wordsLettersCount + cleanHiddenWord.length;
  const maxWordLen = cleanWordObjects.reduce((max, w) => Math.max(max, w.normalized.length), 0);

  // Determine minimal starting grid size
  // Avoid overly cramped grids so words have breathing room and don't end up bunched up
  let minStartSize: number;
  if (hasHiddenWord) {
    if (shape === 'square') {
      const minBase = emptyCellsMode === 'colored_empty' ? 10 : (options.minGridSize || 12);
      minStartSize = Math.max(minBase, maxWordLen + 1, Math.ceil(Math.sqrt(totalLettersNeeded)));
    } else {
      minStartSize = Math.max(maxWordLen + 1, 10);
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
    // When no hidden word, respect options.minGridSize or default to comfortable 12x12
    const requested = options.minGridSize || 12;
    minStartSize = Math.max(requested, maxWordLen + 2, Math.ceil(Math.sqrt(totalLettersNeeded * 1.35)));
    if (shape !== 'square' && minStartSize < 12) {
      minStartSize = Math.max(minStartSize, 12);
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

    const attemptsForSize = hasHiddenWord ? 80 : 35;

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

      // Sort words by length descending for best placement foundation
      const sortedWords = [...cleanWordObjects].sort((a, b) => b.normalized.length - a.normalized.length);
      const placedWordsList: PlacedWordInfo[] = [];
      const unplacedWordsList: string[] = [];
      const dirUsageCount: Record<string, number> = {};
      for (const d of allowedDirections) dirUsageCount[d] = 0;

      for (let wordIdx = 0; wordIdx < sortedWords.length; wordIdx++) {
        const { original, normalized: word } = sortedWords[wordIdx];
        let placed = false;

        // Balance direction usage: sort allowedDirections by usage count ascending, with tie-break randomization
        const prioritizedDirs = [...allowedDirections].sort((a, b) => {
          const countDiff = (dirUsageCount[a] || 0) - (dirUsageCount[b] || 0);
          return countDiff !== 0 ? countDiff : (Math.random() - 0.5);
        });

        let bestCandidate: {
          wordCells: { r: number; c: number }[];
          startR: number;
          startC: number;
          endR: number;
          endC: number;
          dirKey: WordSearchDirection;
          score: number;
        } | null = null;

        for (const dirKey of prioritizedDirs) {
          const { dr, dc } = DIRECTION_MAP[dirKey];
          const maxTriesForDir = 45;

          for (let tryIdx = 0; tryIdx < maxTriesForDir; tryIdx++) {
            const startR = Math.floor(Math.random() * currentSize);
            const startC = Math.floor(Math.random() * currentSize);

            const endR = startR + dr * (word.length - 1);
            const endC = startC + dc * (word.length - 1);

            if (endR < 0 || endR >= currentSize || endC < 0 || endC >= currentSize) {
              continue;
            }

            let fits = true;
            let intersections = 0;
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
              if (currentLetter === word[i]) {
                intersections++;
              }
              wordCells.push({ r, c });
            }

            if (!fits) continue;

            // Reject candidate if it runs parallel and immediately adjacent (side-by-side) to any placed word
            if (isParallelOrAdjacentToExisting(wordCells, dirKey, placedWordsList)) {
              continue;
            }

            const dirUsage = dirUsageCount[dirKey] || 0;
            const score = 100 + (intersections * 30) - (dirUsage * 15) + Math.floor(Math.random() * 10);

            if (!bestCandidate || score > bestCandidate.score) {
              bestCandidate = {
                wordCells,
                startR,
                startC,
                endR,
                endC,
                dirKey,
                score
              };
              if (intersections > 0 && dirUsage === 0) {
                break;
              }
            }
          }

          if (bestCandidate && bestCandidate.score >= 125) {
            break;
          }
        }

        if (bestCandidate) {
          for (let i = 0; i < word.length; i++) {
            grid[bestCandidate.wordCells[i].r][bestCandidate.wordCells[i].c] = word[i];
          }
          const color = HIGHLIGHT_COLORS[placedWordsList.length % HIGHLIGHT_COLORS.length];
          placedWordsList.push({
            word,
            originalWord: original,
            cells: bestCandidate.wordCells,
            start: { r: bestCandidate.startR, c: bestCandidate.startC },
            end: { r: bestCandidate.endR, c: bestCandidate.endC },
            direction: bestCandidate.dirKey,
            color
          });
          dirUsageCount[bestCandidate.dirKey] = (dirUsageCount[bestCandidate.dirKey] || 0) + 1;
          placed = true;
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
            const K = cleanHiddenWord.length;
            const M = emptyCells.length;

            // Distribute the K hidden word letters across the M available empty cells
            // so they are nicely spread across top, middle, and bottom of the grid
            // rather than all clumped in the first top corner.
            const chosenIndices: number[] = [];
            for (let i = 0; i < K; i++) {
              const segStart = Math.floor(i * M / K);
              const segEnd = Math.floor((i + 1) * M / K) - 1;
              const minIdx = chosenIndices.length > 0 ? chosenIndices[chosenIndices.length - 1] + 1 : segStart;
              const maxIdx = Math.max(minIdx, segEnd);
              const pick = minIdx + Math.floor(Math.random() * (maxIdx - minIdx + 1));
              chosenIndices.push(Math.min(pick, M - 1));
            }

            const chosenSet = new Set(chosenIndices);

            // Assign hidden word letters and useless cells
            let letterIdx = 0;
            for (let idx = 0; idx < M; idx++) {
              const cell = emptyCells[idx];
              if (chosenSet.has(idx) && letterIdx < K) {
                const char = cleanHiddenWord[letterIdx];
                grid[cell.r][cell.c] = char;
                hiddenWordCells.push({
                  r: cell.r,
                  c: cell.c,
                  letter: char,
                  index: letterIdx
                });
                letterIdx++;
              } else {
                // Useless cell
                if (emptyCellsMode === 'colored_empty') {
                  grid[cell.r][cell.c] = ''; // Blank cell = useless colored cell!
                } else {
                  grid[cell.r][cell.c] = alphabet[Math.floor(Math.random() * alphabet.length)];
                }
                uselessCells.push({ r: cell.r, c: cell.c });
              }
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
            // If uselessCells <= 15, we have found an optimal compact grid!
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

  // Fallback if max size reached: return best valid attempt preserving emptyCellsMode
  if (bestResult) {
    if (bestResult.emptyCellsMode === 'random_letters') {
      for (let r = 0; r < bestResult.size; r++) {
        for (let c = 0; c < bestResult.size; c++) {
          if (bestResult.grid[r][c] === '') {
            bestResult.grid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
          }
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
