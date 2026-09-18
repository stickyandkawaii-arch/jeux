import React, { useState, useRef } from 'react';
import { GameItem, GameType } from '../types';
import { Sparkles, Wand2, Plus, Trash2, CheckCircle2, ArrowRight, BookOpen, Brain, HelpCircle, Gamepad2, Grid, Layers, Calculator, Shuffle, FileText, Keyboard, Type, Upload, Image as ImageIcon, Table, Mail, Send, Copy, Check } from 'lucide-react';
import { toPng } from 'html-to-image';
import { WordSearchEditor } from './WordSearchEditor';
import { FortuneWheelGenerator } from './FortuneWheelGenerator';
import { WordSearchDirection, WordSearchShape, ALL_DIRECTIONS } from '../utils/wordSearchGenerator';

interface GameCreatorProps {
  initialGame?: GameItem | null;
  onSaveGame: (newGame: GameItem) => void;
  onPreviewGame?: (previewGame: GameItem) => void;
  onCancel: () => void;
  allSubscribers?: { email: string; lastActive?: number; unlockedGameIds?: string[] }[];
}

export const GameCreator: React.FC<GameCreatorProps> = ({
  initialGame,
  onSaveGame,
  onPreviewGame,
  onCancel,
  allSubscribers = []
}) => {
  const isEditing = Boolean(initialGame);
  const [gameType, setGameType] = useState<GameType>(initialGame?.gameType || 'quiz');
  const [title, setTitle] = useState(initialGame?.title || '');
  const [description, setDescription] = useState(initialGame?.description || '');
  const [shortCode, setShortCode] = useState(() => {
    if (initialGame?.shortCode) return initialGame.shortCode;
    if (initialGame?.id) return initialGame.id.replace('game-', '').slice(0, 8);
    return Math.floor(100000 + Math.random() * 900000).toString();
  });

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
      setEditedSubject(`[Club des Mousquetaires] ${isEditing ? 'Un jeu a été mis à jour' : 'Nouveau jeu disponible'} : ${title || 'Nouveau jeu'}`);
      setEditedMessage(`Bonjour à tous les Mousquetaires !\n\nLe jeu "${title || 'Nouveau jeu'}" est désormais ${isEditing ? 'mis à jour et disponible' : 'disponible'} dans la salle de jeux du Club des Mousquetaires !\n\nDescription : ${description || 'Rejoignez-nous pour y jouer dès maintenant !'}\n\n👉 Accéder à la salle de jeux : ${window.location.origin}\n\nÀ très vite sur The Snail's Gazette !`);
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
    else if (gameType === 'association') gameData = associationItems;
    else if (gameType === 'categorization') gameData = categorizationItems;
    else if (gameType === 'sudoku') gameData = { grid: sudokuGrid };
    else if (gameType === 'mathpuzzle') gameData = mathItems;
    else if (gameType === 'sorting') gameData = sortingItems;
    else if (gameType === 'cryptogram') gameData = cryptogramData;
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
       gameData = { categories: logigrammeCategories, clues: logigrammeClues };
    }
    return gameData;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Veuillez donner un titre à votre jeu.");
      return;
    }

    const gameData = getCurrentGameData();

    const cleanCode = shortCode.trim().toUpperCase() || Math.floor(100000 + Math.random() * 900000).toString();
    const savedGame: GameItem = {
      id: initialGame ? initialGame.id : ('game-' + cleanCode),
      shortCode: cleanCode,
      title,
      description: description || "Jeu interactif en ligne pour nos abonnés.",
      gameType,
      category: initialGame?.category,
      creatorName: initialGame?.creatorName || "Créateur",
      themeColor: initialGame?.themeColor || "sky",
      createdAt: initialGame?.createdAt || Date.now(),
      data: gameData,
      settings: initialGame?.settings || {
        allowRetry: true,
        showLeaderboard: true
      },
      stats: initialGame?.stats || {
        playsCount: 0,
        completionsCount: 0
      }
    };

    onSaveGame(savedGame);

    if (isEditing && notifySubscribers) {
      setShowNotifyModal(true);
    }
  };

  const handleExportPNG = async () => {
    if (gridRef.current) {
      try {
        const dataUrl = await toPng(gridRef.current, { backgroundColor: '#ffffff', pixelRatio: 2 });
        const link = document.createElement('a');
        link.download = `logigramme-${title || 'grille'}.png`;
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
    { type: 'wordsearch', label: 'Mots Mêlés', icon: BookOpen },
    { type: 'quiz', label: 'Quiz Interactif', icon: Brain },
    { type: 'hangman', label: 'Le Pendu', icon: HelpCircle },
    { type: 'memory', label: 'Jeu de Mémoire', icon: Sparkles },
    { type: 'slidingpuzzle', label: 'Puzzle Coulissant', icon: Grid },
    { type: 'scramble', label: 'Brouillage de mots', icon: Shuffle },
    { type: 'flashcards', label: 'Cartes Éclair', icon: Layers },
    { type: 'crossword', label: 'Mots Croisés', icon: Gamepad2 },
    { type: 'fortune_wheel', label: 'Roue de la Fortune', icon: Sparkles },
    { type: 'sudoku', label: 'Sudoku Kawaii', icon: Grid },
    { type: 'cryptogram', label: 'Cryptogramme', icon: HelpCircle },
    { type: 'association', label: 'Association & Paires', icon: Layers }
  ];

  const printableGameTypes = [
    { type: 'logigramme', label: 'Logigramme (Tableau)', icon: Table }
  ];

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
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-bold px-4 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-2xl transition-colors cursor-pointer"
        >
          Annuler
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-sm font-bold">
          {error}
        </div>
      )}

      <form onSubmit={(e) => {
        if (gameType === 'logigramme') {
          e.preventDefault();
          handleExportPNG();
        } else {
          handleSave(e);
        }
      }} className="space-y-6">
        <div>
          <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-3">
            1. Choisissez un modèle de jeu
          </label>
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-8 gap-3 p-3 border-2 border-sky-100 rounded-2xl bg-[#F8FBFC]">
              {interactiveGameTypes.map(item => {
                const Icon = item.icon;
                const selected = gameType === item.type;
                return (
                  <button
                    type="button"
                    key={item.type}
                    onClick={() => setGameType(item.type as GameType)}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-2 cursor-pointer ${
                      selected 
                        ? 'bg-sky-200/80 border-sky-400 text-sky-950 shadow-xs scale-[1.02]' 
                        : 'bg-white border-sky-100 text-slate-700 hover:bg-sky-50'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${selected ? 'text-sky-800' : 'text-sky-500'}`} />
                    <span className="font-bold text-xs leading-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-2 mt-4">
              Ressources Imprimables / Exportables (Hors ligne)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-8 gap-3 p-3 border-2 border-slate-100 rounded-2xl bg-slate-50">
              {printableGameTypes.map(item => {
                const Icon = item.icon;
                const selected = gameType === item.type;
                return (
                  <button
                    type="button"
                    key={item.type}
                    onClick={() => setGameType(item.type as GameType)}
                    className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col gap-2 cursor-pointer ${
                      selected 
                        ? 'bg-sky-200/80 border-sky-400 text-sky-950 shadow-xs scale-[1.02]' 
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${selected ? 'text-sky-800' : 'text-slate-500'}`} />
                    <span className="font-bold text-xs leading-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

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
                  <span className="text-xs font-bold text-slate-800">Cliquez pour importer votre image</span>
                  <span className="text-[10px] text-slate-400 mt-1">PNG, JPG, WEBP (Max 5MB)</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Ou entrez une URL d'image :</label>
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
                  {gameType === 'logigramme' && (
                    <div className="space-y-4">
                      {logigrammeCategories.map((cat, catIdx) => (
                        <div key={catIdx} className="mb-4 p-4 border border-slate-200 bg-slate-50 rounded-xl">
                          <div className="flex justify-between items-center mb-3">
                            <input 
                              type="text" 
                              value={cat.name} 
                              onChange={(e) => {
                                const newCats = [...logigrammeCategories];
                                newCats[catIdx].name = e.target.value;
                                setLogigrammeCategories(newCats);
                              }}
                              placeholder="Nom de la catégorie"
                              className="font-bold text-sm bg-white border border-slate-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-sky-400"
                            />
                            <button type="button" onClick={() => {
                                if (logigrammeCategories.length <= 3) return; // Prevent removing below 3
                                const newCats = logigrammeCategories.filter((_, i) => i !== catIdx);
                                setLogigrammeCategories(newCats);
                            }} className={`p-1.5 rounded-lg transition-colors ${logigrammeCategories.length <= 3 ? 'text-slate-300 cursor-not-allowed' : 'text-rose-400 hover:bg-rose-100'}`}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                             {cat.items.map((item, itemIdx) => (
                                 <input 
                                   key={itemIdx}
                                   type="text"
                                   value={item}
                                   onChange={(e) => {
                                      const newCats = [...logigrammeCategories];
                                      newCats[catIdx].items[itemIdx] = e.target.value;
                                      setLogigrammeCategories(newCats);
                                   }}
                                   placeholder={`Élément ${itemIdx + 1}`}
                                   className="text-xs bg-white border border-slate-200 rounded-lg px-2 py-1.5 focus:ring-2 focus:ring-sky-400"
                                 />
                             ))}
                          </div>
                        </div>
                      ))}
                      
                      <div className="flex justify-between mt-4">
                        <button type="button" onClick={() => {
                            if (logigrammeCategories.length >= 5) return;
                            const newItemCount = logigrammeCategories[0]?.items.length || 4;
                            setLogigrammeCategories([...logigrammeCategories, { name: `Catégorie ${logigrammeCategories.length + 1}`, items: Array(newItemCount).fill("") }]);
                        }} className={`text-xs px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 ${logigrammeCategories.length >= 5 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-sky-100 text-sky-700 hover:bg-sky-200'}`}>
                          <Plus className="w-3 h-3"/> Ajouter une catégorie
                        </button>

                        <div className="flex items-center gap-2 text-xs">
                           <span className="font-bold text-slate-700">Taille de la grille:</span>
                           <button type="button" onClick={() => {
                              const newCats = logigrammeCategories.map(c => ({...c, items: [...c.items, ""]}));
                              setLogigrammeCategories(newCats);
                           }} className="px-2 py-1 bg-slate-200 rounded-lg font-bold hover:bg-slate-300 transition-colors">+1 Élément</button>
                           <button type="button" onClick={() => {
                              if (logigrammeCategories[0].items.length <= 2) return;
                              const newCats = logigrammeCategories.map(c => ({...c, items: c.items.slice(0, -1)}));
                              setLogigrammeCategories(newCats);
                           }} className={`px-2 py-1 rounded-lg font-bold transition-colors ${logigrammeCategories[0].items.length <= 2 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-slate-200 hover:bg-slate-300'}`}>-1 Élément</button>
                        </div>
                      </div>

                      {/* Logigramme Clues */}
                      <div className="mt-6">
                        <div className="flex items-center justify-between mb-3">
                          <label className="block text-xs font-bold text-slate-700">Indices et Enigmes</label>
                          <button
                            type="button"
                            onClick={() => setLogigrammeClues([...logigrammeClues, ""])}
                            className="text-xs font-bold px-3 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Plus className="w-3 h-3" /> Ajouter un indice
                          </button>
                        </div>
                        <div className="space-y-2">
                          {logigrammeClues.map((clue, idx) => (
                            <div key={idx} className="flex gap-2 items-center">
                              <span className="text-xs font-bold text-slate-400">{idx + 1}.</span>
                              <input
                                type="text"
                                value={clue}
                                onChange={(e) => {
                                  const newClues = [...logigrammeClues];
                                  newClues[idx] = e.target.value;
                                  setLogigrammeClues(newClues);
                                }}
                                placeholder="Indice de résolution..."
                                className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-sky-400"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const newClues = logigrammeClues.filter((_, i) => i !== idx);
                                  setLogigrammeClues(newClues.length ? newClues : [""]);
                                }}
                                className="p-2 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-6 p-4 bg-[#F8FBFC] border border-sky-100 rounded-2xl shadow-inner overflow-x-auto">
                        <h4 className="font-bold text-xs text-sky-700 uppercase mb-4 text-center">Aperçu interactif de la grille</h4>
                        <div className="flex justify-center min-w-max">
                           {renderLogigrammeGrid()}
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              </div>
            </div>
        )}

        {/* General Details & Submit (for non-wheel games) */}
        {gameType !== 'fortune_wheel' && (
          <>
            <div className={`grid gap-4 ${gameType !== 'logigramme' ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>
              <div>
                <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-1">
                  {gameType === 'logigramme' ? "Titre du fichier (optionnel)" : "Titre du jeu"}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder={gameType === 'logigramme' ? "Ex: Grille Logique Animaux" : "Ex: Le Défi de la Gazette #1"}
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

              {gameType !== 'logigramme' && (
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider mb-1">Description pour vos abonnés</label>
                  <textarea
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    rows={1}
                    placeholder="Consignes et règles..."
                    className="w-full px-4 py-2.5 bg-white border-2 border-sky-200 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-sky-400"
                  />
                </div>
              )}
            </div>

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
                
                {gameType === 'logigramme' ? (
                  <div className="flex gap-2 items-center">
                    <label className="flex items-center gap-2 mr-4 text-sm font-medium text-slate-700 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={exportWithClues} 
                        onChange={(e) => setExportWithClues(e.target.checked)}
                        className="w-4 h-4 text-sky-600 rounded focus:ring-sky-500 border-slate-300"
                      />
                      Inclure les indices
                    </label>
                    <button
                      type="button"
                      onClick={() => setLogigrammeAnswers({})}
                      className="px-6 py-3 bg-rose-100 hover:bg-rose-200 text-rose-700 font-extrabold rounded-2xl text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      <Trash2 className="w-4 h-4" /> Vider la grille
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-3 bg-sky-500 hover:bg-sky-600 text-white font-extrabold rounded-2xl text-sm shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      <ImageIcon className="w-4 h-4" /> Exporter le tableau en PNG
                    </button>
                  </div>
                ) : (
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
                            id: 'preview',
                            title: title + " (Aperçu)",
                            description,
                            gameType,
                            creatorName: "Aperçu",
                            themeColor: "sky",
                            createdAt: Date.now(),
                            data: gameData,
                          });
                        }
                      }}
                      className="px-6 py-3 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-extrabold rounded-2xl text-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      Tester l'aperçu
                    </button>
                    <button
                      type="submit"
                      className={`px-6 py-3 font-extrabold rounded-full text-sm shadow-sm transition-all flex items-center gap-2 cursor-pointer active:scale-95 ${
                        isEditing
                          ? 'bg-purple-600 hover:bg-purple-700 text-white'
                          : 'bg-[#FF758F] hover:bg-[#FF5277] text-white'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 text-white" />
                      {isEditing ? "Enregistrer les modifications" : "Enregistrer et publier le jeu"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </form>

      {/* MODAL NOTIFICATION EMAIL AUX ABONNÉS (UNIQUEMENT LORS DE LA MODIFICATION D'UN JEU) */}
      {showNotifyModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-rose-200 text-left space-y-5 relative">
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
    </div>
  );
};
