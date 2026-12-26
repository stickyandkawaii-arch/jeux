import { auth } from '../firebase';
import type {
  CachetsChallenge,
  CachetsChallengeType,
  CachetsFinaleConfig,
  CachetsProgressState,
  CachetsSolvedDayRecord,
  PostChristmasCalendarConfig,
  PostChristmasDayItem,
} from '../types';
import { normalizePostChristmasConfig } from '../data/defaultPostChristmasDays';

export const VISITOR_PROGRESS_STORAGE_KEY = 'valbrume-registre-hiver-2026-2027-v3';
export const ADMIN_TEST_PROGRESS_STORAGE_KEY =
  'valbrume-registre-hiver-2026-2027-v3__admin_test';
export const ACTIVE_DAY_SESSION_PREFIX = 'valbrume-registre-active-day-v3';
const SHARED_PLAYER_ID_KEY = 'sk_treasure_hunt_player_id_v1';

export type CachetsProgressMode = 'visitor' | 'test';

export const SUPPORTED_CHALLENGE_TYPES: readonly CachetsChallengeType[] = [
  'order',
  'text',
  'number',
  'matching',
  'word_grid',
  'multi_select',
  'grid_select',
  'choice',
  'sudoku',
] as const;

export function normalizeWordOrPhrase(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function validateChallengeAnswer(
  challenge: CachetsChallenge,
  rawAnswer: unknown
): { correct: boolean; feedback?: string } {
  switch (challenge.type) {
    case 'order': {
      if (!Array.isArray(rawAnswer) || rawAnswer.length !== challenge.answer.length) {
        return {
          correct: false,
          feedback: 'Classe bien les cinq éléments avant de vérifier.',
        };
      }
      const exact = challenge.answer.every((id, idx) => String(rawAnswer[idx]) === id);
      return exact
        ? { correct: true }
        : {
            correct: false,
            feedback: 'L’ordre ne respecte pas encore tous les indices. Réessaie !',
          };
    }

    case 'text': {
      const inputStr = String(rawAnswer ?? '').trim();
      if (!inputStr) {
        return { correct: false, feedback: 'Saisis une réponse avant de vérifier.' };
      }
      if (challenge.format === 'digits') {
        if (!/^\d+$/.test(inputStr)) {
          return {
            correct: false,
            feedback: 'Ce code ne doit contenir que des chiffres.',
          };
        }
        if (
          typeof challenge.length === 'number' &&
          challenge.length > 0 &&
          inputStr.length !== challenge.length
        ) {
          return {
            correct: false,
            feedback: `Ce code comporte exactement ${challenge.length} chiffres.`,
          };
        }
        const ok = challenge.acceptedAnswers.some(
          (acc) => String(acc || '').trim() === inputStr
        );
        return ok
          ? { correct: true }
          : {
              correct: false,
              feedback: 'Ce code ne correspond pas aux indices. Réessaie !',
            };
      }

      const normInput = normalizeWordOrPhrase(inputStr);
      if (!normInput) {
        return { correct: false, feedback: 'Saisis un mot avant de vérifier.' };
      }
      const ok = challenge.acceptedAnswers.some(
        (acc) => normalizeWordOrPhrase(acc) === normInput
      );
      return ok
        ? { correct: true }
        : {
            correct: false,
            feedback: 'Ce n’est pas tout à fait le bon mot. Réessaie !',
          };
    }

    case 'number': {
      const str = String(rawAnswer ?? '').trim();
      if (!str || !/^-?\d+$/.test(str)) {
        return {
          correct: false,
          feedback: 'Indique un nombre entier avant de vérifier.',
        };
      }
      const val = Number(str);
      if (!Number.isInteger(val)) {
        return { correct: false, feedback: 'Indique un nombre entier valide.' };
      }
      if (typeof challenge.min === 'number' && val < challenge.min) {
        return {
          correct: false,
          feedback: `La réponse attendue est au moins ${challenge.min}.`,
        };
      }
      if (typeof challenge.max === 'number' && val > challenge.max) {
        return {
          correct: false,
          feedback: `La réponse attendue ne dépasse pas ${challenge.max}.`,
        };
      }
      return val === challenge.answer
        ? { correct: true }
        : {
            correct: false,
            feedback: 'Ce nombre ne correspond pas encore. Vérifie tes calculs !',
          };
    }

    case 'matching': {
      const map =
        rawAnswer && typeof rawAnswer === 'object' && !Array.isArray(rawAnswer)
          ? (rawAnswer as Record<string, string>)
          : {};
      const itemIds = challenge.items.map((i) => i.id);
      const chosenValues = itemIds.map((id) => String(map[id] || '').trim());
      if (chosenValues.some((v) => !v)) {
        return {
          correct: false,
          feedback: 'Associe chaque symbole à un lieu différent.',
        };
      }
      if (new Set(chosenValues).size !== itemIds.length) {
        return {
          correct: false,
          feedback: 'Chaque lieu ne peut être attribué qu’une seule fois.',
        };
      }
      const allMatch = itemIds.every((id) => map[id] === challenge.answer[id]);
      return allMatch
        ? { correct: true }
        : {
            correct: false,
            feedback: 'Au moins une association contredit les indices. Réessaie !',
          };
    }

    case 'word_grid': {
      // Expected rawAnswer: array of found word indices or found answers
      if (!Array.isArray(rawAnswer)) {
        return {
          correct: false,
          feedback: 'Retrouve les trois mots cachés dans la grille.',
        };
      }
      const foundSet = new Set(
        rawAnswer.map((v) => normalizeWordOrPhrase(String(v)))
      );
      const allFound = challenge.words.every((w) =>
        foundSet.has(normalizeWordOrPhrase(w.answer))
      );
      return allFound
        ? { correct: true }
        : {
            correct: false,
            feedback: `Il reste encore ${
              challenge.words.length -
              challenge.words.filter((w) => foundSet.has(normalizeWordOrPhrase(w.answer)))
                .length
            } mot(s) à trouver dans la grille.`,
          };
    }

    case 'multi_select': {
      const selected = Array.isArray(rawAnswer)
        ? Array.from(new Set(rawAnswer.map((v) => String(v))))
        : [];
      if (selected.length !== challenge.requiredCount) {
        return {
          correct: false,
          feedback: `Choisis exactement ${challenge.requiredCount} éléments.`,
        };
      }
      const expectedSet = new Set(challenge.answer);
      const matches =
        selected.length === expectedSet.size &&
        selected.every((id) => expectedSet.has(id));
      return matches
        ? { correct: true }
        : {
            correct: false,
            feedback: 'Cette combinaison ne donne pas le bon résultat. Réessaie !',
          };
    }

    case 'grid_select': {
      const selected = Array.isArray(rawAnswer)
        ? Array.from(new Set(rawAnswer.map((v) => String(v))))
        : [];
      if (selected.length !== challenge.requiredCount) {
        return {
          correct: false,
          feedback:
            challenge.requiredCount === 1
              ? 'Sélectionne 1 case sur la grille.'
              : `Sélectionne exactement ${challenge.requiredCount} cases sur la grille.`,
        };
      }
      const expectedSet = new Set(challenge.answer);
      const matches =
        selected.length === expectedSet.size &&
        selected.every((coord) => expectedSet.has(coord));
      return matches
        ? { correct: true }
        : {
            correct: false,
            feedback:
              challenge.requiredCount === 1
                ? 'Ce n’est pas la bonne case. Reprends le chemin pas à pas !'
                : 'Ces cases ne correspondent pas encore. Compare bien les symboles !',
          };
    }

    case 'choice': {
      const choiceId = String(rawAnswer ?? '').trim();
      if (!choiceId) {
        return {
          correct: false,
          feedback: 'Sélectionne une proposition avant de vérifier.',
        };
      }
      return choiceId === challenge.answer
        ? { correct: true }
        : {
            correct: false,
            feedback: 'Ce choix ne répond pas encore à toutes les conditions.',
          };
    }

    case 'sudoku': {
      if (
        !Array.isArray(rawAnswer) ||
        rawAnswer.length !== challenge.answer.length
      ) {
        return {
          correct: false,
          feedback: 'Complète toutes les cases de la grille avant de vérifier.',
        };
      }
      const size = challenge.answer.length;
      for (let r = 0; r < size; r += 1) {
        const row = rawAnswer[r];
        if (!Array.isArray(row) || row.length !== size) {
          return { correct: false, feedback: 'Grille incomplète.' };
        }
        for (let c = 0; c < size; c += 1) {
          const v = Number(row[c]);
          if (!Number.isInteger(v) || v < 1 || v > size) {
            return {
              correct: false,
              feedback: 'Remplis toutes les cases vides avec les chiffres 1 à 4.',
            };
          }
        }
      }
      const matches = challenge.answer.every((row, r) =>
        row.every((expectedVal, c) => Number(rawAnswer[r][c]) === expectedVal)
      );
      return matches
        ? { correct: true }
        : {
            correct: false,
            feedback:
              'Un chiffre se répète ou ne correspond pas dans la grille. Vérifie lignes, colonnes et blocs 2×2.',
          };
    }
  }
}

export function findMatchingWordGridWord(
  challenge: Extract<CachetsChallenge, { type: 'word_grid' }>,
  cells: [number, number][]
): string | null {
  if (!Array.isArray(cells) || cells.length === 0) return null;
  for (const target of challenge.words) {
    if (target.cells.length !== cells.length) continue;
    const exactOrder = target.cells.every(
      ([tr, tc], idx) => tr === cells[idx][0] && tc === cells[idx][1]
    );
    if (exactOrder) return target.answer;
  }
  return null;
}

export function areWordGridCellsContiguous(
  a: [number, number],
  b: [number, number]
): boolean {
  const dr = Math.abs(a[0] - b[0]);
  const dc = Math.abs(a[1] - b[1]);
  return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
}

export function validateFinalePhrase(
  finale: CachetsFinaleConfig | undefined,
  rawInput: string
): boolean {
  if (!finale || !Array.isArray(finale.acceptedAnswers)) return false;
  const cleaned = normalizeWordOrPhrase(rawInput);
  if (!cleaned) return false;
  return finale.acceptedAnswers.some(
    (ans) => normalizeWordOrPhrase(ans) === cleaned
  );
}

export function getGridCoordinateLabel(
  rowIndex: number,
  colIndex: number,
  rowLabels: string[],
  columnLabels: string[],
  coordinateFormat: 'row_column' | 'column_row'
): string {
  const rLabel = rowLabels[rowIndex] ?? String(rowIndex + 1);
  const cLabel = columnLabels[colIndex] ?? String(colIndex + 1);
  return coordinateFormat === 'column_row'
    ? `${cLabel}${rLabel}`
    : `${rLabel}${cLabel}`;
}

// =========================================================================
// STRICT V3 JSON IMPORTER / EXPORTER WITH COMPLETE VALIDATION
// =========================================================================

function addUtcDaysToIsoDate(isoDate: string, offsetDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function validateDayChallenge(dayNum: number, ch: any): string | null {
  if (!ch || typeof ch !== 'object') {
    return `Jour ${dayNum} : le champ "challenge" est manquant.`;
  }
  const type = ch.type as CachetsChallengeType;
  if (!SUPPORTED_CHALLENGE_TYPES.includes(type)) {
    return `Jour ${dayNum} : type de défi "${String(ch.type || '')}" non reconnu.`;
  }
  if (typeof ch.prompt !== 'string' || !ch.prompt.trim()) {
    return `Jour ${dayNum} : "challenge.prompt" doit être renseigné.`;
  }
  if (typeof ch.hint !== 'string' || !ch.hint.trim()) {
    return `Jour ${dayNum} : "challenge.hint" est requis.`;
  }
  if (typeof ch.solutionExplanation !== 'string' || !ch.solutionExplanation.trim()) {
    return `Jour ${dayNum} : "challenge.solutionExplanation" est requis.`;
  }

  switch (type) {
    case 'order': {
      if (!Array.isArray(ch.items) || ch.items.length < 2) {
        return `Jour ${dayNum} (order) : "items" doit contenir au moins 2 éléments.`;
      }
      if (!Array.isArray(ch.answer) || ch.answer.length !== ch.items.length) {
        return `Jour ${dayNum} (order) : "answer" doit lister exactement tous les identifiants de "items".`;
      }
      const itemIds = new Set(ch.items.map((it: any) => String(it?.id || '')));
      if (itemIds.has('') || itemIds.size !== ch.items.length) {
        return `Jour ${dayNum} (order) : identifiants de "items" invalides ou en double.`;
      }
      if (
        new Set(ch.answer.map(String)).size !== ch.items.length ||
        !ch.answer.every((id: any) => itemIds.has(String(id)))
      ) {
        return `Jour ${dayNum} (order) : "answer" ne correspond pas aux identifiants de "items".`;
      }
      return null;
    }

    case 'text': {
      if (
        !Array.isArray(ch.acceptedAnswers) ||
        ch.acceptedAnswers.length === 0 ||
        ch.acceptedAnswers.some((a: any) => typeof a !== 'string' || !a.trim())
      ) {
        return `Jour ${dayNum} (text) : "acceptedAnswers" doit contenir au moins une réponse valide.`;
      }
      if (ch.format === 'digits') {
        const len = Number(ch.length);
        if (!Number.isInteger(len) || len <= 0) {
          return `Jour ${dayNum} (text/digits) : "length" doit être un entier positif.`;
        }
        const invalidAns = ch.acceptedAnswers.some(
          (a: string) => !/^\d+$/.test(a.trim()) || a.trim().length !== len
        );
        if (invalidAns) {
          return `Jour ${dayNum} (text/digits) : chaque réponse doit comporter exactement ${len} chiffres.`;
        }
      }
      return null;
    }

    case 'number': {
      if (typeof ch.answer !== 'number' || !Number.isInteger(ch.answer)) {
        return `Jour ${dayNum} (number) : "answer" doit être un nombre entier.`;
      }
      if (typeof ch.min === 'number' && ch.answer < ch.min) {
        return `Jour ${dayNum} (number) : "answer" est inférieur à "min".`;
      }
      if (typeof ch.max === 'number' && ch.answer > ch.max) {
        return `Jour ${dayNum} (number) : "answer" dépasse "max".`;
      }
      return null;
    }

    case 'matching': {
      if (!Array.isArray(ch.items) || !Array.isArray(ch.options) || ch.items.length === 0) {
        return `Jour ${dayNum} (matching) : "items" et "options" sont requis.`;
      }
      if (ch.items.length !== ch.options.length) {
        return `Jour ${dayNum} (matching) : "items" et "options" doivent avoir la même taille.`;
      }
      if (!ch.answer || typeof ch.answer !== 'object' || Array.isArray(ch.answer)) {
        return `Jour ${dayNum} (matching) : "answer" doit être un objet d'association ID → ID.`;
      }
      const itemIds = new Set<string>(ch.items.map((i: any) => String(i?.id || '')));
      const optIds = new Set<string>(ch.options.map((o: any) => String(o?.id || '')));
      const mappedValues = Array.from(itemIds).map((id) => String(ch.answer[id] || ''));
      if (
        mappedValues.some((v) => !optIds.has(v)) ||
        new Set(mappedValues).size !== optIds.size
      ) {
        return `Jour ${dayNum} (matching) : "answer" doit associer chaque item à une option unique.`;
      }
      return null;
    }

    case 'word_grid': {
      if (!Array.isArray(ch.grid) || ch.grid.length < 2) {
        return `Jour ${dayNum} (word_grid) : "grid" invalide.`;
      }
      const rows = ch.grid.length;
      const cols = Array.isArray(ch.grid[0]) ? ch.grid[0].length : 0;
      if (cols < 2 || ch.grid.some((r: any) => !Array.isArray(r) || r.length !== cols)) {
        return `Jour ${dayNum} (word_grid) : toutes les lignes de "grid" doivent avoir la même largeur.`;
      }
      if (!Array.isArray(ch.words) || ch.words.length === 0) {
        return `Jour ${dayNum} (word_grid) : "words" est manquant.`;
      }
      if (!Array.isArray(ch.definitions) || ch.definitions.length !== ch.words.length) {
        return `Jour ${dayNum} (word_grid) : "definitions" doit correspondre au nombre de mots.`;
      }
      for (const w of ch.words) {
        const expectedWord = normalizeWordOrPhrase(String(w?.answer || ''));
        if (!expectedWord || !Array.isArray(w?.cells) || w.cells.length !== expectedWord.length) {
          return `Jour ${dayNum} (word_grid) : coordonnées incohérentes pour un mot.`;
        }
        let formed = '';
        for (const pair of w.cells) {
          if (!Array.isArray(pair) || pair.length !== 2) {
            return `Jour ${dayNum} (word_grid) : cellule invalide.`;
          }
          const r = Number(pair[0]);
          const c = Number(pair[1]);
          if (r < 1 || r > rows || c < 1 || c > cols) {
            return `Jour ${dayNum} (word_grid) : coordonnée [${r},${c}] hors grille.`;
          }
          formed += normalizeWordOrPhrase(String(ch.grid[r - 1][c - 1] || ''));
        }
        if (formed !== expectedWord) {
          return `Jour ${dayNum} (word_grid) : les cellules du mot "${expectedWord}" forment "${formed}".`;
        }
      }
      return null;
    }

    case 'multi_select': {
      if (!Array.isArray(ch.options) || ch.options.length === 0) {
        return `Jour ${dayNum} (multi_select) : "options" est requis.`;
      }
      const req = Number(ch.requiredCount);
      if (!Number.isInteger(req) || req < 1) {
        return `Jour ${dayNum} (multi_select) : "requiredCount" invalide.`;
      }
      if (!Array.isArray(ch.answer) || ch.answer.length !== req) {
        return `Jour ${dayNum} (multi_select) : "answer" doit contenir exactement ${req} identifiants.`;
      }
      const optMap = new Map<string, any>();
      ch.options.forEach((o: any) => optMap.set(String(o?.id || ''), o));
      if (!ch.answer.every((id: any) => optMap.has(String(id))) || new Set(ch.answer).size !== req) {
        return `Jour ${dayNum} (multi_select) : identifiants invalides dans "answer".`;
      }
      if (typeof ch.targetWeight === 'number') {
        const totalW = ch.answer.reduce(
          (sum: number, id: unknown) => sum + Number(optMap.get(String(id))?.weight || 0),
          0
        );
        if (totalW !== ch.targetWeight) {
          return `Jour ${dayNum} (multi_select) : la somme des poids de "answer" (${totalW}) ne vaut pas ${ch.targetWeight}.`;
        }
      }
      return null;
    }

    case 'grid_select': {
      if (
        !Array.isArray(ch.rowLabels) ||
        !Array.isArray(ch.columnLabels) ||
        !Array.isArray(ch.grid)
      ) {
        return `Jour ${dayNum} (grid_select) : grille ou libellés manquants.`;
      }
      if (ch.grid.length !== ch.rowLabels.length) {
        return `Jour ${dayNum} (grid_select) : le nombre de lignes ne correspond pas à "rowLabels".`;
      }
      if (
        ch.grid.some(
          (row: any) => !Array.isArray(row) || row.length !== ch.columnLabels.length
        )
      ) {
        return `Jour ${dayNum} (grid_select) : chaque ligne doit correspondre à "columnLabels".`;
      }
      if (ch.coordinateFormat !== 'row_column' && ch.coordinateFormat !== 'column_row') {
        return `Jour ${dayNum} (grid_select) : "coordinateFormat" invalide.`;
      }
      const validCoords = new Set<string>();
      for (let r = 0; r < ch.rowLabels.length; r += 1) {
        for (let c = 0; c < ch.columnLabels.length; c += 1) {
          validCoords.add(
            getGridCoordinateLabel(r, c, ch.rowLabels, ch.columnLabels, ch.coordinateFormat)
          );
        }
      }
      if (ch.start && !validCoords.has(String(ch.start))) {
        return `Jour ${dayNum} (grid_select) : case de départ "${ch.start}" introuvable.`;
      }
      const req = Number(ch.requiredCount);
      if (!Array.isArray(ch.answer) || ch.answer.length !== req) {
        return `Jour ${dayNum} (grid_select) : "answer" doit contenir exactement ${req} coordonnée(s).`;
      }
      if (!ch.answer.every((coord: any) => validCoords.has(String(coord)))) {
        return `Jour ${dayNum} (grid_select) : coordonnée de "answer" hors grille.`;
      }
      return null;
    }

    case 'choice': {
      if (!Array.isArray(ch.options) || ch.options.length < 2) {
        return `Jour ${dayNum} (choice) : au moins 2 options requises.`;
      }
      const optIds = new Set(ch.options.map((o: any) => String(o?.id || '')));
      if (!optIds.has(String(ch.answer || ''))) {
        return `Jour ${dayNum} (choice) : "answer" doit correspondre à une option valide.`;
      }
      return null;
    }

    case 'sudoku': {
      if (!Array.isArray(ch.grid) || ch.grid.length !== 4 || !Array.isArray(ch.answer) || ch.answer.length !== 4) {
        return `Jour ${dayNum} (sudoku) : grille 4 × 4 attendue.`;
      }
      for (let r = 0; r < 4; r += 1) {
        if (!Array.isArray(ch.grid[r]) || ch.grid[r].length !== 4 || !Array.isArray(ch.answer[r]) || ch.answer[r].length !== 4) {
          return `Jour ${dayNum} (sudoku) : chaque ligne doit avoir 4 cases.`;
        }
        const rowSet = new Set<number>();
        for (let c = 0; c < 4; c += 1) {
          const clue = Number(ch.grid[r][c]);
          const ansVal = Number(ch.answer[r][c]);
          if (!Number.isInteger(ansVal) || ansVal < 1 || ansVal > 4) {
            return `Jour ${dayNum} (sudoku) : valeur invalide dans "answer".`;
          }
          if (clue !== 0 && clue !== ansVal) {
            return `Jour ${dayNum} (sudoku) : un chiffre fixe (${clue}) contredit "answer" (${ansVal}).`;
          }
          rowSet.add(ansVal);
        }
        if (rowSet.size !== 4) {
          return `Jour ${dayNum} (sudoku) : chiffres en double sur la ligne ${r + 1}.`;
        }
      }
      for (let c = 0; c < 4; c += 1) {
        const colSet = new Set(ch.answer.map((row: number[]) => row[c]));
        if (colSet.size !== 4) {
          return `Jour ${dayNum} (sudoku) : chiffres en double sur la colonne ${c + 1}.`;
        }
      }
      for (const br of [0, 2]) {
        for (const bc of [0, 2]) {
          const blockSet = new Set([
            ch.answer[br][bc],
            ch.answer[br][bc + 1],
            ch.answer[br + 1][bc],
            ch.answer[br + 1][bc + 1],
          ]);
          if (blockSet.size !== 4) {
            return `Jour ${dayNum} (sudoku) : chiffres en double dans un bloc 2 × 2.`;
          }
        }
      }
      return null;
    }
  }
}

export function validateAndParsePostChristmasV3Json(
  jsonText: string
): { ok: true; config: PostChristmasCalendarConfig } | { ok: false; error: string } {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err: any) {
    return {
      ok: false,
      error: `JSON invalide : ${err?.message || 'erreur de syntaxe.'}`,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Le JSON doit être un objet racine contenant "days", "collection", "rules" et "finale".',
    };
  }

  if (!Array.isArray(parsed.days) || parsed.days.length !== 15) {
    return {
      ok: false,
      error: `Le calendrier doit contenir exactement 15 jours uniques (actuellement ${
        Array.isArray(parsed.days) ? parsed.days.length : 0
      }).`,
    };
  }

  const seenDays = new Set<number>();
  const seenStampIds = new Set<string>();
  const seenDateIso = new Set<string>();
  const sortedDays = [...parsed.days].sort((a, b) => Number(a?.day) - Number(b?.day));

  for (let i = 0; i < sortedDays.length; i += 1) {
    const d = sortedDays[i];
    if (!d || typeof d !== 'object') {
      return { ok: false, error: `Jour à l’index ${i} invalide.` };
    }
    const dayNum = Number(d.day);
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 15) {
      return { ok: false, error: `Numéro de jour invalide : ${String(d.day)}.` };
    }
    if (seenDays.has(dayNum)) {
      return { ok: false, error: `Le jour ${dayNum} est en double.` };
    }
    if (dayNum !== i + 1) {
      return { ok: false, error: `Jour ${i + 1} manquant dans la séquence 1 à 15.` };
    }
    seenDays.add(dayNum);

    const dateISO = String(d.dateISO || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
      return {
        ok: false,
        error: `Jour ${dayNum} : "dateISO" est requis au format AAAA-MM-JJ.`,
      };
    }
    if (seenDateIso.has(dateISO)) {
      return { ok: false, error: `La date "${dateISO}" apparaît en double.` };
    }
    seenDateIso.add(dateISO);

    if (i > 0) {
      const prevDate = String(sortedDays[i - 1].dateISO || '').trim();
      const expectedNext = addUtcDaysToIsoDate(prevDate, 1);
      if (dateISO !== expectedNext) {
        return {
          ok: false,
          error: `Dates non consécutives au jour ${dayNum} : attendu ${expectedNext}, reçu ${dateISO}.`,
        };
      }
    }

    if (!d.stamp || typeof d.stamp !== 'object') {
      return { ok: false, error: `Jour ${dayNum} : le champ "stamp" est manquant.` };
    }
    const stampId = String(d.stamp.id || '').trim();
    const stampLabel = String(d.stamp.label || '').trim();
    const stampEmoji = String(d.stamp.emoji || '').trim();
    const stampLetter = String(d.stamp.letter || '').trim();
    if (!stampId || !stampLabel || !stampEmoji || !stampLetter) {
      return {
        ok: false,
        error: `Jour ${dayNum} : "stamp" doit inclure id, label, emoji et letter.`,
      };
    }
    if (seenStampIds.has(stampId)) {
      return { ok: false, error: `Identifiant de cachet en double : "${stampId}".` };
    }
    seenStampIds.add(stampId);

    const challengeErr = validateDayChallenge(dayNum, d.challenge);
    if (challengeErr) {
      return { ok: false, error: challengeErr };
    }
  }

  if (
    !parsed.finale ||
    !Array.isArray(parsed.finale.acceptedAnswers) ||
    parsed.finale.acceptedAnswers.length === 0 ||
    parsed.finale.acceptedAnswers.some((a: any) => typeof a !== 'string' || !a.trim())
  ) {
    return {
      ok: false,
      error: 'Le bloc "finale.acceptedAnswers" doit contenir au moins une phrase secrète valide.',
    };
  }

  const normalized = normalizePostChristmasConfig({
    ...parsed,
    schemaVersion: 3,
    days: sortedDays as PostChristmasDayItem[],
    updatedAt: Date.now(),
  });

  return { ok: true, config: normalized };
}

export function exportPostChristmasV3Json(cfg: PostChristmasCalendarConfig): string {
  const normalized = normalizePostChristmasConfig(cfg);
  const ordered = {
    schemaVersion: normalized.schemaVersion || 3,
    id: normalized.id || 'valbrume-registre-hiver-2026-2027',
    kicker: normalized.kicker || '',
    title: normalized.title || '',
    subtitle: normalized.subtitle || '',
    startDate: normalized.startDate || '2026-12-26',
    lastUnlockDate: normalized.lastUnlockDate || '2027-01-09',
    timezone: normalized.timezone || 'Europe/Paris',
    access: normalized.access || 'public',
    rules: normalized.rules,
    collection: normalized.collection,
    finale: normalized.finale,
    days: normalized.days,
  };
  return JSON.stringify(ordered, null, 2);
}

// =========================================================================
// LOCAL + SESSION + SERVER PROGRESS PERSISTENCE (VISITOR vs TEST ISOLATION)
// =========================================================================

export function createEmptyCachetsProgress(calendarId: string): CachetsProgressState {
  return {
    version: 3,
    calendarId,
    openedDays: [],
    solvedDays: {},
    hintsUsed: [],
    milestonesRead: [],
    finaleSolved: false,
    drafts: {},
    updatedAt: Date.now(),
  };
}

export function getCachetsLocalStorageKey(
  mode: CachetsProgressMode,
  customVisitorKey?: string
): string {
  if (mode === 'test') return ADMIN_TEST_PROGRESS_STORAGE_KEY;
  return customVisitorKey && customVisitorKey.trim()
    ? customVisitorKey.trim()
    : VISITOR_PROGRESS_STORAGE_KEY;
}

export function sanitizeCachetsProgress(
  raw: any,
  calendarId: string
): CachetsProgressState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyCachetsProgress(calendarId);
  }
  const openedDays: number[] = Array.isArray(raw.openedDays)
    ? Array.from(
        new Set<number>(
          raw.openedDays
            .map((n: unknown) => Number(n))
            .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 15)
        )
      ).sort((a, b) => a - b)
    : [];

  const solvedDays: Record<string, CachetsSolvedDayRecord> = {};
  if (raw.solvedDays && typeof raw.solvedDays === 'object') {
    for (const [k, rec] of Object.entries(raw.solvedDays)) {
      const r = rec as any;
      const dayNum = Number(r?.day || k);
      if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 15 && r?.stampId) {
        solvedDays[String(dayNum)] = {
          day: dayNum,
          stampId: String(r.stampId),
          solvedAt: Number(r.solvedAt) || Date.now(),
        };
        if (!openedDays.includes(dayNum)) {
          openedDays.push(dayNum);
        }
      }
    }
    openedDays.sort((a, b) => a - b);
  }

  const hintsUsed: number[] = Array.isArray(raw.hintsUsed)
    ? Array.from(
        new Set<number>(
          raw.hintsUsed
            .map((n: unknown) => Number(n))
            .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 15)
        )
      ).sort((a, b) => a - b)
    : [];

  const milestonesRead: number[] = Array.isArray(raw.milestonesRead)
    ? Array.from(
        new Set<number>(
          raw.milestonesRead
            .map((n: unknown) => Number(n))
            .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 15)
        )
      ).sort((a, b) => a - b)
    : [];

  return {
    version: 3,
    calendarId: String(raw.calendarId || calendarId),
    openedDays,
    solvedDays,
    hintsUsed,
    milestonesRead,
    finaleSolved: Boolean(raw.finaleSolved),
    finaleSolvedAt:
      typeof raw.finaleSolvedAt === 'number' ? raw.finaleSolvedAt : undefined,
    drafts: raw.drafts && typeof raw.drafts === 'object' ? raw.drafts : {},
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

export function mergeCachetsProgress(
  base: CachetsProgressState,
  incoming: CachetsProgressState
): CachetsProgressState {
  const openedDays = Array.from(
    new Set([...(base.openedDays || []), ...(incoming.openedDays || [])])
  ).sort((a, b) => a - b);

  const solvedDays: Record<string, CachetsSolvedDayRecord> = { ...(base.solvedDays || {}) };
  for (const [k, rec] of Object.entries(incoming.solvedDays || {})) {
    if (!solvedDays[k]) {
      solvedDays[k] = rec;
    } else if (rec.solvedAt < solvedDays[k].solvedAt) {
      solvedDays[k] = rec;
    }
  }

  const hintsUsed = Array.from(
    new Set([...(base.hintsUsed || []), ...(incoming.hintsUsed || [])])
  ).sort((a, b) => a - b);

  const milestonesRead = Array.from(
    new Set([...(base.milestonesRead || []), ...(incoming.milestonesRead || [])])
  ).sort((a, b) => a - b);

  const drafts = { ...(base.drafts || {}), ...(incoming.drafts || {}) };
  const finaleSolved = Boolean(base.finaleSolved || incoming.finaleSolved);
  const finaleSolvedAt = finaleSolved
    ? base.finaleSolvedAt || incoming.finaleSolvedAt
    : undefined;

  return {
    version: 3,
    calendarId: base.calendarId || incoming.calendarId,
    openedDays,
    solvedDays,
    hintsUsed,
    milestonesRead,
    finaleSolved,
    ...(finaleSolvedAt ? { finaleSolvedAt } : {}),
    drafts,
    updatedAt: Math.max(base.updatedAt || 0, incoming.updatedAt || 0, Date.now()),
  };
}

export function loadLocalCachetsProgress(
  calendarId: string,
  mode: CachetsProgressMode,
  customVisitorKey?: string
): CachetsProgressState {
  const fallback = createEmptyCachetsProgress(calendarId);
  if (typeof window === 'undefined') return fallback;
  try {
    const storageKey = getCachetsLocalStorageKey(mode, customVisitorKey);
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed?.calendarId && parsed.calendarId !== calendarId) {
      return fallback;
    }
    return sanitizeCachetsProgress(parsed, calendarId);
  } catch {
    return fallback;
  }
}

export function saveLocalCachetsProgress(
  progress: CachetsProgressState,
  mode: CachetsProgressMode,
  customVisitorKey?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    const storageKey = getCachetsLocalStorageKey(mode, customVisitorKey);
    window.localStorage.setItem(storageKey, JSON.stringify(progress));
  } catch {
    // ignore quota errors
  }
}

export function clearLocalCachetsProgress(
  calendarId: string,
  mode: CachetsProgressMode,
  customVisitorKey?: string
): CachetsProgressState {
  const empty = createEmptyCachetsProgress(calendarId);
  if (typeof window !== 'undefined') {
    try {
      const storageKey = getCachetsLocalStorageKey(mode, customVisitorKey);
      window.localStorage.setItem(storageKey, JSON.stringify(empty));
      window.sessionStorage.removeItem(
        `${ACTIVE_DAY_SESSION_PREFIX}:${calendarId}:${mode}`
      );
    } catch {
      // ignore storage errors
    }
  }
  return empty;
}

export function loadSessionOpenDay(
  calendarId: string,
  mode: CachetsProgressMode
): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(
      `${ACTIVE_DAY_SESSION_PREFIX}:${calendarId}:${mode}`
    );
    const day = Number(raw);
    return Number.isInteger(day) && day >= 1 && day <= 15 ? day : null;
  } catch {
    return null;
  }
}

export function saveSessionOpenDay(
  calendarId: string,
  mode: CachetsProgressMode,
  day: number | null
): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${ACTIVE_DAY_SESSION_PREFIX}:${calendarId}:${mode}`;
    if (day && Number.isInteger(day) && day >= 1 && day <= 15) {
      window.sessionStorage.setItem(key, String(day));
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

export function getOrCreateCachetsPlayerId(): string {
  if (typeof window === 'undefined') return 'server_preview';
  try {
    const existing = window.localStorage.getItem(SHARED_PLAYER_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,80}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(9);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const nextId = `pl_${hex}`;
    window.localStorage.setItem(SHARED_PLAYER_ID_KEY, nextId);
    return nextId;
  } catch {
    return `pl_${Date.now().toString(36)}`;
  }
}

async function getAuthHeaders(includeJson = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // guest mode
  }
  return headers;
}

export async function fetchServerCachetsProgress(
  calendarId: string,
  mode: CachetsProgressMode
): Promise<{ progress: CachetsProgressState | null; serverNowMs?: number }> {
  try {
    const playerId = getOrCreateCachetsPlayerId();
    const qs = new URLSearchParams({ calendarId, mode, playerId });
    const headers = await getAuthHeaders(false);
    const res = await fetch(`/api/cachets-calendar/progress?${qs.toString()}`, {
      headers,
      cache: 'no-store',
    });
    if (!res.ok) return { progress: null };
    const data = await res.json().catch(() => null);
    if (!data?.success) return { progress: null };
    return {
      progress: data.progress
        ? sanitizeCachetsProgress(data.progress, calendarId)
        : null,
      serverNowMs:
        typeof data.serverNowMs === 'number' ? data.serverNowMs : undefined,
    };
  } catch {
    return { progress: null };
  }
}

export async function saveServerCachetsProgress(
  progress: CachetsProgressState,
  mode: CachetsProgressMode
): Promise<CachetsProgressState | null> {
  try {
    const playerId = getOrCreateCachetsPlayerId();
    const headers = await getAuthHeaders(true);
    const res = await fetch('/api/cachets-calendar/progress', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        calendarId: progress.calendarId,
        mode,
        playerId,
        progress,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.success && data?.progress
      ? sanitizeCachetsProgress(data.progress, progress.calendarId)
      : null;
  } catch {
    return null;
  }
}

export async function resetServerCachetsProgress(
  calendarId: string,
  mode: CachetsProgressMode
): Promise<CachetsProgressState | null> {
  try {
    const playerId = getOrCreateCachetsPlayerId();
    const headers = await getAuthHeaders(true);
    const res = await fetch('/api/cachets-calendar/reset', {
      method: 'POST',
      headers,
      body: JSON.stringify({ calendarId, mode, playerId }),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.success && data?.progress
      ? sanitizeCachetsProgress(data.progress, calendarId)
      : null;
  } catch {
    return null;
  }
}
