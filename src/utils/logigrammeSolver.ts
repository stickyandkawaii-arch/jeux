export type LogigrammeDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export const LOGIGRAMME_DIFFICULTIES: LogigrammeDifficulty[] = [
  'easy',
  'medium',
  'hard',
  'expert',
];

export interface DifficultyMeta {
  id: LogigrammeDifficulty;
  label: string;
  timeEstimate: string;
  description: string;
  autoExcludeDefault: boolean;
  allowAutoAssist: boolean;
  allowHints: boolean;
}

export const LOGIGRAMME_DIFFICULTY_META: Record<LogigrammeDifficulty, DifficultyMeta> = {
  easy: {
    id: 'easy',
    label: 'Facile',
    timeEstimate: '3 à 5 min',
    description:
      'Indices directs et explicites, associations positives, exclusions simples et aides disponibles.',
    autoExcludeDefault: true,
    allowAutoAssist: true,
    allowHints: true,
  },
  medium: {
    id: 'medium',
    label: 'Intermédiaire',
    timeEstimate: '5 à 10 min',
    description:
      'Mélange d’indices directs et indirects, exclusions multiples et croisements entre plusieurs indices.',
    autoExcludeDefault: false,
    allowAutoAssist: true,
    allowHints: true,
  },
  hard: {
    id: 'hard',
    label: 'Difficile',
    timeEstimate: '10 à 20 min',
    description:
      'Très peu d’associations directes, indices conditionnels, relations chronologiques et déductions croisées.',
    autoExcludeDefault: false,
    allowAutoAssist: true,
    allowHints: true,
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    timeEstimate: '20 à 40 min',
    description:
      'Déductions complexes multi-étapes, conditions imbriquées, chronologie et élimination sans aide automatique.',
    autoExcludeDefault: false,
    allowAutoAssist: false,
    allowHints: false,
  },
};

export interface LogigrammeCategory {
  name: string;
  items: string[];
  isOrdered?: boolean;
}

export interface EntityRef {
  category: string;
  item: string;
}

export type LogigrammeConstraint =
  | { type: 'equals'; a: EntityRef; b: EntityRef }
  | { type: 'not_equals'; a: EntityRef; b: EntityRef }
  | { type: 'all_different'; entities: EntityRef[] }
  | { type: 'before'; a: EntityRef; b: EntityRef; orderCategory: string }
  | { type: 'after'; a: EntityRef; b: EntityRef; orderCategory: string }
  | { type: 'immediately_before'; a: EntityRef; b: EntityRef; orderCategory: string }
  | { type: 'immediately_after'; a: EntityRef; b: EntityRef; orderCategory: string }
  | {
      type: 'exact_offset';
      a: EntityRef;
      b: EntityRef;
      orderCategory: string;
      offset: number;
    }
  | {
      type: 'between';
      target: EntityRef;
      first: EntityRef;
      second: EntityRef;
      orderCategory: string;
    }
  | {
      type: 'either_or_pair';
      left: [EntityRef, EntityRef];
      right: [EntityRef, EntityRef];
    }
  | { type: 'xor'; a: LogigrammeConstraint; b: LogigrammeConstraint }
  | { type: 'implies'; condition: LogigrammeConstraint; then: LogigrammeConstraint }
  | { type: 'and'; constraints: LogigrammeConstraint[] }
  | { type: 'or'; constraints: LogigrammeConstraint[] }
  | { type: 'not'; constraint: LogigrammeConstraint }
  | { type: 'exact_true_count'; count: number; constraints: LogigrammeConstraint[] };

export interface LogigrammeClue {
  id: string;
  text: string;
  constraint?: LogigrammeConstraint | null;
}

export interface LogigrammeDifficultyConfig {
  enabled: boolean;
  clues: LogigrammeClue[];
  hints: string[];
}

export type LogigrammeSolutionRow = Record<string, string>;

export interface LogigrammeData {
  version?: number;
  storyIntro: string;
  conclusion: string;
  revealImageUrl: string;
  categories: LogigrammeCategory[];
  solution: LogigrammeSolutionRow[];
  difficulties: Record<LogigrammeDifficulty, LogigrammeDifficultyConfig>;
  isLegacy?: boolean;
}

export interface SolverVerificationResult {
  difficulty: LogigrammeDifficulty;
  status:
    | 'unique_matches_solution'
    | 'unique_mismatch_solution'
    | 'multiple_solutions'
    | 'no_solution'
    | 'no_constraints'
    | 'invalid_structure'
    | 'timed_out';
  solutionCount: number;
  totalClues: number;
  constrainedClues: number;
  unconstrainedClueIndices: number[];
  contradictingClueIndices: number[];
  structureErrors: string[];
  foundSolution?: LogigrammeSolutionRow[];
  exploredNodes: number;
  durationMs: number;
  summary: string;
}

// ============================================================================
// INTERNAL FAST BITMASK SOLVER (Supports 2..6 categories × 3..8 items)
// ============================================================================

interface CompiledRef {
  c: number;
  i: number;
}

type CompiledConstraint =
  | { type: 'equals'; a: CompiledRef; b: CompiledRef }
  | { type: 'not_equals'; a: CompiledRef; b: CompiledRef }
  | { type: 'all_different'; entities: CompiledRef[] }
  | { type: 'before'; a: CompiledRef; b: CompiledRef; oc: number }
  | { type: 'after'; a: CompiledRef; b: CompiledRef; oc: number }
  | { type: 'immediately_before'; a: CompiledRef; b: CompiledRef; oc: number }
  | { type: 'immediately_after'; a: CompiledRef; b: CompiledRef; oc: number }
  | { type: 'exact_offset'; a: CompiledRef; b: CompiledRef; oc: number; offset: number }
  | {
      type: 'between';
      target: CompiledRef;
      first: CompiledRef;
      second: CompiledRef;
      oc: number;
    }
  | {
      type: 'either_or_pair';
      left: [CompiledRef, CompiledRef];
      right: [CompiledRef, CompiledRef];
    }
  | { type: 'xor'; a: CompiledConstraint; b: CompiledConstraint }
  | { type: 'implies'; condition: CompiledConstraint; then: CompiledConstraint }
  | { type: 'and'; constraints: CompiledConstraint[] }
  | { type: 'or'; constraints: CompiledConstraint[] }
  | { type: 'not'; constraint: CompiledConstraint }
  | { type: 'exact_true_count'; count: number; constraints: CompiledConstraint[] };

const POPCOUNT = new Uint8Array(256);
const LOWEST_BIT_IDX = new Int8Array(256);
const HIGHEST_BIT_IDX = new Int8Array(256);

for (let m = 0; m < 256; m++) {
  let c = 0;
  let lo = -1;
  let hi = -1;
  for (let b = 0; b < 8; b++) {
    if (m & (1 << b)) {
      c++;
      if (lo === -1) lo = b;
      hi = b;
    }
  }
  POPCOUNT[m] = c;
  LOWEST_BIT_IDX[m] = lo;
  HIGHEST_BIT_IDX[m] = hi;
}

function normKey(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function compileRef(
  ref: EntityRef | undefined,
  categories: LogigrammeCategory[],
  errors: string[],
  context: string
): CompiledRef | null {
  if (!ref || typeof ref.category !== 'string' || typeof ref.item !== 'string') {
    errors.push(`${context} : référence d'entité incomplète.`);
    return null;
  }
  const catIdx = categories.findIndex((c) => normKey(c.name) === normKey(ref.category));
  if (catIdx === -1) {
    errors.push(`${context} : catégorie inconnue « ${ref.category} ».`);
    return null;
  }
  const itemIdx = categories[catIdx].items.findIndex(
    (it) => normKey(it) === normKey(ref.item)
  );
  if (itemIdx === -1) {
    errors.push(
      `${context} : élément inconnu « ${ref.item} » dans la catégorie « ${categories[catIdx].name} ».`
    );
    return null;
  }
  return { c: catIdx, i: itemIdx };
}

function compileOrderCat(
  orderCategory: string | undefined,
  categories: LogigrammeCategory[],
  errors: string[],
  context: string
): number {
  if (!orderCategory) {
    errors.push(`${context} : catégorie d'ordre manquante.`);
    return -1;
  }
  const oc = categories.findIndex((c) => normKey(c.name) === normKey(orderCategory));
  if (oc === -1) {
    errors.push(`${context} : catégorie d'ordre inconnue « ${orderCategory} ».`);
  }
  return oc;
}

function compileConstraint(
  raw: LogigrammeConstraint,
  categories: LogigrammeCategory[],
  errors: string[],
  context: string
): CompiledConstraint | null {
  if (!raw || typeof raw !== 'object' || !('type' in raw)) {
    errors.push(`${context} : contrainte invalide.`);
    return null;
  }

  switch (raw.type) {
    case 'equals':
    case 'not_equals': {
      const a = compileRef(raw.a, categories, errors, context);
      const b = compileRef(raw.b, categories, errors, context);
      return a && b ? { type: raw.type, a, b } : null;
    }
    case 'all_different': {
      if (!Array.isArray(raw.entities) || raw.entities.length < 2) {
        errors.push(`${context} : all_different nécessite au moins 2 entités.`);
        return null;
      }
      const entities = raw.entities
        .map((e) => compileRef(e, categories, errors, context))
        .filter((x): x is CompiledRef => Boolean(x));
      return entities.length === raw.entities.length
        ? { type: 'all_different', entities }
        : null;
    }
    case 'before':
    case 'after':
    case 'immediately_before':
    case 'immediately_after': {
      const a = compileRef(raw.a, categories, errors, context);
      const b = compileRef(raw.b, categories, errors, context);
      const oc = compileOrderCat(raw.orderCategory, categories, errors, context);
      return a && b && oc >= 0 ? { type: raw.type, a, b, oc } : null;
    }
    case 'exact_offset': {
      const a = compileRef(raw.a, categories, errors, context);
      const b = compileRef(raw.b, categories, errors, context);
      const oc = compileOrderCat(raw.orderCategory, categories, errors, context);
      const offset = Number(raw.offset);
      if (!Number.isFinite(offset) || !Number.isInteger(offset)) {
        errors.push(`${context} : offset doit être un entier.`);
        return null;
      }
      return a && b && oc >= 0 ? { type: 'exact_offset', a, b, oc, offset } : null;
    }
    case 'between': {
      const target = compileRef(raw.target, categories, errors, context);
      const first = compileRef(raw.first, categories, errors, context);
      const second = compileRef(raw.second, categories, errors, context);
      const oc = compileOrderCat(raw.orderCategory, categories, errors, context);
      return target && first && second && oc >= 0
        ? { type: 'between', target, first, second, oc }
        : null;
    }
    case 'either_or_pair': {
      if (!Array.isArray(raw.left) || raw.left.length !== 2 || !Array.isArray(raw.right) || raw.right.length !== 2) {
        errors.push(`${context} : either_or_pair nécessite deux paires d'entités.`);
        return null;
      }
      const l0 = compileRef(raw.left[0], categories, errors, context);
      const l1 = compileRef(raw.left[1], categories, errors, context);
      const r0 = compileRef(raw.right[0], categories, errors, context);
      const r1 = compileRef(raw.right[1], categories, errors, context);
      return l0 && l1 && r0 && r1
        ? { type: 'either_or_pair', left: [l0, l1], right: [r0, r1] }
        : null;
    }
    case 'xor': {
      const a = compileConstraint(raw.a, categories, errors, context);
      const b = compileConstraint(raw.b, categories, errors, context);
      return a && b ? { type: 'xor', a, b } : null;
    }
    case 'implies': {
      const condition = compileConstraint(raw.condition, categories, errors, context);
      const thenC = compileConstraint(raw.then, categories, errors, context);
      return condition && thenC ? { type: 'implies', condition, then: thenC } : null;
    }
    case 'and':
    case 'or': {
      if (!Array.isArray(raw.constraints) || raw.constraints.length === 0) {
        errors.push(`${context} : ${raw.type} nécessite au moins une sous-contrainte.`);
        return null;
      }
      const list = raw.constraints
        .map((c) => compileConstraint(c, categories, errors, context))
        .filter((x): x is CompiledConstraint => Boolean(x));
      return list.length === raw.constraints.length ? { type: raw.type, constraints: list } : null;
    }
    case 'not': {
      const inner = compileConstraint(raw.constraint, categories, errors, context);
      return inner ? { type: 'not', constraint: inner } : null;
    }
    case 'exact_true_count': {
      if (!Array.isArray(raw.constraints) || raw.constraints.length === 0) {
        errors.push(`${context} : exact_true_count nécessite au moins une affirmation.`);
        return null;
      }
      const count = Number(raw.count);
      if (!Number.isInteger(count) || count < 0 || count > raw.constraints.length) {
        errors.push(`${context} : count invalide pour exact_true_count.`);
        return null;
      }
      const list = raw.constraints
        .map((c) => compileConstraint(c, categories, errors, context))
        .filter((x): x is CompiledConstraint => Boolean(x));
      return list.length === raw.constraints.length
        ? { type: 'exact_true_count', count, constraints: list }
        : null;
    }
    default:
      errors.push(`${context} : type de contrainte inconnu.`);
      return null;
  }
}

interface SolverState {
  C: number;
  N: number;
  // rowDom[c * N + r] = bitmask of possible item indices for (cat c, row r)
  rowDom: Uint8Array;
  // itemDom[c * N + i] = bitmask of possible row indices for (cat c, item i)
  itemDom: Uint8Array;
}

function createInitialState(C: number, N: number): SolverState {
  const allMask = (1 << N) - 1;
  const rowDom = new Uint8Array(C * N);
  const itemDom = new Uint8Array(C * N);
  for (let r = 0; r < N; r++) {
    rowDom[r] = 1 << r;
    itemDom[r] = 1 << r;
  }
  for (let c = 1; c < C; c++) {
    for (let k = 0; k < N; k++) {
      rowDom[c * N + k] = allMask;
      itemDom[c * N + k] = allMask;
    }
  }
  return { C, N, rowDom, itemDom };
}

function cloneState(s: SolverState): SolverState {
  return {
    C: s.C,
    N: s.N,
    rowDom: new Uint8Array(s.rowDom),
    itemDom: new Uint8Array(s.itemDom),
  };
}

function setPairForbidden(s: SolverState, c: number, r: number, i: number): number {
  // Returns -1 on contradiction, 0 on no-op, 1 on change
  const rIdx = c * s.N + r;
  const iIdx = c * s.N + i;
  const bitI = 1 << i;
  const bitR = 1 << r;
  if (!(s.rowDom[rIdx] & bitI) && !(s.itemDom[iIdx] & bitR)) return 0;

  s.rowDom[rIdx] &= ~bitI;
  s.itemDom[iIdx] &= ~bitR;
  if (s.rowDom[rIdx] === 0 || s.itemDom[iIdx] === 0) return -1;
  return 1;
}

function restrictItemRows(s: SolverState, c: number, i: number, allowedRowsMask: number): number {
  const current = s.itemDom[c * s.N + i];
  const next = current & allowedRowsMask;
  if (next === 0) return -1;
  if (next === current) return 0;
  let removed = current & ~next;
  while (removed) {
    const r = LOWEST_BIT_IDX[removed];
    removed &= removed - 1;
    if (setPairForbidden(s, c, r, i) < 0) return -1;
  }
  return 1;
}

function restrictRowItems(s: SolverState, c: number, r: number, allowedItemsMask: number): number {
  const current = s.rowDom[c * s.N + r];
  const next = current & allowedItemsMask;
  if (next === 0) return -1;
  if (next === current) return 0;
  let removed = current & ~next;
  while (removed) {
    const i = LOWEST_BIT_IDX[removed];
    removed &= removed - 1;
    if (setPairForbidden(s, c, r, i) < 0) return -1;
  }
  return 1;
}

function propagateBijections(s: SolverState): number {
  // Returns -1 contradiction, 0 unchanged, 1 changed
  let anyChanged = 0;
  let loop = true;
  while (loop) {
    loop = false;
    for (let c = 1; c < s.C; c++) {
      const base = c * s.N;
      // Naked singles: if row r has only item i, eliminate i from all other rows
      for (let r = 0; r < s.N; r++) {
        const mask = s.rowDom[base + r];
        if (mask === 0) return -1;
        if (POPCOUNT[mask] === 1) {
          const i = LOWEST_BIT_IDX[mask];
          const res = restrictItemRows(s, c, i, 1 << r);
          if (res < 0) return -1;
          if (res > 0) {
            anyChanged = 1;
            loop = true;
          }
        }
      }
      // Hidden singles: if item i has only row r, eliminate all other items from row r
      for (let i = 0; i < s.N; i++) {
        const mask = s.itemDom[base + i];
        if (mask === 0) return -1;
        if (POPCOUNT[mask] === 1) {
          const r = LOWEST_BIT_IDX[mask];
          const res = restrictRowItems(s, c, r, 1 << i);
          if (res < 0) return -1;
          if (res > 0) {
            anyChanged = 1;
            loop = true;
          }
        }
      }
    }
  }
  return anyChanged;
}

function getPossibleRanksMask(s: SolverState, ref: CompiledRef, oc: number): number {
  let rows = s.itemDom[ref.c * s.N + ref.i];
  let rankMask = 0;
  const ocBase = oc * s.N;
  while (rows) {
    const r = LOWEST_BIT_IDX[rows];
    rows &= rows - 1;
    rankMask |= s.rowDom[ocBase + r];
  }
  return rankMask;
}

function restrictEntityToRanks(
  s: SolverState,
  ref: CompiledRef,
  oc: number,
  allowedRanksMask: number
): number {
  if (allowedRanksMask === 0) return -1;
  let rows = s.itemDom[ref.c * s.N + ref.i];
  let validRows = 0;
  const ocBase = oc * s.N;
  while (rows) {
    const r = LOWEST_BIT_IDX[rows];
    rows &= rows - 1;
    if (s.rowDom[ocBase + r] & allowedRanksMask) {
      validRows |= 1 << r;
    }
  }
  let changed = restrictItemRows(s, ref.c, ref.i, validRows);
  if (changed < 0) return -1;
  // If entity is fixed to a single row, restrict that row's rank domain directly!
  const finalRows = s.itemDom[ref.c * s.N + ref.i];
  if (POPCOUNT[finalRows] === 1) {
    const r = LOWEST_BIT_IDX[finalRows];
    const rRes = restrictRowItems(s, oc, r, allowedRanksMask);
    if (rRes < 0) return -1;
    if (rRes > 0) changed = 1;
  }
  return changed;
}

type TriBool = 'true' | 'false' | 'unknown';

function evalConstraint(s: SolverState, c: CompiledConstraint): TriBool {
  switch (c.type) {
    case 'equals': {
      const mA = s.itemDom[c.a.c * s.N + c.a.i];
      const mB = s.itemDom[c.b.c * s.N + c.b.i];
      if ((mA & mB) === 0) return 'false';
      if (POPCOUNT[mA] === 1 && mA === mB) return 'true';
      return 'unknown';
    }
    case 'not_equals': {
      const mA = s.itemDom[c.a.c * s.N + c.a.i];
      const mB = s.itemDom[c.b.c * s.N + c.b.i];
      if ((mA & mB) === 0) return 'true';
      if (POPCOUNT[mA] === 1 && mA === mB) return 'false';
      return 'unknown';
    }
    case 'all_different': {
      let allTrue = true;
      for (let i = 0; i < c.entities.length; i++) {
        for (let j = i + 1; j < c.entities.length; j++) {
          const mA = s.itemDom[c.entities[i].c * s.N + c.entities[i].i];
          const mB = s.itemDom[c.entities[j].c * s.N + c.entities[j].i];
          if (POPCOUNT[mA] === 1 && mA === mB) return 'false';
          if ((mA & mB) !== 0) allTrue = false;
        }
      }
      return allTrue ? 'true' : 'unknown';
    }
    case 'before': {
      const rA = getPossibleRanksMask(s, c.a, c.oc);
      const rB = getPossibleRanksMask(s, c.b, c.oc);
      if (rA === 0 || rB === 0) return 'false';
      if (HIGHEST_BIT_IDX[rA] < LOWEST_BIT_IDX[rB]) return 'true';
      if (LOWEST_BIT_IDX[rA] >= HIGHEST_BIT_IDX[rB]) return 'false';
      return 'unknown';
    }
    case 'after': {
      const rA = getPossibleRanksMask(s, c.a, c.oc);
      const rB = getPossibleRanksMask(s, c.b, c.oc);
      if (rA === 0 || rB === 0) return 'false';
      if (LOWEST_BIT_IDX[rA] > HIGHEST_BIT_IDX[rB]) return 'true';
      if (HIGHEST_BIT_IDX[rA] <= LOWEST_BIT_IDX[rB]) return 'false';
      return 'unknown';
    }
    case 'immediately_before':
    case 'immediately_after':
    case 'exact_offset': {
      const offset =
        c.type === 'immediately_before'
          ? -1
          : c.type === 'immediately_after'
          ? 1
          : c.offset;
      const rA = getPossibleRanksMask(s, c.a, c.oc);
      const rB = getPossibleRanksMask(s, c.b, c.oc);
      if (rA === 0 || rB === 0) return 'false';
      if (POPCOUNT[rA] === 1 && POPCOUNT[rB] === 1) {
        return LOWEST_BIT_IDX[rA] - LOWEST_BIT_IDX[rB] === offset ? 'true' : 'false';
      }
      // Check if any valid pair exists
      const shiftedB = offset >= 0 ? rB << offset : rB >> -offset;
      if ((rA & shiftedB) === 0) return 'false';
      return 'unknown';
    }
    case 'between': {
      const v1 = evalConstraint(s, { type: 'before', a: c.first, b: c.target, oc: c.oc });
      if (v1 === 'false') return 'false';
      const v2 = evalConstraint(s, { type: 'before', a: c.target, b: c.second, oc: c.oc });
      if (v2 === 'false') return 'false';
      return v1 === 'true' && v2 === 'true' ? 'true' : 'unknown';
    }
    case 'either_or_pair': {
      const [l0, l1] = c.left;
      const [r0, r1] = c.right;
      const distinctL = evalConstraint(s, { type: 'not_equals', a: l0, b: l1 });
      const distinctR = evalConstraint(s, { type: 'not_equals', a: r0, b: r1 });
      if (distinctL === 'false' || distinctR === 'false') return 'false';

      const opt1A = evalConstraint(s, { type: 'equals', a: l0, b: r0 });
      const opt1B = evalConstraint(s, { type: 'equals', a: l1, b: r1 });
      const opt1: TriBool =
        opt1A === 'false' || opt1B === 'false'
          ? 'false'
          : opt1A === 'true' && opt1B === 'true'
          ? 'true'
          : 'unknown';

      const opt2A = evalConstraint(s, { type: 'equals', a: l0, b: r1 });
      const opt2B = evalConstraint(s, { type: 'equals', a: l1, b: r0 });
      const opt2: TriBool =
        opt2A === 'false' || opt2B === 'false'
          ? 'false'
          : opt2A === 'true' && opt2B === 'true'
          ? 'true'
          : 'unknown';

      if (opt1 === 'false' && opt2 === 'false') return 'false';
      if ((opt1 === 'true' || opt2 === 'true') && distinctL === 'true' && distinctR === 'true') {
        return 'true';
      }
      return 'unknown';
    }
    case 'xor': {
      const vA = evalConstraint(s, c.a);
      const vB = evalConstraint(s, c.b);
      if (vA === 'true' && vB === 'true') return 'false';
      if (vA === 'false' && vB === 'false') return 'false';
      if ((vA === 'true' && vB === 'false') || (vA === 'false' && vB === 'true')) return 'true';
      return 'unknown';
    }
    case 'implies': {
      const vCond = evalConstraint(s, c.condition);
      const vThen = evalConstraint(s, c.then);
      if (vCond === 'false' || vThen === 'true') return 'true';
      if (vCond === 'true' && vThen === 'false') return 'false';
      return 'unknown';
    }
    case 'and': {
      let allTrue = true;
      for (const sub of c.constraints) {
        const v = evalConstraint(s, sub);
        if (v === 'false') return 'false';
        if (v === 'unknown') allTrue = false;
      }
      return allTrue ? 'true' : 'unknown';
    }
    case 'or': {
      let allFalse = true;
      for (const sub of c.constraints) {
        const v = evalConstraint(s, sub);
        if (v === 'true') return 'true';
        if (v === 'unknown') allFalse = false;
      }
      return allFalse ? 'false' : 'unknown';
    }
    case 'not': {
      const v = evalConstraint(s, c.constraint);
      return v === 'true' ? 'false' : v === 'false' ? 'true' : 'unknown';
    }
    case 'exact_true_count': {
      let trues = 0;
      let unknowns = 0;
      for (const sub of c.constraints) {
        const v = evalConstraint(s, sub);
        if (v === 'true') trues++;
        else if (v === 'unknown') unknowns++;
      }
      if (trues > c.count || trues + unknowns < c.count) return 'false';
      if (unknowns === 0 && trues === c.count) return 'true';
      return 'unknown';
    }
  }
}

function propagateConstraint(s: SolverState, c: CompiledConstraint): number {
  // Returns -1 on contradiction, 0 unchanged, 1 changed
  const status = evalConstraint(s, c);
  if (status === 'false') return -1;
  if (status === 'true') return 0;

  const allMask = (1 << s.N) - 1;
  let changed = 0;

  switch (c.type) {
    case 'equals': {
      const common = s.itemDom[c.a.c * s.N + c.a.i] & s.itemDom[c.b.c * s.N + c.b.i];
      if (common === 0) return -1;
      const r1 = restrictItemRows(s, c.a.c, c.a.i, common);
      if (r1 < 0) return -1;
      const r2 = restrictItemRows(s, c.b.c, c.b.i, common);
      if (r2 < 0) return -1;
      return r1 | r2;
    }
    case 'not_equals': {
      const mA = s.itemDom[c.a.c * s.N + c.a.i];
      const mB = s.itemDom[c.b.c * s.N + c.b.i];
      if (POPCOUNT[mA] === 1) {
        const res = restrictItemRows(s, c.b.c, c.b.i, ~mA & allMask);
        if (res < 0) return -1;
        changed |= res;
      }
      if (POPCOUNT[mB] === 1) {
        const res = restrictItemRows(s, c.a.c, c.a.i, ~mB & allMask);
        if (res < 0) return -1;
        changed |= res;
      }
      return changed;
    }
    case 'all_different': {
      for (let i = 0; i < c.entities.length; i++) {
        for (let j = i + 1; j < c.entities.length; j++) {
          const res = propagateConstraint(s, {
            type: 'not_equals',
            a: c.entities[i],
            b: c.entities[j],
          });
          if (res < 0) return -1;
          changed |= res;
        }
      }
      return changed;
    }
    case 'before': {
      // a < b implies a !== b and rank(a) <= max(b)-1, rank(b) >= min(a)+1
      const ne = propagateConstraint(s, { type: 'not_equals', a: c.a, b: c.b });
      if (ne < 0) return -1;
      changed |= ne;
      const rA = getPossibleRanksMask(s, c.a, c.oc);
      const rB = getPossibleRanksMask(s, c.b, c.oc);
      const maxB = HIGHEST_BIT_IDX[rB];
      const minA = LOWEST_BIT_IDX[rA];
      if (maxB <= 0 || minA >= s.N - 1) return -1;
      const allowedA = (1 << maxB) - 1;
      const allowedB = allMask & ~((1 << (minA + 1)) - 1);
      const resA = restrictEntityToRanks(s, c.a, c.oc, allowedA);
      if (resA < 0) return -1;
      const resB = restrictEntityToRanks(s, c.b, c.oc, allowedB);
      if (resB < 0) return -1;
      return changed | resA | resB;
    }
    case 'after': {
      return propagateConstraint(s, { type: 'before', a: c.b, b: c.a, oc: c.oc });
    }
    case 'immediately_before':
    case 'immediately_after':
    case 'exact_offset': {
      const offset =
        c.type === 'immediately_before'
          ? -1
          : c.type === 'immediately_after'
          ? 1
          : c.offset;
      if (offset !== 0) {
        const ne = propagateConstraint(s, { type: 'not_equals', a: c.a, b: c.b });
        if (ne < 0) return -1;
        changed |= ne;
      }
      const rA = getPossibleRanksMask(s, c.a, c.oc);
      const rB = getPossibleRanksMask(s, c.b, c.oc);
      const allowedA = (offset >= 0 ? rB << offset : rB >> -offset) & allMask;
      const allowedB = (offset >= 0 ? rA >> offset : rA << -offset) & allMask;
      const resA = restrictEntityToRanks(s, c.a, c.oc, allowedA);
      if (resA < 0) return -1;
      const resB = restrictEntityToRanks(s, c.b, c.oc, allowedB);
      if (resB < 0) return -1;
      return changed | resA | resB;
    }
    case 'between': {
      const r1 = propagateConstraint(s, { type: 'before', a: c.first, b: c.target, oc: c.oc });
      if (r1 < 0) return -1;
      const r2 = propagateConstraint(s, { type: 'before', a: c.target, b: c.second, oc: c.oc });
      if (r2 < 0) return -1;
      return r1 | r2;
    }
    case 'either_or_pair': {
      const [l0, l1] = c.left;
      const [r0, r1] = c.right;
      const d1 = propagateConstraint(s, { type: 'not_equals', a: l0, b: l1 });
      if (d1 < 0) return -1;
      const d2 = propagateConstraint(s, { type: 'not_equals', a: r0, b: r1 });
      if (d2 < 0) return -1;
      changed |= d1 | d2;

      const unionR = s.itemDom[r0.c * s.N + r0.i] | s.itemDom[r1.c * s.N + r1.i];
      const unionL = s.itemDom[l0.c * s.N + l0.i] | s.itemDom[l1.c * s.N + l1.i];
      const p1 = restrictItemRows(s, l0.c, l0.i, unionR);
      if (p1 < 0) return -1;
      const p2 = restrictItemRows(s, l1.c, l1.i, unionR);
      if (p2 < 0) return -1;
      const p3 = restrictItemRows(s, r0.c, r0.i, unionL);
      if (p3 < 0) return -1;
      const p4 = restrictItemRows(s, r1.c, r1.i, unionL);
      if (p4 < 0) return -1;
      changed |= p1 | p2 | p3 | p4;

      const opt1Possible =
        evalConstraint(s, { type: 'equals', a: l0, b: r0 }) !== 'false' &&
        evalConstraint(s, { type: 'equals', a: l1, b: r1 }) !== 'false';
      const opt2Possible =
        evalConstraint(s, { type: 'equals', a: l0, b: r1 }) !== 'false' &&
        evalConstraint(s, { type: 'equals', a: l1, b: r0 }) !== 'false';

      if (!opt1Possible && !opt2Possible) return -1;
      if (opt1Possible && !opt2Possible) {
        const a1 = propagateConstraint(s, { type: 'equals', a: l0, b: r0 });
        if (a1 < 0) return -1;
        const a2 = propagateConstraint(s, { type: 'equals', a: l1, b: r1 });
        if (a2 < 0) return -1;
        changed |= a1 | a2;
      } else if (opt2Possible && !opt1Possible) {
        const a1 = propagateConstraint(s, { type: 'equals', a: l0, b: r1 });
        if (a1 < 0) return -1;
        const a2 = propagateConstraint(s, { type: 'equals', a: l1, b: r0 });
        if (a2 < 0) return -1;
        changed |= a1 | a2;
      }
      return changed;
    }
    case 'and': {
      for (const sub of c.constraints) {
        const res = propagateConstraint(s, sub);
        if (res < 0) return -1;
        changed |= res;
      }
      return changed;
    }
    case 'or': {
      let unknownSub: CompiledConstraint | null = null;
      let nonFalseCount = 0;
      for (const sub of c.constraints) {
        const v = evalConstraint(s, sub);
        if (v === 'true') return 0;
        if (v === 'unknown') {
          unknownSub = sub;
          nonFalseCount++;
        }
      }
      if (nonFalseCount === 0) return -1;
      if (nonFalseCount === 1 && unknownSub) {
        return propagateConstraint(s, unknownSub);
      }
      return 0;
    }
    case 'xor': {
      const vA = evalConstraint(s, c.a);
      const vB = evalConstraint(s, c.b);
      if (vA === 'false') return propagateConstraint(s, c.b);
      if (vB === 'false') return propagateConstraint(s, c.a);
      return 0;
    }
    case 'implies': {
      const vCond = evalConstraint(s, c.condition);
      if (vCond === 'true') return propagateConstraint(s, c.then);
      return 0;
    }
    case 'not': {
      // Invert simple leaf constraints for propagation
      if (c.constraint.type === 'equals') {
        return propagateConstraint(s, {
          type: 'not_equals',
          a: c.constraint.a,
          b: c.constraint.b,
        });
      }
      if (c.constraint.type === 'not_equals') {
        return propagateConstraint(s, {
          type: 'equals',
          a: c.constraint.a,
          b: c.constraint.b,
        });
      }
      return 0;
    }
    case 'exact_true_count': {
      let trues = 0;
      const unknowns: CompiledConstraint[] = [];
      for (const sub of c.constraints) {
        const v = evalConstraint(s, sub);
        if (v === 'true') trues++;
        else if (v === 'unknown') unknowns.push(sub);
      }
      if (trues > c.count || trues + unknowns.length < c.count) return -1;
      if (trues + unknowns.length === c.count) {
        for (const u of unknowns) {
          const res = propagateConstraint(s, u);
          if (res < 0) return -1;
          changed |= res;
        }
      } else if (trues === c.count) {
        for (const u of unknowns) {
          const res = propagateConstraint(s, { type: 'not', constraint: u });
          if (res < 0) return -1;
          changed |= res;
        }
      }
      return changed;
    }
  }
}

function fullPropagate(s: SolverState, constraints: CompiledConstraint[]): boolean {
  let changed = true;
  while (changed) {
    changed = false;
    const bRes = propagateBijections(s);
    if (bRes < 0) return false;
    if (bRes > 0) changed = true;

    for (const c of constraints) {
      const cRes = propagateConstraint(s, c);
      if (cRes < 0) return false;
      if (cRes > 0) changed = true;
    }
  }
  return true;
}

function stateToSolutionRows(
  s: SolverState,
  categories: LogigrammeCategory[]
): LogigrammeSolutionRow[] {
  const rows: LogigrammeSolutionRow[] = [];
  for (let r = 0; r < s.N; r++) {
    const rowObj: LogigrammeSolutionRow = {};
    for (let c = 0; c < s.C; c++) {
      const itemIdx = LOWEST_BIT_IDX[s.rowDom[c * s.N + r]];
      rowObj[categories[c].name] = categories[c].items[itemIdx];
    }
    rows.push(rowObj);
  }
  return rows;
}

function solutionRowsToState(
  solution: LogigrammeSolutionRow[],
  categories: LogigrammeCategory[]
): SolverState | null {
  const C = categories.length;
  const N = categories[0]?.items.length || 0;
  if (solution.length !== N) return null;
  const s = createInitialState(C, N);

  const primaryName = categories[0].name;
  for (const rowObj of solution) {
    const primaryItem = rowObj[primaryName];
    if (!primaryItem) return null;
    const r = categories[0].items.findIndex((it) => normKey(it) === normKey(primaryItem));
    if (r === -1) return null;
    for (let c = 1; c < C; c++) {
      const val = rowObj[categories[c].name];
      if (!val) return null;
      const i = categories[c].items.findIndex((it) => normKey(it) === normKey(val));
      if (i === -1) return null;
      s.rowDom[c * N + r] = 1 << i;
    }
  }
  // Rebuild itemDom and ensure valid bijections
  for (let c = 1; c < C; c++) {
    for (let i = 0; i < N; i++) s.itemDom[c * N + i] = 0;
    for (let r = 0; r < N; r++) {
      const m = s.rowDom[c * N + r];
      if (POPCOUNT[m] !== 1) return null;
      const i = LOWEST_BIT_IDX[m];
      if (s.itemDom[c * N + i] !== 0) return null; // duplicate item in solution!
      s.itemDom[c * N + i] = 1 << r;
    }
  }
  return s;
}

export function solutionsMatch(
  solA: LogigrammeSolutionRow[],
  solB: LogigrammeSolutionRow[],
  categories: LogigrammeCategory[]
): boolean {
  const sA = solutionRowsToState(solA, categories);
  const sB = solutionRowsToState(solB, categories);
  if (!sA || !sB) return false;
  for (let idx = 0; idx < sA.rowDom.length; idx++) {
    if (sA.rowDom[idx] !== sB.rowDom[idx]) return false;
  }
  return true;
}

/**
 * Verifies a single difficulty's solvability using exact CSP backtracking + propagation.
 * Never pretends to verify unconstrained free-text clues!
 */
export function verifyDifficultySolvability(
  data: LogigrammeData,
  difficulty: LogigrammeDifficulty,
  maxNodes = 250000
): SolverVerificationResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const categories = data.categories || [];
  const diffConfig = data.difficulties?.[difficulty];
  const clues = diffConfig?.clues || [];

  const structureErrors: string[] = [];
  if (categories.length < 2 || categories.length > 6) {
    structureErrors.push('Le logigramme doit comporter entre 2 et 6 catégories.');
  }
  const N = categories[0]?.items?.length || 0;
  if (N < 3 || N > 8) {
    structureErrors.push('Chaque catégorie doit contenir entre 3 et 8 éléments.');
  }
  categories.forEach((cat, idx) => {
    if (!cat.name?.trim()) {
      structureErrors.push(`La catégorie #${idx + 1} n'a pas de nom.`);
    }
    if (!Array.isArray(cat.items) || cat.items.length !== N) {
      structureErrors.push(
        `La catégorie « ${cat.name || idx + 1} » doit contenir exactement ${N} éléments.`
      );
    } else {
      const cleaned = cat.items.map((x) => normKey(x)).filter(Boolean);
      if (cleaned.length !== N || new Set(cleaned).size !== N) {
        structureErrors.push(
          `La catégorie « ${cat.name} » contient des éléments vides ou en double.`
        );
      }
    }
  });

  if (structureErrors.length > 0) {
    return {
      difficulty,
      status: 'invalid_structure',
      solutionCount: 0,
      totalClues: clues.length,
      constrainedClues: 0,
      unconstrainedClueIndices: [],
      contradictingClueIndices: [],
      structureErrors,
      exploredNodes: 0,
      durationMs: 0,
      summary: structureErrors[0],
    };
  }

  const unconstrainedClueIndices: number[] = [];
  const compiledEntries: { clueIndex: number; compiled: CompiledConstraint }[] = [];

  clues.forEach((clue, idx) => {
    if (!clue.constraint) {
      unconstrainedClueIndices.push(idx);
      return;
    }
    const compiled = compileConstraint(
      clue.constraint,
      categories,
      structureErrors,
      `Indice #${idx + 1}`
    );
    if (compiled) {
      compiledEntries.push({ clueIndex: idx, compiled });
    }
  });

  if (structureErrors.length > 0) {
    return {
      difficulty,
      status: 'invalid_structure',
      solutionCount: 0,
      totalClues: clues.length,
      constrainedClues: compiledEntries.length,
      unconstrainedClueIndices,
      contradictingClueIndices: [],
      structureErrors,
      exploredNodes: 0,
      durationMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
      summary: structureErrors[0],
    };
  }

  if (compiledEntries.length === 0) {
    return {
      difficulty,
      status: 'no_constraints',
      solutionCount: 0,
      totalClues: clues.length,
      constrainedClues: 0,
      unconstrainedClueIndices,
      contradictingClueIndices: [],
      structureErrors: [],
      exploredNodes: 0,
      durationMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
      summary:
        'Aucune contrainte logique structurée n’est associée aux indices de ce niveau. Le solveur ne vérifie jamais le sens d’un texte libre seul.',
    };
  }

  // Check each compiled constraint directly against the recorded solution (if complete)
  const expectedState = solutionRowsToState(data.solution || [], categories);
  const contradictingClueIndices: number[] = [];
  if (expectedState) {
    for (const entry of compiledEntries) {
      if (evalConstraint(expectedState, entry.compiled) !== 'true') {
        contradictingClueIndices.push(entry.clueIndex);
      }
    }
  }

  const compiledList = compiledEntries.map((e) => e.compiled);
  const orderedCatSet = new Set(
    categories.map((c, idx) => (c.isOrdered ? idx : -1)).filter((i) => i >= 1)
  );

  const solutions: LogigrammeSolutionRow[][] = [];
  let exploredNodes = 0;
  let timedOut = false;

  const search = (state: SolverState) => {
    if (solutions.length >= 2 || timedOut) return;
    exploredNodes++;
    if (exploredNodes > maxNodes) {
      timedOut = true;
      return;
    }

    if (!fullPropagate(state, compiledList)) return;

    // Select unassigned variable with MRV (prioritizing ordered categories slightly on ties)
    let bestC = -1;
    let bestR = -1;
    let bestSize = 99;

    for (let c = 1; c < state.C; c++) {
      for (let r = 0; r < state.N; r++) {
        const size = POPCOUNT[state.rowDom[c * state.N + r]];
        if (size === 0) return;
        if (size > 1) {
          const better =
            size < bestSize ||
            (size === bestSize && orderedCatSet.has(c) && !orderedCatSet.has(bestC));
          if (better) {
            bestSize = size;
            bestC = c;
            bestR = r;
          }
        }
      }
    }

    if (bestC === -1) {
      // Complete assignment — double-check every constraint evaluates to 'true'
      for (const constraint of compiledList) {
        if (evalConstraint(state, constraint) !== 'true') return;
      }
      solutions.push(stateToSolutionRows(state, categories));
      return;
    }

    let mask = state.rowDom[bestC * state.N + bestR];
    while (mask && solutions.length < 2 && !timedOut) {
      const i = LOWEST_BIT_IDX[mask];
      mask &= mask - 1;
      const next = cloneState(state);
      if (restrictRowItems(next, bestC, bestR, 1 << i) >= 0) {
        search(next);
      }
    }
  };

  search(createInitialState(categories.length, N));

  const durationMs = Math.round(
    (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0
  );

  if (timedOut) {
    return {
      difficulty,
      status: 'timed_out',
      solutionCount: solutions.length,
      totalClues: clues.length,
      constrainedClues: compiledEntries.length,
      unconstrainedClueIndices,
      contradictingClueIndices,
      structureErrors: [],
      exploredNodes,
      durationMs,
      summary:
        'Espace de recherche trop vaste (indices trop peu contraignants). Ajoute des contraintes pour converger vers une solution unique.',
    };
  }

  if (solutions.length === 0) {
    return {
      difficulty,
      status: 'no_solution',
      solutionCount: 0,
      totalClues: clues.length,
      constrainedClues: compiledEntries.length,
      unconstrainedClueIndices,
      contradictingClueIndices,
      structureErrors: [],
      exploredNodes,
      durationMs,
      summary:
        contradictingClueIndices.length > 0
          ? `Contradiction détectée : aucune solution possible (les indices #${contradictingClueIndices
              .map((i) => i + 1)
              .join(', #')} contredisent la solution enregistrée).`
          : 'Contradiction détectée : aucune combinaison ne satisfait l’ensemble des contraintes.',
    };
  }

  if (solutions.length > 1) {
    return {
      difficulty,
      status: 'multiple_solutions',
      solutionCount: solutions.length,
      totalClues: clues.length,
      constrainedClues: compiledEntries.length,
      unconstrainedClueIndices,
      contradictingClueIndices,
      structureErrors: [],
      foundSolution: solutions[0],
      exploredNodes,
      durationMs,
      summary:
        'Plusieurs solutions possibles détectées ! Ajoute ou précise au moins un indice contraint pour garantir une solution unique.',
    };
  }

  // Unique solution found! Compare with recorded solution
  const uniqueSol = solutions[0];
  if (expectedState && solutionsMatch(uniqueSol, data.solution, categories)) {
    const warnSuffix =
      unconstrainedClueIndices.length > 0
        ? ` (Note : ${unconstrainedClueIndices.length} indice(s) en texte libre sans contrainte n'ont pas été évalués.)`
        : '';
    return {
      difficulty,
      status: 'unique_matches_solution',
      solutionCount: 1,
      totalClues: clues.length,
      constrainedClues: compiledEntries.length,
      unconstrainedClueIndices,
      contradictingClueIndices: [],
      structureErrors: [],
      foundSolution: uniqueSol,
      exploredNodes,
      durationMs,
      summary: `Solution unique vérifiée (${durationMs} ms) : elle correspond exactement à la solution enregistrée.${warnSuffix}`,
    };
  }

  return {
    difficulty,
    status: 'unique_mismatch_solution',
    solutionCount: 1,
    totalClues: clues.length,
    constrainedClues: compiledEntries.length,
    unconstrainedClueIndices,
    contradictingClueIndices,
    structureErrors: [],
    foundSolution: uniqueSol,
    exploredNodes,
    durationMs,
    summary:
      'Les indices mènent à une solution unique, mais celle-ci diffère de la solution enregistrée dans le tableau commun !',
  };
}

export function verifyAllEnabledDifficulties(
  data: LogigrammeData
): Record<LogigrammeDifficulty, SolverVerificationResult | null> {
  const results: Record<LogigrammeDifficulty, SolverVerificationResult | null> = {
    easy: null,
    medium: null,
    hard: null,
    expert: null,
  };
  for (const diff of LOGIGRAMME_DIFFICULTIES) {
    if (data.difficulties?.[diff]?.enabled) {
      results[diff] = verifyDifficultySolvability(data, diff);
    }
  }
  return results;
}

// ============================================================================
// DEFAULT 5×5 MULTI-DIFFICULTY VALBRUME INVESTIGATION (ALL 4 LEVELS VERIFIED!)
// ============================================================================

const e = (category: string, item: string): EntityRef => ({ category, item });

export const DEFAULT_VALBRUME_LOGIGRAMME: LogigrammeData = {
  version: 2,
  storyIntro:
    'À Valbrume, cinq habitants ont chacun déposé une enveloppe colorée contenant un objet précieux dans l’un des cinq lieux emblématiques du village, entre 9h et 13h. Croise les indices pour reconstituer avec certitude qui a déposé quoi, où, à quelle heure et dans quelle enveloppe.',
  conclusion:
    'Toutes les enveloppes ont retrouvé leur véritable histoire ! Grâce à ta logique implacable, le petit conseil de Valbrume a pu consigner dans les archives le passage d’Iris, Malo, Jeanne, Nino et Auguste au fil de cette matinée mémorable.',
  revealImageUrl: '',
  categories: [
    { name: 'Personnages', items: ['Iris', 'Malo', 'Jeanne', 'Nino', 'Auguste'] },
    { name: 'Objets', items: ['Ruban', 'Clochette', 'Plume', 'Bouton', 'Carnet'] },
    { name: 'Lieux', items: ['Fleuriste', 'Librairie', 'Mairie', 'Gare', 'Poste'] },
    { name: 'Horaires', items: ['9h', '10h', '11h', '12h', '13h'], isOrdered: true },
    { name: 'Couleurs', items: ['Bleu', 'Rose', 'Vert', 'Violet', 'Jaune'] },
  ],
  solution: [
    {
      Personnages: 'Iris',
      Objets: 'Ruban',
      Lieux: 'Librairie',
      Horaires: '10h',
      Couleurs: 'Rose',
    },
    {
      Personnages: 'Malo',
      Objets: 'Carnet',
      Lieux: 'Gare',
      Horaires: '9h',
      Couleurs: 'Jaune',
    },
    {
      Personnages: 'Jeanne',
      Objets: 'Clochette',
      Lieux: 'Poste',
      Horaires: '12h',
      Couleurs: 'Violet',
    },
    {
      Personnages: 'Nino',
      Objets: 'Plume',
      Lieux: 'Fleuriste',
      Horaires: '11h',
      Couleurs: 'Bleu',
    },
    {
      Personnages: 'Auguste',
      Objets: 'Bouton',
      Lieux: 'Mairie',
      Horaires: '13h',
      Couleurs: 'Vert',
    },
  ],
  difficulties: {
    // ------------------------------------------------------------------
    // FACILE : Indices directs, associations positives & exclusions simples
    // ------------------------------------------------------------------
    easy: {
      enabled: true,
      hints: [
        'Commence par placer les associations directes (Malo à 9h, Iris avec le ruban, Jeanne à la poste).',
        'Utilise l’auto-exclusion pour éliminer immédiatement les lignes et colonnes déjà confirmées.',
      ],
      clues: [
        {
          id: 'e1',
          text: 'Malo est arrivé le premier, à 9h, à la gare avec son carnet dans une enveloppe jaune.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'equals', a: e('Personnages', 'Malo'), b: e('Horaires', '9h') },
              { type: 'equals', a: e('Personnages', 'Malo'), b: e('Lieux', 'Gare') },
              { type: 'equals', a: e('Personnages', 'Malo'), b: e('Objets', 'Carnet') },
              { type: 'equals', a: e('Personnages', 'Malo'), b: e('Couleurs', 'Jaune') },
            ],
          },
        },
        {
          id: 'e2',
          text: 'Iris a déposé le ruban à la librairie à 10h dans l’enveloppe rose.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'equals', a: e('Personnages', 'Iris'), b: e('Objets', 'Ruban') },
              { type: 'equals', a: e('Personnages', 'Iris'), b: e('Lieux', 'Librairie') },
              { type: 'equals', a: e('Personnages', 'Iris'), b: e('Horaires', '10h') },
              { type: 'equals', a: e('Personnages', 'Iris'), b: e('Couleurs', 'Rose') },
            ],
          },
        },
        {
          id: 'e3',
          text: 'Nino est passé chez la fleuriste à 11h avec la plume.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'equals', a: e('Personnages', 'Nino'), b: e('Lieux', 'Fleuriste') },
              { type: 'equals', a: e('Personnages', 'Nino'), b: e('Horaires', '11h') },
              { type: 'equals', a: e('Personnages', 'Nino'), b: e('Objets', 'Plume') },
            ],
          },
        },
        {
          id: 'e4',
          text: 'Jeanne est passée à la poste avec la clochette et une enveloppe violette.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'equals', a: e('Personnages', 'Jeanne'), b: e('Lieux', 'Poste') },
              { type: 'equals', a: e('Personnages', 'Jeanne'), b: e('Objets', 'Clochette') },
              { type: 'equals', a: e('Personnages', 'Jeanne'), b: e('Couleurs', 'Violet') },
            ],
          },
        },
        {
          id: 'e5',
          text: 'La personne passée à la mairie est arrivée à 13h avec l’enveloppe verte.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'equals', a: e('Lieux', 'Mairie'), b: e('Horaires', '13h') },
              { type: 'equals', a: e('Lieux', 'Mairie'), b: e('Couleurs', 'Vert') },
            ],
          },
        },
        {
          id: 'e6',
          text: 'Auguste n’est pas arrivé à 12h et ne possède pas la clochette.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'not_equals', a: e('Personnages', 'Auguste'), b: e('Horaires', '12h') },
              { type: 'not_equals', a: e('Personnages', 'Auguste'), b: e('Objets', 'Clochette') },
            ],
          },
        },
      ],
    },

    // ------------------------------------------------------------------
    // INTERMÉDIAIRE : Mélange direct/indirect, exclusions multiples & ordre
    // ------------------------------------------------------------------
    medium: {
      enabled: true,
      hints: [
        'Détermine d’abord l’ordre chronologique des cinq passages grâce aux écarts horaires.',
        'Croise ensuite la couleur des enveloppes avec les horaires avant de relier les lieux.',
      ],
      clues: [
        {
          id: 'm1',
          text: 'La personne ayant trouvé la plume est arrivée exactement deux heures après Malo.',
          constraint: {
            type: 'exact_offset',
            a: e('Objets', 'Plume'),
            b: e('Personnages', 'Malo'),
            orderCategory: 'Horaires',
            offset: 2,
          },
        },
        {
          id: 'm2',
          text: 'Malo est passé à la gare avec l’enveloppe jaune, et il est arrivé avant Iris.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'equals', a: e('Personnages', 'Malo'), b: e('Lieux', 'Gare') },
              { type: 'equals', a: e('Personnages', 'Malo'), b: e('Couleurs', 'Jaune') },
              { type: 'before', a: e('Personnages', 'Malo'), b: e('Personnages', 'Iris'), orderCategory: 'Horaires' },
            ],
          },
        },
        {
          id: 'm3',
          text: 'Entre Iris et la personne passée chez la fleuriste, l’une possède le ruban et l’autre est arrivée à 11h.',
          constraint: {
            type: 'either_or_pair',
            left: [e('Personnages', 'Iris'), e('Lieux', 'Fleuriste')],
            right: [e('Objets', 'Ruban'), e('Horaires', '11h')],
          },
        },
        {
          id: 'm4',
          text: 'La personne portant l’enveloppe bleue est arrivée avant Jeanne, mais après celle ayant trouvé le carnet.',
          constraint: {
            type: 'between',
            target: e('Couleurs', 'Bleu'),
            first: e('Objets', 'Carnet'),
            second: e('Personnages', 'Jeanne'),
            orderCategory: 'Horaires',
          },
        },
        {
          id: 'm5',
          text: 'La personne passée à la poste est arrivée immédiatement avant Auguste, qui est passé à la mairie.',
          constraint: {
            type: 'and',
            constraints: [
              {
                type: 'immediately_before',
                a: e('Lieux', 'Poste'),
                b: e('Personnages', 'Auguste'),
                orderCategory: 'Horaires',
              },
              { type: 'equals', a: e('Personnages', 'Auguste'), b: e('Lieux', 'Mairie') },
            ],
          },
        },
        {
          id: 'm6',
          text: 'Ni la personne passée à la gare ni celle arrivée à 11h ne possèdent la clochette.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'not_equals', a: e('Lieux', 'Gare'), b: e('Objets', 'Clochette') },
              { type: 'not_equals', a: e('Horaires', '11h'), b: e('Objets', 'Clochette') },
            ],
          },
        },
        {
          id: 'm7',
          text: 'La personne passée à la librairie porte l’enveloppe rose, et Nino porte l’enveloppe bleue.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'equals', a: e('Lieux', 'Librairie'), b: e('Couleurs', 'Rose') },
              { type: 'equals', a: e('Personnages', 'Nino'), b: e('Couleurs', 'Bleu') },
            ],
          },
        },
        {
          id: 'm8',
          text: 'Auguste porte l’enveloppe verte, et la personne ayant le bouton n’est pas passée à la poste.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'equals', a: e('Personnages', 'Auguste'), b: e('Couleurs', 'Vert') },
              { type: 'not_equals', a: e('Objets', 'Bouton'), b: e('Lieux', 'Poste') },
            ],
          },
        },
        {
          id: 'm9',
          text: 'La personne passée chez la fleuriste n’a pas le ruban, et Jeanne n’est pas arrivée à 13h.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'not_equals', a: e('Lieux', 'Fleuriste'), b: e('Objets', 'Ruban') },
              { type: 'not_equals', a: e('Personnages', 'Jeanne'), b: e('Horaires', '13h') },
            ],
          },
        },
        {
          id: 'm10',
          text: 'Iris est arrivée immédiatement après la personne ayant le carnet.',
          constraint: {
            type: 'immediately_after',
            a: e('Personnages', 'Iris'),
            b: e('Objets', 'Carnet'),
            orderCategory: 'Horaires',
          },
        },
      ],
    },

    // ------------------------------------------------------------------
    // DIFFICILE : Indices indirects, conditionnels et chronologiques croisés
    // ------------------------------------------------------------------
    hard: {
      enabled: true,
      hints: [
        'Combine les écarts exacts (plume vs Malo, ruban vs carnet, poste vs mairie) pour fixer les horaires.',
        'L’indice conditionnel sur l’enveloppe bleue et la fleuriste débloque les lieux une fois 11h identifié.',
      ],
      clues: [
        {
          id: 'h1',
          text: 'La personne ayant trouvé la plume est arrivée exactement deux heures après Malo.',
          constraint: {
            type: 'exact_offset',
            a: e('Objets', 'Plume'),
            b: e('Personnages', 'Malo'),
            orderCategory: 'Horaires',
            offset: 2,
          },
        },
        {
          id: 'h2',
          text: 'Entre Iris et la personne passée chez la fleuriste, l’une possède le ruban et l’autre est arrivée à 11h.',
          constraint: {
            type: 'either_or_pair',
            left: [e('Personnages', 'Iris'), e('Lieux', 'Fleuriste')],
            right: [e('Objets', 'Ruban'), e('Horaires', '11h')],
          },
        },
        {
          id: 'h3',
          text: 'La personne portant l’enveloppe bleue est arrivée avant Jeanne, mais après celle ayant trouvé le carnet.',
          constraint: {
            type: 'between',
            target: e('Couleurs', 'Bleu'),
            first: e('Objets', 'Carnet'),
            second: e('Personnages', 'Jeanne'),
            orderCategory: 'Horaires',
          },
        },
        {
          id: 'h4',
          text: 'Jeanne est arrivée immédiatement avant la personne passée à la mairie.',
          constraint: {
            type: 'immediately_before',
            a: e('Personnages', 'Jeanne'),
            b: e('Lieux', 'Mairie'),
            orderCategory: 'Horaires',
          },
        },
        {
          id: 'h5',
          text: 'La personne passée à la librairie est arrivée exactement une heure après celle passée à la gare.',
          constraint: {
            type: 'exact_offset',
            a: e('Lieux', 'Librairie'),
            b: e('Lieux', 'Gare'),
            orderCategory: 'Horaires',
            offset: 1,
          },
        },
        {
          id: 'h6',
          text: 'Ni la personne passée à la gare, ni celle passée chez la fleuriste, ni celle passée à la mairie ne possèdent la clochette.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'not_equals', a: e('Lieux', 'Gare'), b: e('Objets', 'Clochette') },
              { type: 'not_equals', a: e('Lieux', 'Fleuriste'), b: e('Objets', 'Clochette') },
              { type: 'not_equals', a: e('Lieux', 'Mairie'), b: e('Objets', 'Clochette') },
            ],
          },
        },
        {
          id: 'h7',
          text: 'L’enveloppe rose a été déposée immédiatement après l’enveloppe jaune, et l’enveloppe verte immédiatement après l’enveloppe violette.',
          constraint: {
            type: 'and',
            constraints: [
              {
                type: 'immediately_after',
                a: e('Couleurs', 'Rose'),
                b: e('Couleurs', 'Jaune'),
                orderCategory: 'Horaires',
              },
              {
                type: 'immediately_after',
                a: e('Couleurs', 'Vert'),
                b: e('Couleurs', 'Violet'),
                orderCategory: 'Horaires',
              },
            ],
          },
        },
        {
          id: 'h8',
          text: 'Si Nino est arrivé à 11h, alors il est passé chez la fleuriste avec l’enveloppe bleue.',
          constraint: {
            type: 'implies',
            condition: { type: 'equals', a: e('Personnages', 'Nino'), b: e('Horaires', '11h') },
            then: {
              type: 'and',
              constraints: [
                { type: 'equals', a: e('Personnages', 'Nino'), b: e('Lieux', 'Fleuriste') },
                { type: 'equals', a: e('Personnages', 'Nino'), b: e('Couleurs', 'Bleu') },
              ],
            },
          },
        },
        {
          id: 'h9',
          text: 'Auguste est arrivé après Jeanne, et Iris est arrivée avant Nino.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'after', a: e('Personnages', 'Auguste'), b: e('Personnages', 'Jeanne'), orderCategory: 'Horaires' },
              { type: 'before', a: e('Personnages', 'Iris'), b: e('Personnages', 'Nino'), orderCategory: 'Horaires' },
            ],
          },
        },
        {
          id: 'h10',
          text: 'La personne ayant le bouton est arrivée exactement deux heures après la personne ayant la plume.',
          constraint: {
            type: 'exact_offset',
            a: e('Objets', 'Bouton'),
            b: e('Objets', 'Plume'),
            orderCategory: 'Horaires',
            offset: 2,
          },
        },
        {
          id: 'h11',
          text: 'La personne passée chez la fleuriste ne possède pas le ruban, et Malo n’est pas arrivé à 10h.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'not_equals', a: e('Lieux', 'Fleuriste'), b: e('Objets', 'Ruban') },
              { type: 'not_equals', a: e('Personnages', 'Malo'), b: e('Horaires', '10h') },
            ],
          },
        },
        {
          id: 'h12',
          text: 'La personne portant l’enveloppe jaune est arrivée avant celle portant l’enveloppe bleue.',
          constraint: {
            type: 'before',
            a: e('Couleurs', 'Jaune'),
            b: e('Couleurs', 'Bleu'),
            orderCategory: 'Horaires',
          },
        },
      ],
    },

    // ------------------------------------------------------------------
    // EXPERT : Aucune association directe, conditions imbriquées & exact_true_count
    // ------------------------------------------------------------------
    expert: {
      enabled: true,
      hints: [],
      clues: [
        {
          id: 'x1',
          text: 'La personne ayant trouvé la plume est arrivée exactement deux heures après Malo, et exactement deux heures avant celle qui possède le bouton.',
          constraint: {
            type: 'and',
            constraints: [
              {
                type: 'exact_offset',
                a: e('Objets', 'Plume'),
                b: e('Personnages', 'Malo'),
                orderCategory: 'Horaires',
                offset: 2,
              },
              {
                type: 'exact_offset',
                a: e('Objets', 'Bouton'),
                b: e('Objets', 'Plume'),
                orderCategory: 'Horaires',
                offset: 2,
              },
            ],
          },
        },
        {
          id: 'x2',
          text: 'Entre Iris et la personne passée chez la fleuriste, l’une possède le ruban et l’autre est arrivée à 11h.',
          constraint: {
            type: 'either_or_pair',
            left: [e('Personnages', 'Iris'), e('Lieux', 'Fleuriste')],
            right: [e('Objets', 'Ruban'), e('Horaires', '11h')],
          },
        },
        {
          id: 'x3',
          text: 'La personne portant l’enveloppe bleue est arrivée avant Jeanne, mais après celle ayant trouvé le carnet.',
          constraint: {
            type: 'between',
            target: e('Couleurs', 'Bleu'),
            first: e('Objets', 'Carnet'),
            second: e('Personnages', 'Jeanne'),
            orderCategory: 'Horaires',
          },
        },
        {
          id: 'x4',
          text: 'Jeanne est arrivée immédiatement avant Auguste, qui est arrivé après la personne passée à la poste.',
          constraint: {
            type: 'and',
            constraints: [
              {
                type: 'immediately_before',
                a: e('Personnages', 'Jeanne'),
                b: e('Personnages', 'Auguste'),
                orderCategory: 'Horaires',
              },
              {
                type: 'after',
                a: e('Personnages', 'Auguste'),
                b: e('Lieux', 'Poste'),
                orderCategory: 'Horaires',
              },
            ],
          },
        },
        {
          id: 'x5',
          text: 'La personne passée à la librairie est arrivée immédiatement après celle passée à la gare, et immédiatement avant celle passée chez la fleuriste.',
          constraint: {
            type: 'and',
            constraints: [
              {
                type: 'immediately_after',
                a: e('Lieux', 'Librairie'),
                b: e('Lieux', 'Gare'),
                orderCategory: 'Horaires',
              },
              {
                type: 'immediately_before',
                a: e('Lieux', 'Librairie'),
                b: e('Lieux', 'Fleuriste'),
                orderCategory: 'Horaires',
              },
            ],
          },
        },
        {
          id: 'x6',
          text: 'La personne passée à la mairie est arrivée après la personne passée à la poste, et celle passée à la poste est arrivée après celle passée chez la fleuriste.',
          constraint: {
            type: 'and',
            constraints: [
              {
                type: 'after',
                a: e('Lieux', 'Mairie'),
                b: e('Lieux', 'Poste'),
                orderCategory: 'Horaires',
              },
              {
                type: 'after',
                a: e('Lieux', 'Poste'),
                b: e('Lieux', 'Fleuriste'),
                orderCategory: 'Horaires',
              },
            ],
          },
        },
        {
          id: 'x7',
          text: 'L’enveloppe rose a été déposée immédiatement après la jaune, et l’enveloppe verte immédiatement après la violette.',
          constraint: {
            type: 'and',
            constraints: [
              {
                type: 'immediately_after',
                a: e('Couleurs', 'Rose'),
                b: e('Couleurs', 'Jaune'),
                orderCategory: 'Horaires',
              },
              {
                type: 'immediately_after',
                a: e('Couleurs', 'Vert'),
                b: e('Couleurs', 'Violet'),
                orderCategory: 'Horaires',
              },
            ],
          },
        },
        {
          id: 'x8',
          text: 'Parmi ces trois affirmations, une seule est exacte : (1) Iris possède le carnet ; (2) La personne passée à la poste possède la clochette ; (3) Malo porte l’enveloppe violette.',
          constraint: {
            type: 'exact_true_count',
            count: 1,
            constraints: [
              { type: 'equals', a: e('Personnages', 'Iris'), b: e('Objets', 'Carnet') },
              { type: 'equals', a: e('Lieux', 'Poste'), b: e('Objets', 'Clochette') },
              { type: 'equals', a: e('Personnages', 'Malo'), b: e('Couleurs', 'Violet') },
            ],
          },
        },
        {
          id: 'x9',
          text: 'Parmi ces trois affirmations, une seule est exacte : (1) Nino est arrivé avant Iris ; (2) L’enveloppe jaune a été déposée avant l’enveloppe bleue ; (3) Auguste possède le ruban.',
          constraint: {
            type: 'exact_true_count',
            count: 1,
            constraints: [
              { type: 'before', a: e('Personnages', 'Nino'), b: e('Personnages', 'Iris'), orderCategory: 'Horaires' },
              { type: 'before', a: e('Couleurs', 'Jaune'), b: e('Couleurs', 'Bleu'), orderCategory: 'Horaires' },
              { type: 'equals', a: e('Personnages', 'Auguste'), b: e('Objets', 'Ruban') },
            ],
          },
        },
        {
          id: 'x10',
          text: 'Si la personne passée chez la fleuriste n’a pas le ruban, alors la personne ayant la clochette est arrivée après la personne ayant le ruban.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'not_equals', a: e('Lieux', 'Fleuriste'), b: e('Objets', 'Ruban') },
              {
                type: 'implies',
                condition: { type: 'not_equals', a: e('Lieux', 'Fleuriste'), b: e('Objets', 'Ruban') },
                then: {
                  type: 'after',
                  a: e('Objets', 'Clochette'),
                  b: e('Objets', 'Ruban'),
                  orderCategory: 'Horaires',
                },
              },
            ],
          },
        },
        {
          id: 'x11',
          text: 'Ni Iris, ni Nino, ni la personne portant l’enveloppe jaune ne possèdent la clochette.',
          constraint: {
            type: 'and',
            constraints: [
              { type: 'not_equals', a: e('Personnages', 'Iris'), b: e('Objets', 'Clochette') },
              { type: 'not_equals', a: e('Personnages', 'Nino'), b: e('Objets', 'Clochette') },
              { type: 'not_equals', a: e('Couleurs', 'Jaune'), b: e('Objets', 'Clochette') },
            ],
          },
        },
      ],
    },
  },
};

// ============================================================================
// NORMALIZER & LEGACY COMPATIBILITY
// ============================================================================

export function buildEmptySolution(categories: LogigrammeCategory[]): LogigrammeSolutionRow[] {
  const N = categories[0]?.items?.length || 0;
  return Array.from({ length: N }, (_, idx) => {
    const row: LogigrammeSolutionRow = {};
    categories.forEach((cat) => {
      row[cat.name] = cat.items[idx] || '';
    });
    return row;
  });
}

export function normalizeLogigrammeData(rawData: any): LogigrammeData {
  if (!rawData || typeof rawData !== 'object' || Object.keys(rawData).length === 0) {
    return JSON.parse(JSON.stringify(DEFAULT_VALBRUME_LOGIGRAMME));
  }

  // New multi-difficulty v2 schema
  if (rawData.difficulties && typeof rawData.difficulties === 'object') {
    const categories: LogigrammeCategory[] = Array.isArray(rawData.categories)
      ? rawData.categories.map((c: any) => ({
          name: String(c?.name || ''),
          items: Array.isArray(c?.items) ? c.items.map((x: any) => String(x ?? '')) : [],
          ...(c?.isOrdered ? { isOrdered: true } : {}),
        }))
      : JSON.parse(JSON.stringify(DEFAULT_VALBRUME_LOGIGRAMME.categories));

    const solution: LogigrammeSolutionRow[] =
      Array.isArray(rawData.solution) && rawData.solution.length > 0
        ? rawData.solution
        : buildEmptySolution(categories);

    const difficulties: Record<LogigrammeDifficulty, LogigrammeDifficultyConfig> = {
      easy: { enabled: false, clues: [], hints: [] },
      medium: { enabled: false, clues: [], hints: [] },
      hard: { enabled: false, clues: [], hints: [] },
      expert: { enabled: false, clues: [], hints: [] },
    };

    for (const diff of LOGIGRAMME_DIFFICULTIES) {
      const src = rawData.difficulties[diff];
      if (src && typeof src === 'object') {
        const rawClues = Array.isArray(src.clues) ? src.clues : [];
        difficulties[diff] = {
          enabled: typeof src.enabled === 'boolean' ? src.enabled : rawClues.length > 0,
          clues: rawClues.map((cl: any, idx: number) =>
            typeof cl === 'string'
              ? { id: `${diff}-${idx + 1}`, text: cl, constraint: null }
              : {
                  id: String(cl?.id || `${diff}-${idx + 1}`),
                  text: String(cl?.text || ''),
                  constraint: cl?.constraint ?? null,
                }
          ),
          hints: Array.isArray(src.hints)
            ? src.hints.map((h: any) => String(h ?? '')).filter(Boolean)
            : [],
        };
      }
    }

    // Ensure at least one difficulty is enabled
    if (!LOGIGRAMME_DIFFICULTIES.some((d) => difficulties[d].enabled)) {
      difficulties.easy.enabled = true;
    }

    return {
      version: 2,
      storyIntro: typeof rawData.storyIntro === 'string' ? rawData.storyIntro : '',
      conclusion: typeof rawData.conclusion === 'string' ? rawData.conclusion : '',
      revealImageUrl:
        typeof rawData.revealImageUrl === 'string' ? rawData.revealImageUrl : '',
      categories,
      solution,
      difficulties,
    };
  }

  // Legacy format: `{ categories: [{ name, items }], clues: string[] }`
  if (Array.isArray(rawData.categories) && rawData.categories.length >= 2) {
    const categories: LogigrammeCategory[] = rawData.categories
      .filter((c: any) => c && Array.isArray(c.items) && c.items.length > 0)
      .map((c: any) => ({
        name: String(c.name || ''),
        items: c.items.map((x: any) => String(x ?? '')),
      }));

    const legacyClues: LogigrammeClue[] = Array.isArray(rawData.clues)
      ? rawData.clues
          .filter((c: any) => typeof c === 'string' && c.trim().length > 0)
          .map((text: string, idx: number) => ({
            id: `legacy-${idx + 1}`,
            text: text.trim(),
            constraint: null,
          }))
      : [];

    const hasExplicitSolution =
      Array.isArray(rawData.solution) && rawData.solution.length === (categories[0]?.items.length || 0);

    return {
      version: 2,
      isLegacy: !hasExplicitSolution,
      storyIntro: typeof rawData.storyIntro === 'string' ? rawData.storyIntro : '',
      conclusion:
        typeof rawData.conclusion === 'string'
          ? rawData.conclusion
          : 'Bravo, tu as complété cette enquête logique !',
      revealImageUrl:
        typeof rawData.revealImageUrl === 'string' ? rawData.revealImageUrl : '',
      categories,
      solution: hasExplicitSolution ? rawData.solution : buildEmptySolution(categories),
      difficulties: {
        easy: {
          enabled: true,
          clues: legacyClues,
          hints: [],
        },
        medium: { enabled: false, clues: [], hints: [] },
        hard: { enabled: false, clues: [], hints: [] },
        expert: { enabled: false, clues: [], hints: [] },
      },
    };
  }

  return JSON.parse(JSON.stringify(DEFAULT_VALBRUME_LOGIGRAMME));
}

/**
 * Canonical key for a triangular grid cell between (catAIdx, itemAIdx) and (catBIdx, itemBIdx).
 */
export function makeGridCellKey(
  catAIdx: number,
  itemAIdx: number,
  catBIdx: number,
  itemBIdx: number
): string {
  if (catAIdx < catBIdx) {
    return `${catAIdx}:${itemAIdx}__${catBIdx}:${itemBIdx}`;
  }
  return `${catBIdx}:${itemBIdx}__${catAIdx}:${itemAIdx}`;
}

/**
 * Evaluates a player's grid (`Record<cellKey, 'O' | 'X'>`) against the recorded solution.
 */
export function validatePlayerLogigrammeGrid(
  gridValues: Record<string, 'O' | 'X'>,
  data: LogigrammeData
): {
  isSolved: boolean;
  hasErrors: boolean;
  missingConfirmedPairs: number;
  wrongConfirmedPairs: number;
} {
  const categories = data.categories;
  const C = categories.length;
  const N = categories[0]?.items.length || 0;

  if (data.isLegacy) {
    // Legacy games without a stored solution fall back to verifying complete valid bijections per block
    let validBlocks = 0;
    const totalBlocks = (C * (C - 1)) / 2;
    let wrongConfirmedPairs = 0;

    for (let cA = 0; cA < C; cA++) {
      for (let cB = cA + 1; cB < C; cB++) {
        const rowCounts = new Array(N).fill(0);
        const colCounts = new Array(N).fill(0);
        let blockOs = 0;
        for (let i = 0; i < N; i++) {
          for (let j = 0; j < N; j++) {
            if (gridValues[makeGridCellKey(cA, i, cB, j)] === 'O') {
              rowCounts[i]++;
              colCounts[j]++;
              blockOs++;
            }
          }
        }
        const dupError = rowCounts.some((v) => v > 1) || colCounts.some((v) => v > 1);
        if (dupError) wrongConfirmedPairs++;
        if (blockOs === N && !dupError) validBlocks++;
      }
    }

    return {
      isSolved: validBlocks >= Math.min(totalBlocks, C - 1) && wrongConfirmedPairs === 0,
      hasErrors: wrongConfirmedPairs > 0,
      missingConfirmedPairs: Math.max(0, (C - 1) * N - validBlocks * N),
      wrongConfirmedPairs,
    };
  }

  // Exact verification against stored solution
  const solState = solutionRowsToState(data.solution, categories);
  if (!solState) {
    return {
      isSolved: false,
      hasErrors: true,
      missingConfirmedPairs: N * (C - 1),
      wrongConfirmedPairs: 0,
    };
  }

  // Build set of all true pairs across ALL C*(C-1)/2 category blocks
  const expectedTrueKeys = new Set<string>();
  const primaryRequiredKeys = new Set<string>();

  for (let r = 0; r < N; r++) {
    const rowItems: number[] = [];
    for (let c = 0; c < C; c++) {
      rowItems.push(LOWEST_BIT_IDX[solState.rowDom[c * N + r]]);
    }
    for (let cA = 0; cA < C; cA++) {
      for (let cB = cA + 1; cB < C; cB++) {
        const key = makeGridCellKey(cA, rowItems[cA], cB, rowItems[cB]);
        expectedTrueKeys.add(key);
        if (cA === 0) primaryRequiredKeys.add(key);
      }
    }
  }

  let wrongConfirmedPairs = 0;
  for (const [key, val] of Object.entries(gridValues)) {
    if (val === 'O' && !expectedTrueKeys.has(key)) {
      wrongConfirmedPairs++;
    }
  }

  let missingPrimary = 0;
  primaryRequiredKeys.forEach((k) => {
    if (gridValues[k] !== 'O') missingPrimary++;
  });

  return {
    isSolved: wrongConfirmedPairs === 0 && missingPrimary === 0,
    hasErrors: wrongConfirmedPairs > 0,
    missingConfirmedPairs: missingPrimary,
    wrongConfirmedPairs,
  };
}
