import React, { useState, useEffect } from 'react';
import { Lock, Sparkles, Palette, Smile, Sliders, Dices, RefreshCw, Check } from 'lucide-react';

export interface SecretSymbol {
  id: string;
  type: 'color' | 'emoji' | 'digit';
  value: string; // color hex/class, emoji char, or digit string
  label: string;
  bg?: string;
  colorHex?: string;
}

export type SecretCodeDifficultyId = 'easy' | 'medium' | 'hard' | 'extreme' | 'custom';

export interface DifficultyConfig {
  id: SecretCodeDifficultyId;
  name: string;
  icon: string;
  codeLength: number;
  symbolsCount: number;
  maxAttempts: number;
  description: string;
}

export const DIFFICULTY_PRESETS: Record<Exclude<SecretCodeDifficultyId, 'custom'>, DifficultyConfig> = {
  easy: {
    id: 'easy',
    name: 'Facile',
    icon: '🌾',
    codeLength: 4,
    symbolsCount: 6,
    maxAttempts: 12,
    description: '4 pions • 6 couleurs • 12 essais'
  },
  medium: {
    id: 'medium',
    name: 'Moyen',
    icon: '🎯',
    codeLength: 4,
    symbolsCount: 8,
    maxAttempts: 12,
    description: '4 pions • 8 couleurs • 12 essais'
  },
  hard: {
    id: 'hard',
    name: 'Difficile',
    icon: '🔥',
    codeLength: 5,
    symbolsCount: 8,
    maxAttempts: 12,
    description: '5 pions • 8 couleurs • 12 essais'
  },
  extreme: {
    id: 'extreme',
    name: 'Extrême',
    icon: '☠️',
    codeLength: 5,
    symbolsCount: 10,
    maxAttempts: 12,
    description: '5 pions • 10 couleurs • 12 essais'
  }
};

// 1. CLASSIC MASTERMIND COLORS
export const CLASSIC_COLORS: SecretSymbol[] = [
  { id: 'red', type: 'color', value: '#EF4444', label: 'Rouge', colorHex: '#EF4444', bg: 'bg-red-500 text-white' },
  { id: 'blue', type: 'color', value: '#3B82F6', label: 'Bleu', colorHex: '#3B82F6', bg: 'bg-blue-500 text-white' },
  { id: 'yellow', type: 'color', value: '#F59E0B', label: 'Jaune', colorHex: '#F59E0B', bg: 'bg-amber-400 text-slate-900' },
  { id: 'green', type: 'color', value: '#10B981', label: 'Vert', colorHex: '#10B981', bg: 'bg-emerald-500 text-white' },
  { id: 'orange', type: 'color', value: '#F97316', label: 'Orange', colorHex: '#F97316', bg: 'bg-orange-500 text-white' },
  { id: 'purple', type: 'color', value: '#8B5CF6', label: 'Violet', colorHex: '#8B5CF6', bg: 'bg-purple-500 text-white' },
  { id: 'pink', type: 'color', value: '#EC4899', label: 'Rose', colorHex: '#EC4899', bg: 'bg-pink-500 text-white' },
  { id: 'cyan', type: 'color', value: '#06B6D4', label: 'Cyan', colorHex: '#06B6D4', bg: 'bg-cyan-500 text-white' },
  { id: 'brown', type: 'color', value: '#854D0E', label: 'Marron', colorHex: '#854D0E', bg: 'bg-amber-800 text-white' },
  { id: 'black', type: 'color', value: '#1E293B', label: 'Noir', colorHex: '#1E293B', bg: 'bg-slate-800 text-white' },
  { id: 'white', type: 'color', value: '#F8FAFC', label: 'Blanc', colorHex: '#F8FAFC', bg: 'bg-slate-100 text-slate-800 border-2 border-slate-300' },
  { id: 'lime', type: 'color', value: '#84CC16', label: 'Lime', colorHex: '#84CC16', bg: 'bg-lime-500 text-slate-900' }
];

// 2. KAWAII & GARDEN EMOJIS
export const KAWAII_EMOJIS: SecretSymbol[] = [
  { id: 'tree', type: 'emoji', value: '🎄', label: 'Sapin', bg: 'bg-emerald-100 border-emerald-300' },
  { id: 'strawberry', type: 'emoji', value: '🍓', label: 'Fraise', bg: 'bg-red-100 border-red-300' },
  { id: 'star', type: 'emoji', value: '⭐', label: 'Étoile', bg: 'bg-amber-100 border-amber-300' },
  { id: 'mushroom', type: 'emoji', value: '🍄', label: 'Champi', bg: 'bg-orange-100 border-orange-300' },
  { id: 'flower', type: 'emoji', value: '🌸', label: 'Fleur', bg: 'bg-pink-100 border-pink-300' },
  { id: 'clover', type: 'emoji', value: '🍀', label: 'Trèfle', bg: 'bg-emerald-100 border-emerald-300' },
  { id: 'butterfly', type: 'emoji', value: '🦋', label: 'Papillon', bg: 'bg-sky-100 border-sky-300' },
  { id: 'bee', type: 'emoji', value: '🐝', label: 'Abeille', bg: 'bg-yellow-100 border-yellow-300' },
  { id: 'sun', type: 'emoji', value: '☀️', label: 'Soleil', bg: 'bg-amber-100 border-amber-300' },
  { id: 'heart', type: 'emoji', value: '💖', label: 'Cœur', bg: 'bg-pink-100 border-pink-300' },
  { id: 'leaf', type: 'emoji', value: '🍃', label: 'Feuille', bg: 'bg-green-100 border-green-300' },
  { id: 'sparkles', type: 'emoji', value: '✨', label: 'Étincelles', bg: 'bg-purple-100 border-purple-300' }
];

// 3. SWEETS & TREATS
export const SWEETS_EMOJIS: SecretSymbol[] = [
  { id: 'cupcake', type: 'emoji', value: '🧁', label: 'Cupcake', bg: 'bg-pink-100 border-pink-300' },
  { id: 'donut', type: 'emoji', value: '🍩', label: 'Donut', bg: 'bg-amber-100 border-amber-300' },
  { id: 'candy', type: 'emoji', value: '🍬', label: 'Bonbon', bg: 'bg-purple-100 border-purple-300' },
  { id: 'cookie', type: 'emoji', value: '🍪', label: 'Cookie', bg: 'bg-orange-100 border-orange-300' },
  { id: 'icecream', type: 'emoji', value: '🍦', label: 'Glace', bg: 'bg-rose-100 border-rose-300' },
  { id: 'cake', type: 'emoji', value: '🍰', label: 'Gâteau', bg: 'bg-red-100 border-red-300' },
  { id: 'chocolate', type: 'emoji', value: '🍫', label: 'Chocolat', bg: 'bg-amber-200 border-amber-400' },
  { id: 'cherry', type: 'emoji', value: '🍒', label: 'Cerises', bg: 'bg-red-100 border-red-300' },
  { id: 'watermelon', type: 'emoji', value: '🍉', label: 'Pastèque', bg: 'bg-emerald-100 border-emerald-300' },
  { id: 'lollipop', type: 'emoji', value: '🍭', label: 'Sucette', bg: 'bg-sky-100 border-sky-300' }
];

// 4. ANIMALS
export const ANIMALS_EMOJIS: SecretSymbol[] = [
  { id: 'cat', type: 'emoji', value: '🐱', label: 'Chat', bg: 'bg-amber-100 border-amber-300' },
  { id: 'dog', type: 'emoji', value: '🐶', label: 'Chien', bg: 'bg-orange-100 border-orange-300' },
  { id: 'rabbit', type: 'emoji', value: '🐰', label: 'Lapin', bg: 'bg-pink-100 border-pink-300' },
  { id: 'bear', type: 'emoji', value: '🐻', label: 'Ours', bg: 'bg-amber-200 border-amber-400' },
  { id: 'panda', type: 'emoji', value: '🐼', label: 'Panda', bg: 'bg-slate-100 border-slate-300' },
  { id: 'fox', type: 'emoji', value: '🦊', label: 'Renard', bg: 'bg-orange-100 border-orange-300' },
  { id: 'frog', type: 'emoji', value: '🐸', label: 'Grenouille', bg: 'bg-emerald-100 border-emerald-300' },
  { id: 'chick', type: 'emoji', value: '🐥', label: 'Poussin', bg: 'bg-yellow-100 border-yellow-300' },
  { id: 'unicorn', type: 'emoji', value: '🦄', label: 'Licorne', bg: 'bg-purple-100 border-purple-300' },
  { id: 'koala', type: 'emoji', value: '🐨', label: 'Koala', bg: 'bg-slate-200 border-slate-300' }
];

// 5. DIGITS 0-9 (pour coffres, cadenas et énigmes d'aventure)
export const DIGITS_SYMBOLS: SecretSymbol[] = [
  { id: '0', type: 'color', value: '0', label: '0', colorHex: '#334155', bg: 'bg-slate-700 text-white font-mono font-bold' },
  { id: '1', type: 'color', value: '1', label: '1', colorHex: '#2563EB', bg: 'bg-blue-600 text-white font-mono font-bold' },
  { id: '2', type: 'color', value: '2', label: '2', colorHex: '#16A34A', bg: 'bg-emerald-600 text-white font-mono font-bold' },
  { id: '3', type: 'color', value: '3', label: '3', colorHex: '#DC2626', bg: 'bg-red-600 text-white font-mono font-bold' },
  { id: '4', type: 'color', value: '4', label: '4', colorHex: '#D97706', bg: 'bg-amber-600 text-white font-mono font-bold' },
  { id: '5', type: 'color', value: '5', label: '5', colorHex: '#9333EA', bg: 'bg-purple-600 text-white font-mono font-bold' },
  { id: '6', type: 'color', value: '6', label: '6', colorHex: '#DB2777', bg: 'bg-pink-600 text-white font-mono font-bold' },
  { id: '7', type: 'color', value: '7', label: '7', colorHex: '#0891B2', bg: 'bg-cyan-600 text-white font-mono font-bold' },
  { id: '8', type: 'color', value: '8', label: '8', colorHex: '#4F46E5', bg: 'bg-indigo-600 text-white font-mono font-bold' },
  { id: '9', type: 'color', value: '9', label: '9', colorHex: '#059669', bg: 'bg-teal-600 text-white font-mono font-bold' }
];

export type ThemeType = 'colors' | 'kawaii' | 'sweets' | 'animals' | 'digits' | 'custom';

interface SecretCodeEditorProps {
  data: any;
  setData: (data: any) => void;
}

export const SecretCodeEditor: React.FC<SecretCodeEditorProps> = ({ data, setData }) => {
  const [theme, setTheme] = useState<ThemeType>(() => {
    if (data?.theme) return data.theme;
    if (
      (Array.isArray(data?.secretCode) && data.secretCode.some((s: string) => /^\d$/.test(String(s)))) ||
      (typeof data?.code === 'string' && /^\d+$/.test(data.code.trim())) ||
      (Array.isArray(data?.code) && data.code.some((s: any) => /^\d$/.test(String(s))))
    ) {
      return 'digits';
    }
    if (data?.symbols?.[0]?.type === 'color') return 'colors';
    return 'kawaii';
  });

  const [difficulty, setDifficulty] = useState<SecretCodeDifficultyId>(data?.difficulty || 'easy');
  const [allowPlayerSelectDifficulty, setAllowPlayerSelectDifficulty] = useState<boolean>(
    data?.allowPlayerSelectDifficulty !== undefined ? data.allowPlayerSelectDifficulty : true
  );

  const [codeLength, setCodeLength] = useState<number>(() => {
    if (Array.isArray(data?.secretCode) && data.secretCode.length >= 3) return data.secretCode.length;
    if (typeof data?.code === 'string' && data.code.trim().length >= 3) return data.code.trim().length;
    if (Array.isArray(data?.code) && data.code.length >= 3) return data.code.length;
    if (data?.codeLength) return data.codeLength;
    return DIFFICULTY_PRESETS[difficulty as keyof typeof DIFFICULTY_PRESETS]?.codeLength || 4;
  });

  const [symbolsCount, setSymbolsCount] = useState<number>(() => {
    if (data?.symbolsCount) return data.symbolsCount;
    if (theme === 'digits') return 10;
    return DIFFICULTY_PRESETS[difficulty as keyof typeof DIFFICULTY_PRESETS]?.symbolsCount || 6;
  });

  const [maxAttempts, setMaxAttempts] = useState<number>(() => {
    if (data?.maxAttempts) return data.maxAttempts;
    return DIFFICULTY_PRESETS[difficulty as keyof typeof DIFFICULTY_PRESETS]?.maxAttempts || 12;
  });

  const [codeMode, setCodeMode] = useState<'random' | 'fixed'>(() => {
    if (data?.codeMode) return data.codeMode;
    if (data?.secretCode || data?.code) return 'fixed';
    return 'random';
  });

  const [secretCode, setSecretCode] = useState<string[]>(() => {
    if (Array.isArray(data?.secretCode) && data.secretCode.length > 0) return data.secretCode.map(String);
    if (typeof data?.code === 'string' && data.code.trim().length > 0) return data.code.trim().split('');
    if (Array.isArray(data?.code) && data.code.length > 0) return data.code.map(String);
    return ['tree', 'strawberry', 'star', 'flower'];
  });

  // Get current active symbol pack based on theme
  const getFullPack = (): SecretSymbol[] => {
    switch (theme) {
      case 'colors':
        return CLASSIC_COLORS;
      case 'sweets':
        return SWEETS_EMOJIS;
      case 'animals':
        return ANIMALS_EMOJIS;
      case 'digits':
        return DIGITS_SYMBOLS;
      case 'kawaii':
      default:
        return KAWAII_EMOJIS;
    }
  };

  const activeSymbols = getFullPack().slice(0, symbolsCount);

  // Difficulty change handler
  const handleSelectDifficulty = (diffId: SecretCodeDifficultyId) => {
    setDifficulty(diffId);
    if (diffId !== 'custom') {
      const preset = DIFFICULTY_PRESETS[diffId];
      setCodeLength(preset.codeLength);
      setSymbolsCount(preset.symbolsCount);
      setMaxAttempts(preset.maxAttempts);
    }
  };

  // Sync to parent
  useEffect(() => {
    const currentSymbols = getFullPack().slice(0, symbolsCount);
    
    // Ensure secret code has valid symbols
    const validSecret = (secretCode && secretCode.length === codeLength)
      ? secretCode.slice(0, codeLength)
      : Array.from({ length: codeLength }, (_, i) => currentSymbols[i % currentSymbols.length]?.id || currentSymbols[0].id);

    setData({
      theme,
      difficulty,
      allowPlayerSelectDifficulty,
      codeLength,
      symbolsCount,
      maxAttempts,
      codeMode,
      symbols: currentSymbols,
      secretCode: codeMode === 'fixed' ? validSecret : undefined
    });
  }, [theme, difficulty, allowPlayerSelectDifficulty, codeLength, symbolsCount, maxAttempts, codeMode, secretCode]);

  const setSymbolAt = (idx: number, symbolId: string) => {
    const copy = [...secretCode];
    copy[idx] = symbolId;
    setSecretCode(copy);
  };

  return (
    <div className="p-5 sm:p-7 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-6">
      {/* HEADER */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base sm:text-lg font-black text-slate-800 flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#E11D48]" />
            Générateur Code Secret / Mastermind
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Combinez des couleurs ou des emojis pour créer un jeu de déduction interactif.
          </p>
        </div>
      </div>

      {/* 1. CHOIX DU THÈME & STYLE DE SYMBOLES */}
      <div className="space-y-3">
        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
          1. Style des pions & Symboles
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => setTheme('colors')}
            className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
              theme === 'colors'
                ? 'bg-rose-50/80 border-[#FF758F] text-slate-900 shadow-xs'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-full bg-red-500 shadow-2xs" />
              <span className="w-3.5 h-3.5 rounded-full bg-blue-500 shadow-2xs" />
              <span className="w-3.5 h-3.5 rounded-full bg-amber-400 shadow-2xs" />
            </div>
            <div className="text-xs font-black">Couleurs Classiques</div>
            <div className="text-[10px] text-slate-500 font-medium">Mastermind traditionnel</div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('kawaii')}
            className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
              theme === 'kawaii'
                ? 'bg-rose-50/80 border-[#FF758F] text-slate-900 shadow-xs'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <div className="text-base">🎄 🍓 ⭐</div>
            <div className="text-xs font-black">Noël & Kawaii</div>
            <div className="text-[10px] text-slate-500 font-medium">L'univers du Club Sticky</div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('sweets')}
            className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
              theme === 'sweets'
                ? 'bg-rose-50/80 border-[#FF758F] text-slate-900 shadow-xs'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <div className="text-base">🧁 🍩 🍬</div>
            <div className="text-xs font-black">Gourmandises</div>
            <div className="text-[10px] text-slate-500 font-medium">Douceurs & Sucreries</div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('animals')}
            className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1.5 ${
              theme === 'animals'
                ? 'bg-rose-50/80 border-[#FF758F] text-slate-900 shadow-xs'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <div className="text-base">🐱 🐰 🐼</div>
            <div className="text-xs font-black">Animaux Mignons</div>
            <div className="text-[10px] text-slate-500 font-medium">Compagnons adorables</div>
          </button>
        </div>
      </div>

      {/* 2. SÉLECTEUR DE DIFFICULTÉ (EXACTEMENT COMME SUR L'IMAGE) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
            2. Difficulté par défaut
          </label>
          <span className="text-[11px] font-bold text-slate-400">
            {DIFFICULTY_PRESETS[difficulty as keyof typeof DIFFICULTY_PRESETS]?.description || 'Personnalisé'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.values(DIFFICULTY_PRESETS).map((preset) => {
            const isSelected = difficulty === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectDifficulty(preset.id)}
                className={`p-3.5 sm:p-4 rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 relative overflow-hidden ${
                  isSelected
                    ? 'bg-[#2A202A] border-[#FF758F] text-white shadow-md scale-[1.02]'
                    : 'bg-[#1E1924]/90 sm:bg-slate-900 text-white/90 border-transparent hover:border-slate-700'
                }`}
              >
                {isSelected && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FF758F] shadow-[0_0_8px_#FF758F]" />
                )}
                <div className="text-xl sm:text-2xl leading-none">{preset.icon}</div>
                <div className="font-extrabold text-xs sm:text-sm text-white">
                  {preset.name}
                </div>
                <div className="text-[10px] text-slate-300 font-medium leading-tight">
                  {preset.codeLength} pions • {preset.symbolsCount} {theme === 'colors' ? 'couleurs' : 'emojis'}
                </div>
                <div className="text-[9px] text-slate-400 font-medium">
                  {preset.maxAttempts} essais
                </div>
              </button>
            );
          })}
        </div>

        {/* Option pour permettre au joueur de changer de mode en cours de jeu */}
        <div className="pt-1">
          <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 select-none bg-slate-50 p-3 rounded-2xl border border-slate-200">
            <input
              type="checkbox"
              checked={allowPlayerSelectDifficulty}
              onChange={(e) => setAllowPlayerSelectDifficulty(e.target.checked)}
              className="w-4 h-4 text-[#FF758F] rounded border-slate-300 focus:ring-[#FF758F] cursor-pointer"
            />
            <span>Permettre aux joueurs de changer de difficulté (Facile, Moyen, Difficile, Extrême)</span>
          </label>
        </div>
      </div>

      {/* 3. APERÇU DE LA PALETTE ACTIVE */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
        <div className="flex items-center justify-between text-xs font-black text-slate-700">
          <span>Palette des {symbolsCount} symboles en jeu :</span>
          <span className="text-slate-400 font-medium text-[11px]">
            {theme === 'colors' ? 'Billes colorées' : 'Emojis'}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeSymbols.map((sym, idx) => (
            <div
              key={sym.id}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center text-base shadow-2xs ${
                sym.type === 'color' ? 'rounded-full border-2 border-white shadow-sm' : ''
              } ${sym.bg}`}
              title={sym.label}
              style={sym.colorHex ? { backgroundColor: sym.colorHex } : undefined}
            >
              {sym.type === 'emoji' ? sym.value : ''}
            </div>
          ))}
        </div>
      </div>

      {/* 4. MODE DE GÉNÉRATION DU CODE SECRET */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
          3. Génération du Code Secret
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3 ${
            codeMode === 'random'
              ? 'bg-rose-50/80 border-[#FF758F] text-slate-900'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}>
            <input
              type="radio"
              name="codeMode"
              checked={codeMode === 'random'}
              onChange={() => setCodeMode('random')}
              className="mt-0.5 text-[#E11D48] focus:ring-[#FF758F]"
            />
            <div>
              <div className="font-extrabold text-xs flex items-center gap-1.5">
                <Dices className="w-3.5 h-3.5 text-[#FF758F]" />
                <span>Aléatoire à chaque partie (Recommandé)</span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                Une nouvelle combinaison secrète est créée à chaque visite pour une rejouabilité infinie.
              </div>
            </div>
          </label>

          <label className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3 ${
            codeMode === 'fixed'
              ? 'bg-rose-50/80 border-[#FF758F] text-slate-900'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}>
            <input
              type="radio"
              name="codeMode"
              checked={codeMode === 'fixed'}
              onChange={() => setCodeMode('fixed')}
              className="mt-0.5 text-[#E11D48] focus:ring-[#FF758F]"
            />
            <div>
              <div className="font-extrabold text-xs flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#E11D48]" />
                <span>Combinaison fixe prédéfinie</span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                Tous les joueurs tentent de percer le même code secret précis que tu détermines.
              </div>
            </div>
          </label>
        </div>

        {/* Sélection manuelle si code fixe */}
        {codeMode === 'fixed' && (
          <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl space-y-3 mt-3 animate-fade-in">
            <label className="block text-xs font-black text-amber-900">
              Combinaison secrète personnalisée ({codeLength} positions) :
            </label>
            <div className="flex flex-wrap gap-2.5">
              {Array.from({ length: codeLength }).map((_, idx) => {
                const currentSymId = secretCode[idx] || activeSymbols[0]?.id;
                const currentSym = activeSymbols.find(s => s.id === currentSymId) || activeSymbols[0];

                return (
                  <div key={idx} className="space-y-1 text-center">
                    <span className="text-[10px] font-bold text-slate-500">Slot {idx + 1}</span>
                    <select
                      value={currentSymId}
                      onChange={(e) => setSymbolAt(idx, e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-bold shadow-2xs"
                    >
                      {activeSymbols.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.type === 'emoji' ? `${s.value} ${s.label}` : s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
