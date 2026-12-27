import React, { useState, useRef } from 'react';
import {
  GameItem,
  GameSequelConfig,
  GameType,
  GameVictoryConfig,
  GameVisibilityMode,
} from '../types';
import { getPublicBaseUrl } from '../utils/categoriesAndUrls';
import { Sparkles, Wand2, Plus, Trash2, CheckCircle2, ArrowRight, BookOpen, Brain, HelpCircle, Gamepad2, Grid, Layers, Calculator, Shuffle, FileText, Keyboard, Type, Upload, Image as ImageIcon, Table, Mail, Send, Copy, Check, Lock, Compass, Search, KeyRound, Filter, X, Puzzle, Scissors, Download, FileJson } from 'lucide-react';
import { toPng } from 'html-to-image';
import { GameJsonImportExportModal } from './common/GameJsonImportExportModal';
import { GameVictoryAndSequelConfigPanel } from './common/GameVictoryAndSequelConfigPanel';
import { WordSearchEditor } from './WordSearchEditor';
import { FortuneWheelGenerator } from './FortuneWheelGenerator';
import { LogigrammeGenerator } from './LogigrammeGenerator';
import { NonogramGenerator } from './NonogramGenerator';
import { SimpleGameEditor } from './SimpleGameEditor';
import { SudokuEditor } from './editors/SudokuEditor';
import { CryptogramEditor } from './editors/CryptogramEditor';
import { TrueFalseEditor } from './editors/TrueFalseEditor';
import { WhoAmIEditor } from './editors/WhoAmIEditor';
import { AssociationEditor } from './editors/AssociationEditor';
import { LogicalSequenceEditor } from './editors/LogicalSequenceEditor';
import { OddOneOutEditor } from './editors/OddOneOutEditor';
import { BattleshipEditor } from './editors/BattleshipEditor';
import { MagicSquareEditor } from './editors/MagicSquareEditor';
import { HitoriEditor } from './editors/HitoriEditor';
import { FutoshikiEditor } from './editors/FutoshikiEditor';
import { HashiEditor } from './editors/HashiEditor';
import { SlitherlinkEditor } from './editors/SlitherlinkEditor';
import { ShadowMatchEditor } from './editors/ShadowMatchEditor';
import { SpotDifferenceEditor } from './editors/SpotDifferenceEditor';
import { TakuzuEditor } from './editors/TakuzuEditor';
import { KakuroEditor } from './editors/KakuroEditor';
import { SecretCodeEditor } from './editors/SecretCodeEditor';
import { DigitalLockEditor } from './editors/DigitalLockEditor';
import { MazeEditor } from './editors/MazeEditor';
import { CodedPhraseEditor } from './editors/CodedPhraseEditor';
import { TextAjoureEditor } from './editors/TextAjoureEditor';
import { WordSearchDirection, WordSearchShape, ALL_DIRECTIONS } from '../utils/wordSearchGenerator';
import { getGameCategory } from '../utils/categoriesAndUrls';
import { normalizeAnyGameData } from '../utils/gameModelRegistry';

interface GameCreatorProps {
  initialGame?: GameItem | null;
  allGames?: GameItem[];
  onSaveGame: (newGame: GameItem) => void;
  onPreviewGame?: (previewGame: GameItem) => void;
  onCancel: () => void;
  allSubscribers?: { email: string; lastActive?: number; unlockedGameIds?: string[] }[];
}

export const GameCreator: React.FC<GameCreatorProps> = ({
  initialGame,
  allGames = [],
  onSaveGame,
  onPreviewGame,
  onCancel,
  allSubscribers = []
}) => {
  const isEditing = Boolean(initialGame);
  const initialType: GameType = React.useMemo(() => {
    if (initialGame?.gameType) {
      if (initialGame.title && (initialGame.title.toLowerCase().includes('mots mêlés') || initialGame.title.toLowerCase().includes('mots meles')) && initialGame.gameType !== 'wordsearch') {
        return 'wordsearch';
      }
      return initialGame.gameType;
    }
    return 'quiz';
  }, [initialGame]);
  const [gameType, setGameType] = useState<GameType>(initialType);
  const [title, setTitle] = useState(initialGame?.title || '');
  const [description, setDescription] = useState(initialGame?.description || '');
  const [shortCode, setShortCode] = useState(() => {
    if (initialGame?.shortCode) return initialGame.shortCode;
    if (initialGame?.id) return initialGame.id.replace('game-', '').slice(0, 8);
    return Math.floor(100000 + Math.random() * 900000).toString();
  });
  const [accessType, setAccessType] = useState<'public' | 'subscribers'>(() => {
    if (initialGame?.accessType === 'subscribers') return 'subscribers';
    return 'public';
  });
  const [isClubGame, setIsClubGame] = useState<boolean>(() => {
    if (initialGame?.isClubGame !== undefined) return initialGame.isClubGame;
    return initialGame?.accessType === 'members';
  });
  const [releaseDate, setReleaseDate] = useState<string>(initialGame?.releaseDate || '');
  const [isDraft, setIsDraft] = useState<boolean>(initialGame?.isDraft ?? false);
  const [featuredInHome, setFeaturedInHome] = useState<boolean>(initialGame?.featuredInHome ?? false);
  const [allowPngDownload, setAllowPngDownload] = useState<boolean>(initialGame?.settings?.allowPngDownload ?? true);
  const [visibility, setVisibility] = useState<GameVisibilityMode>(initialGame?.visibility || 'individual');
  const [victoryConfig, setVictoryConfig] = useState<GameVictoryConfig>(() => ({
    title: initialGame?.victory?.title || '',
    message: initialGame?.victory?.message || '',
    story: initialGame?.victory?.story || '',
    imageUrl: initialGame?.victory?.imageUrl || '',
    animation: initialGame?.victory?.animation || 'sparkles',
    replayLabel: initialGame?.victory?.replayLabel || '',
    returnLabel: initialGame?.victory?.returnLabel || '',
    nextGameId: initialGame?.victory?.nextGameId || initialGame?.sequel?.nextGameId || '',
    nextGameLabel: initialGame?.victory?.nextGameLabel || initialGame?.sequel?.buttonLabel || '',
    hideStats: Boolean(initialGame?.victory?.hideStats),
  }));
  const [sequelConfig, setSequelConfig] = useState<GameSequelConfig>(() => ({
    enabled: Boolean(initialGame?.sequel?.enabled || initialGame?.victory?.nextGameId),
    nextGameId: initialGame?.sequel?.nextGameId || initialGame?.victory?.nextGameId || '',
    buttonLabel: initialGame?.sequel?.buttonLabel || initialGame?.victory?.nextGameLabel || '',
    transitionText: initialGame?.sequel?.transitionText || '',
    transitionImageUrl: initialGame?.sequel?.transitionImageUrl || '',
    unlockCondition: initialGame?.sequel?.unlockCondition || 'after_success',
    availabilityMode: initialGame?.sequel?.availabilityMode || 'immediate',
    availableAt: initialGame?.sequel?.availableAt || '',
  }));
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>('a4');
  const [showJsonModal, setShowJsonModal] = useState<'import' | 'export' | null>(null);

  // Filter & Search states for Game Model selection
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<'all' | 'mots' | 'logique' | 'visuel' | 'reflexion' | 'aventure'>('all');
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');

  // Email notification to registered subscribers on edit only
  const [notifySubscribers, setNotifySubscribers] = useState(false);
  const [showNotifyModal, setShowNotifyModal] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [editedSubject, setEditedSubject] = useState('');
  const [editedMessage, setEditedMessage] = useState('');
  const [isSendingNotification, setIsSendingNotification] = useState(false);
  const [notificationSuccess, setNotificationSuccess] = useState<string | null>(null);
  const [notificationError, setNotificationError] = useState<string | null>(null);

  React.useEffect(() => {
    if (showNotifyModal) {
      setEditedSubject(`[Mail Club Sticky] ${isEditing ? 'Un jeu a été mis à jour' : 'Nouveau jeu disponible'} : ${title || 'Nouveau jeu'}`);
      setEditedMessage(`Bonjour aux membres du Mail Club Sticky !\n\nLe jeu "${title || 'Nouveau jeu'}" est désormais ${isEditing ? 'mis à jour et disponible' : 'disponible'} dans le Salon des Jeux !\n\nDescription : ${description || 'Rejoignez-nous pour y jouer dès maintenant !'}\n\n👉 Accéder au Salon des Jeux : ${getPublicBaseUrl().replace(/\/$/, '')}\n\nÀ très vite sur Sticky & Kawaii !`);
      setIsSendingNotification(false);
      setNotificationSuccess(null);
      setNotificationError(null);
    }
  }, [showNotifyModal, title, description, isEditing]);

  const handleSendSMTPNotification = async () => {
    const emails = getRegisteredSubscriberEmails();
    if (emails.length === 0) {
      setNotificationError("Aucun abonné à notifier.");
      return;
    }

    setIsSendingNotification(true);
    setNotificationSuccess(null);
    setNotificationError(null);

    try {
      const response = await fetch('/api/send-subscriber-notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subject: editedSubject,
          message: editedMessage,
          emails: emails
        })
      });

      const responseText = await response.text();
      let resData: any = {};
      try {
        resData = JSON.parse(responseText);
      } catch (jsonErr) {
        const statusText = response.statusText || `HTTP ${response.status}`;
        const snippet = responseText.substring(0, 150);
        throw new Error(`Réponse invalide du serveur (${statusText}). Détails: ${snippet}`);
      }

      if (response.ok && resData.success) {
        setNotificationSuccess(resData.message || `Notification envoyée à ${emails.length} abonnés !`);
      } else {
        setNotificationError(resData.error || `Erreur serveur (Status ${response.status})`);
      }
    } catch (err: any) {
      console.error("Error sending notification via SMTP:", err);
      setNotificationError(err.message || "Erreur réseau ou serveur inaccessible lors de l'envoi.");
    } finally {
      setIsSendingNotification(false);
    }
  };

  const getRegisteredSubscriberEmails = (): string[] => {
    const emails = new Set<string>();

    // 1. Gather subscribers passed from Firestore in App.tsx
    if (allSubscribers && allSubscribers.length > 0) {
      allSubscribers.forEach(s => {
        if (s.email && s.email.includes('@')) {
          const e = s.email.trim().toLowerCase();
          if (!e.includes('stickyandkawaii') && !e.includes('karinecrea')) {
            emails.add(e);
          }
        }
      });
    }

    // 2. Merge with legacy localStorage users if any (for maximum fallback security)
    try {
      const saved = localStorage.getItem('gazette_registered_users');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          Object.keys(parsed).forEach(e => {
            if (e.includes('@')) {
              const clean = e.trim().toLowerCase();
              if (!clean.includes('stickyandkawaii') && !clean.includes('karinecrea')) {
                emails.add(clean);
              }
            }
          });
        }
      }
    } catch (e) {}

    return Array.from(emails);
  };

  const [error, setError] = useState('');
  const gridRef = useRef<HTMLDivElement>(null);

  const [logigrammeCategories, setLogigrammeCategories] = useState(() => {
    if (initialGame?.gameType === 'logigramme' && initialGame.data?.categories) {
      return initialGame.data.categories;
    }
    return [
      { name: "Prénoms", items: ["Alice", "Bob", "Charlie"] },
      { name: "Animaux", items: ["Chien", "Chat", "Oiseau"] },
      { name: "Couleurs", items: ["Rouge", "Vert", "Bleu"] }
    ];
  });
  const [logigrammeAnswers, setLogigrammeAnswers] = useState<Record<string, 'O' | 'N'>>({});
  const [logigrammeClues, setLogigrammeClues] = useState(() => {
    if (initialGame?.gameType === 'logigramme' && initialGame.data?.clues) {
      return initialGame.data.clues;
    }
    return [
      "1. Alice n'a pas le chien.",
      "2. Bob aime le rouge.",
      "3. L'oiseau appartient à la personne qui aime le bleu."
    ];
  });
  const [exportWithClues, setExportWithClues] = useState(true);
  const [customGameData, setCustomGameData] = useState<any>(() => initialGame?.data || null);

  // Sliding puzzle image state
  const [slidingImageUrl, setSlidingImageUrl] = useState(() => {
    if (initialGame?.gameType === 'slidingpuzzle' && initialGame.data?.imageUrl) {
      return initialGame.data.imageUrl;
    }
    return "https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=800&auto=format&fit=crop&q=80";
  });
  const [slidingGridSize, setSlidingGridSize] = useState<number>(() => {
    if (initialGame?.gameType === 'slidingpuzzle' && initialGame.data?.gridSize) {
      return initialGame.data.gridSize;
    }
    return 3;
  });
  const [showGuide, setShowGuide] = useState<boolean>(() => {
    if (initialGame?.gameType === 'slidingpuzzle' && initialGame.data?.showGuide !== undefined) {
      return initialGame.data.showGuide;
    }
    return true;
  });

  // Manual states
  const [quizQuestions, setQuizQuestions] = useState(() => {
    if (initialGame?.gameType === 'quiz' && initialGame.data?.questions) {
      return initialGame.data.questions;
    }
    return [
      { question: "", options: ["", "", "", ""], correctIndex: 0, explanation: "" }
    ];
  });
  const [wordSearchWords, setWordSearchWords] = useState<string[]>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.words) {
      return initialGame.data.words;
    }
    return ["CHAT", "CHIEN", "OISEAU", "LAPIN"];
  });
  const [wordSearchHiddenWord, setWordSearchHiddenWord] = useState<string>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.hiddenWord) {
      return initialGame.data.hiddenWord;
    }
    return "";
  });
  const [wordSearchHiddenWordClue, setWordSearchHiddenWordClue] = useState<string>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.hiddenWordClue) {
      return initialGame.data.hiddenWordClue;
    }
    return "";
  });
  const [wordSearchMinGridSize, setWordSearchMinGridSize] = useState<number>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.minGridSize) {
      return initialGame.data.minGridSize;
    }
    return 12;
  });
  const [wordSearchAllowedDirections, setWordSearchAllowedDirections] = useState<WordSearchDirection[]>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.allowedDirections) {
      return initialGame.data.allowedDirections;
    }
    return ALL_DIRECTIONS;
  });
  const [wordSearchShape, setWordSearchShape] = useState<WordSearchShape>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.shape) {
      return initialGame.data.shape;
    }
    return 'square';
  });
  const [wordSearchWordMedia, setWordSearchWordMedia] = useState<Record<string, any>>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.wordMedia) {
      return initialGame.data.wordMedia;
    }
    return {};
  });
  const [wordSearchClueMode, setWordSearchClueMode] = useState<'words' | 'definitions'>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.clueMode) {
      return initialGame.data.clueMode;
    }
    return 'words';
  });
  const [wordSearchDefsPos, setWordSearchDefsPos] = useState<'right' | 'bottom' | 'left' | 'hidden'>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.definitionsPosition) {
      return initialGame.data.definitionsPosition;
    }
    return 'right';
  });
  const [wordSearchShowFirstLetter, setWordSearchShowFirstLetter] = useState<boolean>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.showFirstLetterClue !== undefined) {
      return initialGame.data.showFirstLetterClue;
    }
    return false;
  });
  const [wordSearchLetterCase, setWordSearchLetterCase] = useState<'upper' | 'lower'>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.letterCase) {
      return initialGame.data.letterCase;
    }
    return 'upper';
  });
  const [wordSearchRemoveAccents, setWordSearchRemoveAccents] = useState<boolean>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.removeAccents !== undefined) {
      return initialGame.data.removeAccents;
    }
    return true;
  });
  const [wordSearchHighlightTheme, setWordSearchHighlightTheme] = useState<string>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.highlightTheme) {
      return initialGame.data.highlightTheme;
    }
    return 'pastel';
  });
  const [wordSearchRegenOnVisit, setWordSearchRegenOnVisit] = useState<boolean>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.regenerateOnEachVisit !== undefined) {
      return initialGame.data.regenerateOnEachVisit;
    }
    return true;
  });
  const [wordSearchEmptyCellsMode, setWordSearchEmptyCellsMode] = useState<'colored_empty' | 'random_letters'>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.emptyCellsMode) {
      return initialGame.data.emptyCellsMode;
    }
    return 'colored_empty';
  });
  const [wordSearchEmptyCellColor, setWordSearchEmptyCellColor] = useState<'amber' | 'slate' | 'sky' | 'lavender' | 'rose' | 'emerald'>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.emptyCellColor) {
      return initialGame.data.emptyCellColor;
    }
    return 'amber';
  });
  const [wordSearchSavedGrid, setWordSearchSavedGrid] = useState<any>(() => {
    if (initialGame?.gameType === 'wordsearch' && initialGame.data?.savedGrid) {
      return initialGame.data.savedGrid;
    }
    return null;
  });
  const [nonogramData, setNonogramData] = useState(() => {
    if (initialGame?.gameType === 'nonogram') {
      return initialGame.data;
    }
    return { gridSize: 20 };
  });

  const [hangmanItems, setHangmanItems] = useState(() => {
    if (initialGame?.gameType === 'hangman' && Array.isArray(initialGame.data)) {
      return initialGame.data;
    }
    return [
      { word: "REACT", hint: "Bibliothèque UI" }
    ];
  });
  const [memoryItems, setMemoryItems] = useState(() => {
    if (initialGame?.gameType === 'memory' && Array.isArray(initialGame.data)) {
      return initialGame.data;
    }
    return [
      { term: "France", match: "Paris" }
    ];
  });
  const [flashcardItems, setFlashcardItems] = useState(() => {
    if (initialGame?.gameType === 'flashcards' && Array.isArray(initialGame.data)) {
      return initialGame.data;
    }
    return [
      { front: "Question 1", back: "Réponse 1" }
    ];
  });
  const [scrambleItems, setScrambleItems] = useState(() => {
    if (initialGame?.gameType === 'scramble' && Array.isArray(initialGame.data)) {
      return initialGame.data;
    }
    return [
      { word: "SOLEIL", hint: "Étoile du système solaire" }
    ];
  });
  const [crosswordItems, setCrosswordItems] = useState(() => {
    if (initialGame?.gameType === 'crossword' && Array.isArray(initialGame.data)) {
      return initialGame.data;
    }
    return [
      { word: "PYTHON", clue: "Langage serpent" }
    ];
  });
  const [associationItems, setAssociationItems] = useState(() => {
    if (initialGame?.gameType === 'association' && Array.isArray(initialGame.data)) {
      return initialGame.data;
    }
    return [
      { item: "Paris", category: "France" }
    ];
  });
  const [categorizationItems, setCategorizationItems] = useState(() => {
    if (initialGame?.gameType === 'categorization' && Array.isArray(initialGame.data)) {
      return initialGame.data;
    }
    return [
      { categoryName: "Mammifères", items: ["Chien", "Chat", "Baleine"] }
    ];
  });
  const [sudokuGrid, setSudokuGrid] = useState(() => {
    if (initialGame?.gameType === 'sudoku' && initialGame.data?.grid) {
      return initialGame.data.grid;
    }
    return [
      [5, 3, 0, 0],
      [6, 0, 0, 1],
      [0, 9, 8, 0],
      [8, 0, 0, 6]
    ];
  });
  const [mathItems, setMathItems] = useState(() => {
    if (initialGame?.gameType === 'mathpuzzle' && Array.isArray(initialGame.data)) {
      return initialGame.data;
    }
    return [
      { question: "12 + 15 = ?", answer: "27", options: ["25", "27", "29", "30"] }
    ];
  });
  const [sortingItems, setSortingItems] = useState(() => {
    if (initialGame?.gameType === 'sorting' && Array.isArray(initialGame.data)) {
      return initialGame.data;
    }
    return [
      { text: "Étape 1", order: 1 }
    ];
  });
  const [cryptogramData, setCryptogramData] = useState(() => {
    if (initialGame?.gameType === 'cryptogram' && initialGame.data?.phrase) {
      return initialGame.data;
    }
    return { phrase: "BONJOUR LES ABONNES", hint: "Salutation" };
  });
  const [decomposerData, setDecomposerData] = useState(() => {
    if (initialGame?.gameType === 'decomposer' && initialGame.data?.sentence) {
      return initialGame.data;
    }
    return { sentence: "Le chat mange une souris", tokens: ["Le", "chat", "mange", "une", "souris"] };
  });
  const [bingoItems, setBingoItems] = useState<string[]>(() => {
    if (initialGame?.gameType === 'bingo' && Array.isArray(initialGame.data?.items)) {
      return initialGame.data.items;
    }
    return ["React", "TypeScript", "Node", "Tailwind", "Vite", "Express", "Git", "API", "JSON"];
  });
  const [typingItems, setTypingItems] = useState<string[]>(() => {
    if (initialGame?.gameType === 'typing' && Array.isArray(initialGame.data?.sentences)) {
      return initialGame.data.sentences;
    }
    return ["Le développement web moderne avec React et TypeScript."];
  });

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        if (uploadEvent.target?.result) {
          setSlidingImageUrl(uploadEvent.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const getCurrentGameData = () => {
    let gameData: any = {};
    if (gameType === 'quiz') gameData = { questions: quizQuestions };
    else if (gameType === 'wordsearch') {
       const filteredWords = wordSearchWords.filter(w => w.trim().length > 0);
       gameData = {
         words: filteredWords.length > 0 ? filteredWords : ["VIDE"],
         wordMedia: wordSearchWordMedia,
         clueMode: wordSearchClueMode,
         hiddenWord: wordSearchHiddenWord.trim(),
         hiddenWordClue: wordSearchHiddenWordClue.trim(),
         minGridSize: wordSearchMinGridSize,
         allowedDirections: wordSearchAllowedDirections,
         shape: wordSearchShape,
         definitionsPosition: wordSearchDefsPos,
         showFirstLetterClue: wordSearchShowFirstLetter,
         letterCase: wordSearchLetterCase,
         removeAccents: wordSearchRemoveAccents,
         highlightTheme: wordSearchHighlightTheme,
         regenerateOnEachVisit: wordSearchRegenOnVisit,
         emptyCellsMode: wordSearchEmptyCellsMode,
         emptyCellColor: wordSearchEmptyCellColor,
         savedGrid: wordSearchSavedGrid,
       };
    }
    else if (gameType === 'hangman') gameData = hangmanItems;
    else if (gameType === 'memory') gameData = memoryItems;
    else if (gameType === 'flashcards') gameData = flashcardItems;
    else if (gameType === 'scramble') gameData = scrambleItems;
    else if (gameType === 'crossword') gameData = crosswordItems;
    else if (gameType === 'association') gameData = customGameData || associationItems;
    else if (gameType === 'categorization') gameData = categorizationItems;
    else if (gameType === 'sudoku') gameData = customGameData || { grid: sudokuGrid };
    else if (gameType === 'mathpuzzle') gameData = mathItems;
    else if (gameType === 'sorting') gameData = sortingItems;
    else if (gameType === 'cryptogram') gameData = customGameData || cryptogramData;
    else if (gameType === 'decomposer') gameData = decomposerData;
    else if (gameType === 'bingo') gameData = { items: bingoItems };
    else if (gameType === 'typing') gameData = { sentences: typingItems };
    else if (gameType === 'slidingpuzzle') {
      const items = Array.from({ length: slidingGridSize * slidingGridSize - 1 }, (_, i) => (i + 1).toString());
      gameData = {
        imageUrl: slidingImageUrl,
        gridSize: slidingGridSize,
        showGuide,
        items
      };
    }
    else if (gameType === 'logigramme') {
       gameData = customGameData || initialGame?.data || { categories: logigrammeCategories, clues: logigrammeClues };
    }
    else if (gameType === 'nonogram') {
       gameData = nonogramData;
    }
    else if (gameType === 'fenetres') {
      const rawIdx = Number((customGameData || initialGame?.data)?.streetIndex);
      const streetIndex = Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx <= 4 ? rawIdx : 0;
      gameData = { streetIndex };
    }
    else if (['takuzu', 'kakuro', 'secret_code', 'digital_lock', 'maze', 'odd_one_out', 'hidden_objects', 'spot_difference', 'logical_sequence', 'true_false', 'who_am_i', 'battleship', 'magic_square', 'hitori', 'futoshiki', 'hashi', 'slitherlink', 'shadow_match', 'coded_phrase', 'text_ajoure'].includes(gameType)) {
       gameData = customGameData || initialGame?.data || {};
    }
    return gameData;
  };

  const getCurrentGameExportObject = () => {
    const cleanedVictory = cleanVictoryConfig(victoryConfig);
    const cleanedSequel = cleanSequelConfig(sequelConfig);
    return {
      gameType,
      title,
      description,
      shortCode,
      accessType,
      isClubGame,
      visibility,
      releaseDate,
      isDraft,
      featuredInHome,
      ...(cleanedVictory ? { victory: cleanedVictory } : {}),
      ...(cleanedSequel ? { sequel: cleanedSequel } : {}),
      settings: { allowPngDownload },
      data: getCurrentGameData()
    };
  };

  const cleanVictoryConfig = (v: GameVictoryConfig): GameVictoryConfig | undefined => {
    const hasContent = Boolean(
      v.title?.trim() ||
      v.message?.trim() ||
      v.story?.trim() ||
      v.imageUrl?.trim() ||
      v.replayLabel?.trim() ||
      v.returnLabel?.trim() ||
      v.nextGameId?.trim() ||
      v.nextGameLabel?.trim() ||
      v.hideStats ||
      (v.animation && v.animation !== 'sparkles')
    );
    if (!hasContent) return undefined;
    return {
      ...(v.title?.trim() ? { title: v.title.trim() } : {}),
      ...(v.message?.trim() ? { message: v.message.trim() } : {}),
      ...(v.story?.trim() ? { story: v.story } : {}),
      ...(v.imageUrl?.trim() ? { imageUrl: v.imageUrl.trim() } : {}),
      animation: v.animation || 'sparkles',
      ...(v.replayLabel?.trim() ? { replayLabel: v.replayLabel.trim() } : {}),
      ...(v.returnLabel?.trim() ? { returnLabel: v.returnLabel.trim() } : {}),
      ...(v.nextGameId?.trim() ? { nextGameId: v.nextGameId.trim() } : {}),
      ...(v.nextGameLabel?.trim() ? { nextGameLabel: v.nextGameLabel.trim() } : {}),
      ...(v.hideStats ? { hideStats: true } : {}),
    };
  };

  const cleanSequelConfig = (s: GameSequelConfig): GameSequelConfig | undefined => {
    if (!s.enabled || !s.nextGameId?.trim()) return undefined;
    return {
      enabled: true,
      nextGameId: s.nextGameId.trim(),
      ...(s.buttonLabel?.trim() ? { buttonLabel: s.buttonLabel.trim() } : {}),
      ...(s.transitionText?.trim() ? { transitionText: s.transitionText } : {}),
      ...(s.transitionImageUrl?.trim() ? { transitionImageUrl: s.transitionImageUrl.trim() } : {}),
      unlockCondition: s.unlockCondition || 'after_success',
      availabilityMode: s.availabilityMode || 'immediate',
      ...(s.availabilityMode === 'scheduled_date' && s.availableAt ? { availableAt: s.availableAt } : {}),
    };
  };

  const handleImportGameJson = (imported: any) => {
    if (imported.gameType) setGameType(imported.gameType);
    if (imported.title !== undefined) setTitle(imported.title);
    if (imported.description !== undefined) setDescription(imported.description);
    if (imported.shortCode !== undefined) setShortCode(imported.shortCode);
    if (imported.accessType) setAccessType(imported.accessType === 'subscribers' ? 'subscribers' : 'public');
    if (imported.isClubGame !== undefined) setIsClubGame(Boolean(imported.isClubGame));
    if (imported.visibility) setVisibility(imported.visibility);
    if (imported.victory && typeof imported.victory === 'object') {
      setVictoryConfig({
        title: imported.victory.title || '',
        message: imported.victory.message || '',
        story: imported.victory.story || '',
        imageUrl: imported.victory.imageUrl || '',
        animation: imported.victory.animation || 'sparkles',
        replayLabel: imported.victory.replayLabel || '',
        returnLabel: imported.victory.returnLabel || '',
        nextGameId: imported.victory.nextGameId || '',
        nextGameLabel: imported.victory.nextGameLabel || '',
        hideStats: Boolean(imported.victory.hideStats),
      });
    }
    if (imported.sequel && typeof imported.sequel === 'object') {
      setSequelConfig({
        enabled: Boolean(imported.sequel.enabled),
        nextGameId: imported.sequel.nextGameId || '',
        buttonLabel: imported.sequel.buttonLabel || '',
        transitionText: imported.sequel.transitionText || '',
        transitionImageUrl: imported.sequel.transitionImageUrl || '',
        unlockCondition: imported.sequel.unlockCondition || 'after_success',
        availabilityMode: imported.sequel.availabilityMode || 'immediate',
        availableAt: imported.sequel.availableAt || '',
      });
    }
    if (imported.releaseDate !== undefined) setReleaseDate(imported.releaseDate || '');
    if (imported.isDraft !== undefined) setIsDraft(Boolean(imported.isDraft));
    if (imported.featuredInHome !== undefined) setFeaturedInHome(Boolean(imported.featuredInHome));
    if (imported.settings?.allowPngDownload !== undefined) setAllowPngDownload(Boolean(imported.settings.allowPngDownload));

    if (imported.data !== undefined) {
      const targetType = (imported.gameType || gameType) as GameType;
      const normRes = normalizeAnyGameData(targetType, imported.data);
      const normalizedData = normRes?.normalized ?? imported.data;
      setCustomGameData(normalizedData);
      if (targetType === 'nonogram') {
        setNonogramData(normalizedData);
      } else if (targetType === 'cryptogram') {
        setCryptogramData(normalizedData);
      } else if (targetType === 'decomposer') {
        setDecomposerData(normalizedData);
      } else if (targetType === 'quiz' && Array.isArray(normalizedData?.questions)) {
        setQuizQuestions(normalizedData.questions);
      } else if (targetType === 'wordsearch') {
        if (Array.isArray(normalizedData?.words)) setWordSearchWords(normalizedData.words);
        if (Array.isArray(normalizedData?.wordMedia)) setWordSearchWordMedia(normalizedData.wordMedia);
        if (normalizedData?.hiddenWord !== undefined) setWordSearchHiddenWord(normalizedData.hiddenWord);
        if (normalizedData?.hiddenWordClue !== undefined) setWordSearchHiddenWordClue(normalizedData.hiddenWordClue);
      } else if (targetType === 'hangman' && Array.isArray(normalizedData)) {
        setHangmanItems(normalizedData);
      } else if (targetType === 'memory' && Array.isArray(normalizedData)) {
        setMemoryItems(normalizedData);
      } else if (targetType === 'flashcards' && Array.isArray(normalizedData)) {
        setFlashcardItems(normalizedData);
      } else if (targetType === 'scramble' && Array.isArray(normalizedData)) {
        setScrambleItems(normalizedData);
      } else if (targetType === 'crossword' && Array.isArray(normalizedData)) {
        setCrosswordItems(normalizedData);
      } else if (targetType === 'association') {
        if (Array.isArray(normalizedData?.pairs)) setAssociationItems(normalizedData.pairs);
        else if (Array.isArray(normalizedData)) setAssociationItems(normalizedData);
      } else if (targetType === 'categorization' && Array.isArray(normalizedData)) {
        setCategorizationItems(normalizedData);
      } else if (targetType === 'mathpuzzle' && Array.isArray(normalizedData)) {
        setMathItems(normalizedData);
      } else if (targetType === 'sorting' && Array.isArray(normalizedData)) {
        setSortingItems(normalizedData);
      }
    }
  };

  const handleSaveWithDraftStatus = (overrideDraft?: boolean) => {
    if (!title.trim()) {
      setError("Veuillez donner un titre à votre jeu.");
      return;
    }

    const gameData = getCurrentGameData();
    const finalDraft = overrideDraft !== undefined ? overrideDraft : isDraft;

    const cleanCode = shortCode.trim().toUpperCase() || Math.floor(100000 + Math.random() * 900000).toString();
    const finalGameType = (title.toLowerCase().includes('mots mêlés') || title.toLowerCase().includes('mots meles')) ? 'wordsearch' : gameType;
    const finalCategory = initialGame?.category || getGameCategory({ gameType: finalGameType } as any) || 'Mots';

    const cleanedVictory = cleanVictoryConfig(victoryConfig);
    const cleanedSequel = cleanSequelConfig(sequelConfig);

    const savedGame: GameItem = {
      id: initialGame ? initialGame.id : ('game-' + cleanCode),
      shortCode: cleanCode,
      title,
      description: description || "Jeu interactif en ligne pour mes abonnés.",
      gameType: finalGameType,
      category: finalCategory,
      creatorName: initialGame?.creatorName || "Créateur",
      themeColor: initialGame?.themeColor || "sky",
      createdAt: initialGame?.createdAt || Date.now(),
      accessType,
      isClubGame,
      visibility,
      ...(cleanedVictory ? { victory: cleanedVictory } : {}),
      ...(cleanedSequel ? { sequel: cleanedSequel } : {}),
      ...(releaseDate ? { releaseDate } : {}),
      isDraft: finalDraft,
      featuredInHome,
      data: gameData,
      settings: {
        ...(initialGame?.settings || {}),
        allowRetry: initialGame?.settings?.allowRetry ?? true,
        showLeaderboard: initialGame?.settings?.showLeaderboard ?? true,
        allowPngDownload: allowPngDownload
      },
      stats: initialGame?.stats || {
        playsCount: 0,
        completionsCount: 0
      }
    };

    onSaveGame(savedGame);

    if (isEditing && notifySubscribers && !finalDraft) {
      setShowNotifyModal(true);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    handleSaveWithDraftStatus();
  };

  const handleExportPNG = async (selectedFormat: 'a4' | 'a5' = exportFormat) => {
    if (gridRef.current) {
      try {
        const dataUrl = await toPng(gridRef.current, { backgroundColor: '#ffffff', pixelRatio: selectedFormat === 'a5' ? 2.5 : 2 });
        const link = document.createElement('a');
        const safeTitle = (title || 'grille').toLowerCase().replace(/[^a-z0-9]/g, '_');
        link.download = `logigramme-${safeTitle}_${selectedFormat.toUpperCase()}.png`;
        link.href = dataUrl;
        link.click();
      } catch (err) {
        console.error("Erreur lors de l'exportation:", err);
      }
    }
  };

  const renderLogigrammeGrid = () => {
    if (logigrammeCategories.length < 3) return null;
    
    const maxItemsCount = logigrammeCategories[0].items.length;
    const activeIndices = [];
    for (let k = 0; k < maxItemsCount; k++) {
      if (logigrammeCategories.some(cat => cat.items[k] && cat.items[k].trim() !== '')) {
        activeIndices.push(k);
      }
    }

    if (activeIndices.length < 2) {
      return (
        <div className="text-center p-12 bg-white rounded-xl border border-slate-200">
          <p className="text-slate-500 font-medium">Ajoutez au moins 2 éléments par catégorie pour générer la grille.</p>
        </div>
      );
    }

    const activeCategories = logigrammeCategories.map(cat => ({
      ...cat,
      items: activeIndices.map(k => cat.items[k])
    }));

    const M = activeCategories[0].items.length;
    const N = activeCategories.length;

    return (
      <div ref={gridRef} className="bg-white p-6 inline-block overflow-hidden rounded-xl">
        <h2 className="text-2xl font-bold text-center mb-6 text-slate-800">{title || "Logigramme"}</h2>
        <table className="border-collapse text-slate-800 bg-white mx-auto" style={{ fontFamily: 'sans-serif' }}>
          <thead>
            <tr>
              <th colSpan={2} rowSpan={2} className="border-none"></th>
              {Array.from({ length: N - 1 }).map((_, j_idx) => {
                const j = N - 1 - j_idx;
                return (
                  <th key={j} colSpan={M} className="border-2 border-slate-800 p-1 text-center font-bold text-[10px] sm:text-xs bg-slate-100 uppercase">
                    {activeCategories[j].name}
                  </th>
                );
              })}
            </tr>
            <tr>
              {Array.from({ length: N - 1 }).map((_, j_idx) => {
                const j = N - 1 - j_idx;
                return activeCategories[j].items.map((item, idx) => (
                  <th key={idx} className="border-2 border-slate-800 p-1 h-20 w-6 sm:w-8 align-bottom">
                    <div className="rotate-180 text-[10px] sm:text-xs font-medium" style={{ writingMode: 'vertical-rl' }}>{item || '\u00A0'}</div>
                  </th>
                ));
              })}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: N - 1 }).map((_, i) => (
              activeCategories[i].items.map((item, r) => (
                <tr key={`${i}-${r}`}>
                  {r === 0 && (
                    <th rowSpan={M} className="border-2 border-slate-800 p-1 text-center font-bold text-[10px] sm:text-xs bg-slate-100 uppercase w-6 sm:w-8">
                       <div className="rotate-180" style={{ writingMode: 'vertical-rl' }}>{activeCategories[i].name}</div>
                    </th>
                  )}
                  <th className="border-2 border-slate-800 p-1 text-right text-[10px] sm:text-xs font-medium px-2 max-w-[100px] truncate">
                    {item || '\u00A0'}
                  </th>
                  {Array.from({ length: N - 1 }).map((_, j_idx) => {
                    const j = N - 1 - j_idx;
                    if (i < j) {
                      return Array.from({ length: M }).map((_, c) => {
                         let classes = "border border-slate-400 w-6 h-6 sm:w-8 sm:h-8 text-center align-middle font-bold text-sm sm:text-base cursor-pointer select-none";
                         if (c === 0) classes += " border-l-2 border-l-slate-800";
                         if (c === M - 1) classes += " border-r-2 border-r-slate-800";
                         if (r === 0) classes += " border-t-2 border-t-slate-800";
                         if (r === M - 1) classes += " border-b-2 border-b-slate-800";
                         
                         const cellKey = `${i}-${j}-${r}-${c}`;
                         const val = logigrammeAnswers[cellKey];
                         
                         return (
                           <td 
                             key={`${j_idx}-${c}`} 
                             className={classes}
                             onClick={() => {
                               setLogigrammeAnswers(prev => {
                                 const next = { ...prev };
                                 if (val === 'O') next[cellKey] = 'N';
                                 else if (val === 'N') delete next[cellKey];
                                 else next[cellKey] = 'O';
                                 return next;
                               });
                             }}
                           >
                             {val === 'O' ? <span className="text-emerald-500">O</span> : val === 'N' ? <span className="text-rose-500">N</span> : null}
                           </td>
                         );
                      });
                    }
                    return null;
                  })}
                </tr>
              ))
            ))}
          </tbody>
        </table>
        
        {logigrammeClues.length > 0 && exportWithClues && (
          <div className="mt-8 max-w-2xl mx-auto text-slate-800">
            <h3 className="font-bold text-lg mb-3">Indices :</h3>
            <ul className="space-y-2 text-sm">
              {logigrammeClues.map((clue, idx) => clue.trim() ? (
                <li key={idx} className="pl-2 border-l-2 border-slate-300">{clue}</li>
              ) : null)}
            </ul>
          </div>
        )}
      </div>
    );
  };

  const interactiveGameTypes = [
    // Mots & Lettres
    { type: 'wordsearch', label: 'Mots Mêlés', icon: BookOpen, category: 'mots', tag: 'Grille de lettres' },
    { type: 'coded_phrase', label: 'Phrase Codée (Symboles)', icon: KeyRound, category: 'mots', tag: '1 symbole = 1 lettre' },
    { type: 'text_ajoure', label: 'Texte Ajouré & Pochoir', icon: Scissors, category: 'mots', tag: 'Grille cachée & pochoir' },
    { type: 'cryptogram', label: 'Cryptogramme', icon: HelpCircle, category: 'mots', tag: 'Chiffre secret' },
    { type: 'crossword', label: 'Mots Croisés', icon: Gamepad2, category: 'mots', tag: 'Définitions' },
    { type: 'hangman', label: 'Le Pendu', icon: HelpCircle, category: 'mots', tag: 'Lettre par lettre' },
    { type: 'scramble', label: 'Brouillage de mots', icon: Shuffle, category: 'mots', tag: 'Anagrammes' },

    // Logique & Chiffres
    { type: 'sudoku', label: 'Sudoku Kawaii', icon: Grid, category: 'logique', tag: '1 à 9' },
    { type: 'nonogram', label: 'Nonogramme', icon: Grid, category: 'logique', tag: 'Pixel art' },
    { type: 'takuzu', label: 'Takuzu / Binero', icon: Grid, category: 'logique', tag: '0 et 1' },
    { type: 'kakuro', label: 'Kakuro', icon: Calculator, category: 'logique', tag: 'Sommes croisées' },
    { type: 'magic_square', label: 'Carré Magique', icon: Calculator, category: 'logique', tag: 'Calcul mental' },
    { type: 'hitori', label: 'Hitori', icon: Grid, category: 'logique', tag: 'Élimination' },
    { type: 'futoshiki', label: 'Futoshiki', icon: Grid, category: 'logique', tag: 'Inégalités < >' },
    { type: 'hashi', label: 'Hashi (Ponts)', icon: Layers, category: 'logique', tag: 'Lier les îles' },
    { type: 'slitherlink', label: 'Slitherlink', icon: Grid, category: 'logique', tag: 'Boucle fermée' },
    { type: 'logigramme', label: 'Logigramme (Tableau)', icon: Table, category: 'logique', tag: 'Déductions logiques' },
    { type: 'fenetres', label: 'Les fenêtres de Valbrume', icon: Grid, category: 'logique', tag: '5 rues · 4 difficultés' },
    { type: 'logical_sequence', label: 'Suite Logique', icon: Shuffle, category: 'logique', tag: 'Continuer la suite' },

    // Observation & Image
    { type: 'hidden_objects', label: 'Cherche & Trouve', icon: Search, category: 'visuel', tag: 'Objets cachés' },
    { type: 'spot_difference', label: 'Différences', icon: Search, category: 'visuel', tag: 'Trouver 7 erreurs' },
    { type: 'shadow_match', label: 'Jeu des Ombres', icon: Sparkles, category: 'visuel', tag: 'Associer silhouette' },
    { type: 'slidingpuzzle', label: 'Puzzle Coulissant', icon: Grid, category: 'visuel', tag: 'Glisser les cases' },

    // Quiz & Réflexion
    { type: 'quiz', label: 'Quiz Interactif', icon: Brain, category: 'reflexion', tag: 'QCM 4 choix' },
    { type: 'true_false', label: 'Vrai ou Faux', icon: HelpCircle, category: 'reflexion', tag: 'Affirmations' },
    { type: 'who_am_i', label: 'Qui suis-je ?', icon: HelpCircle, category: 'reflexion', tag: 'Indices progressifs' },
    { type: 'flashcards', label: 'Cartes Éclair', icon: Layers, category: 'reflexion', tag: 'Recto / Verso' },
    { type: 'odd_one_out', label: 'Trouver l’Intrus', icon: HelpCircle, category: 'reflexion', tag: 'Élément différent' },
    { type: 'association', label: 'Association & Paires', icon: Layers, category: 'reflexion', tag: 'Relier les paires' },
    { type: 'memory', label: 'Jeu de Mémoire', icon: Sparkles, category: 'reflexion', tag: 'Cartes mémoires' },

    // Mystère & Mini-jeux
    { type: 'digital_lock', label: 'Cadenas Numérique', icon: Lock, category: 'aventure', tag: 'Molettes' },
    { type: 'secret_code', label: 'Code Secret', icon: Lock, category: 'aventure', tag: 'Mastermind' },
    { type: 'maze', label: 'Labyrinthe', icon: Compass, category: 'aventure', tag: 'Trouver la sortie' },
    { type: 'battleship', label: 'Bataille Navale', icon: Compass, category: 'aventure', tag: 'Touché Coulé' },
    { type: 'fortune_wheel', label: 'Roue de la Fortune', icon: Sparkles, category: 'aventure', tag: 'Tourner la roue' }
  ];

  const categoryFilterOptions = [
    { id: 'all', label: 'Tous les modèles', icon: Grid, count: interactiveGameTypes.length },
    { id: 'mots', label: 'Mots & Lettres', icon: BookOpen, count: interactiveGameTypes.filter(t => t.category === 'mots').length },
    { id: 'logique', label: 'Logique & Grilles', icon: Calculator, count: interactiveGameTypes.filter(t => t.category === 'logique').length },
    { id: 'visuel', label: 'Observation & Image', icon: Search, count: interactiveGameTypes.filter(t => t.category === 'visuel').length },
    { id: 'reflexion', label: 'Quiz & Réflexion', icon: Brain, count: interactiveGameTypes.filter(t => t.category === 'reflexion').length },
    { id: 'aventure', label: 'Mystère & Jeux', icon: Lock, count: interactiveGameTypes.filter(t => t.category === 'aventure').length },
  ];

  const filteredGameTypes = React.useMemo(() => {
    return interactiveGameTypes.filter(item => {
      const matchesCategory = templateCategoryFilter === 'all' || item.category === templateCategoryFilter;
      const query = templateSearchQuery.trim().toLowerCase();
      const matchesSearch = !query || 
        item.label.toLowerCase().includes(query) || 
        item.type.toLowerCase().includes(query) ||
        (item.tag && item.tag.toLowerCase().includes(query));
      return matchesCategory && matchesSearch;
    });
  }, [interactiveGameTypes, templateCategoryFilter, templateSearchQuery]);

  return (
    <div className="w-full mx-auto p-4 sm:p-6 md:p-8 lg:p-10 bg-white rounded-3xl shadow-sm border-2 border-sky-100 mb-12">
      <div className="flex justify-between items-center mb-6 pb-4 border-b border-sky-100">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 flex items-center gap-2">
            <Sparkles className={`w-6 h-6 ${isEditing ? 'text-purple-600' : 'text-sky-500'}`} />
            {isEditing ? `Modifier le jeu : "${initialGame?.title}"` : "Studio de Création : Nouveau Jeu"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 font-medium">
            {isEditing ? "Modifiez le contenu, les questions, mots ou réglages du jeu puis enregistrez les modifications." : "Générez un jeu interactif élégant pour votre communauté"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowJsonModal('import')}
            className="text-xs font-bold px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-2xl transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Importer JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setShowJsonModal('export')}
            className="text-xs font-bold px-3 py-2 bg-purple-50 hover:bg-purple-100 text-purple-800 rounded-2xl transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter JSON</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-bold px-4 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-2xl transition-colors cursor-pointer"
          >
            Annuler
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-sm font-bold">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {isEditing ? (
          <div className="bg-sky-50 border border-sky-200 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-black uppercase text-sky-800 tracking-wider">Modèle de jeu :</span>
              <span className="px-3 py-1 bg-white border border-sky-300 text-sky-950 font-black text-xs rounded-xl shadow-2xs inline-flex items-center gap-2">
                {(() => {
                  const curr = interactiveGameTypes.find(t => t.type === gameType);
                  if (curr) {
                    const Icon = curr.icon;
                    return (
                      <>
                        <Icon className="w-4 h-4 text-sky-600" />
                        <span>{curr.label}</span>
                      </>
                    );
                  }
                  return <span>{gameType}</span>;
                })()}
              </span>
            </div>
            <span className="text-[11px] font-bold text-sky-700 bg-sky-100/80 px-2.5 py-1 rounded-full border border-sky-200 hidden sm:inline">
              Édition directe du contenu spécifique
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            {/* STEP 1 HEADER & CONTROLS */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <label className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                  1. Choisissez un modèle de jeu
                </label>
                <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                  {filteredGameTypes.length} disponible{filteredGameTypes.length > 1 ? 's' : ''}
                </span>
              </div>
            </div>

            {/* CATEGORY FILTER TABS & SEARCH BAR */}
            <div className="p-3 sm:p-4 bg-[#F8FBFC] border-2 border-sky-100 rounded-2xl space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                {/* CATEGORY CHIPS */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {categoryFilterOptions.map(cat => {
                    const Icon = cat.icon;
                    const isSelected = templateCategoryFilter === cat.id;
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => setTemplateCategoryFilter(cat.id as any)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                          isSelected
                            ? 'bg-sky-500 text-white shadow-xs font-black scale-102'
                            : 'bg-white text-slate-700 hover:bg-sky-100/70 border border-sky-200/80'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'text-sky-600'}`} />
                        <span>{cat.label}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                          isSelected ? 'bg-white text-sky-600' : 'bg-sky-100 text-sky-800'
                        }`}>
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* SEARCH INPUT */}
                <div className="relative shrink-0 min-w-[220px]">
                  <Search className="w-4 h-4 text-sky-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={templateSearchQuery}
                    onChange={(e) => setTemplateSearchQuery(e.target.value)}
                    placeholder="Rechercher un modèle..."
                    className="w-full pl-9 pr-8 py-1.5 bg-white border border-sky-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-400 placeholder:text-slate-400"
                  />
                  {templateSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setTemplateSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* GRID OF FILTERED TEMPLATES */}
              {filteredGameTypes.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-8 gap-2.5 pt-1">
                  {filteredGameTypes.map(item => {
                    const Icon = item.icon;
                    const selected = gameType === item.type;
                    return (
                      <button
                        type="button"
                        key={item.type}
                        onClick={() => setGameType(item.type as GameType)}
                        className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer relative group ${
                          selected 
                            ? 'bg-sky-200/90 border-sky-500 text-sky-950 shadow-xs ring-2 ring-sky-300 scale-[1.02]' 
                            : 'bg-white border-sky-100 text-slate-700 hover:bg-sky-50/80 hover:border-sky-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon className={`w-5 h-5 ${selected ? 'text-sky-900' : 'text-sky-500 group-hover:scale-110 transition-transform'}`} />
                          {selected && (
                            <span className="w-4 h-4 rounded-full bg-sky-600 text-white flex items-center justify-center text-[10px] font-black shadow-2xs">
                              ✓
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="font-extrabold text-xs leading-tight block text-slate-900">
                            {item.label}
                          </span>
                          {item.tag && (
                            <span className="text-[10px] font-medium text-slate-400 line-clamp-1 mt-0.5">
                              {item.tag}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="py-8 text-center bg-white rounded-xl border border-sky-100 space-y-2">
                  <p className="text-xs font-bold text-slate-600">Aucun modèle de jeu ne correspond à votre recherche "{templateSearchQuery}".</p>
                  <button
                    type="button"
                    onClick={() => {
                      setTemplateCategoryFilter('all');
                      setTemplateSearchQuery('');
                    }}
                    className="text-xs font-black text-sky-600 hover:underline cursor-pointer"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Special Fortune Wheel Generator */}
        {gameType === 'fortune_wheel' && (
          <div className="pt-2">
            <FortuneWheelGenerator initialGame={initialGame} onSaveGame={onSaveGame} />
          </div>
        )}

        {/* Special Sliding Puzzle Image Uploader */}
        {gameType === 'slidingpuzzle' && (
          <div className="p-6 bg-[#F0F7FF] border-2 border-sky-200 rounded-3xl space-y-4">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-sky-600" />
              <h3 className="font-extrabold text-slate-800 text-base">Importer l'image du Puzzle Coulissant</h3>
            </div>
            <p className="text-xs text-slate-600 font-medium">
              Importez une belle illustration ou une photo. Elle sera décomposée en 9 cases (grille 3x3) pour vos abonnés.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="space-y-3">
                <label className="border-2 border-dashed border-sky-300 bg-white hover:bg-sky-50 p-6 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors shadow-xs">
                  <Upload className="w-8 h-8 text-sky-500 mb-2 animate-bounce" />
                  <span className="text-xs font-bold text-slate-800">Clique pour importer ton image</span>
                  <span className="text-[10px] text-slate-400 mt-1">PNG, JPG, WEBP (Max 5MB)</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ou entre ton URL d'image :</label>
                  <input
                    type="text"
                    value={slidingImageUrl}
                    onChange={e => setSlidingImageUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border-2 border-sky-200 rounded-2xl text-xs font-medium focus:ring-2 focus:ring-sky-400"
                    placeholder="https://..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Découpage (grille impaire) :</label>
                  <select
                    value={slidingGridSize}
                    onChange={e => setSlidingGridSize(parseInt(e.target.value, 10))}
                    className="w-full px-3.5 py-2.5 bg-white border-2 border-sky-200 rounded-2xl text-xs font-medium focus:ring-2 focus:ring-sky-400 cursor-pointer"
                  >
                    <option value={3}>3x3 (9 cases, Facile)</option>
                    <option value={5}>5x5 (25 cases, Moyen)</option>
                    <option value={7}>7x7 (49 cases, Difficile)</option>
                    <option value={9}>9x9 (81 cases, Extrême)</option>
                  </select>
                </div>

                <div>
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showGuide}
                      onChange={e => setShowGuide(e.target.checked)}
                      className="w-4 h-4 text-sky-600 rounded border-sky-300 focus:ring-sky-500"
                    />
                    Afficher l'image en fond pour guider
                  </label>
                </div>
              </div>

              {/* Real-time Decomposition Preview */}
              <div className="bg-slate-900 p-4 rounded-2xl shadow-inner border-2 border-sky-300">
                <div className="text-[11px] font-extrabold text-sky-300 uppercase tracking-wider mb-2 text-center">
                  Aperçu en temps réel ({slidingGridSize}x{slidingGridSize})
                </div>
                <div 
                  className="grid gap-1 max-w-[200px] mx-auto aspect-square"
                  style={{
                    gridTemplateColumns: `repeat(${slidingGridSize}, 1fr)`,
                    gridTemplateRows: `repeat(${slidingGridSize}, 1fr)`
                  }}
                >
                  {Array.from({ length: slidingGridSize * slidingGridSize }).map((_, idx) => {
                    if (idx === slidingGridSize * slidingGridSize - 1) {
                      return <div key={idx} className="bg-slate-800 rounded-sm flex items-center justify-center text-[8px] text-sky-400 font-bold">Vide</div>;
                    }
                    const origRow = Math.floor(idx / slidingGridSize);
                    const origCol = idx % slidingGridSize;
                    return (
                      <div
                        key={idx}
                        className="relative rounded-[2px] overflow-hidden border border-white/30"
                        style={{
                          backgroundImage: `url(${slidingImageUrl})`,
                          backgroundSize: `${slidingGridSize * 100}% ${slidingGridSize * 100}%`,
                          backgroundPosition: `${(origCol / (slidingGridSize - 1)) * 100}% ${(origRow / (slidingGridSize - 1)) * 100}%`,
                          aspectRatio: '1/1'
                        }}
                      >
                        <span className="absolute top-0 right-0 bg-black/70 text-white text-[7px] font-bold px-0.5 rounded-bl">
                          {idx + 1}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {gameType !== 'slidingpuzzle' && gameType !== 'fortune_wheel' && (
          <div className="p-3 sm:p-5 md:p-6 bg-[#F8FBFC] border-2 border-sky-100 rounded-3xl">
            <div className="space-y-4">
              <div className="p-3 sm:p-5 md:p-6 bg-white border border-sky-100 rounded-2xl shadow-sm">
                <h3 className="font-extrabold text-slate-700 mb-4 border-b border-slate-100 pb-3 flex items-center gap-2 text-sm sm:text-base">
                  <BookOpen className="w-4 h-4 text-sky-500" /> {gameType === 'wordsearch' ? 'Atelier Mots Mêlés • Éditeur & Aperçu' : 'Éditeur Manuel'}
                </h3>
                  
                  {gameType === 'quiz' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-slate-700">Questions du Quiz</label>
                        <button
                          type="button"
                          onClick={() => setQuizQuestions([...quizQuestions, { question: "", options: ["", "", "", ""], correctIndex: 0, explanation: "" }])}
                          className="text-xs font-bold px-3 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3 h-3" /> Ajouter une question
                        </button>
                      </div>
                      <div className="space-y-4">
                        {quizQuestions.map((q, idx) => (
                          <div key={idx} className="flex gap-3 items-start bg-slate-50 p-4 border border-slate-200 rounded-xl relative">
                            <div className="flex-1 space-y-3">
                              <input
                                type="text"
                                value={q.question}
                                onChange={e => {
                                  const newItems = [...quizQuestions];
                                  newItems[idx].question = e.target.value;
                                  setQuizQuestions(newItems);
                                }}
                                placeholder={`Question ${idx + 1}`}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold focus:ring-2 focus:ring-sky-400"
                              />
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {q.options.map((opt, optIdx) => (
                                  <div key={optIdx} className="flex items-center gap-2">
                                    <input
                                      type="radio"
                                      name={`quiz-${idx}-correct`}
                                      checked={q.correctIndex === optIdx}
                                      onChange={() => {
                                        const newItems = [...quizQuestions];
                                        newItems[idx].correctIndex = optIdx;
                                        setQuizQuestions(newItems);
                                      }}
                                      className="w-4 h-4 text-sky-500 cursor-pointer"
                                    />
                                    <input
                                      type="text"
                                      value={opt}
                                      onChange={e => {
                                        const newItems = [...quizQuestions];
                                        newItems[idx].options[optIdx] = e.target.value;
                                        setQuizQuestions(newItems);
                                      }}
                                      placeholder={`Option ${optIdx + 1}`}
                                      className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-400"
                                    />
                                  </div>
                                ))}
                              </div>
                              <input
                                type="text"
                                value={q.explanation}
                                onChange={e => {
                                  const newItems = [...quizQuestions];
                                  newItems[idx].explanation = e.target.value;
                                  setQuizQuestions(newItems);
                                }}
                                placeholder="Explication (optionnelle)"
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm italic focus:ring-2 focus:ring-sky-400"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newItems = quizQuestions.filter((_, i) => i !== idx);
                                setQuizQuestions(newItems.length ? newItems : [{ question: "", options: ["", "", "", ""], correctIndex: 0, explanation: "" }]);
                              }}
                              className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors cursor-pointer absolute top-2 right-2"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {gameType === 'wordsearch' && (
                    <WordSearchEditor
                      words={wordSearchWords}
                      onChangeWords={setWordSearchWords}
                      wordMedia={wordSearchWordMedia}
                      onChangeWordMedia={setWordSearchWordMedia}
                      clueMode={wordSearchClueMode}
                      onChangeClueMode={setWordSearchClueMode}
                      hiddenWord={wordSearchHiddenWord}
                      onChangeHiddenWord={setWordSearchHiddenWord}
                      hiddenWordClue={wordSearchHiddenWordClue}
                      onChangeHiddenWordClue={setWordSearchHiddenWordClue}
                      minGridSize={wordSearchMinGridSize}
                      onChangeMinGridSize={setWordSearchMinGridSize}
                      allowedDirections={wordSearchAllowedDirections}
                      onChangeAllowedDirections={setWordSearchAllowedDirections}
                      shape={wordSearchShape}
                      onChangeShape={setWordSearchShape}
                      definitionsPosition={wordSearchDefsPos}
                      onChangeDefinitionsPosition={setWordSearchDefsPos}
                      showFirstLetterClue={wordSearchShowFirstLetter}
                      onChangeShowFirstLetterClue={setWordSearchShowFirstLetter}
                      letterCase={wordSearchLetterCase}
                      onChangeLetterCase={setWordSearchLetterCase}
                      removeAccents={wordSearchRemoveAccents}
                      onChangeRemoveAccents={setWordSearchRemoveAccents}
                      highlightTheme={wordSearchHighlightTheme}
                      onChangeHighlightTheme={setWordSearchHighlightTheme}
                      regenerateOnEachVisit={wordSearchRegenOnVisit}
                      onChangeRegenerateOnEachVisit={setWordSearchRegenOnVisit}
                      emptyCellsMode={wordSearchEmptyCellsMode}
                      onChangeEmptyCellsMode={setWordSearchEmptyCellsMode}
                      emptyCellColor={wordSearchEmptyCellColor}
                      onChangeEmptyCellColor={setWordSearchEmptyCellColor}
                      onGridGenerated={setWordSearchSavedGrid}
                      gameTitle={title}
                    />
                  )}

                  {gameType === 'fortune_wheel' && (
                    <FortuneWheelGenerator
                      initialGame={initialGame}
                      onSaveGame={onSaveGame}
                    />
                  )}

                  {(gameType === 'hangman' || gameType === 'scramble') && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-slate-700">Mots et Indices</label>
                        <button
                          type="button"
                          onClick={() => {
                            if (gameType === 'hangman') setHangmanItems([...hangmanItems, { word: '', hint: '' }]);
                            else setScrambleItems([...scrambleItems, { word: '', hint: '' }]);
                          }}
                          className="text-xs font-bold px-3 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3 h-3" /> Ajouter un mot
                        </button>
                      </div>
                      <div className="space-y-3">
                        {(gameType === 'hangman' ? hangmanItems : scrambleItems).map((item, idx) => (
                          <div key={idx} className="flex gap-3 items-start bg-slate-50 p-3 border border-slate-200 rounded-xl">
                            <div className="flex-1 space-y-3">
                              <input
                                type="text"
                                value={item.word}
                                onChange={e => {
                                  if (gameType === 'hangman') {
                                    const newItems = [...hangmanItems];
                                    newItems[idx].word = e.target.value.toUpperCase();
                                    setHangmanItems(newItems);
                                  } else {
                                    const newItems = [...scrambleItems];
                                    newItems[idx].word = e.target.value.toUpperCase();
                                    setScrambleItems(newItems);
                                  }
                                }}
                                placeholder="MOT"
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold uppercase focus:ring-2 focus:ring-sky-400"
                              />
                              <input
                                type="text"
                                value={item.hint}
                                onChange={e => {
                                  if (gameType === 'hangman') {
                                    const newItems = [...hangmanItems];
                                    newItems[idx].hint = e.target.value;
                                    setHangmanItems(newItems);
                                  } else {
                                    const newItems = [...scrambleItems];
                                    newItems[idx].hint = e.target.value;
                                    setScrambleItems(newItems);
                                  }
                                }}
                                placeholder="Indice / Définition"
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-400"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (gameType === 'hangman') {
                                  const newItems = hangmanItems.filter((_, i) => i !== idx);
                                  setHangmanItems(newItems.length ? newItems : [{ word: '', hint: '' }]);
                                } else {
                                  const newItems = scrambleItems.filter((_, i) => i !== idx);
                                  setScrambleItems(newItems.length ? newItems : [{ word: '', hint: '' }]);
                                }
                              }}
                              className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {gameType === 'memory' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-slate-700">Paires à associer</label>
                        <button
                          type="button"
                          onClick={() => setMemoryItems([...memoryItems, { term: '', match: '' }])}
                          className="text-xs font-bold px-3 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3 h-3" /> Ajouter une paire
                        </button>
                      </div>
                      <div className="space-y-3">
                        {memoryItems.map((item, idx) => (
                          <div key={idx} className="flex gap-2 items-center">
                            <input
                              type="text"
                              value={item.term}
                              onChange={e => {
                                const newItems = [...memoryItems];
                                newItems[idx].term = e.target.value;
                                setMemoryItems(newItems);
                              }}
                              placeholder="Élément 1"
                              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-sky-400"
                            />
                            <input
                              type="text"
                              value={item.match}
                              onChange={e => {
                                const newItems = [...memoryItems];
                                newItems[idx].match = e.target.value;
                                setMemoryItems(newItems);
                              }}
                              placeholder="Élément 2 (associé)"
                              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-sky-400"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const newItems = memoryItems.filter((_, i) => i !== idx);
                                setMemoryItems(newItems.length ? newItems : [{ term: '', match: '' }]);
                              }}
                              className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {gameType === 'flashcards' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-slate-700">Cartes de révision</label>
                        <button
                          type="button"
                          onClick={() => setFlashcardItems([...flashcardItems, { front: '', back: '' }])}
                          className="text-xs font-bold px-3 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3 h-3" /> Ajouter une carte
                        </button>
                      </div>
                      <div className="space-y-3">
                        {flashcardItems.map((item, idx) => (
                          <div key={idx} className="flex gap-3 items-start bg-slate-50 p-3 border border-slate-200 rounded-xl relative">
                            <div className="flex-1 space-y-3">
                              <textarea
                                value={item.front}
                                onChange={e => {
                                  const newItems = [...flashcardItems];
                                  newItems[idx].front = e.target.value;
                                  setFlashcardItems(newItems);
                                }}
                                placeholder="Recto (Question)"
                                rows={2}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-400 resize-none font-medium"
                              />
                              <textarea
                                value={item.back}
                                onChange={e => {
                                  const newItems = [...flashcardItems];
                                  newItems[idx].back = e.target.value;
                                  setFlashcardItems(newItems);
                                }}
                                placeholder="Verso (Réponse)"
                                rows={2}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-400 resize-none font-medium"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newItems = flashcardItems.filter((_, i) => i !== idx);
                                setFlashcardItems(newItems.length ? newItems : [{ front: '', back: '' }]);
                              }}
                              className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {gameType === 'crossword' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-slate-700">Mots et définitions</label>
                        <button
                          type="button"
                          onClick={() => setCrosswordItems([...crosswordItems, { word: '', clue: '' }])}
                          className="text-xs font-bold px-3 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3 h-3" /> Ajouter un mot
                        </button>
                      </div>
                      <div className="space-y-3">
                        {crosswordItems.map((item, idx) => (
                          <div key={idx} className="flex gap-3 items-start bg-slate-50 p-3 border border-slate-200 rounded-xl">
                            <div className="flex-1 space-y-3">
                              <input
                                type="text"
                                value={item.word}
                                onChange={e => {
                                  const newItems = [...crosswordItems];
                                  newItems[idx].word = e.target.value.toUpperCase();
                                  setCrosswordItems(newItems);
                                }}
                                placeholder="MOT (ex: REACT)"
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold uppercase focus:ring-2 focus:ring-sky-400"
                              />
                              <input
                                type="text"
                                value={item.clue}
                                onChange={e => {
                                  const newItems = [...crosswordItems];
                                  newItems[idx].clue = e.target.value;
                                  setCrosswordItems(newItems);
                                }}
                                placeholder="Définition / Indice"
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-sky-400"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newItems = crosswordItems.filter((_, i) => i !== idx);
                                setCrosswordItems(newItems.length ? newItems : [{ word: '', clue: '' }]);
                              }}
                              className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {gameType === 'nonogram' && (
                    <NonogramGenerator
                      initialGame={initialGame}
                      nonogramData={nonogramData}
                      setNonogramData={setNonogramData}
                    />
                  )}
                  {gameType === 'logigramme' && (
                    <LogigrammeGenerator
                      initialGame={initialGame}
                      data={customGameData}
                      setData={setCustomGameData}
                      title={title}
                      onTitleChange={setTitle}
                      description={description}
                      onDescriptionChange={setDescription}
                      logigrammeCategories={logigrammeCategories}
                      setLogigrammeCategories={setLogigrammeCategories}
                      logigrammeClues={logigrammeClues}
                      setLogigrammeClues={setLogigrammeClues}
                      renderLogigrammeGrid={renderLogigrammeGrid}
                    />
                  )}
                  {gameType === 'sudoku' && (
                    <SudokuEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'coded_phrase' && (
                    <CodedPhraseEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'text_ajoure' && (
                    <TextAjoureEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'cryptogram' && (
                    <CryptogramEditor
                      data={customGameData || cryptogramData}
                      setData={(d) => {
                        setCustomGameData(d);
                        setCryptogramData(d);
                      }}
                    />
                  )}
                  {gameType === 'true_false' && (
                    <TrueFalseEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'who_am_i' && (
                    <WhoAmIEditor
                      data={customGameData}
                      setData={setCustomGameData}
                      title={title}
                      onTitleChange={setTitle}
                      description={description}
                      onDescriptionChange={setDescription}
                    />
                  )}
                  {gameType === 'association' && (
                    <AssociationEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'logical_sequence' && (
                    <LogicalSequenceEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'odd_one_out' && (
                    <OddOneOutEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'battleship' && (
                    <BattleshipEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'magic_square' && (
                    <MagicSquareEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'hitori' && (
                    <HitoriEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'futoshiki' && (
                    <FutoshikiEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'hashi' && (
                    <HashiEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'slitherlink' && (
                    <SlitherlinkEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'shadow_match' && (
                    <ShadowMatchEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'spot_difference' && (
                    <SpotDifferenceEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'takuzu' && (
                    <TakuzuEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'kakuro' && (
                    <KakuroEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'secret_code' && (
                    <SecretCodeEditor data={customGameData} setData={setCustomGameData} />
                  )}
                  {gameType === 'digital_lock' && (
                    <DigitalLockEditor
                      data={customGameData}
                      setData={setCustomGameData}
                      title={title}
                      description={description}
                    />
                  )}
                  {gameType === 'maze' && (
                    <MazeEditor data={customGameData} setData={setCustomGameData} title={title} />
                  )}
                  {gameType === 'fenetres' && (() => {
                    const streets = [
                      'Rue des Orangers',
                      'Rue des Platanes',
                      'Avenue des Tilleuls',
                      'Avenue de la Gare',
                      'Rue des Marguerites',
                    ];
                    const rawIdx = Number((customGameData || initialGame?.data)?.streetIndex);
                    const currentIdx = Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx <= 4 ? rawIdx : 0;
                    return (
                      <div className="bg-[#FAF6EE] border border-[#C99A3B]/40 rounded-2xl p-4 sm:p-5 space-y-3">
                        <div className="space-y-1">
                          <label htmlFor="fenetres-street-select" className="block text-sm font-bold text-[#1D3B31]">
                            Rue de Valbrume à jouer
                          </label>
                          <p className="text-xs text-[#5C534A]">
                            Les quatre niveaux de difficulté (Facile, Intermédiaire, Difficile, Expert) sont inclus et accessibles dès le départ pour la rue choisie.
                          </p>
                        </div>
                        <select
                          id="fenetres-street-select"
                          value={currentIdx}
                          onChange={(e) => {
                            const nextIdx = Number(e.target.value);
                            setCustomGameData({
                              ...(customGameData || {}),
                              streetIndex: Number.isInteger(nextIdx) && nextIdx >= 0 && nextIdx <= 4 ? nextIdx : 0,
                            });
                          }}
                          className="w-full max-w-md px-3.5 py-2.5 bg-white border border-[#C99A3B]/50 rounded-xl text-sm font-semibold text-[#1E1B18] focus:outline-none focus:border-[#21463A]"
                        >
                          {streets.map((streetName, idx) => (
                            <option key={streetName} value={idx}>
                              {idx + 1}. {streetName} (streetIndex: {idx})
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })()}

                </div>
              </div>
            </div>
        )}

        {/* General Details & Submit (for non-wheel games) */}
        {gameType !== 'fortune_wheel' && (
          <>
            {/* LIGNE 1 : TITRE & CODE DU JEU */}
            <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-1">
                  Titre du jeu
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Ex: Le Défi de la Gazette #1"
                  className="w-full px-4 py-3 bg-white border-2 border-sky-200 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-sky-400 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-1 flex items-center justify-between">
                  <span>Code du jeu (Partage)</span>
                  <span className="text-[10px] text-sky-600 font-bold lowercase">#g=code</span>
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={shortCode}
                    onChange={e => setShortCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                    placeholder="Ex: 123456 ou DEFI1"
                    className="w-full px-4 py-3 bg-white border-2 border-sky-200 rounded-2xl text-sm font-mono font-bold focus:ring-2 focus:ring-sky-400 text-slate-800 tracking-wider pr-20"
                  />
                  <button
                    type="button"
                    onClick={() => setShortCode(Math.floor(100000 + Math.random() * 900000).toString())}
                    className="absolute right-2 text-[10px] font-black uppercase px-2.5 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded-xl transition-colors cursor-pointer"
                    title="Générer un code aléatoire"
                  >
                    Nouveau
                  </button>
                </div>
              </div>
            </div>

            {/* LIGNE 2 : DESCRIPTION MULTI-LIGNES EN PLEINE LARGEUR */}
            <div>
              <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-1">
                Description pour vos abonnés
              </label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={3}
                placeholder="Consignes, astuces, règles et détails pour les abonnés..."
                className="w-full px-4 py-3 bg-white border-2 border-sky-200 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-sky-400 text-slate-800 leading-relaxed"
              />
            </div>

            {/* LIGNE 3 : TYPE D'ACCÈS & PARAMÈTRES EN PLEINE LARGEUR (W-FULL) */}
            <div className="p-4 bg-[#F8FAFC] border-2 border-slate-200 rounded-2xl space-y-4 w-full">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Type d'accès : Gratuit vs Abonnés */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-black uppercase text-slate-800 tracking-wider">
                    Type d'accès :
                  </span>
                  <div className="inline-flex rounded-xl p-1 bg-stone-200/70 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAccessType('public')}
                      className={`px-4 py-2 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                        accessType === 'public'
                          ? 'bg-emerald-100 text-emerald-950 border border-emerald-300 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>🌸 Gratuit & Public</span>
                      <span className="text-[10px] text-slate-500 font-normal hidden sm:inline">(Sans compte)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAccessType('subscribers')}
                      className={`px-4 py-2 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                        accessType === 'subscribers'
                          ? 'bg-amber-100 text-amber-950 border border-amber-300 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>💌 Réservé Mail Club Sticky</span>
                      <span className="text-[10px] text-slate-500 font-normal hidden sm:inline">(Membre requis)</span>
                    </button>
                  </div>
                </div>

                {/* Filtre Mail Club Sticky (Option à part) */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsClubGame(!isClubGame)}
                    className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer border ${
                      isClubGame
                        ? 'bg-rose-100 text-rose-950 border-rose-300 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-rose-50'
                    }`}
                  >
                    <span>💌 Sélection Mail Club Sticky :</span>
                    <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-black ${
                      isClubGame ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {isClubGame ? 'Activé (Inclus dans le Mail Club)' : 'Inactif'}
                    </span>
                  </button>
                </div>
              </div>

              {/* DATE DE PUBLICATION PLANIFIEE */}
              <div className="pt-2 border-t border-slate-200/60">
                <label className="block text-xs font-black text-slate-700 mb-1.5 uppercase tracking-wider">
                  📅 Date de publication planifiée (Optionnel)
                </label>
                <input
                  type="date"
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#FF758F] font-mono"
                />
                <p className="text-[10px] text-slate-500 font-medium mt-1">
                  Laisse vide pour publier immédiatement. Si une date future est définie, le jeu restera masqué pour le public et les membres connectés jusqu'à ce jour. Seuls les admins pourront le voir et le tester.
                </p>
              </div>

              {/* MODE BROUILLON */}
              <div className="pt-1">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs font-bold text-slate-700 select-none bg-stone-50 p-3 rounded-xl border border-stone-200 hover:bg-stone-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={isDraft}
                    onChange={(e) => setIsDraft(e.target.checked)}
                    className="w-4 h-4 text-[#FF758F] rounded border-stone-300 focus:ring-[#FF758F] mt-0.5"
                  />
                  <div className="flex flex-col">
                    <span className="font-black text-slate-800">📝 Enregistrer en tant que brouillon</span>
                    <span className="text-[10px] text-slate-500 font-medium mt-0.5 leading-relaxed">
                      Si coché, le jeu sera en mode brouillon. Il n'apparaîtra nulle part pour les membres, les abonnés ou les visiteurs. Seuls les administrateurs pourront le voir, le tester et le modifier depuis la console.
                    </span>
                  </div>
                </label>
              </div>

              {accessType === 'public' && (
                <div className="pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 select-none bg-white p-2.5 rounded-xl border border-slate-200">
                    <input
                      type="checkbox"
                      checked={featuredInHome}
                      onChange={(e) => setFeaturedInHome(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-400"
                    />
                    <span>🌟 Mettre en avant ce jeu à la une sur l'accueil public</span>
                  </label>
                </div>
              )}

              {/* AUTORISER LE TÉLÉCHARGEMENT PNG */}
              <div className="pt-2 border-t border-stone-200/60">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs font-bold text-slate-700 select-none bg-stone-50 p-3 rounded-xl border border-stone-200 hover:bg-stone-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={allowPngDownload}
                    onChange={(e) => setAllowPngDownload(e.target.checked)}
                    className="w-4 h-4 text-[#FF758F] rounded border-stone-300 focus:ring-[#FF758F] mt-0.5"
                  />
                  <div className="flex flex-col">
                    <span className="font-black text-slate-800">🖼️ Autoriser les membres à télécharger le jeu en image PNG</span>
                    <span className="text-[10px] text-slate-500 font-medium mt-0.5 leading-relaxed">
                      Si coché, les membres pourront télécharger la fiche du jeu (la planche + les mots à chercher) en image PNG haute définition.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* ÉCRAN DE VICTOIRE PERSONNALISÉ, VISIBILITÉ & SUITE DE L'AVENTURE (TOUS MODÈLES) */}
            <GameVictoryAndSequelConfigPanel
              currentGameId={initialGame?.id}
              allGames={allGames}
              visibility={visibility}
              onVisibilityChange={setVisibility}
              victory={victoryConfig}
              onVictoryChange={setVictoryConfig}
              sequel={sequelConfig}
              onSequelChange={setSequelConfig}
            />

            <div className="pt-4 border-t border-sky-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 bg-[#FFF0F3] border border-[#FECDD3] px-3.5 py-2 rounded-2xl">
                <label htmlFor="notifySubscribers" className="flex items-center gap-2 cursor-pointer text-xs font-black text-[#E11D48] select-none">
                  <input
                    type="checkbox"
                    id="notifySubscribers"
                    checked={notifySubscribers}
                    onChange={(e) => setNotifySubscribers(e.target.checked)}
                    className="w-4 h-4 text-[#E11D48] rounded border-rose-300 focus:ring-[#FF758F] cursor-pointer"
                  />
                  <Mail className="w-4 h-4 text-[#E11D48]" />
                  <span>Notifier les abonnés ({getRegisteredSubscriberEmails().length} inscrit{getRegisteredSubscriberEmails().length > 1 ? 's' : ''})</span>
                </label>
                
                <button
                  type="button"
                  onClick={() => setShowNotifyModal(true)}
                  className="ml-1 px-2.5 py-1 bg-[#E11D48] hover:bg-[#BE123C] text-white font-extrabold text-[11px] rounded-xl shadow-2xs transition-all cursor-pointer flex items-center gap-1 active:scale-95"
                >
                  <Send className="w-3 h-3" />
                  <span>Aperçu e-mail</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-6 py-3 bg-sky-50 text-sky-900 font-bold rounded-2xl text-sm hover:bg-sky-100 transition-colors cursor-pointer"
                >
                  Annuler
                </button>

                {gameType === 'logigramme' && (
                  <div className="flex items-center gap-1.5 bg-purple-50 p-1 rounded-2xl border border-purple-200">
                    <div className="flex bg-white px-1 py-0.5 rounded-lg border border-purple-200 text-xs font-black">
                      <button
                        type="button"
                        onClick={() => setExportFormat('a4')}
                        className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                          exportFormat === 'a4' ? 'bg-purple-600 text-white font-black' : 'text-purple-700'
                        }`}
                        title="Format A4 (210×297 mm)"
                      >
                        A4
                      </button>
                      <button
                        type="button"
                        onClick={() => setExportFormat('a5')}
                        className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                          exportFormat === 'a5' ? 'bg-purple-600 text-white font-black' : 'text-purple-700'
                        }`}
                        title="Format A5 (Carnet 148×210 mm)"
                      >
                        A5
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportPNG(exportFormat)}
                      className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-extrabold rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-xs"
                      title={`Télécharger une version image PNG (${exportFormat.toUpperCase()}) pour impression`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Exporter PNG ({exportFormat.toUpperCase()})</span>
                    </button>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!title.trim()) {
                        setError("Veuillez donner un titre à votre jeu pour l'aperçu.");
                        return;
                      }
                      const gameData = getCurrentGameData();
                      if (onPreviewGame) {
                        onPreviewGame({
                          id: initialGame?.id || 'preview',
                          title: title + " (Aperçu)",
                          description,
                          gameType,
                          creatorName: "Aperçu",
                          themeColor: "sky",
                          createdAt: Date.now(),
                          visibility,
                          victory: cleanVictoryConfig(victoryConfig),
                          sequel: cleanSequelConfig(sequelConfig),
                          data: gameData,
                        });
                      }
                    }}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl text-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <span>Tester l'aperçu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveWithDraftStatus(true)}
                    className="px-4 py-2.5 font-bold rounded-2xl text-xs border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-2xs"
                    title="Sauvegarder ce jeu en mode brouillon (masqué aux joueurs)"
                  >
                    <FileText className="w-3.5 h-3.5 text-amber-700" />
                    <span>Brouillon</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveWithDraftStatus(false)}
                    className="px-6 py-2.5 font-black rounded-2xl text-xs sm:text-sm shadow-sm transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 bg-[#FF758F] hover:bg-[#FF5277] text-white"
                    title="Publier ce jeu pour qu'il soit immédiatement accessible"
                  >
                    <CheckCircle2 className="w-4 h-4 text-white" />
                    <span>Publier</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </form>

      {/* MODAL NOTIFICATION EMAIL AUX ABONNÉS (UNIQUEMENT LORS DE LA MODIFICATION D'UN JEU) */}
      {showNotifyModal && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in cursor-pointer"
          onClick={() => setShowNotifyModal(false)}
        >
          <div 
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-rose-200 text-left space-y-5 relative cursor-default"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowNotifyModal(false)}
              className="absolute top-4 right-4 w-8 h-8 bg-stone-100 hover:bg-stone-200 text-slate-600 rounded-full font-bold flex items-center justify-center cursor-pointer transition-colors text-xs"
            >
              ✕
            </button>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-[#FFE4E6] text-[#E11D48] rounded-2xl flex items-center justify-center text-xl font-bold shrink-0">
                <Mail className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-black text-slate-800 text-lg">Notifier vos abonnés par e-mail</h3>
                <p className="text-xs text-slate-500 font-semibold">
                  {getRegisteredSubscriberEmails().length} abonné(s) inscrit(s) ayant un compte
                </p>
              </div>
            </div>

             <div className="space-y-3 bg-[#FAF8F5] p-4 rounded-2xl border border-stone-200 text-xs">
              <div>
                <span className="font-black text-slate-700 uppercase tracking-wider block mb-1">Sujet de l'e-mail :</span>
                <input
                  type="text"
                  value={editedSubject}
                  onChange={(e) => setEditedSubject(e.target.value)}
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-slate-800 font-bold focus:ring-[#FF758F] focus:border-[#FF758F]"
                />
              </div>

              <div>
                <span className="font-black text-slate-700 uppercase tracking-wider block mb-1">Message de l'e-mail : <span className="text-[10px] text-purple-600 font-extrabold font-sans normal-case">(vous pouvez modifier ce texte)</span></span>
                <textarea
                  rows={6}
                  value={editedMessage}
                  onChange={(e) => setEditedMessage(e.target.value)}
                  className="w-full bg-white border border-stone-300 rounded-xl p-3 text-slate-700 font-medium font-sans leading-relaxed resize-y focus:ring-[#FF758F] focus:border-[#FF758F]"
                />
              </div>

              {getRegisteredSubscriberEmails().length > 0 ? (
                <div>
                  <span className="font-black text-slate-700 uppercase tracking-wider block mb-1">Abonnés destinataires ({getRegisteredSubscriberEmails().length}) :</span>
                  <div className="bg-white border border-stone-200 rounded-xl p-2.5 max-h-24 overflow-y-auto text-[11px] font-mono text-slate-600 break-all">
                    {getRegisteredSubscriberEmails().join(', ')}
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-medium">
                  💡 Aucun abonné n'a encore créé de compte pour le moment. Vos abonnés apparaîtront ici automatiquement dès qu'ils créeront leur compte dans un jeu !
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1">
              {notificationSuccess && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold text-left">
                  🎉 {notificationSuccess}
                </div>
              )}
              {notificationError && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold text-left space-y-1">
                  <div className="font-bold">❌ Échec de l'envoi direct :</div>
                  <div className="opacity-90">{notificationError}</div>
                  <div className="text-[10px] text-rose-600 font-medium pt-1">
                    💡 Si vos codes SMTP ne sont pas encore prêts, vous pouvez toujours utiliser le bouton de secours "Ouvrir dans ma messagerie" ou "Copier les e-mails" ci-dessous.
                  </div>
                </div>
              )}

              {getRegisteredSubscriberEmails().length > 0 && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleSendSMTPNotification}
                    disabled={isSendingNotification}
                    className="w-full py-3 bg-[#E11D48] hover:bg-[#BE123C] disabled:bg-rose-300 text-white font-extrabold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer text-center"
                  >
                    {isSendingNotification ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Envoi de la notification par e-mail en cours...
                      </span>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>🚀 Envoyer directement depuis l'application</span>
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <a
                      href={`mailto:?bcc=${encodeURIComponent(getRegisteredSubscriberEmails().join(','))}&subject=${encodeURIComponent(editedSubject)}&body=${encodeURIComponent(editedMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-[#E11D48] border border-rose-200 font-extrabold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center"
                    >
                      <Mail className="w-4 h-4" />
                      <span>Ouvrir dans ma messagerie (Secours)</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(getRegisteredSubscriberEmails().join(', '));
                        setCopySuccess(true);
                        setTimeout(() => setCopySuccess(false), 2500);
                      }}
                      className="w-full py-2.5 bg-stone-50 hover:bg-stone-100 text-slate-700 border border-stone-200 font-extrabold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      {copySuccess ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      <span>{copySuccess ? 'E-mails copiés !' : 'Copier la liste (BCC)'}</span>
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowNotifyModal(false)}
                className="w-full py-2.5 bg-stone-200 hover:bg-stone-300 text-slate-800 font-black rounded-xl text-xs transition-colors cursor-pointer mt-1"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {showJsonModal && (
        <GameJsonImportExportModal
          mode={showJsonModal}
          currentGame={getCurrentGameExportObject()}
          onImport={handleImportGameJson}
          onClose={() => setShowJsonModal(null)}
        />
      )}
    </div>
  );
};
