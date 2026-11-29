import React, { useState, useMemo } from 'react';
import { GameItem, PlayerScore } from '../types';
import { Share2, Play, BarChart2, Trash2, Check, Copy, ExternalLink, Sparkles, Clock, Users, User, AlertCircle, Bookmark, Edit3, Heart, Lock, KeyRound, FileText } from 'lucide-react';
import { getGameCategory, getGameShortUrl, getGameShortCode } from '../utils/categoriesAndUrls';

interface GameCardProps {
  game: GameItem;
  onPlay: (game: GameItem) => void;
  onViewStats?: (game: GameItem) => void;
  onDelete?: (gameId: string) => void;
  onEdit?: (game: GameItem) => void;
  onToggleDraft?: (game: GameItem) => void;
  onToggleClubAccess?: (game: GameItem) => void;
  onToggleAccessType?: (game: GameItem) => void;
  canEdit?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (gameId: string) => void;
  isLocked?: boolean;
  patreonUrl?: string;
  isMemberSpace?: boolean;
  onLockedClick?: () => void;
  scores?: PlayerScore[];
}

export const GameThumbnailVignette: React.FC<{ game: GameItem }> = ({ game }) => {
  const { gameType, data } = game;

  // Custom Image Preview if available
  if (data?.imageUrl) {
    return (
      <div className="bg-[#FFF8F9] border border-[#FFE3E8] rounded-2xl p-2 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-[#FECDD3] shrink-0 bg-stone-100 shadow-2xs relative">
          <img src={data.imageUrl} alt="Aperçu du jeu" className="w-full h-full object-cover" />
        </div>
        <div className="text-left min-w-0 flex-1 overflow-hidden">
          <div className="text-xs font-black text-slate-800 line-clamp-2 leading-tight break-words">{game.title}</div>
          <div className="text-[11px] font-bold text-[#FF758F] mt-0.5 truncate">Illustration & Jeu interactif</div>
          <div className="text-[10px] text-slate-500 font-medium mt-1 truncate">Cliquez sur un mode pour jouer !</div>
        </div>
      </div>
    );
  }

  if (gameType === 'quiz') {
    const q = data?.questions?.[0];
    return (
      <div className="bg-[#FFF8F9] border border-[#FFE3E8] rounded-2xl p-3 my-2.5 text-xs max-w-full overflow-hidden">
        <div className="font-extrabold text-slate-800 truncate mb-2 flex items-center gap-1.5 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[#FF758F] shrink-0" />
          <span className="truncate">{q?.question || "Question du quiz..."}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 max-w-full overflow-hidden">
          {(q?.options?.slice(0, 2) || ["Option A", "Option B"]).map((opt: string, idx: number) => (
            <div key={idx} className="bg-white border border-[#FECDD3] px-2 py-1 rounded-xl font-bold text-[10px] text-slate-700 truncate text-center shadow-2xs min-w-0">
              {opt}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (gameType === 'wordsearch') {
    const words = data?.words || ["CHAT", "CHIEN", "OISEAU"];
    const gridSample = [
      ['C', 'H', 'A', 'T'],
      ['O', 'I', 'S', 'E'],
      ['C', 'H', 'I', 'E'],
      ['A', 'U', 'R', 'O']
    ];
    return (
      <div className="bg-[#EEF2FF] border border-[#C7D2FE] rounded-2xl p-3 my-2.5 max-w-full overflow-hidden">
        <div className="grid grid-cols-4 gap-1 w-28 max-w-full mx-auto text-center font-black text-[10px] text-[#3730A3]">
          {gridSample.map((row, r) => row.map((char, c) => (
            <div key={`${r}-${c}`} className={`p-1 rounded-md ${r === 0 ? 'bg-[#C7D2FE] text-[#1E1B4B]' : 'bg-white'}`}>
              {char}
            </div>
          )))}
        </div>
        <div className="text-[10px] font-bold text-[#4338CA] text-center mt-2 truncate">
          Mots: {words.slice(0, 3).join(', ')}...
        </div>
      </div>
    );
  }

  if (gameType === 'slidingpuzzle') {
    const imgUrl = data?.imageUrl || "https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=300&auto=format&fit=crop&q=60";
    return (
      <div 
        className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-2 my-2.5 flex items-center gap-3 select-none max-w-full overflow-hidden"
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#FCD34D] shrink-0 grid grid-cols-3 gap-0.5 bg-amber-200 select-none">
          <img 
            src={imgUrl} 
            alt="Vignette" 
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none" 
          />
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-0.5 pointer-events-none">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="border border-white/40 bg-black/10" />
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-[#92400E] truncate">Grille {data?.gridSize || 3}x{data?.gridSize || 3}</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Reconstitution d'image interactive</div>
        </div>
      </div>
    );
  }

  if (gameType === 'hangman') {
    const word = data?.items?.[0]?.word || "ABONNES";
    const masked = word.split('').map((char: string, i: number) => (i % 2 === 0 ? char : '_'));
    return (
      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-3 my-2.5 max-w-full overflow-hidden">
        <div className="flex justify-center gap-1.5 my-1 max-w-full overflow-x-auto py-0.5">
          {masked.slice(0, 8).map((char: string, idx: number) => (
            <span key={idx} className="w-5 h-6 bg-white border border-[#FCD34D] rounded-lg flex items-center justify-center font-black text-xs text-[#92400E] shadow-2xs shrink-0">
              {char}
            </span>
          ))}
        </div>
        <div className="text-[10px] font-medium text-slate-500 text-center mt-1 truncate">Devinez le mot mystère</div>
      </div>
    );
  }

  if (gameType === 'flashcards' || gameType === 'memory' || gameType === 'association') {
    let pairs: Array<{ a: string; b: string }> = [];
    if (Array.isArray(data)) {
      pairs = data.map((item: any) => ({
        a: item.term || item.a || item.item1 || item.word || item.front || (typeof item === 'string' ? item : "Question"),
        b: item.match || item.b || item.item2 || item.translation || item.back || (typeof item === 'string' ? item : "Réponse")
      }));
    } else if (data?.pairs && Array.isArray(data.pairs)) {
      pairs = data.pairs.map((item: any) => ({
        a: item.term || item.a || item.item1 || "Question",
        b: item.match || item.b || item.item2 || "Réponse"
      }));
    } else if (data?.cards && Array.isArray(data.cards)) {
      pairs = data.cards.map((item: any) => ({
        a: item.front || item.term || "Recto",
        b: item.back || item.match || "Verso"
      }));
    }

    const pair1 = pairs[0] || { a: "🐌", b: "🐌" };
    const pair2 = pairs[1] || { a: "🍓", b: "🍓" };

    const renderCardValue = (val: string) => {
      if (!val) return '❓';
      // Match emoji presentation or pictographic
      const emojiMatch = val.match(/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u);
      if (emojiMatch) {
        return <span className="text-lg sm:text-xl select-none leading-none">{emojiMatch[0]}</span>;
      }
      return <span className="text-[10px] font-black text-slate-800 line-clamp-1 leading-tight">{val}</span>;
    };

    return (
      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-2.5 my-2.5 max-w-full overflow-hidden">
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2 justify-items-center max-w-full overflow-hidden">
          <div className="w-10 h-10 sm:w-11 sm:h-11 bg-white border-2 border-[#FCD34D] rounded-xl shadow-2xs flex items-center justify-center p-0.5 overflow-hidden">
            {renderCardValue(pair1.a)}
          </div>
          <div className="w-10 h-10 sm:w-11 sm:h-11 bg-[#FEF3C7] border-2 border-[#FCD34D] rounded-xl shadow-2xs flex items-center justify-center p-0.5 overflow-hidden">
            {renderCardValue(pair1.b)}
          </div>
          <div className="w-10 h-10 sm:w-11 sm:h-11 bg-white border-2 border-[#FCD34D] rounded-xl shadow-2xs flex items-center justify-center p-0.5 overflow-hidden">
            {renderCardValue(pair2.a)}
          </div>
          <div className="w-10 h-10 sm:w-11 sm:h-11 bg-[#FEF3C7] border-2 border-[#FCD34D] rounded-xl shadow-2xs flex items-center justify-center p-0.5 overflow-hidden">
            {renderCardValue(pair2.b)}
          </div>
        </div>
      </div>
    );
  }

  if (gameType === 'nonogram') {
    return (
      <div className="bg-purple-50 border border-purple-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 sm:w-14 sm:h-14 bg-slate-800 rounded-xl p-1 grid grid-cols-5 gap-0.5 shrink-0 shadow-2xs">
          {Array.from({ length: 25 }).map((_, i) => (
            <div key={i} className={`rounded-xs ${[1,2,5,6,7,8,10,12,13,14,15,16,17,18,19,21,22,23,24].includes(i) ? 'bg-purple-400' : 'bg-slate-700'}`} />
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-purple-900 truncate">Grille {data?.gridSize || 5}x{data?.gridSize || 5} • Pixel Art</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Indices de lignes et colonnes à déduire</div>
        </div>
      </div>
    );
  }

  if (gameType === 'takuzu') {
    return (
      <div className="bg-sky-50 border border-sky-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 sm:w-14 sm:h-14 bg-sky-200/70 rounded-xl p-1 grid grid-cols-4 gap-0.5 shrink-0 shadow-2xs">
          {['1', '0', '0', '1', '0', '1', '1', '0', '1', '1', '0', '0', '0', '0', '1', '1'].map((v, i) => (
            <div key={i} className={`rounded-xs font-black text-[9px] flex items-center justify-center ${v === '0' ? 'bg-sky-500 text-white' : 'bg-pink-400 text-white'}`}>
              {v}
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-sky-900 truncate">Takuzu Binaire 0 et 1</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Équilibre et logique binaire sans triplet</div>
        </div>
      </div>
    );
  }

  if (gameType === 'kakuro') {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 sm:w-14 sm:h-14 bg-slate-800 rounded-xl p-0.5 grid grid-cols-3 gap-0.5 shrink-0 shadow-2xs">
          <div className="bg-slate-900 rounded-xs" />
          <div className="bg-slate-700 rounded-xs text-[7px] text-amber-300 font-bold flex items-center justify-center">11\</div>
          <div className="bg-slate-700 rounded-xs text-[7px] text-amber-300 font-bold flex items-center justify-center">4\</div>
          <div className="bg-slate-700 rounded-xs text-[7px] text-sky-300 font-bold flex items-center justify-center">\3</div>
          <div className="bg-white rounded-xs text-[9px] font-black text-slate-800 flex items-center justify-center">2</div>
          <div className="bg-white rounded-xs text-[9px] font-black text-slate-800 flex items-center justify-center">1</div>
          <div className="bg-slate-700 rounded-xs text-[7px] text-sky-300 font-bold flex items-center justify-center">\16</div>
          <div className="bg-white rounded-xs text-[9px] font-black text-slate-800 flex items-center justify-center">9</div>
          <div className="bg-white rounded-xs text-[9px] font-black text-slate-800 flex items-center justify-center">3</div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-amber-900 truncate">Kakuro Croisé</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Mots croisés avec sommes de chiffres</div>
        </div>
      </div>
    );
  }

  if (gameType === 'secret_code') {
    return (
      <div className="bg-pink-50 border border-pink-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 bg-white p-1.5 rounded-xl border border-pink-200 shrink-0">
          <span className="text-base">🐌</span>
          <span className="text-base">🍓</span>
          <span className="text-base">⭐</span>
          <span className="text-base">🌸</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-pink-900 truncate">Code Secret Mastermind</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Déduction logique en 8 essais max</div>
        </div>
      </div>
    );
  }

  if (gameType === 'maze') {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 sm:w-14 sm:h-14 bg-slate-700 rounded-xl p-1 flex items-center justify-between relative shrink-0">
          <span className="text-base sm:text-lg">🐌</span>
          <div className="border-t-2 border-emerald-400 border-dashed flex-1 mx-1" />
          <span className="text-base sm:text-lg">🥬</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-emerald-900 truncate">Labyrinthe Interactif</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Guidez l’escargot vers sa gourmandise</div>
        </div>
      </div>
    );
  }

  if (gameType === 'odd_one_out') {
    return (
      <div className="bg-purple-50 border border-purple-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 bg-white p-1.5 rounded-xl border border-purple-200 shrink-0">
          <span className="text-base">🐌</span>
          <span className="text-base">🪱</span>
          <span className="text-base bg-purple-100 rounded-md">🚀</span>
          <span className="text-base">🐞</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-purple-900 truncate">Trouver l’Intrus</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Séries logiques et explications amusantes</div>
        </div>
      </div>
    );
  }

  if (gameType === 'hidden_objects') {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-b from-sky-100 to-emerald-100 rounded-xl p-1 relative flex items-center justify-center shrink-0 border border-amber-200">
          <span className="text-base sm:text-lg">🐌</span>
          <span className="absolute bottom-1 right-1 text-xs">🔍</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-amber-900 truncate">Cherche & Trouve</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Trésors et détails cachés dans la scène</div>
        </div>
      </div>
    );
  }

  if (gameType === 'sudoku') {
    return (
      <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="grid grid-cols-2 gap-0.5 w-11 h-11 sm:w-12 sm:h-12 bg-indigo-900 p-1 rounded-xl shrink-0 text-center font-black text-xs text-white">
          <div className="bg-indigo-700 rounded-xs flex items-center justify-center">1</div>
          <div className="bg-white text-indigo-900 rounded-xs flex items-center justify-center">2</div>
          <div className="bg-white text-indigo-900 rounded-xs flex items-center justify-center">3</div>
          <div className="bg-indigo-700 rounded-xs flex items-center justify-center">4</div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-indigo-900 truncate">Sudoku Kawaii</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Grille logique avec détection d'erreurs</div>
        </div>
      </div>
    );
  }

  if (gameType === 'spot_difference') {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0">
          <div className="w-7 h-9 rounded-lg bg-sky-200 flex items-center justify-center text-xs">🐌</div>
          <div className="w-7 h-9 rounded-lg bg-sky-200 flex items-center justify-center text-xs relative">
            🐌
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full animate-ping" />
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-rose-900 truncate">Trouve les Différences</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">5 anomalies à repérer sur les scènes</div>
        </div>
      </div>
    );
  }

  if (gameType === 'coded_phrase' || gameType === 'phrase') {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0">
          <div className="w-6 h-8 bg-white border border-amber-300 rounded-lg flex flex-col items-center justify-center text-[11px] font-black shadow-2xs">
            <span>🌸</span><span className="text-[8px] text-amber-600 font-bold">A</span>
          </div>
          <div className="w-6 h-8 bg-white border border-amber-300 rounded-lg flex flex-col items-center justify-center text-[11px] font-black shadow-2xs">
            <span>🐌</span><span className="text-[8px] text-amber-600 font-bold">E</span>
          </div>
          <div className="w-6 h-8 bg-white border border-amber-300 rounded-lg flex flex-col items-center justify-center text-[11px] font-black shadow-2xs">
            <span>⭐</span><span className="text-[8px] text-amber-600 font-bold">S</span>
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-amber-900 truncate">Phrase Codée</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">1 symbole = 1 lettre à décrypter</div>
        </div>
      </div>
    );
  }

  if (gameType === 'cryptogram') {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0">
          <div className="w-5 h-7 bg-white border border-amber-300 rounded flex flex-col items-center justify-center text-[9px] font-black">
            <span>S</span><span className="text-[7px] text-slate-400">12</span>
          </div>
          <div className="w-5 h-7 bg-white border border-amber-300 rounded flex flex-col items-center justify-center text-[9px] font-black">
            <span>N</span><span className="text-[7px] text-slate-400">07</span>
          </div>
          <div className="w-5 h-7 bg-white border border-amber-300 rounded flex flex-col items-center justify-center text-[9px] font-black">
            <span>A</span><span className="text-[7px] text-slate-400">19</span>
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-amber-900 truncate">Code Secret Symboles</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Chiffres & symboles à décrypter</div>
        </div>
      </div>
    );
  }

  if (gameType === 'logical_sequence') {
    return (
      <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 bg-white px-2 py-1.5 rounded-xl border border-indigo-200 shrink-0 text-xs">
          <span>🐌</span><span>🌿</span><span>🐌</span><span className="font-black text-amber-500">?</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-indigo-900 truncate">Suite Logique</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Trouvez l'élément suivant dans la série</div>
        </div>
      </div>
    );
  }

  if (gameType === 'true_false') {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0 font-black text-xs">
          <span className="px-1.5 py-1 bg-emerald-500 text-white rounded-lg">V</span>
          <span className="px-1.5 py-1 bg-rose-500 text-white rounded-lg">F</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-emerald-900 truncate">Vrai ou Faux</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Anecdotes surprenantes et explications</div>
        </div>
      </div>
    );
  }

  if (gameType === 'who_am_i') {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 bg-amber-100 border border-amber-300 rounded-xl flex items-center justify-center text-lg shrink-0">
          ❓
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-amber-900 truncate">Qui suis-je ?</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Indices successifs pour démasquer le mystère</div>
        </div>
      </div>
    );
  }

  if (gameType === 'battleship') {
    return (
      <div className="bg-sky-50 border border-sky-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 bg-sky-200 border border-sky-300 rounded-xl flex items-center justify-center text-lg shrink-0">
          🚢
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-sky-900 truncate">Bataille Navale Solo</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Placement tactique avec décompte par rangée</div>
        </div>
      </div>
    );
  }

  if (gameType === 'magic_square') {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 bg-amber-200 border border-amber-300 rounded-xl flex items-center justify-center font-black text-amber-900 text-xs shrink-0">
          =15
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-amber-900 truncate">Carré Magique</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Somme constante sur toutes les lignes</div>
        </div>
      </div>
    );
  }

  if (gameType === 'hitori') {
    return (
      <div className="bg-slate-100 border border-slate-300 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0">
          <div className="w-5 h-5 bg-slate-900 rounded"></div>
          <div className="w-5 h-5 bg-white border border-slate-300 rounded flex items-center justify-center text-[10px] font-bold">2</div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-slate-900 truncate">Hitori</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Élimination logique des doublons</div>
        </div>
      </div>
    );
  }

  if (gameType === 'futoshiki') {
    return (
      <div className="bg-purple-50 border border-purple-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 shrink-0 font-black text-xs text-purple-800">
          <span>2</span><span>&gt;</span><span>1</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-purple-900 truncate">Futoshiki</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Grille latine avec inégalités &lt; et &gt;</div>
        </div>
      </div>
    );
  }

  if (gameType === 'hashi') {
    return (
      <div className="bg-sky-50 border border-sky-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 shrink-0">
          <div className="w-5 h-5 rounded-full bg-sky-500 text-white font-black text-[10px] flex items-center justify-center">2</div>
          <div className="w-3 sm:w-4 h-0.5 bg-sky-600"></div>
          <div className="w-5 h-5 rounded-full bg-sky-500 text-white font-black text-[10px] flex items-center justify-center">3</div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-sky-900 truncate">Hashi (Ponts)</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Reliez les îles avec 1 ou 2 ponts</div>
        </div>
      </div>
    );
  }

  if (gameType === 'slitherlink') {
    return (
      <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 border-2 border-indigo-600 rounded-xl flex items-center justify-center text-xs font-black text-indigo-900 shrink-0">
          3
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-indigo-900 truncate">Slitherlink</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Tracez une boucle unique continue</div>
        </div>
      </div>
    );
  }

  if (gameType === 'shadow_match') {
    return (
      <div className="bg-slate-100 border border-slate-300 rounded-2xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-base">🐌</span>
          <span className="text-base" style={{ filter: 'brightness(0)' }}>🐌</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-extrabold text-slate-900 truncate">Jeu des Ombres</div>
          <div className="text-[10px] font-medium text-slate-500 truncate">Retrouve la silhouette exacte du modèle</div>
        </div>
      </div>
    );
  }

  // Fallback vignette
  return (
    <div className="bg-[#FAF8F5] border border-stone-200/80 rounded-2xl p-3 my-2.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-700 max-w-full overflow-hidden">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <div className="w-8 h-8 rounded-xl bg-[#FFE4E6] flex items-center justify-center text-[#E11D48] text-sm shrink-0">
          🐌
        </div>
        <div className="text-left min-w-0 flex-1 overflow-hidden">
          <div className="text-xs font-black text-slate-800 line-clamp-2 leading-tight break-words">{game.title}</div>
          <div className="text-[10px] text-slate-500 font-medium truncate">Jeu interactif The Snail's Gazette</div>
        </div>
      </div>
      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3] shrink-0">Prêt</span>
    </div>
  );
};

export const GameCard: React.FC<GameCardProps> = ({
  game,
  onPlay,
  onViewStats,
  onDelete,
  onEdit,
  onToggleDraft,
  onToggleClubAccess,
  onToggleAccessType,
  canEdit = false,
  isFavorite = false,
  onToggleFavorite,
  isLocked = false,
  patreonUrl = "https://www.patreon.com/cw/Stickyandkawaii62",
  isMemberSpace = false,
  onLockedClick,
  scores = []
}) => {
  const [copied, setCopied] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Dynamic score matching to accurately count subscriber plays
  const gameScores = useMemo(() => {
    if (!scores || !Array.isArray(scores)) return [];
    const targetId = game.id;
    const targetShort = game.shortCode || game.id.replace('game-', '');
    return scores.filter(s => 
      s && (
        s.gameId === targetId || 
        s.gameId === targetShort || 
        s.gameId === `game-${targetShort}` || 
        s.gameId === targetId.replace('game-', '') ||
        (game.title && s.gameTitle && s.gameTitle.toLowerCase() === game.title.toLowerCase())
      )
    );
  }, [scores, game.id, game.shortCode, game.title]);

  const subscriberCount = useMemo(() => {
    const subscriberPlayers = new Set<string>();
    gameScores.forEach(s => {
      const name = (s.playerName || '').trim();
      if (name && !name.toLowerCase().startsWith('invité') && !name.toLowerCase().startsWith('invite') && !name.toLowerCase().startsWith('guest') && !s.isGuest && name.includes('@')) {
        subscriberPlayers.add(name.toLowerCase());
      }
    });
    return subscriberPlayers.size;
  }, [gameScores]);

  const guestPlaysCount = useMemo(() => {
    return gameScores.filter(s => s.isGuest || !s.isSubscriber || (s.playerName && (s.playerName.toLowerCase().startsWith('invité') || s.playerName.toLowerCase().startsWith('invite') || !s.playerName.includes('@')))).length;
  }, [gameScores]);

  const totalPlaysCount = useMemo(() => {
    return gameScores.length || game.stats?.playsCount || 0;
  }, [gameScores, game.stats]);

  const getGameTypeLabel = (type: string) => {
    switch(type) {
      case 'wordsearch': return { label: 'Mots Mêlés', color: 'bg-[#E0E7FF] text-[#3730A3] border-[#C7D2FE]' };
      case 'quiz': return { label: 'Quiz', color: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]' };
      case 'hangman': return { label: 'Le Pendu', color: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]' };
      case 'crossword': return { label: 'Mots Croisés', color: 'bg-[#E0F2FE] text-[#075985] border-[#BAE6FD]' };
      case 'scramble': return { label: 'Brouillage', color: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]' };
      case 'memory': return { label: 'Mémoire', color: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]' };
      case 'flashcards': return { label: 'Cartes Éclair', color: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]' };
      case 'slidingpuzzle': return { label: 'Puzzle', color: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]' };
      case 'nonogram': return { label: 'Nonogramme', color: 'bg-purple-100 text-purple-800 border-purple-200' };
      case 'takuzu': return { label: 'Takuzu', color: 'bg-sky-100 text-sky-800 border-sky-200' };
      case 'kakuro': return { label: 'Kakuro', color: 'bg-amber-100 text-amber-800 border-amber-200' };
      case 'secret_code': return { label: 'Code Secret', color: 'bg-pink-100 text-pink-800 border-pink-200' };
      case 'maze': return { label: 'Labyrinthe', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
      case 'odd_one_out': return { label: 'Intrus', color: 'bg-purple-100 text-purple-800 border-purple-200' };
      case 'hidden_objects': return { label: 'Cherche & Trouve', color: 'bg-amber-100 text-amber-800 border-amber-200' };
      case 'sudoku': return { label: 'Sudoku', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' };
      case 'spot_difference': return { label: 'Trouve les Différences', color: 'bg-rose-100 text-rose-800 border-rose-200' };
      case 'coded_phrase':
      case 'phrase': return { label: 'Phrase Codée', color: 'bg-amber-100 text-amber-800 border-amber-200' };
      case 'text_ajoure': return { label: 'Texte Ajouré & Pochoir', color: 'bg-sky-100 text-sky-800 border-sky-200' };
      case 'cryptogram': return { label: 'Code Secret Symboles', color: 'bg-amber-100 text-amber-800 border-amber-200' };
      case 'logical_sequence': return { label: 'Suite Logique', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' };
      case 'true_false': return { label: 'Vrai ou Faux', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
      case 'who_am_i': return { label: 'Qui suis-je ?', color: 'bg-amber-100 text-amber-800 border-amber-200' };
      case 'association': return { label: 'Association', color: 'bg-purple-100 text-purple-800 border-purple-200' };
      case 'battleship': return { label: 'Bataille Navale', color: 'bg-sky-100 text-sky-800 border-sky-200' };
      case 'magic_square': return { label: 'Carré Magique', color: 'bg-amber-100 text-amber-800 border-amber-200' };
      case 'hitori': return { label: 'Hitori', color: 'bg-slate-200 text-slate-800 border-slate-300' };
      case 'futoshiki': return { label: 'Futoshiki', color: 'bg-purple-100 text-purple-800 border-purple-200' };
      case 'hashi': return { label: 'Hashi (Ponts)', color: 'bg-sky-100 text-sky-800 border-sky-200' };
      case 'slitherlink': return { label: 'Slitherlink', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' };
      case 'shadow_match': return { label: 'Jeu des Ombres', color: 'bg-slate-200 text-slate-800 border-slate-300' };
      case 'logigramme': return { label: 'Logigramme', color: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]' };
      default: return { label: type, color: 'bg-[#E0E7FF] text-[#3730A3] border-[#C7D2FE]' };
    }
  };

  const typeInfo = getGameTypeLabel(game.gameType);
  const category = getGameCategory(game);
  const shortCode = getGameShortCode(game);

  const handleCopyLink = () => {
    const playUrl = getGameShortUrl(game);
    try {
      navigator.clipboard.writeText(playUrl);
    } catch (e) {
      const input = document.createElement('input');
      input.value = playUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleCardClick = () => {
    if (isLocked) {
      if (isMemberSpace && onLockedClick) {
        onLockedClick();
      } else {
        window.open(patreonUrl, '_blank');
      }
      return;
    }
    if (canEdit && onEdit) {
      onEdit(game);
    } else {
      onPlay(game);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group">
      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {canEdit && onToggleDraft ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleDraft(game);
                }}
                className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border transition-all cursor-pointer flex items-center gap-1 shadow-2xs hover:scale-105 ${
                  game.isDraft
                    ? 'bg-slate-200 text-slate-800 border-slate-400 hover:bg-slate-300'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                }`}
                title={game.isDraft ? "Jeu actuellement en BROUILLON (masqué aux visiteurs). Cliquer pour publier." : "Jeu actuellement EN LIGNE. Cliquer pour passer en brouillon (masquer aux visiteurs)."}
              >
                <FileText className="w-3 h-3" />
                {game.isDraft ? '📝 Brouillon' : '✅ En ligne'}
              </button>
            ) : game.isDraft ? (
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 flex items-center gap-1">
                <FileText className="w-3 h-3" />
                Brouillon
              </span>
            ) : null}
            <span className={`text-xs font-bold px-3 py-0.5 rounded-full border ${typeInfo.color}`}>
              {typeInfo.label}
            </span>
            {/* 1. TYPE D'ACCÈS : GRATUIT vs ABONNÉS */}
            {canEdit ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onToggleAccessType) {
                    onToggleAccessType(game);
                  } else {
                    onToggleClubAccess?.(game);
                  }
                }}
                className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border transition-all cursor-pointer flex items-center gap-1 shadow-2xs hover:scale-105 ${
                  game.accessType === 'subscribers'
                    ? 'bg-amber-100 text-amber-950 border-amber-300 hover:bg-amber-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                }`}
                title="Cliquer pour basculer : Gratuit ou Abonnés"
              >
                {game.accessType === 'subscribers' ? '⚔️ Abonnés' : '🌸 Gratuit'}
              </button>
            ) : game.accessType === 'subscribers' ? (
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                ⚔️ Abonnés
              </span>
            ) : (
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                🌸 Gratuit
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onToggleFavorite && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(game.id);
                }}
                className={`p-1.5 rounded-full transition-colors ${
                  isFavorite ? 'text-rose-500 bg-rose-50' : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50'
                }`}
                title={isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>
        </div>

        <div 
          onClick={handleCardClick}
          className="cursor-pointer"
          title={isLocked ? (isMemberSpace ? "Jeu secret - Saisis ton code de jeu ci-dessus pour le débloquer !" : "Réservé aux abonnés - Cliquer pour découvrir le Club") : canEdit ? "Cliquer pour modifier ce jeu" : "Cliquer pour lancer le jeu"}
        >
          <h3 className="font-extrabold text-slate-800 text-base sm:text-lg mb-1 group-hover:text-[#FF758F] transition-colors flex items-start justify-between gap-2">
            <span className="line-clamp-2 leading-snug flex-1 break-words">{game.title}</span>
            {canEdit && (
              <span className="shrink-0 text-[10px] font-black text-purple-700 bg-purple-100/90 px-2 py-0.5 rounded-full border border-purple-200 inline-flex items-center gap-1 mt-0.5">
                <Edit3 className="w-2.5 h-2.5 text-purple-600" /> Modifier
              </span>
            )}
          </h3>
          
          {/* GAME THUMBNAIL / VIGNETTE */}
          {isLocked ? (
            <div className="relative overflow-hidden rounded-2xl my-3">
              <div className="filter blur-[1.5px] opacity-75 select-none pointer-events-none transition-all">
                <GameThumbnailVignette game={game} />
              </div>
              <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-[0.5px] rounded-2xl flex flex-col items-center justify-center text-center p-3">
                <div className="w-10 h-10 rounded-full bg-white/95 text-[#E11D48] shadow-md flex items-center justify-center mb-1">
                  <Lock className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-black text-white drop-shadow-md">
                  {isMemberSpace ? "Jeu secret • Code requis" : "Réservé aux abonnés du club"}
                </span>
              </div>
            </div>
          ) : (
            <GameThumbnailVignette game={game} />
          )}
        </div>

        <p className="text-slate-500 text-xs mb-4 line-clamp-2 leading-relaxed font-medium">{game.description}</p>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold pt-3 border-t border-stone-100">
            <span className="flex items-center gap-1.5 text-purple-800 bg-purple-50 px-2.5 py-1 rounded-full border border-purple-200/60 font-bold" title="Membres abonnés inscrits">
              <Users className="w-3.5 h-3.5 text-purple-600" />
              {subscriberCount} {subscriberCount > 1 ? 'abonnés' : 'abonné'}
            </span>
            <span className="flex items-center gap-1.5 text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/60 font-bold" title="Parties jouées par des visiteurs ou invités non abonnés">
              <User className="w-3.5 h-3.5 text-emerald-600" />
              {guestPlaysCount} {guestPlaysCount > 1 ? 'invités' : 'invité'}
            </span>
            <span className="flex items-center gap-1 text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200 font-bold" title="Total cumulé des parties">
              {totalPlaysCount} {totalPlaysCount > 1 ? 'parties' : 'partie'}
            </span>
          </div>
        )}
      </div>

      <div className="bg-[#FAF8F5] px-2.5 sm:px-4 py-2 border-t border-stone-200/60 flex items-center justify-between gap-1 flex-nowrap">
        <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap shrink-0">
          {isLocked ? (
            isMemberSpace ? (
              <button
                onClick={onLockedClick}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-[#FF758F] hover:bg-[#FF5277] text-white rounded-full text-xs font-extrabold shadow-2xs transition-all active:scale-95 cursor-pointer group/btn shrink-0"
              >
                <KeyRound className="w-3.5 h-3.5 text-white group-hover/btn:scale-110 transition-transform" />
                <span>Débloquer</span>
              </button>
            ) : (
              <a
                href={patreonUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-[#FF758F] hover:bg-[#FF5277] text-white rounded-full text-xs font-extrabold shadow-2xs transition-all active:scale-95 cursor-pointer group/btn shrink-0"
              >
                <Heart className="w-3.5 h-3.5 fill-current text-white group-hover/btn:scale-110 transition-transform" />
                <span>Club</span>
                <ExternalLink className="w-3 h-3 text-white/90" />
              </a>
            )
          ) : (
            <button
              onClick={() => onPlay(game)}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-[#FF758F] hover:bg-[#FF5277] text-white rounded-full text-xs font-extrabold shadow-2xs transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current text-white" />
              <span>Jouer</span>
            </button>
          )}

          {onViewStats && (
            <button
              onClick={() => onViewStats(game)}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 bg-white hover:bg-stone-50 text-slate-700 border border-stone-200 rounded-full text-xs font-bold transition-all cursor-pointer shadow-2xs shrink-0"
              title="Statistiques du jeu"
            >
              <BarChart2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Stats</span>
            </button>
          )}

          {canEdit && (
            <button
              onClick={handleCopyLink}
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                copied 
                  ? 'bg-[#FFE4E6] text-[#E11D48] border-[#FECDD3]' 
                  : 'bg-white text-slate-700 border-stone-200 hover:bg-stone-50'
              }`}
              title="Copier le lien"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#E11D48]" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
              <span>{copied ? "Copié !" : "Lien"}</span>
            </button>
          )}
        </div>

        {onDelete && (
          <button
            onClick={() => setShowDeleteModal(true)}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full transition-colors cursor-pointer shrink-0"
            title="Supprimer le jeu"
          >
            <Trash2 className="w-4 h-4 text-slate-400 hover:text-rose-600" />
          </button>
        )}
      </div>

      {showDeleteModal && onDelete && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm cursor-pointer animate-fade-in"
          onClick={() => setShowDeleteModal(false)}
        >
          <div 
            className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-xl border border-slate-100 cursor-default"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-500 mb-4">
              <div className="p-3 bg-rose-100 rounded-full">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">Supprimer le jeu ?</h3>
            </div>
            <p className="text-slate-600 text-sm font-medium mb-6">
              Es-tu sûre de vouloir supprimer "{game.title}" ? Cette action est irréversible.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={() => {
                  onDelete(game.id);
                  setShowDeleteModal(false);
                }}
                className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-rose-500 hover:bg-rose-600 transition-colors shadow-sm"
              >
                Supprimer définitivement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

