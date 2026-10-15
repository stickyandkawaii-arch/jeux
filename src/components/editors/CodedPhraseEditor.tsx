import React, { useState, useEffect, useRef, useMemo } from 'react';
import { KeyRound, Sparkles, RefreshCw, Download, Check, Eye, EyeOff, Shuffle, HelpCircle, Palette } from 'lucide-react';
import { toPng } from 'html-to-image';

export const SYMBOL_CATEGORIES = [
  {
    id: 'all',
    label: '✨ Tous',
    symbols: [] as string[] // filled automatically
  },
  {
    id: 'places',
    label: '🏡 Village & Lieux',
    symbols: Array.from(new Set([
      '🏡', '🏘️', '🏠', '⛰️', '🗻', '🌲', '🌳', '🌴', '🪵', '🏰', '⛺', '🛖', '🌉', '🛤️', '⛲', '🏛️', '⛪', '🎡', '🌫️'
    ].filter(s => typeof s === 'string' && s.trim().length > 0)))
  },
  {
    id: 'nature',
    label: '🌿 Nature & Ciel',
    symbols: Array.from(new Set([
      '🌸', '🐌', '☀️', '🍄', '🍀', '🌿', '⭐', '🌼', '🌺', '🌻', '🌷', '🌹', '🌵', '🌴', '🌲',
      '🍂', '🍁', '🌾', '🌰', '🌙', '☁️', '⚡', '❄️', '💧', '🌊', '🎋', '🍃', '🌱', '⛅', '🌈',
      '🔥', '✨', '🌋', '🗻', '🏕️', '🏖️', '🌅', '🌄', '🌟', '💫', '🌫️'
    ].filter(s => typeof s === 'string' && s.trim().length > 0)))
  },
  {
    id: 'animals',
    label: '🐾 Animaux',
    symbols: Array.from(new Set([
      '🐱', '🐶', '🐰', '🐻', '🐼', '🐨', '🦊', '🦁', '🐯', '🐸', '🐵', '🦉', '🐢', '🐧', '🐤',
      '🐝', '🦋', '🐞', '🐙', '🐬', '🐳', '🦄', '🦀', '🐠', '🐿️', '🦔', '🐾', '🕊️', '🦆', '🦢',
      '🐛', '🐜', '🐎', '🐮', '🐷', '🐔', '🐺', '🐗', '🐘', '🐭'
    ].filter(s => typeof s === 'string' && s.trim().length > 0)))
  },
  {
    id: 'food',
    label: '🍓 Gourmandises',
    symbols: Array.from(new Set([
      '🍓', '🍒', '🍎', '🍉', '🍇', '🍋', '🍌', '🍍', '🍑', '🥝', '🥑', '🥥', '🥕', '🌽', '🥨',
      '🥐', '🍩', '🧁', '🍰', '🍪', '🍫', '🍬', '🍭', '🍧', '🍨', '🍦', '☕', '🍯', '🥞', '🍕',
      '🍔', '🌮', '🍿', '🍵', '🍮', '🥧', '🍡', '🍙', '🧀', '🍟'
    ].filter(s => typeof s === 'string' && s.trim().length > 0)))
  },
  {
    id: 'magic',
    label: '✨ Magie & Fête',
    symbols: Array.from(new Set([
      '🎀', '🎈', '💎', '🔑', '🎨', '👑', '🔮', '🧸', '🎁', '🕯️', '🔔', '🪁', '🎯', '🏰', '📜',
      '💌', '💡', '🧩', '🎸', '🎵', '🎶', '🏷️', '📌', '🎲', '🏆', '🎖️', '🥇', '🎪', '🎭', '🎆',
      '🎇', '🎉', '🎊', '🎩', '🕹️', '🎺', '🎻', '🥁', '💖', '⭐'
    ].filter(s => typeof s === 'string' && s.trim().length > 0)))
  },
  {
    id: 'adventure',
    label: '🚀 Aventure & Objets',
    symbols: Array.from(new Set([
      '🚀', '🛸', '⚓', '⛵', '⛺', '🎡', '🎠', '🚂', '🚲', '🛴', '🛵', '🚗', '✈️', '🚁', '🛶',
      '🗿', '🧭', '🗺️', '🔭', '🔬', '📚', '🖊️', '🎬', '📷', '🛡️', '⚔️', '🏹', '🎒', '🚩'
    ].filter(s => typeof s === 'string' && s.trim().length > 0)))
  }
];

// Combine unique symbols from all categories for the master list
export const KAWAII_SYMBOLS = Array.from(new Set(
  SYMBOL_CATEGORIES.flatMap(cat => cat.symbols).filter(s => typeof s === 'string' && s.trim().length > 0)
));
SYMBOL_CATEGORIES[0].symbols = KAWAII_SYMBOLS;

interface CodedPhraseEditorProps {
  data: any;
  setData: (data: any) => void;
}

// Generate unique symbols for alphabet
export function generateSymbolMap(seed?: number): Record<string, string> {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const validSymbols = KAWAII_SYMBOLS.filter(s => typeof s === 'string' && s.trim().length > 0);
  const shuffled = [...validSymbols].sort(() => 0.5 - Math.random());
  const map: Record<string, string> = {};
  alphabet.forEach((letter, idx) => {
    map[letter] = shuffled[idx % shuffled.length] || '⭐';
  });
  return map;
}

export const CodedPhraseEditor: React.FC<CodedPhraseEditorProps> = ({ data, setData }) => {
  const [text, setText] = useState<string>(() => {
    return data?.text || "LE PETIT ESCARGOT SE PROMENE TRANQUILLEMENT DANS LE JARDIN FLEURI";
  });

  const [author, setAuthor] = useState<string>(() => {
    return data?.author || "The Snail's Gazette";
  });

  const [symbolMap, setSymbolMap] = useState<Record<string, string>>(() => {
    if (data?.symbolMap && Object.keys(data.symbolMap).length > 0) {
      return data.symbolMap;
    }
    return generateSymbolMap();
  });

  // Uppercase unique letters present in the text
  const cleanUpperText = useMemo(() => {
    return text.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }, [text]);

  const uniqueLettersInText = useMemo(() => {
    const letters = cleanUpperText.replace(/[^A-Z]/g, '').split('');
    const counts: Record<string, number> = {};
    letters.forEach(l => {
      counts[l] = (counts[l] || 0) + 1;
    });
    return Object.keys(counts).sort().map(char => ({
      char,
      count: counts[char]
    }));
  }, [cleanUpperText]);

  // Which letters are coded (the rest remain visible in plain text)
  const [codedLetters, setCodedLetters] = useState<string[]>(() => {
    if (Array.isArray(data?.codedLetters)) {
      return data.codedLetters.filter((l: string) => cleanUpperText.includes(l));
    }
    // Default: code all unique letters except 2 common ones
    const all = Array.from(new Set(cleanUpperText.replace(/[^A-Z]/g, ''))).sort();
    return all.slice(0, Math.max(0, all.length - 2));
  });

  // When cleanUpperText changes, filter out any letters that are no longer in the text
  useEffect(() => {
    const presentLetters = new Set(cleanUpperText.replace(/[^A-Z]/g, '').split(''));
    setCodedLetters(prev => prev.filter(l => presentLetters.has(l)));
  }, [cleanUpperText]);

  const [showHiddenLettersClue, setShowHiddenLettersClue] = useState<boolean>(() => {
    return data?.showHiddenLettersClue ?? true;
  });

  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>('a4');
  const [activeSymbolPickerLetter, setActiveSymbolPickerLetter] = useState<string | null>(null);
  const [symbolPickerCategory, setSymbolPickerCategory] = useState<string>('all');
  const [customEmojiInput, setCustomEmojiInput] = useState<string>('');
  const exportCardRef = useRef<HTMLDivElement>(null);

  // Sync to parent data
  useEffect(() => {
    setData({
      text: text.trim(),
      cleanText: cleanUpperText,
      author: author.trim(),
      codedLetters,
      symbolMap,
      showHiddenLettersClue
    });
  }, [text, cleanUpperText, author, codedLetters, symbolMap, showHiddenLettersClue, setData]);

  // Toggle coded status for a single letter
  const toggleLetterCoded = (letter: string) => {
    setCodedLetters(prev => {
      if (prev.includes(letter)) {
        return prev.filter(l => l !== letter);
      } else {
        return [...prev, letter].sort();
      }
    });
  };

  // Preset: Code 100%
  const handleCodeAll = () => {
    const all = uniqueLettersInText.map(l => l.char);
    setCodedLetters(all);
  };

  // Preset: Code ~60% (Keep 40% as clues)
  const handleCode60Percent = () => {
    const all = uniqueLettersInText.map(l => l.char);
    const targetCount = Math.max(1, Math.round(all.length * 0.65));
    const shuffled = [...all].sort(() => 0.5 - Math.random());
    setCodedLetters(shuffled.slice(0, targetCount).sort());
  };

  // Preset: Keep vowels revealed (code consonants only)
  const handleKeepVowels = () => {
    const vowels = new Set(['A', 'E', 'I', 'O', 'U', 'Y']);
    const consonants = uniqueLettersInText.map(l => l.char).filter(c => !vowels.has(c));
    setCodedLetters(consonants);
  };

  // Preset: Keep 3 clue letters (code the rest)
  const handleKeep3Clues = () => {
    const all = uniqueLettersInText.map(l => l.char);
    if (all.length <= 3) {
      setCodedLetters(all);
      return;
    }
    const shuffled = [...all].sort(() => 0.5 - Math.random());
    const toKeep = new Set(shuffled.slice(0, 3));
    setCodedLetters(all.filter(c => !toKeep.has(c)));
  };

  // Re-roll symbols
  const handleShuffleSymbols = () => {
    setSymbolMap(generateSymbolMap());
  };

  // Select a specific symbol for a letter
  const handleSelectSymbol = (letter: string, symbol: string) => {
    const cleanSym = symbol ? symbol.trim() : '';
    if (!cleanSym) return;
    setSymbolMap(prev => ({
      ...prev,
      [letter]: cleanSym
    }));
    setActiveSymbolPickerLetter(null);
  };

  // Export printable PNG worksheet (Supporte formats A4 et A5)
  const handleExportPNG = async (selectedFormat: 'a4' | 'a5' = exportFormat) => {
    if (!exportCardRef.current) return;
    setIsExporting(true);
    try {
      await new Promise(r => setTimeout(r, 250));
      const dataUrl = await toPng(exportCardRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: selectedFormat === 'a5' ? 3 : 2.5
      });
      const link = document.createElement('a');
      const safeTitle = (text.slice(0, 15).toLowerCase().replace(/[^a-z0-9]/g, '_') || 'phrase');
      link.download = `phrase_codee_${safeTitle}_${selectedFormat.toUpperCase()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Erreur export PNG Phrase Codée:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const words = cleanUpperText.split(' ');

  return (
    <div className="space-y-6">
      {/* HEADER CARD */}
      <div className="p-5 sm:p-6 bg-gradient-to-r from-amber-50 via-rose-50 to-orange-50 border-2 border-amber-200/80 rounded-3xl shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-white flex items-center justify-center text-2xl shadow-xs font-bold shrink-0">
              🔤
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-800 flex items-center gap-2">
                <span>Éditeur de Phrase Codée</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-900 font-extrabold">1 Symbole = 1 Lettre</span>
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                Créez une phrase mystère, choisissez exactement les lettres à coder avec des symboles, et téléchargez la fiche PNG !
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-white p-1 rounded-2xl border border-amber-300 shadow-2xs text-xs font-bold">
              <span className="text-[10px] text-amber-800 px-1.5 uppercase font-black">Format :</span>
              <button
                type="button"
                onClick={() => setExportFormat('a4')}
                className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                  exportFormat === 'a4'
                    ? 'bg-amber-500 text-white shadow-2xs font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Format A4 (Standard 210×297 mm)"
              >
                A4
              </button>
              <button
                type="button"
                onClick={() => setExportFormat('a5')}
                className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                  exportFormat === 'a5'
                    ? 'bg-[#E11D48] text-white shadow-2xs font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Format A5 (Carnet / Demi-page 148×210 mm)"
              >
                A5
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleExportPNG(exportFormat)}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-black shadow-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'Exportation...' : `Exporter en PNG (${exportFormat.toUpperCase()})`}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1. TEXTE ET AUTEUR */}
      <div className="p-5 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-4">
        <div>
          <label className="block text-xs font-black uppercase text-slate-800 tracking-wider mb-1.5 flex items-center justify-between">
            <span>Phrase ou Message Secret à décrypter</span>
            <span className="text-[11px] font-bold text-slate-400 font-mono">{text.length} caractères</span>
          </label>
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ex: UN PETIT ESCARGOT SE PROMENE DANS LE JARDIN FLEURI"
            className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-amber-400 rounded-2xl text-sm font-bold text-slate-800 uppercase tracking-wide focus:ring-2 focus:ring-amber-200 transition-all leading-relaxed"
          />
        </div>

        <div>
          <label className="block text-xs font-black uppercase text-slate-800 tracking-wider mb-1.5">
            Auteur / Thème / Indice (Optionnel)
          </label>
          <input
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Ex: Proverbe de la Gazette • The Snail's Gazette"
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-amber-400 rounded-xl text-xs font-medium text-slate-800 focus:ring-2 focus:ring-amber-200"
          />
        </div>

        {/* OPTION D'AIDE : LISTE DES LETTRES CACHÉES */}
        <div className="p-3.5 sm:p-4 bg-amber-50/70 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center font-bold text-lg shrink-0 shadow-2xs">
              💡
            </div>
            <div>
              <span className="text-xs font-black text-slate-800 block">
                Aide aux joueurs : Liste des lettres à retrouver
              </span>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Affiche la liste alphabétique des lettres codées sous le tableau de correspondance lors de l'export PNG.
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={showHiddenLettersClue}
              onChange={(e) => setShowHiddenLettersClue(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
          </label>
        </div>
      </div>

      {/* 2. CHOIX DES LETTRES À CODER (LE COEUR DE LA DEMANDE UTILISATEUR) */}
      <div className="p-5 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-600" />
              <span>Quelles lettres doivent être codées ?</span>
              <span className="text-xs font-mono font-bold text-slate-500">
                ({codedLetters.length} / {uniqueLettersInText.length} lettres codées)
              </span>
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Cliquez sur une lettre pour la <strong>coder (symbole)</strong> ou la laisser <strong>en clair (indice donné)</strong>.
            </p>
          </div>

          {/* PRESETS BUTTONS */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCodeAll}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-extrabold transition-colors cursor-pointer"
              title="Coder toutes les lettres du texte"
            >
              ⚡ Tout coder
            </button>
            <button
              type="button"
              onClick={handleCode60Percent}
              className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-extrabold transition-colors cursor-pointer"
              title="Coder 60% des lettres pour une difficulté idéale"
            >
              🎯 Coder ~60%
            </button>
            <button
              type="button"
              onClick={handleKeepVowels}
              className="px-2.5 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 text-[11px] font-extrabold transition-colors cursor-pointer"
              title="Garder les voyelles (A, E, I, O, U, Y) en clair"
            >
              🔤 Voyelles en clair
            </button>
            <button
              type="button"
              onClick={handleKeep3Clues}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[11px] font-extrabold transition-colors cursor-pointer"
              title="Garder 3 lettres indices pour aider le joueur"
            >
              💡 3 indices
            </button>
            <button
              type="button"
              onClick={handleShuffleSymbols}
              className="px-2.5 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 text-[11px] font-extrabold transition-colors cursor-pointer flex items-center gap-1"
              title="Changer aléatoirement les symboles"
            >
              <Shuffle className="w-3 h-3" /> Mélanger symboles
            </button>
          </div>
        </div>

        {/* GRILLE DE SÉLECTION DES LETTRES PRÉSENTES */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-black text-slate-500 uppercase tracking-wider">
            <span>Lettres du texte :</span>
            <span className="text-amber-700 font-bold">
              💡 Cliquez sur le symbole pour le personnaliser
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-9 lg:grid-cols-12 gap-2">
            {uniqueLettersInText.map(({ char, count }, cIdx) => {
              const isCoded = codedLetters.includes(char);
              const symbol = (symbolMap[char] && symbolMap[char].trim()) ? symbolMap[char].trim() : '⭐';

              return (
                <div
                  key={`edit-char-${char}-${cIdx}`}
                  className={`p-2 rounded-2xl border-2 flex flex-col items-center justify-between gap-1 transition-all ${
                    isCoded
                      ? 'bg-amber-50/90 border-amber-300 shadow-2xs'
                      : 'bg-slate-50 border-slate-200 opacity-70 hover:opacity-100'
                  }`}
                >
                  {/* Symbol button (opens custom picker) */}
                  <button
                    type="button"
                    onClick={() => setActiveSymbolPickerLetter(char)}
                    className="w-7 h-7 rounded-lg bg-white border border-amber-200 flex items-center justify-center text-sm shadow-2xs hover:scale-110 transition-transform cursor-pointer"
                    title={`Changer le symbole pour "${char}"`}
                  >
                    {symbol}
                  </button>

                  {/* Letter & occurrences */}
                  <div className="flex items-center gap-1 font-black text-slate-800 text-sm">
                    <span>{char}</span>
                    <span className="text-[10px] text-slate-400 font-normal">({count})</span>
                  </div>

                  {/* Toggle Coded vs Revealed Button */}
                  <button
                    type="button"
                    onClick={() => toggleLetterCoded(char)}
                    className={`w-full py-1 rounded-lg text-[10px] font-extrabold flex items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                      isCoded
                        ? 'bg-amber-500 text-white shadow-2xs'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                    }`}
                  >
                    {isCoded ? (
                      <>
                        <KeyRound className="w-2.5 h-2.5" /> Codée
                      </>
                    ) : (
                      <>
                        <Eye className="w-2.5 h-2.5 text-emerald-600" /> Clair
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* MODAL / POPOVER FOR CHOOSING SYMBOL */}
        {activeSymbolPickerLetter && (
          <div className="p-4 sm:p-5 bg-white border-2 border-amber-400 rounded-3xl shadow-xl animate-fade-in space-y-3.5">
            {/* MODAL HEADER */}
            <div className="flex items-center justify-between border-b border-amber-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold text-base shadow-2xs">
                  <Palette className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <span className="text-xs font-black text-slate-800 block">
                    Choisir un symbole pour la lettre : <span className="text-base font-black text-rose-600 font-mono">{activeSymbolPickerLetter}</span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Symbole actuel : <strong className="text-base">{symbolMap[activeSymbolPickerLetter] || '⭐'}</strong>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveSymbolPickerLetter(null);
                  setCustomEmojiInput('');
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold cursor-pointer transition-colors"
              >
                Fermer ✕
              </button>
            </div>

            {/* CATEGORY TABS */}
            <div className="flex flex-wrap gap-1.5">
              {SYMBOL_CATEGORIES.map(cat => {
                const isActive = symbolPickerCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSymbolPickerCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-2xs ${
                      isActive
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {cat.label} ({cat.symbols.length})
                  </button>
                );
              })}
            </div>

            {/* CUSTOM EMOJI INPUT OPTION */}
            <div className="flex items-center gap-2 p-2.5 bg-amber-50/70 border border-amber-200 rounded-2xl">
              <span className="text-xs font-bold text-amber-900 shrink-0">
                ✍️ Ou saisissez un emoji/symbole personnalisé :
              </span>
              <input
                type="text"
                value={customEmojiInput}
                onChange={e => setCustomEmojiInput(e.target.value)}
                placeholder="Ex: 🐱, 🧩, 🎲, 🏆..."
                className="w-24 px-3 py-1 bg-white border border-amber-300 rounded-xl text-center text-base focus:ring-2 focus:ring-amber-400 font-bold"
              />
              <button
                type="button"
                disabled={!customEmojiInput.trim()}
                onClick={() => {
                  if (customEmojiInput.trim()) {
                    handleSelectSymbol(activeSymbolPickerLetter, customEmojiInput.trim());
                    setCustomEmojiInput('');
                  }
                }}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-extrabold text-xs rounded-xl shadow-2xs cursor-pointer transition-colors"
              >
                Appliquer
              </button>
            </div>

            {/* SYMBOL TILES GRID */}
            <div className="p-2 bg-slate-50 border border-slate-200 rounded-2xl max-h-60 overflow-y-auto">
              <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-12 lg:grid-cols-15 gap-1.5">
                {(
                  SYMBOL_CATEGORIES.find(c => c.id === symbolPickerCategory)?.symbols || KAWAII_SYMBOLS
                ).filter(sym => sym && typeof sym === 'string' && sym.trim().length > 0).map((sym, sIdx) => {
                  const isCurrent = symbolMap[activeSymbolPickerLetter] === sym;
                  return (
                    <button
                      key={`picker-${sym}-${sIdx}`}
                      type="button"
                      onClick={() => handleSelectSymbol(activeSymbolPickerLetter, sym)}
                      className={`h-10 rounded-xl flex items-center justify-center text-xl transition-all hover:scale-125 cursor-pointer border shadow-2xs ${
                        isCurrent
                          ? 'bg-amber-200 border-amber-400 ring-2 ring-amber-300 font-bold scale-110'
                          : 'bg-white hover:bg-amber-50 border-slate-200'
                      }`}
                      title={`Choisir ${sym}`}
                    >
                      {sym}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. APERÇU EN DIRECT INTERACTIF */}
      <div className="p-5 sm:p-6 bg-slate-900 text-white rounded-3xl shadow-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-black uppercase tracking-wider text-amber-300">
              Aperçu en direct du jeu
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Cliquez sur un mot ou une lettre pour modifier son état codé/clair
          </span>
        </div>

        {/* SENTENCE VISUALIZATION */}
        <div className="flex flex-wrap gap-x-4 gap-y-4 p-4 sm:p-6 bg-slate-800/80 rounded-2xl border border-slate-700 justify-center items-end select-none">
          {words.map((word, wIdx) => (
            <div key={`prev-word-${wIdx}`} className="flex gap-1">
              {word.split('').map((char, cIdx) => {
                const isLetter = /[A-Z]/.test(char);
                if (!isLetter) {
                  return (
                    <div key={`prev-punct-${wIdx}-${cIdx}`} className="flex flex-col items-center justify-end pb-2 font-black text-slate-400 text-lg">
                      {char}
                    </div>
                  );
                }

                const isCoded = codedLetters.includes(char);
                const symbol = (symbolMap[char] && symbolMap[char].trim()) ? symbolMap[char].trim() : '⭐';

                return (
                  <button
                    type="button"
                    key={`prev-cell-${wIdx}-${cIdx}`}
                    onClick={() => toggleLetterCoded(char)}
                    title={`Lettre "${char}" (${isCoded ? 'Codée avec symbole' : 'Donnée en clair'}). Cliquer pour basculer.`}
                    className="flex flex-col items-center group cursor-pointer"
                  >
                    {/* Symbol / Top */}
                    <div className="text-base sm:text-lg h-6 flex items-center justify-center group-hover:scale-125 transition-transform">
                      {isCoded ? symbol : <div className="h-6" aria-hidden="true" />}
                    </div>

                    {/* Bottom box */}
                    <div className={`w-8 h-9 sm:w-9 sm:h-10 rounded-xl flex items-center justify-center font-black text-sm sm:text-base border-2 transition-all ${
                      isCoded
                        ? 'bg-slate-700 text-slate-400 border-dashed border-amber-400/80 group-hover:border-amber-300 group-hover:bg-slate-600'
                        : 'bg-emerald-950 text-emerald-300 border-emerald-500 shadow-2xs'
                    }`}>
                      {isCoded ? '?' : char}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* TABLEAU DE DÉCODAGE DES SYMBOLES CODÉS */}
        <div className="p-3 bg-slate-800/50 border border-slate-700 rounded-2xl space-y-2">
          <span className="text-[11px] font-extrabold uppercase text-amber-400 block">
            Tableau de correspondance pour les joueurs ({codedLetters.length} symboles actifs) :
          </span>
          <div className="flex flex-wrap gap-2">
            {codedLetters.map(letter => (
              <div
                key={letter}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-700 flex items-center gap-2 text-xs font-black shadow-2xs"
              >
                <span className="text-base">{symbolMap[letter] || '⭐'}</span>
                <span className="text-slate-400 font-mono">=</span>
                <span className="text-amber-300">___</span>
              </div>
            ))}
          </div>

          {/* APERÇU DE L'AIDE DES LETTRES CACHÉES (SI ACTIVÉE) */}
          {showHiddenLettersClue && codedLetters.length > 0 && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-700/80 flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider flex items-center gap-1">
                <span>💡 Lettres à retrouver :</span>
              </span>
              <div className="flex flex-wrap gap-1">
                {[...codedLetters].sort().map(letter => (
                  <span
                    key={letter}
                    className="w-5 h-5 rounded-md bg-slate-700 border border-slate-600 font-black text-[11px] text-amber-200 flex items-center justify-center"
                  >
                    {letter}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. FICHE PRINTABLE / EXPORTABLE PNG (OFFSCREEN / RENDERED CLEANLY EN A4 OU A5) */}
      <div className="overflow-hidden h-0 w-0 opacity-0 pointer-events-none">
        <div
          ref={exportCardRef}
          className={`${
            exportFormat === 'a5'
              ? 'w-[595px] p-5 space-y-4 text-slate-800 bg-white font-sans border border-stone-300'
              : 'w-[800px] p-8 space-y-5 text-slate-800 bg-white font-sans border border-stone-300'
          }`}
          style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          {/* HEADER FICHE */}
          <div className="flex items-center justify-between border-b-2 border-[#FF758F] pb-3">
            <div className="flex items-center gap-3">
              <div className={`${exportFormat === 'a5' ? 'w-10 h-10 text-xl' : 'w-12 h-12 text-2xl'} rounded-2xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center font-bold shadow-xs`}>
                🐌
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-[#FF758F] uppercase tracking-wider block">The Snail's Gazette</span>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                    exportFormat === 'a5'
                      ? 'bg-rose-100 text-rose-800 border border-rose-200'
                      : 'bg-stone-100 text-stone-700 border border-stone-200'
                  }`}>
                    {exportFormat === 'a5' ? 'Format A5 (Carnet)' : 'Format A4'}
                  </span>
                </div>
                <h1 className={`${exportFormat === 'a5' ? 'text-xl' : 'text-2xl'} font-black text-slate-900 tracking-tight leading-tight`}>
                  Jeu de la Phrase Codée
                </h1>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-bold text-slate-500">1 Symbole = 1 Lettre</span>
              {author && <p className="text-xs font-semibold text-[#FF758F] mt-0.5">{author}</p>}
            </div>
          </div>

          {/* INSTRUCTIONS */}
          <div className={`${exportFormat === 'a5' ? 'p-2.5 text-[11px]' : 'p-3 text-xs'} bg-[#FAF8F5] rounded-xl border border-stone-200 font-medium text-slate-700`}>
            <strong>Consigne :</strong> Remplacez chaque symbole par la bonne lettre pour reconstituer la phrase secrète ! Utilisez les lettres déjà données et le tableau ci-dessous.
          </div>

          {/* PHRASE A DECODER */}
          <div className={`${
            exportFormat === 'a5'
              ? 'p-4 gap-x-3 gap-y-4 min-h-[140px]'
              : 'p-6 gap-x-5 gap-y-6 min-h-[180px]'
          } bg-white rounded-2xl border-2 border-stone-300 flex flex-wrap justify-center items-end`}>
            {words.map((word, wIdx) => (
              <div key={`exp-w-${wIdx}`} className="flex gap-1">
                {word.split('').map((char, cIdx) => {
                  const isLetter = /[A-Z]/.test(char);
                  if (!isLetter) {
                    return (
                      <div key={`exp-punct-${wIdx}-${cIdx}`} className={`flex flex-col items-center justify-end pb-1.5 font-black text-slate-600 ${exportFormat === 'a5' ? 'text-lg' : 'text-xl'}`}>
                        {char}
                      </div>
                    );
                  }

                  const isCoded = codedLetters.includes(char);
                  const symbol = (symbolMap[char] && symbolMap[char].trim()) ? symbolMap[char].trim() : '⭐';

                  return (
                    <div key={`exp-cell-${wIdx}-${cIdx}`} className="flex flex-col items-center gap-0.5">
                      <span className={`${exportFormat === 'a5' ? 'text-lg h-6' : 'text-xl h-7'} flex items-center justify-center`}>
                        {isCoded ? symbol : ' '}
                      </span>
                      <div className={`${
                        exportFormat === 'a5' ? 'w-7 h-8 text-sm' : 'w-8 h-9 text-base'
                      } border-b-2 border-slate-800 flex items-center justify-center font-black text-slate-900`}>
                        {isCoded ? '' : char}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* TABLEAU DE DÉCODAGE */}
          <div className={`${exportFormat === 'a5' ? 'p-3 space-y-1.5' : 'p-4 space-y-2'} bg-[#FAF8F5] rounded-2xl border border-stone-200`}>
            <span className="text-xs font-black uppercase text-slate-800 tracking-wider block">
              Tableau de correspondance :
            </span>
            <div className={`grid ${exportFormat === 'a5' ? 'grid-cols-5 sm:grid-cols-6 gap-1.5' : 'grid-cols-6 sm:grid-cols-8 gap-2'}`}>
              {Array.from(new Set(codedLetters)).map((letter, lIdx) => (
                <div
                  key={`exp-leg-${letter}-${lIdx}`}
                  className={`${exportFormat === 'a5' ? 'p-1.5' : 'p-2'} bg-white rounded-xl border border-stone-300 flex items-center justify-between gap-1 shadow-2xs`}
                >
                  <span className={exportFormat === 'a5' ? 'text-lg' : 'text-xl'}>{(symbolMap[letter] && symbolMap[letter].trim()) ? symbolMap[letter].trim() : '⭐'}</span>
                  <span className="text-xs font-black text-stone-400">=</span>
                  <div className={`${exportFormat === 'a5' ? 'w-5 h-5 text-[11px]' : 'w-6 h-6 text-xs'} border-b-2 border-stone-800 text-center font-black`}></div>
                </div>
              ))}
            </div>
          </div>

          {/* AIDE : LISTE DES LETTRES CACHÉES SOUS LA LÉGENDE */}
          {showHiddenLettersClue && codedLetters.length > 0 && (
            <div className={`${exportFormat === 'a5' ? 'p-2.5 space-y-1' : 'p-3.5 space-y-1.5'} bg-[#FFF8F9] rounded-2xl border border-[#FFE3E8]`}>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase text-[#E11D48] tracking-wider flex items-center gap-1">
                  <span>💡 Lettres à retrouver dans la phrase :</span>
                </span>
                <span className="text-[10px] text-slate-500 font-medium">
                  ({Array.from(new Set(codedLetters)).length} lettres secrètes à décoder)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                {Array.from(new Set(codedLetters)).sort().map((letter, lIdx) => (
                  <span
                    key={`exp-clue-${letter}-${lIdx}`}
                    className={`${exportFormat === 'a5' ? 'w-6 h-6 text-[11px]' : 'w-7 h-7 text-xs'} rounded-lg bg-white border border-[#FFCCD5] font-black text-slate-800 flex items-center justify-center shadow-2xs`}
                  >
                    {letter}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* FOOTER */}
          <div className="text-center pt-2 border-t border-stone-200 text-[10px] font-semibold text-slate-500">
            The Snail's Gazette • Format {exportFormat.toUpperCase()} ({exportFormat === 'a5' ? '148×210 mm Carnet' : '210×297 mm'}) • Tous droits réservés à Sticky and Kawaii
          </div>
        </div>
      </div>
    </div>
  );
};
