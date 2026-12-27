import { GameType, GameCategory, GameItem } from '../types';
import { DEFAULT_VALBRUME_LOGIGRAMME, normalizeLogigrammeData, validatePlayerLogigrammeGrid } from './logigrammeSolver';
import { DEFAULT_VALBRUME_MAZE_DATA, parseAndValidateMazeData } from './mazeEngine';
import { normalizeWhoAmIData } from '../components/players/WhoAmIPlayer';

export interface GameValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface GameNormalizationResult {
  normalized: any;
  warnings: string[];
  errors: string[];
}

export interface GameModelDefinition {
  gameType: GameType;
  label: string;
  category: GameCategory;
  description: string;
  requiredFields: string[];
  optionalFields: string[];
  acceptedValues?: Record<string, any[]>;
  rules?: string[];
  createDefaultData: () => any;
  canonicalExamplePayload: Partial<GameItem> & { gameType: GameType; title: string; data: any };
  normalizeData: (rawData: any) => GameNormalizationResult;
  validateData: (data: any) => GameValidationResult;
}

/**
 * Registry of all 34 canonical game models supported by the Sticky & Kawaii Games Salon.
 * Single source of truth for editors, engines, validators, imports, exports, and specifications.
 */
export const GAME_MODEL_DEFINITIONS: GameModelDefinition[] = [
  // 1. Mots Mêlés
  {
    gameType: 'wordsearch',
    label: 'Mots Mêlés',
    category: 'Mots',
    description: 'Grille de recherche de mots avec indices, mot mystère et formes géométriques.',
    requiredFields: ['gameType', 'title', 'data.words (tableau de mots non vide)'],
    optionalFields: [
      'data.hiddenWord (string)',
      'data.hiddenWordClue (string)',
      'data.minGridSize (number)',
      'data.shape ("square" | "circle" | "diamond" | "star" | "heart")',
      'data.allowedDirections (tableau de directions)',
      'data.clueMode ("words" | "definitions")',
      'data.wordMedia (record)',
    ],
    createDefaultData: () => ({
      words: ['SAPIN', 'FLOCON', 'CHALET', 'NEIGE', 'BOTTES', 'BOUGIE'],
      hiddenWord: 'MAGIE',
      hiddenWordClue: 'Ce qui illumine les fêtes de fin d’année',
      minGridSize: 12,
      shape: 'square',
    }),
    canonicalExamplePayload: {
      gameType: 'wordsearch',
      title: 'Mots Mêlés d’Hiver',
      description: 'Retrouve les mots cachés dans la neige et découvre le mot mystère.',
      shortCode: 'WS2026',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Grille résolue !',
        message: 'Tu as déniché tous les mots cachés dans la neige !',
        story: 'Auguste note soigneusement le mot mystère sur son registre d’hiver.',
        animation: 'snow',
      },
      data: {
        words: ['SAPIN', 'FLOCON', 'CHALET', 'NEIGE', 'BOTTES', 'BOUGIE'],
        hiddenWord: 'MAGIE',
        hiddenWordClue: 'Ce qui illumine les fêtes de fin d’année',
        minGridSize: 12,
        shape: 'square',
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const wordsArr = Array.isArray(d.words) ? d.words : Array.isArray(raw) ? raw : [];
      const cleanWords = wordsArr
        .map((w: any) => String(w ?? '').trim().toUpperCase())
        .filter((w: string) => w.length > 0);

      if (cleanWords.length === 0) {
        errors.push('Le jeu Mots Mêlés requiert au moins 1 mot dans "data.words".');
      }

      return {
        normalized: {
          ...d,
          words: cleanWords,
          hiddenWord: typeof d.hiddenWord === 'string' ? d.hiddenWord.trim().toUpperCase() : '',
          hiddenWordClue: typeof d.hiddenWordClue === 'string' ? d.hiddenWordClue.trim() : '',
          minGridSize: typeof d.minGridSize === 'number' && d.minGridSize >= 6 ? d.minGridSize : 12,
          shape: typeof d.shape === 'string' ? d.shape : 'square',
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const words = Array.isArray(d?.words) ? d.words : [];
      if (words.length === 0) {
        errors.push('Le tableau "data.words" doit contenir au moins 1 mot.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 2. Quiz Interactif (QCM)
  {
    gameType: 'quiz',
    label: 'Quiz Interactif (QCM)',
    category: 'Quiz',
    description: 'Questionnaire à choix multiples avec questions, options, bonne réponse et explications.',
    requiredFields: [
      'gameType',
      'title',
      'data.questions (tableau avec question, options et correctIndex / correctAnswerIndex)',
    ],
    optionalFields: ['data.questions[].explanation (string)'],
    createDefaultData: () => ({
      questions: [
        {
          question: 'Quelle est la matière principale des carnets faits main de l’Atelier ?',
          options: ['Le papier recyclé japonais', 'Le plastique transparent', 'Le verre dépoli'],
          correctIndex: 0,
          explanation: 'Nos carnets sont façonnés artisanalement avec du papier recyclé doux et résistant.',
        },
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'quiz',
      title: 'Quiz de l’Atelier Sticky',
      description: 'Teste tes connaissances sur la papeterie et l’univers de Valbrume !',
      shortCode: 'QUIZ01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Sans-faute au Quiz !',
        message: 'Tu connais les secrets de l’Atelier sur le bout des doigts !',
        story: 'L’équipe de l’Atelier t’attribue le badge officiel de connaisseur de Valbrume.',
        animation: 'sparkles',
      },
      data: {
        questions: [
          {
            question: 'Quelle est la matière principale des carnets faits main de l’Atelier ?',
            options: ['Le papier recyclé japonais', 'Le plastique transparent', 'Le verre dépoli'],
            correctIndex: 0,
            correctAnswerIndex: 0,
            explanation: 'Nos carnets sont façonnés artisanalement avec du papier recyclé doux et résistant.',
          },
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const rawQuestions = Array.isArray(d.questions) ? d.questions : Array.isArray(raw) ? raw : [];

      if (rawQuestions.length === 0) {
        errors.push('Le Quiz requiert au moins 1 question dans "data.questions".');
      }

      const questions = rawQuestions.map((q: any, idx: number) => {
        const questionText = String(q?.question || q?.text || `Question ${idx + 1}`).trim();
        const options = Array.isArray(q?.options)
          ? q.options.map((opt: any) => String(opt ?? '').trim()).filter((s: string) => s.length > 0)
          : ['Vrai', 'Faux'];
        const correctIdx =
          typeof q?.correctIndex === 'number'
            ? q.correctIndex
            : typeof q?.correctAnswerIndex === 'number'
            ? q.correctAnswerIndex
            : 0;
        const validCorrectIndex = Math.max(0, Math.min(options.length - 1, correctIdx));
        return {
          question: questionText,
          options,
          correctIndex: validCorrectIndex,
          correctAnswerIndex: validCorrectIndex,
          explanation: typeof q?.explanation === 'string' ? q.explanation.trim() : '',
        };
      });

      return {
        normalized: { ...d, questions },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const qs = Array.isArray(d?.questions) ? d.questions : [];
      if (qs.length === 0) {
        errors.push('Le Quiz doit comporter au moins 1 question valide.');
      } else {
        qs.forEach((q: any, i: number) => {
          if (!q?.question || String(q.question).trim().length === 0) {
            errors.push(`La question #${i + 1} n'a pas d'énoncé.`);
          }
          if (!Array.isArray(q?.options) || q.options.length < 2) {
            errors.push(`La question #${i + 1} doit proposer au moins 2 options.`);
          }
        });
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 3. Phrase Codée (SVG Symbols)
  {
    gameType: 'coded_phrase',
    label: 'Phrase Codée',
    category: 'Mots',
    description: 'Message secret où chaque lettre A-Z est remplacée par une illustration SVG kawaii unique.',
    requiredFields: ['gameType', 'title', 'data.text (phrase originale avec accents et ponctuation)'],
    optionalFields: [
      'data.author (string)',
      'data.symbolCollection ("kawaii" | "animals" | "treats" | "nature" | "winter" | "everyday" | "geometric" | "random")',
      'data.codedLetters (string[])',
      'data.symbolMap (Record<string, string>)',
      'data.showHiddenLettersClue (boolean)',
    ],
    createDefaultData: () => ({
      text: 'LA MAGIE DE NOËL ILLUMINE DOUCEMENT LE CHALET SOUS LA NEIGE !',
      author: 'Club Sticky',
      symbolCollection: 'winter',
      showHiddenLettersClue: true,
    }),
    canonicalExamplePayload: {
      gameType: 'coded_phrase',
      title: 'Le Billet Secret du Chalet',
      description: 'Chaque symbole SVG correspond à une lettre. Déchiffre le message secret !',
      shortCode: 'PHRASE01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Billet déchiffré !',
        message: 'Tu as percé le code secret de la phrase !',
        story: 'Les mots s’illuminent d’une douce clarté dorée sous tes yeux.',
        animation: 'sparkles',
      },
      data: {
        text: 'LA MAGIE DE NOËL ILLUMINE DOUCEMENT LE CHALET SOUS LA NEIGE !',
        author: 'Club Sticky',
        symbolCollection: 'winter',
        showHiddenLettersClue: true,
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const rawText = String(d.text || d.sentence || d.phrase || '').trim();

      if (!rawText) {
        errors.push('La Phrase Codée requiert un texte dans "data.text".');
      }

      let author = typeof d.author === 'string' && d.author.trim() ? d.author.trim() : 'Club Sticky';
      const normAuthor = author.toLowerCase().replace(/[\u2019\u2018]/g, "'");
      if (normAuthor.includes("snail's gazette") || normAuthor === 'the snail gazette') {
        author = 'Club Sticky';
      }

      return {
        normalized: {
          ...d,
          text: rawText,
          author,
          symbolCollection: typeof d.symbolCollection === 'string' ? d.symbolCollection : 'kawaii',
          showHiddenLettersClue: d.showHiddenLettersClue !== false,
          ...(Array.isArray(d.codedLetters) ? { codedLetters: d.codedLetters } : {}),
          ...(d.symbolMap && typeof d.symbolMap === 'object' ? { symbolMap: d.symbolMap } : {}),
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const t = String(d?.text || d?.sentence || d?.phrase || '').trim();
      if (!t) {
        errors.push('Le champ "data.text" ne peut pas être vide.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 4. Texte Ajouré & Pochoir
  {
    gameType: 'text_ajoure',
    label: 'Texte Ajouré & Pochoir',
    category: 'Mots',
    description: 'Texte secret dissimulé sous une grille pochoir avec forme et directions de lecture.',
    requiredFields: ['gameType', 'title', 'data.secretText'],
    optionalFields: [
      'data.author (string)',
      'data.gridWidth (number)',
      'data.gridHeight (number)',
      'data.shape (string)',
      'data.letterShape (string)',
    ],
    createDefaultData: () => ({
      secretText: 'ETOILE DU MATIN',
      author: 'Club Sticky',
      gridWidth: 10,
      gridHeight: 10,
      shape: 'star',
    }),
    canonicalExamplePayload: {
      gameType: 'text_ajoure',
      title: 'Le Pochoir Céleste',
      description: 'Observe la grille ajourée pour reconstituer le mot mystère caché dans la forme.',
      shortCode: 'TAJ01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        secretText: 'ETOILE DU MATIN',
        author: 'Club Sticky',
        gridWidth: 10,
        gridHeight: 10,
        shape: 'star',
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const secret = String(d.secretText || d.text || d.sentence || '').trim().toUpperCase();
      if (!secret) {
        errors.push('Le Texte Ajouré requiert "data.secretText".');
      }
      return {
        normalized: {
          ...d,
          secretText: secret,
          author: typeof d.author === 'string' && d.author.trim() ? d.author.trim() : 'Club Sticky',
          gridWidth: typeof d.gridWidth === 'number' && d.gridWidth >= 5 ? d.gridWidth : 10,
          gridHeight: typeof d.gridHeight === 'number' && d.gridHeight >= 5 ? d.gridHeight : 10,
          shape: typeof d.shape === 'string' ? d.shape : 'star',
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const s = String(d?.secretText || d?.text || d?.sentence || '').trim();
      if (!s) {
        errors.push('Le champ "data.secretText" ne peut pas être vide.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 5. Roue de la Fortune
  {
    gameType: 'fortune_wheel',
    label: 'Roue de la Fortune',
    category: 'Logique',
    description: 'Roue de tirage interactive avec segments colorés, probabilités, cadeaux et codes promos.',
    requiredFields: ['gameType', 'title', 'data.segments (tableau avec au moins 2 segments valides)'],
    optionalFields: [
      'data.frequencyLimit ("once_per_day" | "once_per_week" | "once_per_month" | "once_per_account" | "unlimited")',
      'data.isSurpriseMode (boolean)',
      'data.spinButtonLabel (string)',
    ],
    createDefaultData: () => ({
      segments: [
        { id: 'seg-1', label: '-10% en Boutique', color: '#9D4EDD', textColor: '#FFFFFF', probability: 25, isWin: true, prizeCode: 'KAWAII10' },
        { id: 'seg-2', label: 'Sticker Offert', color: '#00B4D8', textColor: '#FFFFFF', probability: 25, isWin: true, prizeCode: 'STICKERFREE' },
        { id: 'seg-3', label: 'Livraison Offerte', color: '#38B000', textColor: '#FFFFFF', probability: 25, isWin: true, prizeCode: 'FREESHIP' },
        { id: 'seg-4', label: 'Rejoue demain !', color: '#F77F00', textColor: '#FFFFFF', probability: 25, isWin: false },
      ],
      frequencyLimit: 'once_per_day',
      isSurpriseMode: true,
      spinButtonLabel: 'Tourner la Roue Magique',
    }),
    canonicalExamplePayload: {
      gameType: 'fortune_wheel',
      title: 'Roue des Surprises de Noël',
      description: 'Tourne la roue et gagne des privilèges exclusifs pour l’Atelier Sticky !',
      shortCode: 'ROUE01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        segments: [
          { id: 'seg-1', label: '-10% en Boutique', color: '#9D4EDD', textColor: '#FFFFFF', probability: 25, isWin: true, prizeCode: 'KAWAII10' },
          { id: 'seg-2', label: 'Sticker Offert', color: '#00B4D8', textColor: '#FFFFFF', probability: 25, isWin: true, prizeCode: 'STICKERFREE' },
          { id: 'seg-3', label: 'Livraison Offerte', color: '#38B000', textColor: '#FFFFFF', probability: 25, isWin: true, prizeCode: 'FREESHIP' },
          { id: 'seg-4', label: 'Rejoue demain !', color: '#F77F00', textColor: '#FFFFFF', probability: 25, isWin: false },
        ],
        frequencyLimit: 'once_per_day',
        isSurpriseMode: true,
        spinButtonLabel: 'Tourner la Roue Magique',
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const segs = Array.isArray(d.segments) ? d.segments : [];
      if (segs.length < 2) {
        errors.push('La Roue de la Fortune requiert au moins 2 segments dans "data.segments".');
      }
      const normalizedSegments = segs.map((s: any, idx: number) => ({
        id: String(s?.id || `seg-${idx + 1}`),
        label: String(s?.label || `Lot #${idx + 1}`),
        color: String(s?.color || '#C83E4D'),
        textColor: String(s?.textColor || '#FFFFFF'),
        probability: typeof s?.probability === 'number' && s.probability > 0 ? s.probability : 10,
        isWin: typeof s?.isWin === 'boolean' ? s.isWin : true,
        prizeCode: typeof s?.prizeCode === 'string' ? s.prizeCode : undefined,
        prizeDetails: typeof s?.prizeDetails === 'string' ? s.prizeDetails : undefined,
      }));
      return {
        normalized: {
          ...d,
          segments: normalizedSegments,
          frequencyLimit: d.frequencyLimit || 'once_per_day',
          isSurpriseMode: d.isSurpriseMode !== false,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const segs = Array.isArray(d?.segments) ? d.segments : [];
      if (segs.length < 2) {
        errors.push('La roue doit comporter au moins 2 segments.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 6. Puzzle Coulissant (Taquin)
  {
    gameType: 'slidingpuzzle',
    label: 'Puzzle Coulissant (Taquin)',
    category: 'Mémoire',
    description: 'Reconstitue l’illustration originale en faisant coulisser les cases numérotées.',
    requiredFields: ['gameType', 'title', 'data.gridSize (number >= 3)'],
    optionalFields: ['data.imageUrl (string)', 'data.showGuide (boolean)', 'data.items (string[])'],
    createDefaultData: () => ({
      gridSize: 3,
      imageUrl: '/assets/logo.png',
      showGuide: true,
      items: ['1', '2', '3', '4', '5', '6', '7', '8'],
    }),
    canonicalExamplePayload: {
      gameType: 'slidingpuzzle',
      title: 'Le Taquin d’Hiver',
      description: 'Reconstitue l’illustration en déplaçant les tuiles dans le bon ordre.',
      shortCode: 'PUZZLE01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        gridSize: 3,
        imageUrl: '/assets/logo.png',
        showGuide: true,
        items: ['1', '2', '3', '4', '5', '6', '7', '8'],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const gridSize = typeof d.gridSize === 'number' && d.gridSize >= 3 ? d.gridSize : 3;
      const totalTiles = gridSize * gridSize - 1;
      const items = Array.isArray(d.items) && d.items.length === totalTiles
        ? d.items.map(String)
        : Array.from({ length: totalTiles }, (_, i) => String(i + 1));
      return {
        normalized: {
          ...d,
          gridSize,
          imageUrl: typeof d.imageUrl === 'string' && d.imageUrl.trim() ? d.imageUrl.trim() : '/assets/logo.png',
          showGuide: d.showGuide !== false,
          items,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const sz = Number(d?.gridSize || 0);
      if (sz < 3 || sz > 8) {
        errors.push('La taille de grille "data.gridSize" doit être comprise entre 3 et 8.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 7. Nonogramme (Picross) — UNIFIED solution & grid
  {
    gameType: 'nonogram',
    label: 'Nonogramme (Picross)',
    category: 'Logique',
    description: 'Grille de logique avec indices chiffrés pour révéler un dessin caché en pixel art.',
    requiredFields: ['gameType', 'title', 'data.solution OU data.grid (matrice binaire 2D)'],
    optionalFields: [
      'data.gridSize (number)',
      'data.puzzleTitle (string)',
      'data.revealTitle (string)',
      'data.revealEmoji (string)',
    ],
    createDefaultData: () => {
      const sol = [
        [0, 1, 0, 1, 0],
        [1, 1, 1, 1, 1],
        [1, 1, 1, 1, 1],
        [0, 1, 1, 1, 0],
        [0, 0, 1, 0, 0],
      ];
      return {
        gridSize: 5,
        solution: sol,
        grid: sol,
        puzzleTitle: 'Cœur Kawaii',
        revealTitle: 'Un joli cœur d’hiver !',
        revealEmoji: '💖',
      };
    },
    canonicalExamplePayload: {
      gameType: 'nonogram',
      title: 'Nonogramme du Cœur d’Hiver',
      description: 'Colorie les cases selon les chiffres pour révéler la surprise.',
      shortCode: 'NONO01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Dessin révélé !',
        message: 'Bravo, le pixel art est complet !',
        story: 'Un magnifique cœur kawaii apparaît au centre de la grille.',
        animation: 'sparkles',
      },
      data: {
        gridSize: 5,
        solution: [
          [0, 1, 0, 1, 0],
          [1, 1, 1, 1, 1],
          [1, 1, 1, 1, 1],
          [0, 1, 1, 1, 0],
          [0, 0, 1, 0, 0],
        ],
        grid: [
          [0, 1, 0, 1, 0],
          [1, 1, 1, 1, 1],
          [1, 1, 1, 1, 1],
          [0, 1, 1, 1, 0],
          [0, 0, 1, 0, 0],
        ],
        revealTitle: 'Un joli cœur d’hiver !',
        revealEmoji: '💖',
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const rawMatrix = Array.isArray(d.solution)
        ? d.solution
        : Array.isArray(d.grid)
        ? d.grid
        : Array.isArray(raw)
        ? raw
        : null;

      if (!rawMatrix || !Array.isArray(rawMatrix) || rawMatrix.length === 0) {
        errors.push('Le Nonogramme requiert une grille valide dans "data.solution" ou "data.grid".');
        return { normalized: d, warnings, errors };
      }

      const cleanMatrix = rawMatrix.map((row: any) =>
        Array.isArray(row) ? row.map((cell: any) => (cell ? 1 : 0)) : []
      );
      const size = cleanMatrix.length;

      return {
        normalized: {
          ...d,
          gridSize: size,
          solution: cleanMatrix,
          grid: cleanMatrix, // Synchronize both!
          revealTitle: typeof d.revealTitle === 'string' ? d.revealTitle : 'Dessin révélé !',
          revealEmoji: typeof d.revealEmoji === 'string' ? d.revealEmoji : '✨',
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const m = d?.solution || d?.grid;
      if (!Array.isArray(m) || m.length < 3) {
        errors.push('La matrice "data.solution" ou "data.grid" doit comporter au moins 3 lignes.');
      } else if (!m.every((row: any) => Array.isArray(row) && row.length === m[0].length)) {
        errors.push('Toutes les lignes de la grille du Nonogramme doivent avoir la même longueur.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 8. Logigramme (Version 2 avec Solution et Contraintes)
  {
    gameType: 'logigramme',
    label: 'Logigramme (Version 2 Multi-niveaux)',
    category: 'Logique',
    description: 'Tableau de déduction logique multi-catégories avec solution certifiée et niveaux de difficulté.',
    requiredFields: [
      'gameType',
      'title',
      'data.categories (tableau de 2 à 6 catégories avec items)',
      'data.solution (tableau de lignes complètes associant chaque item)',
      'data.difficulties (niveaux configurés avec indices et contraintes)',
    ],
    optionalFields: ['data.storyIntro (string)', 'data.conclusion (string)', 'data.revealImageUrl (string)'],
    createDefaultData: () => JSON.parse(JSON.stringify(DEFAULT_VALBRUME_LOGIGRAMME)),
    canonicalExamplePayload: {
      gameType: 'logigramme',
      title: 'Les Trois Témoins de Valbrume',
      description: 'Croise les indices pour déterminer qui avait quel objet à quel endroit.',
      shortCode: 'LOGI01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Déduction sans faille !',
        message: 'Tu as reconstitué toute l’enquête avec précision !',
        story: 'Auguste consigne tes conclusions dans le grand registre de Valbrume.',
        animation: 'stars',
      },
      data: {
        version: 2,
        storyIntro: 'Trois témoins ont aperçu le facteur hier soir dans Valbrume.',
        conclusion: 'Grâce à ta logique, tous les témoignages concordent parfaitement !',
        categories: [
          { name: 'Habitants', items: ['Clara', 'Léon', 'Mina'] },
          { name: 'Objets', items: ['Lanterne', 'Écharpe', 'Carnet'] },
          { name: 'Lieux', items: ['Place', 'Boulangerie', 'Beffroi'] },
        ],
        solution: [
          { Habitants: 'Clara', Objets: 'Lanterne', Lieux: 'Beffroi' },
          { Habitants: 'Léon', Objets: 'Carnet', Lieux: 'Place' },
          { Habitants: 'Mina', Objets: 'Écharpe', Lieux: 'Boulangerie' },
        ],
        difficulties: {
          easy: {
            enabled: true,
            clues: [
              {
                id: 'clue-1',
                text: '1. Clara ne portait pas l’écharpe et ne se trouvait pas à la boulangerie.',
                constraint: {
                  type: 'not_equals',
                  a: { category: 'Habitants', item: 'Clara' },
                  b: { category: 'Objets', item: 'Écharpe' },
                },
              },
              {
                id: 'clue-2',
                text: '2. La personne portant la lanterne se trouvait au beffroi.',
                constraint: {
                  type: 'equals',
                  a: { category: 'Objets', item: 'Lanterne' },
                  b: { category: 'Lieux', item: 'Beffroi' },
                },
              },
              {
                id: 'clue-3',
                text: '3. Léon avait le carnet sur la place du village.',
                constraint: {
                  type: 'equals',
                  a: { category: 'Habitants', item: 'Léon' },
                  b: { category: 'Objets', item: 'Carnet' },
                },
              },
            ],
            hints: ['Commence par croiser la lanterne et le beffroi.'],
          },
          medium: { enabled: false, clues: [], hints: [] },
          hard: { enabled: false, clues: [], hints: [] },
          expert: { enabled: false, clues: [], hints: [] },
        },
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      if (!raw || typeof raw !== 'object') {
        errors.push('Données de logigramme invalides.');
        return { normalized: DEFAULT_VALBRUME_LOGIGRAMME, warnings, errors };
      }
      const normalized = normalizeLogigrammeData(raw);
      return { normalized, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      if (!d || typeof d !== 'object') {
        errors.push('Le Logigramme doit être un objet.');
        return { valid: false, errors, warnings };
      }
      const cats = Array.isArray(d.categories) ? d.categories : [];
      if (cats.length < 2 || cats.length > 6) {
        errors.push('Le Logigramme doit comporter entre 2 et 6 catégories.');
      }
      const diffs = d.difficulties;
      const hasClues =
        (diffs && Object.values(diffs).some((cfg: any) => cfg?.enabled && Array.isArray(cfg.clues) && cfg.clues.length > 0)) ||
        (Array.isArray(d.clues) && d.clues.length > 0);
      if (!hasClues) {
        errors.push('Le Logigramme doit comporter au moins 1 niveau activé avec des indices.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 9. Sudoku
  {
    gameType: 'sudoku',
    label: 'Sudoku',
    category: 'Logique',
    description: 'Grille de chiffres (4x4 ou 9x9) où chaque ligne, colonne et zone contient tous les chiffres.',
    requiredFields: ['gameType', 'title', 'data.initialGrid OU data.grid', 'data.solution'],
    optionalFields: ['data.gridSize (number)'],
    createDefaultData: () => ({
      initialGrid: [
        [1, 0, 0, 4],
        [0, 4, 1, 0],
        [0, 1, 4, 0],
        [4, 0, 0, 1],
      ],
      grid: [
        [1, 0, 0, 4],
        [0, 4, 1, 0],
        [0, 1, 4, 0],
        [4, 0, 0, 1],
      ],
      solution: [
        [1, 2, 3, 4],
        [3, 4, 1, 2],
        [2, 1, 4, 3],
        [4, 3, 2, 1],
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'sudoku',
      title: 'Mini Sudoku de Noël (4x4)',
      description: 'Remplis la grille pour que chaque chiffre de 1 à 4 apparaisse une seule fois par ligne et bloc.',
      shortCode: 'SUDO01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        initialGrid: [
          [1, 0, 0, 4],
          [0, 4, 1, 0],
          [0, 1, 4, 0],
          [4, 0, 0, 1],
        ],
        grid: [
          [1, 0, 0, 4],
          [0, 4, 1, 0],
          [0, 1, 4, 0],
          [4, 0, 0, 1],
        ],
        solution: [
          [1, 2, 3, 4],
          [3, 4, 1, 2],
          [2, 1, 4, 3],
          [4, 3, 2, 1],
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const init = Array.isArray(d.initialGrid) ? d.initialGrid : Array.isArray(d.grid) ? d.grid : null;
      const sol = Array.isArray(d.solution) ? d.solution : null;

      if (!init || !sol) {
        errors.push('Le Sudoku requiert "data.initialGrid" (ou "data.grid") et "data.solution".');
        return { normalized: d, warnings, errors };
      }
      return {
        normalized: {
          ...d,
          initialGrid: init,
          grid: init,
          solution: sol,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const g = d?.initialGrid || d?.grid;
      const s = d?.solution;
      if (!Array.isArray(g) || !Array.isArray(s)) {
        errors.push('Le Sudoku doit définir une grille initiale et une solution.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 10. Mots Croisés
  {
    gameType: 'crossword',
    label: 'Mots Croisés',
    category: 'Mots',
    description: 'Mots et définitions entrecroisés.',
    requiredFields: ['gameType', 'title', 'data (tableau de { word, clue })'],
    optionalFields: [],
    createDefaultData: () => [
      { word: 'NEIGE', clue: 'Flocons blancs recouvrant le village de Valbrume' },
      { word: 'SAPIN', clue: 'Arbre toujours vert décoré pour les fêtes' },
    ],
    canonicalExamplePayload: {
      gameType: 'crossword',
      title: 'Mots Croisés de Valbrume',
      description: 'Complète les cases en t’aidant des définitions.',
      shortCode: 'CROSS01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: [
        { word: 'NEIGE', clue: 'Flocons blancs recouvrant le village de Valbrume' },
        { word: 'SAPIN', clue: 'Arbre toujours vert décoré pour les fêtes' },
      ],
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const items = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.items)
        ? raw.items
        : Array.isArray(raw?.data)
        ? raw.data
        : [];
      if (items.length === 0) {
        errors.push('Les Mots Croisés requièrent au moins 1 paire { word, clue }.');
      }
      const clean = items.map((it: any) => ({
        word: String(it?.word || '').trim().toUpperCase(),
        clue: String(it?.clue || '').trim(),
      }));
      return { normalized: clean, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const items = Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : [];
      if (items.length === 0) errors.push('Le jeu Mots Croisés doit comporter au moins 1 mot.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 11. Le Pendu
  {
    gameType: 'hangman',
    label: 'Le Pendu',
    category: 'Mots',
    description: 'Devine le mot secret lettre par lettre avec nombre d’erreurs limité.',
    requiredFields: ['gameType', 'title', 'data (tableau ou objet avec mot et indice)'],
    optionalFields: [],
    createDefaultData: () => [{ word: 'AUTOCOLLANT', hint: 'Petite merveille adhésive de notre papeterie' }],
    canonicalExamplePayload: {
      gameType: 'hangman',
      title: 'Le Pendu de l’Atelier',
      description: 'Devine le mot secret lettre par lettre sans dépasser 6 erreurs !',
      shortCode: 'PEND01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: [{ word: 'AUTOCOLLANT', hint: 'Petite merveille adhésive de notre papeterie' }],
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      let list: Array<{ word: string; hint: string }> = [];
      if (Array.isArray(raw)) {
        list = raw.map((it: any) => ({
          word: String(it?.word || it || '').trim().toUpperCase(),
          hint: String(it?.hint || '').trim(),
        }));
      } else if (raw && typeof raw === 'object') {
        if (Array.isArray(raw.words)) {
          list = raw.words.map((w: any) => ({ word: String(w).trim().toUpperCase(), hint: '' }));
        } else if (raw.word) {
          list = [{ word: String(raw.word).trim().toUpperCase(), hint: String(raw.hint || '').trim() }];
        }
      }
      if (list.length === 0 || !list[0].word) {
        errors.push('Le Pendu requiert au moins 1 mot secret.');
      }
      return { normalized: list, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const list = Array.isArray(d) ? d : [d];
      if (!list[0]?.word) errors.push('Le jeu du Pendu doit comporter un mot secret.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 12. Brouillage de Mots (Anagrammes)
  {
    gameType: 'scramble',
    label: 'Brouillage de Mots',
    category: 'Mots',
    description: 'Remets les lettres dans le bon ordre pour retrouver le mot.',
    requiredFields: ['gameType', 'title', 'data (tableau de { word, hint })'],
    optionalFields: [],
    createDefaultData: () => [{ word: 'PAPIER', hint: 'Support noble d’écriture et d’impression' }],
    canonicalExamplePayload: {
      gameType: 'scramble',
      title: 'Anagramme de l’Atelier',
      description: 'Reconstitue le mot dont les lettres ont été mélangées.',
      shortCode: 'SCRAM01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: [{ word: 'PAPIER', hint: 'Support noble d’écriture et d’impression' }],
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      let list: Array<{ word: string; hint: string }> = [];
      if (Array.isArray(raw)) {
        list = raw.map((it: any) => ({
          word: String(it?.word || it || '').trim().toUpperCase(),
          hint: String(it?.hint || '').trim(),
        }));
      } else if (raw && typeof raw === 'object' && raw.word) {
        list = [{ word: String(raw.word).trim().toUpperCase(), hint: String(raw.hint || '').trim() }];
      }
      if (list.length === 0 || !list[0].word) {
        errors.push('L’Anagramme requiert au moins 1 mot.');
      }
      return { normalized: list, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const list = Array.isArray(d) ? d : [d];
      if (!list[0]?.word) errors.push('Le jeu Brouillage de Mots doit comporter un mot.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 13. Jeu de Mémoire
  {
    gameType: 'memory',
    label: 'Jeu de Mémoire',
    category: 'Mémoire',
    description: 'Retrouve les paires identiques ou associées en retournant les cartes.',
    requiredFields: ['gameType', 'title', 'data (tableau d’au moins 2 paires { term, match })'],
    optionalFields: [],
    createDefaultData: () => [
      { term: 'France', match: 'Paris' },
      { term: 'Japon', match: 'Tokyo' },
      { term: 'Italie', match: 'Rome' },
    ],
    canonicalExamplePayload: {
      gameType: 'memory',
      title: 'Memory des Capitales',
      description: 'Retrouve les paires pays et capitales cachées sous les cartes.',
      shortCode: 'MEM01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: [
        { term: 'France', match: 'Paris' },
        { term: 'Japon', match: 'Tokyo' },
        { term: 'Italie', match: 'Rome' },
      ],
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const rawList = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.cards)
        ? raw.cards
        : Array.isArray(raw?.pairs)
        ? raw.pairs
        : [];
      if (rawList.length < 2) {
        errors.push('Le Memory requiert au moins 2 paires.');
      }
      const clean = rawList.map((it: any) => ({
        term: String(it?.term || it?.left || it?.a || '').trim(),
        match: String(it?.match || it?.right || it?.b || '').trim(),
      }));
      return { normalized: clean, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const list = Array.isArray(d) ? d : Array.isArray(d?.pairs) ? d.pairs : [];
      if (list.length < 2) errors.push('Le Memory doit comporter au moins 2 paires.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 14. Cartes Éclair (Flashcards)
  {
    gameType: 'flashcards',
    label: 'Cartes Éclair (Flashcards)',
    category: 'Mémoire',
    description: 'Cartes recto-verso pour réviser et mémoriser du vocabulaire ou des notions.',
    requiredFields: ['gameType', 'title', 'data (tableau de { front, back })'],
    optionalFields: [],
    createDefaultData: () => [
      { front: 'Qu’est-ce que le papier washi ?', back: 'Un papier artisanal japonais traditionnel réputé pour sa douceur et sa finesse.' },
    ],
    canonicalExamplePayload: {
      gameType: 'flashcards',
      title: 'Flashcards de l’Atelier',
      description: 'Retourne chaque carte pour découvrir sa réponse.',
      shortCode: 'FC01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: [
        { front: 'Qu’est-ce que le papier washi ?', back: 'Un papier artisanal japonais traditionnel réputé pour sa douceur et sa finesse.' },
      ],
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
      if (list.length === 0) errors.push('Les Flashcards requièrent au moins 1 carte.');
      const clean = list.map((it: any) => ({
        front: String(it?.front || it?.question || '').trim(),
        back: String(it?.back || it?.answer || '').trim(),
      }));
      return { normalized: clean, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const list = Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : [];
      if (list.length === 0) errors.push('Les Flashcards doivent comporter au moins 1 carte.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 15. Association & Paires — AUTO-GENERATES UNIQUE PAIR IDs
  {
    gameType: 'association',
    label: 'Association & Paires',
    category: 'Quiz',
    description: 'Relie chaque élément de la colonne de gauche à son correspondant de droite.',
    requiredFields: ['gameType', 'title', 'data.pairs (tableau de paires avec id unique, left et right)'],
    optionalFields: [],
    createDefaultData: () => ({
      pairs: [
        { id: 'p1', left: '🦌 Renne de Noël', right: '🛷 Traîneau enneigé' },
        { id: 'p2', left: '🐝 Petite Abeille', right: '🌸 Nectar de fleur' },
        { id: 'p3', left: '🐿️ Écureuil roux', right: '🌰 Gland doré' },
        { id: 'p4', left: '🦔 Hérisson doux', right: '🍂 Feuilles d’automne' },
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'association',
      title: 'Paires de la Forêt Enchantée',
      description: 'Relie chaque créature de la forêt à son trésor favori.',
      shortCode: 'ASSOC01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Toutes les paires sont reliées !',
        message: 'Bravo, ton sens de l’observation a parfaitement fonctionné !',
        story: 'Chaque habitant de la forêt a retrouvé son objet fétiche.',
        animation: 'sparkles',
      },
      data: {
        pairs: [
          { id: 'p1', left: '🦌 Renne de Noël', right: '🛷 Traîneau enneigé' },
          { id: 'p2', left: '🐝 Petite Abeille', right: '🌸 Nectar de fleur' },
          { id: 'p3', left: '🐿️ Écureuil roux', right: '🌰 Gland doré' },
          { id: 'p4', left: '🦔 Hérisson doux', right: '🍂 Feuilles d’automne' },
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const rawPairs = Array.isArray(d.pairs)
        ? d.pairs
        : Array.isArray(raw)
        ? raw
        : Array.isArray(d.items)
        ? d.items
        : [];

      if (rawPairs.length < 2) {
        errors.push('Le jeu Association requiert au moins 2 paires dans "data.pairs".');
      }

      // Automatically generate missing unique IDs for every pair to avoid simultaneous selection!
      const pairs = rawPairs.map((p: any, idx: number) => {
        const id = p?.id ? String(p.id) : `p${idx + 1}`;
        const left = String(p?.left || p?.term || p?.a || p?.item || '').trim();
        const right = String(p?.right || p?.match || p?.b || p?.category || '').trim();
        return { id, left, right };
      });

      return {
        normalized: { ...d, pairs },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const pairs = Array.isArray(d?.pairs) ? d.pairs : Array.isArray(d) ? d : [];
      if (pairs.length < 2) {
        errors.push('Le jeu Association doit comporter au moins 2 paires.');
      } else {
        const ids = pairs.map((p: any, idx: number) => p?.id || `p${idx}`);
        if (new Set(ids).size !== pairs.length) {
          warnings.push('Certaines paires partageaient le même identifiant : ils ont été recalculés.');
        }
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 16. Catégorisation
  {
    gameType: 'categorization',
    label: 'Catégorisation',
    category: 'Logique',
    description: 'Classe chaque élément dans la bonne boîte ou catégorie.',
    requiredFields: ['gameType', 'title', 'data (tableau de catégories avec items)'],
    optionalFields: [],
    createDefaultData: () => [
      { category: 'Papeterie', items: ['Carnet', 'Washi tape', 'Stickers'] },
      { category: 'Écriture', items: ['Stylo plume', 'Encre dorée', 'Crayon'] },
    ],
    canonicalExamplePayload: {
      gameType: 'categorization',
      title: 'Rangement de l’Atelier',
      description: 'Range chaque article dans son rayon correspondant.',
      shortCode: 'CAT01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: [
        { category: 'Papeterie', items: ['Carnet', 'Washi tape', 'Stickers'] },
        { category: 'Écriture', items: ['Stylo plume', 'Encre dorée', 'Crayon'] },
      ],
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.categories) ? raw.categories : [];
      if (list.length === 0) errors.push('La Catégorisation requiert au moins 1 catégorie.');
      const clean = list.map((c: any) => ({
        category: String(c?.category || c?.categoryName || '').trim(),
        items: Array.isArray(c?.items) ? c.items.map((x: any) => String(x).trim()) : [],
      }));
      return { normalized: clean, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const list = Array.isArray(d) ? d : Array.isArray(d?.categories) ? d.categories : [];
      if (list.length === 0) errors.push('La Catégorisation doit comporter au moins 1 catégorie.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 17. Énigme Mathématique
  {
    gameType: 'mathpuzzle',
    label: 'Puzzle Mathématique',
    category: 'Logique',
    description: 'Énigmes et calculs logiques à résoudre.',
    requiredFields: ['gameType', 'title', 'data (tableau de { problem, answer })'],
    optionalFields: [],
    createDefaultData: () => [
      { problem: 'Combien font 3 sachets de 5 stickers kawaii ?', answer: '15' },
      { problem: 'Si un carnet coûte 8€ et un crayon 4€, quel est le total ?', answer: '12' },
    ],
    canonicalExamplePayload: {
      gameType: 'mathpuzzle',
      title: 'Les Petits Comptes de l’Atelier',
      description: 'Résous les calculs pour valider la commande.',
      shortCode: 'MATH01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: [
        { problem: 'Combien font 3 sachets de 5 stickers kawaii ?', answer: '15' },
        { problem: 'Si un carnet coûte 8€ et un crayon 4€, quel est le total ?', answer: '12' },
      ],
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.problems) ? raw.problems : [];
      if (list.length === 0) errors.push('Le Puzzle Mathématique requiert au moins 1 énigme.');
      const clean = list.map((it: any) => ({
        problem: String(it?.problem || it?.question || '').trim(),
        answer: String(it?.answer || '').trim(),
      }));
      return { normalized: clean, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const list = Array.isArray(d) ? d : Array.isArray(d?.problems) ? d.problems : [];
      if (list.length === 0) errors.push('Le Puzzle Mathématique doit comporter au moins 1 énigme.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 18. Tri Chronologique / Logique
  {
    gameType: 'sorting',
    label: 'Tri Chronologique / Logique',
    category: 'Logique',
    description: 'Remets les étapes ou événements dans l’ordre exact.',
    requiredFields: ['gameType', 'title', 'data (tableau d’étapes ordonnées)'],
    optionalFields: [],
    createDefaultData: () => [
      '1. Préparer la pâte à papier',
      '2. Presser les feuilles artisanales',
      '3. Relier le carnet à la main',
      '4. Poser le tampon doré officiel',
    ],
    canonicalExamplePayload: {
      gameType: 'sorting',
      title: 'La Fabrication d’un Carnet',
      description: 'Remets les étapes de confection du carnet dans le bon ordre chronologique.',
      shortCode: 'SORT01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: [
        '1. Préparer la pâte à papier',
        '2. Presser les feuilles artisanales',
        '3. Relier le carnet à la main',
        '4. Poser le tampon doré officiel',
      ],
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
      if (list.length < 2) errors.push('Le Tri requiert au moins 2 étapes.');
      const clean = list.map((it: any) => String(it?.text || it).trim());
      return { normalized: clean, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const list = Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : [];
      if (list.length < 2) errors.push('Le Tri doit comporter au moins 2 étapes.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 19. Cryptogramme
  {
    gameType: 'cryptogram',
    label: 'Cryptogramme',
    category: 'Mots',
    description: 'Texte chiffré par substitution alphabétique ou numérique.',
    requiredFields: ['gameType', 'title', 'data.sentence (phrase secrète)'],
    optionalFields: ['data.author (string)'],
    createDefaultData: () => ({
      sentence: 'LES FLOCONS DE NOEL SCINTILLENT AU CHALET STICKY',
      author: 'Club Sticky',
    }),
    canonicalExamplePayload: {
      gameType: 'cryptogram',
      title: 'Message Chiffré de l’Hiver',
      description: 'Substitue les bons chiffres par les lettres pour lire la note secrète.',
      shortCode: 'CRPT01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        sentence: 'LES FLOCONS DE NOEL SCINTILLENT AU CHALET STICKY',
        author: 'Club Sticky',
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const sentence = String(d.sentence || d.phrase || d.text || '').trim().toUpperCase();
      if (!sentence) errors.push('Le Cryptogramme requiert "data.sentence".');
      return {
        normalized: {
          ...d,
          sentence,
          author: typeof d.author === 'string' && d.author.trim() ? d.author.trim() : 'Club Sticky',
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const s = String(d?.sentence || d?.phrase || d?.text || '').trim();
      if (!s) errors.push('Le Cryptogramme doit comporter une phrase secrète.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 20. Décomposeur de Phrases
  {
    gameType: 'decomposer',
    label: 'Décomposeur de Phrases',
    category: 'Mots',
    description: 'Reconstitue la phrase en réordonnant les fragments de mots.',
    requiredFields: ['gameType', 'title', 'data.sentence'],
    optionalFields: [],
    createDefaultData: () => ({
      sentence: 'L’amitié et la créativité réchauffent tous les hivers.',
    }),
    canonicalExamplePayload: {
      gameType: 'decomposer',
      title: 'Puzzle de la Phrase d’Hiver',
      description: 'Replace les morceaux de phrase dans le bon ordre.',
      shortCode: 'DECOMP01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        sentence: 'L’amitié et la créativité réchauffent tous les hivers.',
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const sentence = String(d.sentence || d.text || d.phrase || '').trim();
      if (!sentence) errors.push('Le Décomposeur requiert "data.sentence".');
      return {
        normalized: { ...d, sentence },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const s = String(d?.sentence || d?.text || d?.phrase || '').trim();
      if (!s) errors.push('Le Décomposeur doit comporter une phrase valide.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 21. Bingo Sticky
  {
    gameType: 'bingo',
    label: 'Bingo Sticky',
    category: 'Quiz',
    description: 'Grille de tirage ou de coche avec thèmes festifs.',
    requiredFields: ['gameType', 'title', 'data.items (tableau d’éléments à cocher)'],
    optionalFields: [],
    createDefaultData: () => ({
      items: ['Sapin décoré', 'Chocolat chaud', 'Feu de cheminée', 'Flocon de neige', 'Cadeau surprise', 'Bonnet chaud'],
    }),
    canonicalExamplePayload: {
      gameType: 'bingo',
      title: 'Bingo des Fêtes de Valbrume',
      description: 'Coche les symboles au fil de la journée pour remplir ta grille.',
      shortCode: 'BINGO01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        items: ['Sapin décoré', 'Chocolat chaud', 'Feu de cheminée', 'Flocon de neige', 'Cadeau surprise', 'Bonnet chaud'],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const items = Array.isArray(d.items) ? d.items : Array.isArray(raw) ? raw : [];
      if (items.length === 0) errors.push('Le Bingo requiert des éléments dans "data.items".');
      return {
        normalized: { ...d, items: items.map(String) },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const items = Array.isArray(d?.items) ? d.items : Array.isArray(d) ? d : [];
      if (items.length === 0) errors.push('Le Bingo doit comporter des éléments.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 22. Dactylographie (Typing)
  {
    gameType: 'typing',
    label: 'Course de Dactylographie',
    category: 'Mots',
    description: 'Tape le texte le plus vite et précisément possible au clavier.',
    requiredFields: ['gameType', 'title', 'data.sentences (tableau de phrases)'],
    optionalFields: [],
    createDefaultData: () => ({
      sentences: ['La neige tombe doucement sur les toits de Valbrume.'],
    }),
    canonicalExamplePayload: {
      gameType: 'typing',
      title: 'Course Dactylo de l’Hiver',
      description: 'Tape la phrase au clavier le plus vite possible sans faire de faute.',
      shortCode: 'TYP01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        sentences: ['La neige tombe doucement sur les toits de Valbrume.'],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      let sentences = Array.isArray(d.sentences)
        ? d.sentences
        : typeof d.sentence === 'string'
        ? [d.sentence]
        : Array.isArray(raw)
        ? raw
        : [];
      if (sentences.length === 0) errors.push('La Dactylographie requiert des phrases dans "data.sentences".');
      return {
        normalized: { ...d, sentences: sentences.map(String) },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const list = Array.isArray(d?.sentences) ? d.sentences : [];
      if (list.length === 0) errors.push('Le jeu de Dactylographie doit comporter au moins 1 phrase.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 23. Vrai ou Faux — UNIFIED items, statements & questions + text & statement
  {
    gameType: 'true_false',
    label: 'Vrai ou Faux',
    category: 'Quiz',
    description: 'Affirmations successives à valider en Vrai ou Faux avec explications pédagogiques.',
    requiredFields: ['gameType', 'title', 'data.items (tableau d’affirmations)'],
    optionalFields: ['data.statements (alias rétrocompatible)', 'data.questions (alias rétrocompatible)'],
    createDefaultData: () => ({
      items: [
        {
          id: 'tf1',
          statement: 'Les flocons de neige possèdent presque toujours 6 branches.',
          isTrue: true,
          explanation: 'La structure moléculaire hexagonale de la glace d’eau engendre toujours 6 branches.',
        },
        {
          id: 'tf2',
          statement: 'Le houx perd toutes ses feuilles dès la première gelée de décembre.',
          isTrue: false,
          explanation: 'Le houx possède un feuillage persistant qui reste vert tout l’hiver.',
        },
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'true_false',
      title: 'Vrai ou Faux des Hivers de Valbrume',
      description: 'Démêle le vrai du faux sur les traditions et mystères de l’hiver.',
      shortCode: 'VF01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Épreuve Vrai ou Faux réussie !',
        message: 'Tu as déjoué tous les pièges avec discernement !',
        story: 'Auguste approuve tes déductions avec un grand sourire chaleureux.',
        animation: 'sparkles',
      },
      data: {
        items: [
          {
            id: 'tf1',
            statement: 'Les flocons de neige possèdent presque toujours 6 branches.',
            isTrue: true,
            explanation: 'La structure moléculaire hexagonale de la glace d’eau engendre toujours 6 branches.',
          },
          {
            id: 'tf2',
            statement: 'Le houx perd toutes ses feuilles dès la première gelée de décembre.',
            isTrue: false,
            explanation: 'Le houx possède un feuillage persistant qui reste vert tout l’hiver.',
          },
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const rawList = Array.isArray(d.items)
        ? d.items
        : Array.isArray(d.statements)
        ? d.statements
        : Array.isArray(d.questions)
        ? d.questions
        : Array.isArray(raw)
        ? raw
        : [];

      if (rawList.length === 0) {
        errors.push('Le jeu Vrai ou Faux requiert au moins 1 affirmation dans "data.items".');
      }

      const items = rawList.map((it: any, idx: number) => {
        const id = it?.id ? String(it.id) : `tf${idx + 1}`;
        const statement = String(it?.statement || it?.text || it?.question || '').trim();
        const isTrue =
          typeof it?.isTrue === 'boolean'
            ? it.isTrue
            : it?.answer !== false && it?.correct !== false;
        const explanation = String(it?.explanation || it?.reason || it?.clue || '').trim();
        return { id, statement, isTrue, explanation };
      });

      // Synchronize backward-compatible aliases so any consumer receives the structure it expects!
      return {
        normalized: {
          ...d,
          items,
          statements: items.map((x) => ({ ...x, text: x.statement })),
          questions: items.map((x) => ({ ...x, text: x.statement })),
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const list = d?.items || d?.statements || d?.questions;
      if (!Array.isArray(list) || list.length === 0) {
        errors.push('Le jeu Vrai ou Faux doit comporter au moins 1 affirmation.');
      } else {
        list.forEach((it: any, i: number) => {
          const text = it?.statement || it?.text || it?.question;
          if (!text || String(text).trim().length === 0) {
            errors.push(`L'affirmation #${i + 1} n'a pas d'énoncé.`);
          }
        });
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 24. Qui suis-je ? (Devinette à indices progressifs)
  {
    gameType: 'who_am_i',
    label: 'Qui suis-je ?',
    category: 'Quiz',
    description: 'Devinette interactive avec indices progressifs, réponses alternatives tolérées et explication.',
    requiredFields: ['gameType', 'title', 'data.answer', 'data.clues (tableau de 3 à 8 indices)'],
    optionalFields: [
      'data.acceptedAnswers (string[])',
      'data.successTitle (string)',
      'data.successMessage (string)',
      'data.solutionExplanation (string)',
      'data.wrongAnswerMessage (string)',
      'data.allowGiveUp (boolean)',
      'data.revealImageUrl (string)',
    ],
    createDefaultData: () => ({
      answer: 'Givre',
      acceptedAnswers: ['Le givre', 'Du givre'],
      clues: [
        'Je suis arrivé à Valbrume sans laisser de pas dans la neige.',
        'Je préfère les nuits froides et silencieuses.',
        'Je recouvre les branches de minuscules cristaux blancs.',
        'Je dessine de jolies fougères sur les vitres.',
        'Mon nom commence par G et contient cinq lettres.',
      ],
      successTitle: 'Mystère résolu !',
      successMessage: 'Le mystérieux artiste silencieux de Valbrume était bien le givre !',
      solutionExplanation: 'Le givre se forme lorsque la vapeur d’eau gèle directement sur une surface froide.',
      allowGiveUp: true,
    }),
    canonicalExamplePayload: {
      gameType: 'who_am_i',
      title: 'L’Artiste Invisible de Valbrume',
      description: 'Découvre les indices un par un pour deviner qui a décoré les fenêtres durant la nuit.',
      shortCode: 'WHO01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Mystère résolu !',
        message: 'Tu as démasqué l’artiste silencieux de Valbrume !',
        story: 'Auguste sourit en observant les cristaux sur la vitre : c’était bien le givre.',
        animation: 'snow',
      },
      data: {
        answer: 'Givre',
        acceptedAnswers: ['Le givre', 'Du givre'],
        clues: [
          'Je suis arrivé à Valbrume sans laisser de pas dans la neige.',
          'Je préfère les nuits froides et silencieuses.',
          'Je recouvre les branches de minuscules cristaux blancs.',
          'Je dessine de jolies fougères sur les vitres.',
          'Mon nom commence par G et contient cinq lettres.',
        ],
        successTitle: 'Mystère résolu !',
        successMessage: 'Le mystérieux artiste silencieux de Valbrume était bien le givre !',
        solutionExplanation: 'Le givre se forme lorsque la vapeur d’eau gèle directement sur une surface froide.',
        allowGiveUp: true,
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const normalized = normalizeWhoAmIData(raw);
      if (!normalized.answer) {
        errors.push('Le jeu Qui suis-je ? requiert une réponse dans "data.answer".');
      }
      return { normalized, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      if (!d?.answer || String(d.answer).trim().length === 0) {
        errors.push('Le champ "data.answer" est obligatoire.');
      }
      const clues = Array.isArray(d?.clues) ? d.clues : [];
      if (clues.length === 0) {
        errors.push('Le jeu doit comporter au moins 1 indice dans "data.clues".');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 25. Trouver l'Intrus — UNIFIED items + oddIndex & rounds
  {
    gameType: 'odd_one_out',
    label: 'Trouver l’Intrus',
    category: 'Quiz',
    description: 'Détecte l’élément qui ne partage pas la même propriété que les autres.',
    requiredFields: ['gameType', 'title', 'data.rounds OU data.items avec oddIndex / intruderId'],
    optionalFields: [],
    createDefaultData: () => ({
      rounds: [
        {
          question: 'Trouve l’intrus parmi ces trésors de Noël !',
          items: [
            { id: '1', label: 'Sapin de Noël', emoji: '🎄' },
            { id: '2', label: 'Flocon de neige', emoji: '❄️' },
            { id: '3', label: 'Fusée spatiale', emoji: '🚀' },
            { id: '4', label: 'Cadeau emballé', emoji: '🎁' },
          ],
          intruderId: '3',
          explanation: 'La fusée 🚀 est un véhicule spatial, alors que tous les autres évoquent la magie de Noël !',
        },
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'odd_one_out',
      title: 'L’Intrus des Fêtes',
      description: 'Observe bien chaque proposition pour débusquer l’élément qui ne va pas avec les autres.',
      shortCode: 'INTR01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        rounds: [
          {
            question: 'Trouve l’intrus parmi ces trésors de Noël !',
            items: [
              { id: '1', label: 'Sapin de Noël', emoji: '🎄' },
              { id: '2', label: 'Flocon de neige', emoji: '❄️' },
              { id: '3', label: 'Fusée spatiale', emoji: '🚀' },
              { id: '4', label: 'Cadeau emballé', emoji: '🎁' },
            ],
            intruderId: '3',
            explanation: 'La fusée 🚀 est un véhicule spatial, alors que tous les autres évoquent la magie de Noël !',
          },
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};

      // If already multi-round
      if (Array.isArray(d.rounds) && d.rounds.length > 0) {
        const cleanRounds = d.rounds.map((r: any, rIdx: number) => {
          const items = Array.isArray(r.items)
            ? r.items.map((it: any, iIdx: number) => ({
                id: String(it?.id || iIdx + 1),
                label: String(it?.label || it?.name || `Élément ${iIdx + 1}`),
                emoji: String(it?.emoji || '✨'),
              }))
            : [];
          return {
            question: String(r.question || `Manche #${rIdx + 1}`),
            items,
            intruderId: String(r.intruderId || items[0]?.id || '1'),
            explanation: String(r.explanation || ''),
          };
        });
        return { normalized: { ...d, rounds: cleanRounds }, warnings, errors };
      }

      // If single-round `{ items: ["A", "B", ...], oddIndex: 2 }`
      if (Array.isArray(d.items) && d.items.length >= 2) {
        const oddIdx =
          typeof d.oddIndex === 'number'
            ? d.oddIndex
            : typeof d.intruderIndex === 'number'
            ? d.intruderIndex
            : 0;
        const items = d.items.map((it: any, iIdx: number) => ({
          id: String(it?.id || iIdx + 1),
          label: typeof it === 'string' ? it : String(it?.label || it?.name || `Élément ${iIdx + 1}`),
          emoji: String(it?.emoji || '✨'),
        }));
        const intruderId = String(d.intruderId || items[oddIdx]?.id || '1');
        const round = {
          question: String(d.question || 'Trouve l’intrus !'),
          items,
          intruderId,
          explanation: String(d.explanation || 'Cet élément ne partage pas la même propriété que les autres.'),
        };
        return {
          normalized: {
            ...d,
            rounds: [round],
          },
          warnings,
          errors,
        };
      }

      errors.push('Trouver l’Intrus requiert "data.rounds" ou "data.items" avec au moins 2 éléments.');
      return { normalized: d, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const rounds = Array.isArray(d?.rounds) ? d.rounds : [];
      if (rounds.length === 0 && (!Array.isArray(d?.items) || d.items.length < 2)) {
        errors.push('Le jeu Trouver l’Intrus doit comporter au moins 1 manche valide.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 26. Code Secret (Mastermind) — UNIFIED DIGITS & FIXED COMBINATIONS
  {
    gameType: 'secret_code',
    label: 'Code Secret (Mastermind)',
    category: 'Logique',
    description: 'Déduis la combinaison secrète à l’aide des pions bien placés et mal placés.',
    requiredFields: ['gameType', 'title', 'data.code OU data.secretCode (combinaison secrète)'],
    optionalFields: [
      'data.theme ("colors" | "kawaii" | "sweets" | "animals" | "digits" | "custom")',
      'data.codeLength (number)',
      'data.symbolsCount (number)',
      'data.maxAttempts (number)',
      'data.codeMode ("random" | "fixed")',
      'data.hint (string)',
    ],
    createDefaultData: () => ({
      theme: 'colors',
      difficulty: 'easy',
      allowPlayerSelectDifficulty: true,
      codeLength: 4,
      symbolsCount: 6,
      maxAttempts: 12,
      codeMode: 'random',
    }),
    canonicalExamplePayload: {
      gameType: 'secret_code',
      title: 'Le Cadenas du Coffre d’Archive',
      description: 'Trouve la combinaison secrète à 4 chiffres pour ouvrir le coffre de Valbrume.',
      shortCode: 'CODE01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Le cadenas se déverrouille !',
        message: 'Bravo, le mécanisme du coffre vient de céder !',
        story: 'Un déclic retentit dans le beffroi. Le précieux carnet d’hiver est enfin accessible !',
        animation: 'confetti',
      },
      data: {
        theme: 'digits',
        codeMode: 'fixed',
        secretCode: ['2', '4', '1', '2'],
        codeLength: 4,
        maxAttempts: 10,
        hint: 'Une date mémorable de décembre… regarde la plaque de laiton gravée !',
        allowPlayerSelectDifficulty: false,
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};

      let secretCode: string[] = [];
      let isExplicitFixed = d.codeMode === 'fixed';

      if (Array.isArray(d.secretCode) && d.secretCode.length > 0) {
        secretCode = d.secretCode.map(String);
        isExplicitFixed = true;
      } else if (typeof d.code === 'string' && d.code.trim().length > 0) {
        secretCode = d.code.trim().split('');
        isExplicitFixed = true;
      } else if (Array.isArray(d.code) && d.code.length > 0) {
        secretCode = d.code.map(String);
        isExplicitFixed = true;
      } else if (typeof d.answer === 'string' && d.answer.trim().length > 0) {
        secretCode = d.answer.trim().split('');
        isExplicitFixed = true;
      }

      const codeLength =
        secretCode.length > 0
          ? secretCode.length
          : typeof d.codeLength === 'number' && d.codeLength >= 3
          ? d.codeLength
          : 4;

      // Auto-detect digits theme if combination is numeric
      let theme = d.theme;
      if (!theme || theme === 'colors' || theme === 'kawaii') {
        if (secretCode.length > 0 && secretCode.every((c) => /^\d$/.test(c))) {
          theme = 'digits';
        }
      }
      if (!theme) theme = 'colors';

      return {
        normalized: {
          ...d,
          theme,
          codeLength,
          symbolsCount: typeof d.symbolsCount === 'number' ? d.symbolsCount : theme === 'digits' ? 10 : 6,
          maxAttempts: typeof d.maxAttempts === 'number' && d.maxAttempts >= 1 ? d.maxAttempts : 10,
          codeMode: isExplicitFixed ? 'fixed' : d.codeMode || 'random',
          secretCode: secretCode.length > 0 ? secretCode : undefined,
          // If code is fixed in adventure, prevent difficulty switches from randomizing it!
          allowPlayerSelectDifficulty: isExplicitFixed ? false : d.allowPlayerSelectDifficulty !== false,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const len = Number(d?.codeLength || 0);
      if (len < 3 || len > 8) {
        warnings.push('La longueur recommandée du code est comprise entre 3 et 8 pions.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 27. Labyrinthe (Thèmes SVG & Mécaniques)
  {
    gameType: 'maze',
    label: 'Labyrinthe',
    category: 'Logique',
    description: 'Labyrinthe d’aventure thématique avec illustrations SVG, ambiances de saison et mécaniques interactives.',
    requiredFields: ['gameType', 'title', 'data.theme', 'data.playerAsset', 'data.goalAsset'],
    optionalFields: [
      'data.generationMode ("fixed" | "random")',
      'data.defaultDifficulty ("easy" | "medium" | "hard" | "expert")',
      'data.mechanics (object)',
      'data.introText (string)',
      'data.victoryText (string)',
    ],
    createDefaultData: () => JSON.parse(JSON.stringify(DEFAULT_VALBRUME_MAZE_DATA)),
    canonicalExamplePayload: {
      gameType: 'maze',
      title: 'Les Ruelles sous la Neige',
      description: 'Guide l’enveloppe argentée à travers les ruelles enneigées jusqu’au beffroi de Valbrume.',
      shortCode: 'MAZE01',
      accessType: 'public',
      visibility: 'individual',
      isClubGame: false,
      isDraft: false,
      victory: {
        title: 'Le courrier est arrivé !',
        message: 'Bravo, tu as retrouvé ton chemin dans les ruelles enneigées de Valbrume !',
        story: 'Auguste t’attend au pied du beffroi. Il récupère délicatement l’enveloppe argentée.\nUn étrange symbole est gravé dans la cire bleue… Voilà qui lance une nouvelle enquête !',
        animation: 'snow',
      },
      data: JSON.parse(JSON.stringify(DEFAULT_VALBRUME_MAZE_DATA)),
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const res = parseAndValidateMazeData(raw);
      if (res.status === 'invalid') {
        errors.push(...res.errors);
      }
      if (res.warnings.length > 0) {
        warnings.push(...res.warnings);
      }
      return { normalized: res.normalizedData, warnings, errors };
    },
    validateData: (d: any) => {
      const res = parseAndValidateMazeData(d);
      return { valid: res.status !== 'invalid', errors: res.errors, warnings: res.warnings };
    },
  },

  // 28. Bataille Navale
  {
    gameType: 'battleship',
    label: 'Bataille Navale',
    category: 'Logique',
    description: 'Flotte cachée dans une grille tactique avec compteurs de bateaux par ligne et colonne.',
    requiredFields: ['gameType', 'title', 'data.solution (matrice binaire de la flotte)'],
    optionalFields: ['data.rowCounts (number[])', 'data.colCounts (number[])', 'data.gridSize (number)'],
    createDefaultData: () => {
      const sol = [
        [0, 1, 1, 1, 0, 0],
        [0, 0, 0, 0, 0, 0],
        [1, 0, 0, 0, 1, 0],
        [1, 0, 0, 0, 0, 0],
        [0, 0, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0],
      ];
      const rowCounts = sol.map((r) => r.filter((c) => c === 1).length);
      const colCounts = Array.from({ length: 6 }, (_, c) => sol.map((r) => r[c]).filter((v) => v === 1).length);
      return { solution: sol, rowCounts, colCounts, gridSize: 6 };
    },
    canonicalExamplePayload: {
      gameType: 'battleship',
      title: 'Flotte Polaire de Valbrume',
      description: 'Déduis l’emplacement des navires marchands selon les chiffres en bordure de grille.',
      shortCode: 'BATTLE01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        gridSize: 6,
        solution: [
          [0, 1, 1, 1, 0, 0],
          [0, 0, 0, 0, 0, 0],
          [1, 0, 0, 0, 1, 0],
          [1, 0, 0, 0, 0, 0],
          [0, 0, 1, 0, 0, 0],
          [0, 0, 0, 0, 0, 0],
        ],
        rowCounts: [3, 0, 2, 1, 1, 0],
        colCounts: [2, 1, 2, 1, 1, 0],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const sol = Array.isArray(d.solution) ? d.solution : null;
      if (!sol || !Array.isArray(sol) || sol.length === 0) {
        errors.push('La Bataille Navale requiert "data.solution".');
        return { normalized: d, warnings, errors };
      }
      const size = sol.length;
      const cleanSol = sol.map((row: any) =>
        Array.isArray(row) ? row.map((c: any) => (c ? 1 : 0)) : new Array(size).fill(0)
      );
      const rowCounts = Array.isArray(d.rowCounts) && d.rowCounts.length === size
        ? d.rowCounts.map(Number)
        : cleanSol.map((r) => r.filter((v: number) => v === 1).length);
      const colCounts = Array.isArray(d.colCounts) && d.colCounts.length === size
        ? d.colCounts.map(Number)
        : Array.from({ length: size }, (_, c) => cleanSol.map((r) => r[c]).filter((v: number) => v === 1).length);

      return {
        normalized: {
          ...d,
          gridSize: size,
          solution: cleanSol,
          rowCounts,
          colCounts,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      if (!Array.isArray(d?.solution) || d.solution.length < 4) {
        errors.push('La Bataille Navale doit comporter une grille solution d’au moins 4x4.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 29. Carré Magique
  {
    gameType: 'magic_square',
    label: 'Carré Magique',
    category: 'Logique',
    description: 'Complète la grille 3x3 pour que chaque ligne, colonne et diagonale atteigne la même somme cible.',
    requiredFields: ['gameType', 'title', 'data.initialGrid OU data.grid', 'data.targetSum'],
    optionalFields: [],
    createDefaultData: () => ({
      initialGrid: [
        [8, 0, 0],
        [0, 5, 0],
        [4, 0, 2],
      ],
      grid: [
        [8, 0, 0],
        [0, 5, 0],
        [4, 0, 2],
      ],
      targetSum: 15,
    }),
    canonicalExamplePayload: {
      gameType: 'magic_square',
      title: 'Le Carré Magique des Nombres',
      description: 'Chaque ligne, colonne et diagonale doit faire exactement 15 !',
      shortCode: 'MAGIC01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        initialGrid: [
          [8, 0, 0],
          [0, 5, 0],
          [4, 0, 2],
        ],
        grid: [
          [8, 0, 0],
          [0, 5, 0],
          [4, 0, 2],
        ],
        targetSum: 15,
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const grid = Array.isArray(d.initialGrid) ? d.initialGrid : Array.isArray(d.grid) ? d.grid : null;
      if (!grid || !Array.isArray(grid) || grid.length !== 3) {
        errors.push('Le Carré Magique requiert une grille 3x3 dans "data.initialGrid" ou "data.grid".');
        return { normalized: d, warnings, errors };
      }
      const targetSum = typeof d.targetSum === 'number' && d.targetSum > 0 ? d.targetSum : 15;
      return {
        normalized: {
          ...d,
          initialGrid: grid,
          grid,
          targetSum,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const g = d?.initialGrid || d?.grid;
      if (!Array.isArray(g) || g.length !== 3) {
        errors.push('Le Carré Magique doit comporter une grille 3x3.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 30. Hitori
  {
    gameType: 'hitori',
    label: 'Hitori',
    category: 'Logique',
    description: 'Noircis les cases doublons pour qu’aucun chiffre n’apparaisse plus d’une fois par ligne et colonne.',
    requiredFields: ['gameType', 'title', 'data.grid', 'data.solution (matrice des cases à noircir)'],
    optionalFields: [],
    createDefaultData: () => ({
      grid: [
        [2, 2, 1, 5, 3],
        [2, 3, 1, 4, 5],
        [1, 1, 1, 3, 5],
        [1, 3, 4, 5, 2],
        [4, 5, 5, 4, 1],
      ],
      solution: [
        [1, 0, 0, 0, 0],
        [0, 0, 1, 0, 0],
        [0, 1, 0, 0, 1],
        [0, 0, 0, 0, 0],
        [0, 1, 0, 1, 0],
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'hitori',
      title: 'Hitori des Glaces',
      description: 'Élimine les doublons sans jamais isoler de case blanche ni juxtaposer deux cases noires.',
      shortCode: 'HITO01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        grid: [
          [2, 2, 1, 5, 3],
          [2, 3, 1, 4, 5],
          [1, 1, 1, 3, 5],
          [1, 3, 4, 5, 2],
          [4, 5, 5, 4, 1],
        ],
        solution: [
          [1, 0, 0, 0, 0],
          [0, 0, 1, 0, 0],
          [0, 1, 0, 0, 1],
          [0, 0, 0, 0, 0],
          [0, 1, 0, 1, 0],
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const grid = Array.isArray(d.grid) ? d.grid : null;
      const sol = Array.isArray(d.solution) ? d.solution : null;
      if (!grid || !sol) {
        errors.push('Hitori requiert "data.grid" et "data.solution".');
        return { normalized: d, warnings, errors };
      }
      return { normalized: { ...d, grid, solution: sol }, warnings, errors };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      if (!Array.isArray(d?.grid) || !Array.isArray(d?.solution)) {
        errors.push('Hitori doit définir "data.grid" et "data.solution".');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 31. Futoshiki — UNIFIED hSigns & horizontalInequalities, vSigns & verticalInequalities
  {
    gameType: 'futoshiki',
    label: 'Futoshiki',
    category: 'Logique',
    description: 'Grille de chiffres avec symboles d’inégalités (< > ^ v) entre cases adjacentes.',
    requiredFields: ['gameType', 'title', 'data.initialGrid', 'data.solution'],
    optionalFields: [
      'data.horizontalInequalities / data.hSigns',
      'data.verticalInequalities / data.vSigns',
    ],
    createDefaultData: () => ({
      initialGrid: [
        [0, 0, 4, 0],
        [0, 0, 0, 1],
        [0, 2, 0, 0],
        [0, 0, 0, 0],
      ],
      solution: [
        [2, 1, 4, 3],
        [4, 3, 2, 1],
        [1, 2, 3, 4],
        [3, 4, 1, 2],
      ],
      horizontalInequalities: [
        ['>', null, null],
        ['>', null, '>'],
        ['<', null, '<'],
        ['<', null, null],
      ],
      verticalInequalities: [
        ['v', 'v', '^', '^'],
        ['^', '^', 'v', 'v'],
        ['v', 'v', '^', '^'],
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'futoshiki',
      title: 'Futoshiki des Inégalités',
      description: 'Remplis la grille de 1 à 4 en respectant scrupuleusement les signes plus grand et plus petit.',
      shortCode: 'FUTO01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        initialGrid: [
          [0, 0, 4, 0],
          [0, 0, 0, 1],
          [0, 2, 0, 0],
          [0, 0, 0, 0],
        ],
        solution: [
          [2, 1, 4, 3],
          [4, 3, 2, 1],
          [1, 2, 3, 4],
          [3, 4, 1, 2],
        ],
        horizontalInequalities: [
          ['>', null, null],
          ['>', null, '>'],
          ['<', null, '<'],
          ['<', null, null],
        ],
        verticalInequalities: [
          ['v', 'v', '^', '^'],
          ['^', '^', 'v', 'v'],
          ['v', 'v', '^', '^'],
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const grid = Array.isArray(d.initialGrid) ? d.initialGrid : Array.isArray(d.grid) ? d.grid : null;
      const sol = Array.isArray(d.solution) ? d.solution : null;

      if (!grid || !sol) {
        errors.push('Futoshiki requiert "data.initialGrid" et "data.solution".');
        return { normalized: d, warnings, errors };
      }

      const hIneq = Array.isArray(d.horizontalInequalities)
        ? d.horizontalInequalities
        : Array.isArray(d.hSigns)
        ? d.hSigns
        : [];
      const vIneq = Array.isArray(d.verticalInequalities)
        ? d.verticalInequalities
        : Array.isArray(d.vSigns)
        ? d.vSigns
        : [];

      return {
        normalized: {
          ...d,
          initialGrid: grid,
          grid,
          solution: sol,
          horizontalInequalities: hIneq,
          hSigns: hIneq, // Alias both!
          verticalInequalities: vIneq,
          vSigns: vIneq, // Alias both!
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      if (!Array.isArray(d?.initialGrid) || !Array.isArray(d?.solution)) {
        errors.push('Futoshiki doit définir une grille initiale et une solution.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 32. Hashi (Ponts)
  {
    gameType: 'hashi',
    label: 'Hashi (Ponts)',
    category: 'Logique',
    description: 'Relie les îles entre elles par 1 ou 2 ponts pour que chaque île atteigne son quota de connexions.',
    requiredFields: ['gameType', 'title', 'data.islands (tableau d’îles avec coordonnées r, c et target)'],
    optionalFields: ['data.gridSize (number)', 'data.validEdges (tableau)', 'data.solution (record)'],
    createDefaultData: () => ({
      gridSize: 5,
      islands: [
        { id: 'i1', r: 0, c: 0, target: 2 },
        { id: 'i2', r: 0, c: 4, target: 3 },
        { id: 'i3', r: 2, c: 2, target: 4 },
        { id: 'i4', r: 2, c: 4, target: 3 },
        { id: 'i5', r: 4, c: 0, target: 2 },
        { id: 'i6', r: 4, c: 2, target: 2 },
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'hashi',
      title: 'Les Ponts de Valbrume',
      description: 'Trace des ponts horizontaux et verticaux pour relier chaque île au village.',
      shortCode: 'HASH01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        gridSize: 5,
        islands: [
          { id: 'i1', r: 0, c: 0, target: 2 },
          { id: 'i2', r: 0, c: 4, target: 3 },
          { id: 'i3', r: 2, c: 2, target: 4 },
          { id: 'i4', r: 2, c: 4, target: 3 },
          { id: 'i5', r: 4, c: 0, target: 2 },
          { id: 'i6', r: 4, c: 2, target: 2 },
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const islands = Array.isArray(d.islands) ? d.islands : [];
      if (islands.length < 2) {
        errors.push('Hashi requiert au moins 2 îles dans "data.islands".');
      }
      const cleanIslands = islands.map((isl: any, idx: number) => ({
        id: String(isl?.id || `i${idx + 1}`),
        r: Number(isl?.r || 0),
        c: Number(isl?.c || 0),
        target: Number(isl?.target || 1),
      }));
      return {
        normalized: {
          ...d,
          gridSize: typeof d.gridSize === 'number' && d.gridSize >= 4 ? d.gridSize : 5,
          islands: cleanIslands,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const isls = Array.isArray(d?.islands) ? d.islands : [];
      if (isls.length < 2) errors.push('Hashi doit comporter au moins 2 îles.');
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 33. Slitherlink
  {
    gameType: 'slitherlink',
    label: 'Slitherlink',
    category: 'Logique',
    description: 'Trace une unique boucle fermée continue sans jamais se croiser en respectant les chiffres.',
    requiredFields: ['gameType', 'title', 'data.clues (matrice de chiffres 0-3 ou null)'],
    optionalFields: [],
    createDefaultData: () => ({
      clues: [
        [3, null, 2, null],
        [null, 3, null, 2],
        [2, null, 3, null],
        [null, 2, null, 3],
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'slitherlink',
      title: 'La Boucle des Étoiles',
      description: 'Trace une boucle continue qui longe le nombre exact de côtés indiqué par chaque chiffre.',
      shortCode: 'SLITH01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        clues: [
          [3, null, 2, null],
          [null, 3, null, 2],
          [2, null, 3, null],
          [null, 2, null, 3],
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const clues = Array.isArray(d.clues) ? d.clues : Array.isArray(raw) ? raw : null;
      if (!clues || !Array.isArray(clues) || clues.length === 0) {
        errors.push('Slitherlink requiert "data.clues".');
        return { normalized: d, warnings, errors };
      }
      return {
        normalized: {
          ...d,
          clues,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      if (!Array.isArray(d?.clues) || d.clues.length === 0) {
        errors.push('Slitherlink doit définir une matrice "data.clues".');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // 34. Jeu des Ombres (Shadow Match)
  {
    gameType: 'shadow_match',
    label: 'Jeu des Ombres',
    category: 'Quiz',
    description: 'Associe chaque illustration kawaii à sa silhouette exacte parmi plusieurs variantes piégées.',
    requiredFields: ['gameType', 'title', 'data.rounds (tableau de manches avec silhouetteOptions)'],
    optionalFields: [],
    createDefaultData: () => ({
      rounds: [
        {
          id: 'round1',
          name: 'Le Sapin de Noël',
          originalEmoji: '🎄',
          silhouetteOptions: [
            { id: 's1', label: 'A', variant: 'wrong1' },
            { id: 's2', label: 'B', variant: 'exact' },
            { id: 's3', label: 'C', variant: 'wrong2' },
            { id: 's4', label: 'D', variant: 'wrong3' },
          ],
          correctId: 's2',
        },
        {
          id: 'round2',
          name: 'La Petite Grenouille',
          originalEmoji: '🐸',
          silhouetteOptions: [
            { id: 's1', label: 'A', variant: 'exact' },
            { id: 's2', label: 'B', variant: 'wrong1' },
            { id: 's3', label: 'C', variant: 'wrong2' },
            { id: 's4', label: 'D', variant: 'wrong3' },
          ],
          correctId: 's1',
        },
      ],
    }),
    canonicalExamplePayload: {
      gameType: 'shadow_match',
      title: 'Le Théâtre des Ombres de Noël',
      description: 'Observe la silhouette pour retrouver l’exact reflet de chaque trésor.',
      shortCode: 'SHADOW01',
      accessType: 'public',
      isClubGame: false,
      isDraft: false,
      data: {
        rounds: [
          {
            id: 'round1',
            name: 'Le Sapin de Noël',
            originalEmoji: '🎄',
            silhouetteOptions: [
              { id: 's1', label: 'A', variant: 'wrong1' },
              { id: 's2', label: 'B', variant: 'exact' },
              { id: 's3', label: 'C', variant: 'wrong2' },
              { id: 's4', label: 'D', variant: 'wrong3' },
            ],
            correctId: 's2',
          },
          {
            id: 'round2',
            name: 'La Petite Grenouille',
            originalEmoji: '🐸',
            silhouetteOptions: [
              { id: 's1', label: 'A', variant: 'exact' },
              { id: 's2', label: 'B', variant: 'wrong1' },
              { id: 's3', label: 'C', variant: 'wrong2' },
              { id: 's4', label: 'D', variant: 'wrong3' },
            ],
            correctId: 's1',
          },
        ],
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const rounds = Array.isArray(d.rounds) ? d.rounds : [];
      if (rounds.length === 0) {
        errors.push('Le Jeu des Ombres requiert au moins 1 manche dans "data.rounds".');
      }
      return {
        normalized: {
          ...d,
          rounds,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const rounds = Array.isArray(d?.rounds) ? d.rounds : [];
      if (rounds.length === 0) {
        errors.push('Le Jeu des Ombres doit comporter au moins 1 manche.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },

  // Les fenêtres de Valbrume
  {
    gameType: 'fenetres',
    label: 'Les fenêtres de Valbrume',
    category: 'Logique',
    description:
      'Retrouve qui a décoré chaque fenêtre et quel motif y brille dans une rue de Valbrume. Quatre difficultés accessibles dès le départ.',
    requiredFields: ['gameType', 'title', 'data.streetIndex'],
    optionalFields: [],
    createDefaultData: () => ({
      streetIndex: 0,
    }),
    canonicalExamplePayload: {
      gameType: 'fenetres',
      title: 'Les fenêtres de Valbrume · Rue des Orangers',
      description:
        'Retrouve les décorateurs et les motifs des fenêtres avant la nuit des lanternes. Quatre difficultés au choix.',
      shortCode: 'VBFEN270',
      accessType: 'public',
      isClubGame: false,
      isDraft: true,
      data: {
        streetIndex: 0,
      },
    },
    normalizeData: (raw: any) => {
      const warnings: string[] = [];
      const errors: string[] = [];
      const d = raw && typeof raw === 'object' ? raw : {};
      const streetIndex = Number(d.streetIndex);
      if (!Number.isInteger(streetIndex) || streetIndex < 0 || streetIndex > 4) {
        errors.push('Le champ "data.streetIndex" doit être un entier entre 0 et 4.');
      }
      return {
        normalized: {
          ...d,
          streetIndex:
            Number.isInteger(streetIndex) && streetIndex >= 0 && streetIndex <= 4 ? streetIndex : 0,
        },
        warnings,
        errors,
      };
    },
    validateData: (d: any) => {
      const errors: string[] = [];
      const warnings: string[] = [];
      const streetIndex = Number(d?.streetIndex);
      if (!Number.isInteger(streetIndex) || streetIndex < 0 || streetIndex > 4) {
        errors.push('Le champ "data.streetIndex" doit être un entier entre 0 et 4.');
      }
      return { valid: errors.length === 0, errors, warnings };
    },
  },
];

export const TOTAL_CANONICAL_MODELS_COUNT = GAME_MODEL_DEFINITIONS.length;

export function getGameModelDefinition(type: string): GameModelDefinition | undefined {
  if (!type) return undefined;
  const clean = type.toLowerCase().trim();
  // Alias legacy phrase -> coded_phrase
  const targetType = clean === 'phrase' ? 'coded_phrase' : clean;
  return GAME_MODEL_DEFINITIONS.find((m) => m.gameType === targetType);
}

export function getAllGameModelDefinitions(): GameModelDefinition[] {
  return GAME_MODEL_DEFINITIONS;
}

export function normalizeAnyGameData(gameType: string, rawData: any): GameNormalizationResult {
  const def = getGameModelDefinition(gameType);
  if (!def) {
    return {
      normalized: rawData,
      warnings: [`Type de jeu inconnu ou non standardisé : "${gameType}". Données conservées sans altération.`],
      errors: [],
    };
  }
  return def.normalizeData(rawData);
}

export function validateAnyGame(game: any): GameValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!game || typeof game !== 'object') {
    return { valid: false, errors: ['Le jeu doit être un objet JSON.'], warnings: [] };
  }
  if (!game.gameType) {
    errors.push('Le champ "gameType" est obligatoire.');
  }
  if (!game.title || String(game.title).trim().length === 0) {
    errors.push('Le champ "title" est obligatoire.');
  }
  const def = getGameModelDefinition(game.gameType);
  if (!def) {
    warnings.push(`Modèle "${game.gameType}" non répertorié dans les 34 modèles officiels.`);
  } else {
    const dataRes = def.validateData(game.data);
    errors.push(...dataRes.errors);
    warnings.push(...dataRes.warnings);
  }
  return { valid: errors.length === 0, errors, warnings };
}
