import React, { useState, useMemo } from 'react';
import { GameItem, PlayerScore } from '../types';
import {
  Play,
  BarChart2,
  Trash2,
  Check,
  Copy,
  ExternalLink,
  Users,
  User,
  AlertCircle,
  Edit3,
  Heart,
  Lock,
  KeyRound,
  FileText,
  Trophy,
  Gamepad2,
} from 'lucide-react';
import { getGameCategory, getGameShortUrl } from '../utils/categoriesAndUrls';
import { isStaticLocalGame } from '../data/staticGamesRegistry';
import { getThemeUiTokens, useSiteTheme } from '../utils/siteTheme';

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
  isUnlockedByCode?: boolean;
  patreonUrl?: string;
  isMemberSpace?: boolean;
  onLockedClick?: () => void;
  onOpenMailClub?: () => void;
  scores?: PlayerScore[];
  bestScore?: PlayerScore;
  layout?: 'vertical' | 'horizontal';
}

export const GameThumbnailVignette: React.FC<{ game: GameItem }> = ({ game }) => {
  const { gameType, data } = game;
  const siteTheme = useSiteTheme();
  const tokens = getThemeUiTokens(siteTheme);
  const symbolA = siteTheme === 'noel' ? '🎄' : siteTheme === 'hiver' ? '❄️' : '🌸';
  const symbolB = siteTheme === 'noel' ? '🎁' : siteTheme === 'hiver' ? '💎' : '✨';
  const symbolC = siteTheme === 'noel' ? '❄️' : siteTheme === 'hiver' ? '🌟' : '🦋';

  // Custom Image Preview if available (clean 16:10 artwork without nested box or duplicate title)
  if (data?.imageUrl) {
    const isPuzzle = gameType === 'slidingpuzzle';
    return (
      <div
        className="relative w-full aspect-[16/10] my-2 rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2] select-none"
        onContextMenu={(e) => isPuzzle && e.preventDefault()}
      >
        <img
          src={data.imageUrl}
          alt={game.title}
          draggable={!isPuzzle}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        {isPuzzle && (
          <>
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="border border-white/40" />
              ))}
            </div>
            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-white/95 border border-[#E5DDD0] text-[10px] font-semibold text-[#1D3B31] shadow-2xs">
              Puzzle {data?.gridSize || 3}×{data?.gridSize || 3}
            </span>
          </>
        )}
      </div>
    );
  }

  if (gameType === 'quiz') {
    const q = data?.questions?.[0];
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-3 my-2.5 text-xs max-w-full overflow-hidden">
        <div className="font-semibold text-[#1E1B18] truncate mb-2 min-w-0">
          {q?.question || 'Question du quiz...'}
        </div>
        <div className="grid grid-cols-2 gap-1.5 max-w-full overflow-hidden">
          {(q?.options?.slice(0, 2) || ['Option A', 'Option B']).map((opt: string, idx: number) => (
            <div
              key={idx}
              className="bg-white border border-[#E5DDD0] px-2 py-1 rounded-lg font-medium text-[10px] text-[#5C534A] truncate text-center min-w-0"
            >
              {opt}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (gameType === 'wordsearch') {
    const words = data?.words || ['CHAT', 'CHIEN', 'OISEAU'];
    const gridSample = [
      ['C', 'H', 'A', 'T'],
      ['O', 'I', 'S', 'E'],
      ['C', 'H', 'I', 'E'],
      ['A', 'U', 'R', 'O'],
    ];
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-3 my-2.5 max-w-full overflow-hidden">
        <div className="grid grid-cols-4 gap-1 w-28 max-w-full mx-auto text-center font-bold text-[10px] text-[#21463A]">
          {gridSample.map((row, r) =>
            row.map((char, c) => (
              <div
                key={`${r}-${c}`}
                className={`p-1 rounded-sm ${
                  r === 0 ? 'bg-[#EEF6F3] text-[#21463A]' : 'bg-white border border-[#E5DDD0]/60 text-[#1E1B18]'
                }`}
              >
                {char}
              </div>
            ))
          )}
        </div>
        <div className="text-[10px] font-medium text-[#5C534A] text-center mt-2 truncate">
          Mots : {words.slice(0, 3).join(', ')}...
        </div>
      </div>
    );
  }

  if (gameType === 'slidingpuzzle') {
    const imgUrl = data?.imageUrl || '/assets/logo.png';
    return (
      <div
        className="relative w-full aspect-[16/10] my-2 rounded-xl overflow-hidden border border-[#D6CEC2] bg-[#FAF7F2] select-none"
        onContextMenu={(e) => e.preventDefault()}
      >
        <img
          src={imgUrl}
          alt={game.title}
          draggable={false}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover pointer-events-none select-none"
        />
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="border border-white/40" />
          ))}
        </div>
        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-white/95 border border-[#E5DDD0] text-[10px] font-semibold text-[#1D3B31] shadow-2xs">
          Puzzle {data?.gridSize || 3}×{data?.gridSize || 3}
        </span>
      </div>
    );
  }

  if (gameType === 'hangman') {
    const word = data?.items?.[0]?.word || 'STICKY';
    const masked = word.split('').map((char: string, i: number) => (i % 2 === 0 ? char : '_'));
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-3 my-2.5 max-w-full overflow-hidden">
        <div className="flex justify-center gap-1.5 my-1 max-w-full overflow-x-auto py-0.5">
          {masked.slice(0, 8).map((char: string, idx: number) => (
            <span
              key={idx}
              className="w-5 h-6 bg-white border border-[#D6CEC2] rounded-md flex items-center justify-center font-bold text-xs text-[#1E1B18] shrink-0 font-postal-mono"
            >
              {char}
            </span>
          ))}
        </div>
        <div className="text-[10px] font-medium text-[#5C534A] text-center mt-1 truncate">
          Devine le mot mystère
        </div>
      </div>
    );
  }

  if (gameType === 'flashcards' || gameType === 'memory' || gameType === 'association') {
    let pairs: Array<{ a: string; b: string }> = [];
    if (Array.isArray(data)) {
      pairs = data.map((item: any) => ({
        a: item.term || item.a || item.item1 || item.word || item.front || (typeof item === 'string' ? item : 'Question'),
        b: item.match || item.b || item.item2 || item.translation || item.back || (typeof item === 'string' ? item : 'Réponse'),
      }));
    } else if (data?.pairs && Array.isArray(data.pairs)) {
      pairs = data.pairs.map((item: any) => ({
        a: item.term || item.a || item.item1 || 'Question',
        b: item.match || item.b || item.item2 || 'Réponse',
      }));
    } else if (data?.cards && Array.isArray(data.cards)) {
      pairs = data.cards.map((item: any) => ({
        a: item.front || item.term || 'Recto',
        b: item.back || item.match || 'Verso',
      }));
    }

    const pair1 = pairs[0] || { a: symbolA, b: symbolA };
    const pair2 = pairs[1] || { a: symbolB, b: symbolB };

    const renderCardValue = (val: string) => {
      if (!val) return '?';
      const emojiMatch = val.match(/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u);
      if (emojiMatch) {
        return <span className="text-lg select-none leading-none">{emojiMatch[0]}</span>;
      }
      return <span className="text-[10px] font-semibold text-[#1E1B18] line-clamp-1 leading-tight">{val}</span>;
    };

    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 max-w-full overflow-hidden">
        <div className="grid grid-cols-4 gap-1.5 justify-items-center max-w-full overflow-hidden">
          <div className="w-10 h-10 bg-white border border-[#D6CEC2] rounded-lg flex items-center justify-center p-0.5 overflow-hidden">
            {renderCardValue(pair1.a)}
          </div>
          <div className="w-10 h-10 bg-[#FAF4EA] border border-[#DFC9AE] rounded-lg flex items-center justify-center p-0.5 overflow-hidden">
            {renderCardValue(pair1.b)}
          </div>
          <div className="w-10 h-10 bg-white border border-[#D6CEC2] rounded-lg flex items-center justify-center p-0.5 overflow-hidden">
            {renderCardValue(pair2.a)}
          </div>
          <div className="w-10 h-10 bg-[#FAF4EA] border border-[#DFC9AE] rounded-lg flex items-center justify-center p-0.5 overflow-hidden">
            {renderCardValue(pair2.b)}
          </div>
        </div>
      </div>
    );
  }

  if (gameType === 'nonogram') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 bg-[#1E1B18] rounded-lg p-1 grid grid-cols-5 gap-0.5 shrink-0">
          {Array.from({ length: 25 }).map((_, i) => (
            <div
              key={i}
              className={`rounded-[1px] ${
                [1, 2, 5, 6, 7, 8, 10, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24].includes(i)
                  ? 'bg-[#C83E4D]'
                  : 'bg-[#37322D]'
              }`}
            />
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">
            Grille {data?.gridSize || 5}×{data?.gridSize || 5} · Pixel Art
          </div>
          <div className="text-[11px] text-[#5C534A] truncate">Indices de lignes et colonnes</div>
        </div>
      </div>
    );
  }

  if (gameType === 'takuzu') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 bg-[#E5DDD0] rounded-lg p-1 grid grid-cols-4 gap-0.5 shrink-0">
          {['1', '0', '0', '1', '0', '1', '1', '0', '1', '1', '0', '0', '0', '0', '1', '1'].map((v, i) => (
            <div
              key={i}
              className={`rounded-[2px] font-bold text-[9px] flex items-center justify-center font-postal-mono ${
                v === '0' ? 'bg-[#21463A] text-white' : 'bg-[#C83E4D] text-white'
              }`}
            >
              {v}
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Takuzu binaire 0 et 1</div>
          <div className="text-[11px] text-[#5C534A] truncate">Logique binaire sans triplet</div>
        </div>
      </div>
    );
  }

  if (gameType === 'kakuro') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 bg-[#1E1B18] rounded-lg p-0.5 grid grid-cols-3 gap-0.5 shrink-0">
          <div className="bg-[#1E1B18]" />
          <div className="bg-[#37322D] text-[7px] text-[#F5EFE6] font-bold flex items-center justify-center">11\</div>
          <div className="bg-[#37322D] text-[7px] text-[#F5EFE6] font-bold flex items-center justify-center">4\</div>
          <div className="bg-[#37322D] text-[7px] text-[#DFC9AE] font-bold flex items-center justify-center">\3</div>
          <div className="bg-white text-[9px] font-bold text-[#1E1B18] flex items-center justify-center">2</div>
          <div className="bg-white text-[9px] font-bold text-[#1E1B18] flex items-center justify-center">1</div>
          <div className="bg-[#37322D] text-[7px] text-[#DFC9AE] font-bold flex items-center justify-center">\16</div>
          <div className="bg-white text-[9px] font-bold text-[#1E1B18] flex items-center justify-center">9</div>
          <div className="bg-white text-[9px] font-bold text-[#1E1B18] flex items-center justify-center">3</div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Kakuro croisé</div>
          <div className="text-[11px] text-[#5C534A] truncate">Sommes et chiffres croisés</div>
        </div>
      </div>
    );
  }

  if (gameType === 'secret_code') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 bg-white px-2 py-1.5 rounded-lg border border-[#E5DDD0] shrink-0">
          <span className="text-sm">{symbolA}</span>
          <span className="text-sm">{symbolB}</span>
          <span className="text-sm">⭐</span>
          <span className="text-sm">{symbolC}</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Code secret</div>
          <div className="text-[11px] text-[#5C534A] truncate">Déduction en 8 essais</div>
        </div>
      </div>
    );
  }

  if (gameType === 'maze') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 bg-[#1D3B31] rounded-lg p-1.5 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
            <rect x="2" y="2" width="32" height="32" rx="4" fill={tokens.creamHex} stroke={tokens.borderHex} strokeWidth="2" />
            <path d="M9 2v12h10V9h8M2 20h14v8h10M24 20v14" fill="none" stroke={tokens.primaryHex} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="6" cy="6" r="2.6" fill={tokens.accentHex} />
            <circle cx="30" cy="30" r="2.6" fill={tokens.borderHex} />
          </svg>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Labyrinthe interactif</div>
          <div className="text-[11px] text-[#5C534A] truncate">4 difficultés · 15×15 à 41×41</div>
        </div>
      </div>
    );
  }

  if (gameType === 'odd_one_out') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 bg-white px-2 py-1.5 rounded-lg border border-[#E5DDD0] shrink-0">
          <span className="text-sm">{symbolA}</span>
          <span className="text-sm">{symbolC}</span>
          <span className="text-sm bg-[#EEF6F3] rounded px-0.5">🚀</span>
          <span className="text-sm">{symbolB}</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Trouver l’intrus</div>
          <div className="text-[11px] text-[#5C534A] truncate">Observation et logique</div>
        </div>
      </div>
    );
  }

  if (gameType === 'hidden_objects') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-12 h-12 bg-white rounded-lg p-1 relative flex items-center justify-center shrink-0 border border-[#E5DDD0]">
          <span className="text-base">{symbolA}</span>
          <span className="absolute bottom-1 right-1 text-[10px]">🔍</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Cherche & trouve</div>
          <div className="text-[11px] text-[#5C534A] truncate">Détails cachés dans la scène</div>
        </div>
      </div>
    );
  }

  if (gameType === 'sudoku') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="grid grid-cols-2 gap-0.5 w-11 h-11 bg-[#1E1B18] p-1 rounded-lg shrink-0 text-center font-bold text-xs text-white font-postal-mono">
          <div className="bg-[#21463A] rounded-[2px] flex items-center justify-center">1</div>
          <div className="bg-white text-[#1E1B18] rounded-[2px] flex items-center justify-center">2</div>
          <div className="bg-white text-[#1E1B18] rounded-[2px] flex items-center justify-center">3</div>
          <div className="bg-[#21463A] rounded-[2px] flex items-center justify-center">4</div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Sudoku</div>
          <div className="text-[11px] text-[#5C534A] truncate">Grille logique classique</div>
        </div>
      </div>
    );
  }

  if (gameType === 'spot_difference') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0">
          <div className="w-7 h-9 rounded-md bg-white border border-[#E5DDD0] flex items-center justify-center text-xs">{symbolA}</div>
          <div className="w-7 h-9 rounded-md bg-white border border-[#C83E4D] flex items-center justify-center text-xs relative">
            {symbolA}
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Jeu des différences</div>
          <div className="text-[11px] text-[#5C534A] truncate">Anomalies à repérer</div>
        </div>
      </div>
    );
  }

  if (gameType === 'coded_phrase' || gameType === 'phrase') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0">
          <div className="w-6 h-8 bg-white border border-[#D6CEC2] rounded-md flex flex-col items-center justify-center text-[11px] font-bold">
            <span>{symbolC}</span>
            <span className="text-[8px] text-[#C83E4D]">A</span>
          </div>
          <div className="w-6 h-8 bg-white border border-[#D6CEC2] rounded-md flex flex-col items-center justify-center text-[11px] font-bold">
            <span>{symbolA}</span>
            <span className="text-[8px] text-[#C83E4D]">E</span>
          </div>
          <div className="w-6 h-8 bg-white border border-[#D6CEC2] rounded-md flex flex-col items-center justify-center text-[11px] font-bold">
            <span>⭐</span>
            <span className="text-[8px] text-[#C83E4D]">S</span>
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Phrase codée</div>
          <div className="text-[11px] text-[#5C534A] truncate">1 symbole = 1 lettre</div>
        </div>
      </div>
    );
  }

  if (gameType === 'cryptogram') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0 font-postal-mono">
          {[
            { l: 'S', n: '12' },
            { l: 'N', n: '07' },
            { l: 'A', n: '19' },
          ].map((c) => (
            <div
              key={c.l}
              className="w-6 h-8 bg-white border border-[#D6CEC2] rounded flex flex-col items-center justify-center text-[9px] font-bold text-[#1E1B18]"
            >
              <span>{c.l}</span>
              <span className="text-[7px] text-[#8A8177]">{c.n}</span>
            </div>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Cryptogramme</div>
          <div className="text-[11px] text-[#5C534A] truncate">Chiffres & symboles à décrypter</div>
        </div>
      </div>
    );
  }

  if (gameType === 'logical_sequence') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 bg-white px-2 py-1.5 rounded-lg border border-[#E5DDD0] shrink-0 text-xs">
          <span>{symbolA}</span>
          <span>{symbolC}</span>
          <span>{symbolA}</span>
          <span className="font-bold text-[#C83E4D]">?</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Suite logique</div>
          <div className="text-[11px] text-[#5C534A] truncate">Complète la série</div>
        </div>
      </div>
    );
  }

  if (gameType === 'true_false') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0 font-bold text-xs">
          <span className="px-2 py-1 bg-[#1B4332] text-white rounded-md">V</span>
          <span className="px-2 py-1 bg-[#C83E4D] text-white rounded-md">F</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Vrai ou Faux</div>
          <div className="text-[11px] text-[#5C534A] truncate">Anecdotes & réponses</div>
        </div>
      </div>
    );
  }

  if (gameType === 'who_am_i') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 bg-white border border-[#E5DDD0] rounded-lg flex items-center justify-center text-base font-bold text-[#21463A] shrink-0">
          ?
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Qui suis-je ?</div>
          <div className="text-[11px] text-[#5C534A] truncate">Indices successifs</div>
        </div>
      </div>
    );
  }

  if (gameType === 'battleship') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 bg-white border border-[#E5DDD0] rounded-lg flex items-center justify-center text-lg shrink-0">
          🚢
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Bataille navale solo</div>
          <div className="text-[11px] text-[#5C534A] truncate">Placement tactique</div>
        </div>
      </div>
    );
  }

  if (gameType === 'magic_square') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 bg-white border border-[#E5DDD0] rounded-lg flex items-center justify-center font-bold text-[#1E1B18] text-xs font-postal-mono shrink-0">
          =15
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Carré magique</div>
          <div className="text-[11px] text-[#5C534A] truncate">Somme constante</div>
        </div>
      </div>
    );
  }

  if (gameType === 'hitori') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex gap-1 shrink-0 font-postal-mono">
          <div className="w-5 h-5 bg-[#1E1B18] rounded-sm" />
          <div className="w-5 h-5 bg-white border border-[#D6CEC2] rounded-sm flex items-center justify-center text-[10px] font-bold text-[#1E1B18]">
            2
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Hitori</div>
          <div className="text-[11px] text-[#5C534A] truncate">Élimination logique</div>
        </div>
      </div>
    );
  }

  if (gameType === 'futoshiki') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 shrink-0 font-bold text-xs text-[#21463A] font-postal-mono">
          <span>2</span>
          <span>&gt;</span>
          <span>1</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Futoshiki</div>
          <div className="text-[11px] text-[#5C534A] truncate">Grille & inégalités</div>
        </div>
      </div>
    );
  }

  if (gameType === 'hashi') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1 shrink-0 font-postal-mono">
          <div className="w-5 h-5 rounded-full bg-[#21463A] text-white font-bold text-[10px] flex items-center justify-center">
            2
          </div>
          <div className="w-3 h-0.5 bg-[#1E1B18]" />
          <div className="w-5 h-5 rounded-full bg-[#21463A] text-white font-bold text-[10px] flex items-center justify-center">
            3
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Hashi (Ponts)</div>
          <div className="text-[11px] text-[#5C534A] truncate">Relie les îles</div>
        </div>
      </div>
    );
  }

  if (gameType === 'slitherlink') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 bg-white border-2 border-[#21463A] rounded-lg flex items-center justify-center text-xs font-bold text-[#1E1B18] font-postal-mono shrink-0">
          3
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Slitherlink</div>
          <div className="text-[11px] text-[#5C534A] truncate">Boucle continue</div>
        </div>
      </div>
    );
  }

  if (gameType === 'shadow_match') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-base">{symbolA}</span>
          <span className="text-base" style={{ filter: 'brightness(0)' }}>
            {symbolA}
          </span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Jeu des ombres</div>
          <div className="text-[11px] text-[#5C534A] truncate">Retrouve la silhouette</div>
        </div>
      </div>
    );
  }

  if (gameType === 'fenetres') {
    const streetNames = [
      'Rue des Orangers',
      'Rue des Platanes',
      'Avenue des Tilleuls',
      'Avenue de la Gare',
      'Rue des Marguerites',
    ];
    const idx = Number.isInteger(game.data?.streetIndex) ? game.data.streetIndex : -1;
    const streetLabel = idx >= 0 && idx < streetNames.length ? streetNames[idx] : 'Valbrume';
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 rounded-lg bg-[#142B40] border border-[#C99A3B]/60 flex items-center justify-center shrink-0">
          <div className="w-5 h-5 rounded-xs bg-[#FFE29A] border-2 border-[#FFF3D4] flex items-center justify-center text-[11px] text-[#96492F] font-bold">
            ★
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">Les fenêtres de Valbrume</div>
          <div className="text-[11px] text-[#5C534A] truncate">{streetLabel} · 4 niveaux</div>
        </div>
      </div>
    );
  }

  if (gameType === 'static_local' || isStaticLocalGame(game)) {
    const d = (game.data || {}) as Record<string, any>;
    const icon = d.staticIcon || '🎮';
    const label = d.staticBadgeLabel || 'Jeu local';
    const subtitle = d.staticSubtitle || '4 niveaux · Hors ligne';
    return (
      <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-2.5 my-2.5 flex items-center gap-3 max-w-full overflow-hidden">
        <div className="w-10 h-10 rounded-lg bg-[#245650] border border-[#C99A3B]/60 flex items-center justify-center text-lg shrink-0 shadow-2xs">
          <span aria-hidden="true">{icon}</span>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden text-left">
          <div className="text-xs font-semibold text-[#1E1B18] truncate">{label}</div>
          <div className="text-[11px] text-[#5C534A] truncate">{subtitle}</div>
        </div>
      </div>
    );
  }

  // Fallback vignette
  return (
    <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-3 my-2.5 flex items-center gap-3 text-xs max-w-full overflow-hidden">
      <div className="w-9 h-9 rounded-lg bg-white border border-[#E5DDD0] flex items-center justify-center text-sm shrink-0">
        {symbolA}
      </div>
      <div className="text-left min-w-0 flex-1 overflow-hidden">
        <div className="text-xs font-semibold text-[#1E1B18] line-clamp-1 break-words">{game.title}</div>
        <div className="text-[11px] text-[#5C534A] truncate">Jeu interactif Sticky & Kawaii</div>
      </div>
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
  isUnlockedByCode = false,
  patreonUrl = 'https://www.patreon.com/c/Stickyandkawaii62',
  isMemberSpace = false,
  onLockedClick,
  onOpenMailClub,
  scores = [],
  bestScore,
  layout = 'vertical',
}) => {
  const [copied, setCopied] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const siteTheme = useSiteTheme();
  const tokens = getThemeUiTokens(siteTheme);
  const footerBarGradient =
    siteTheme === 'hiver'
      ? 'from-[#F0F7FC] via-[#F9FCFF] to-[#E6F1F9]'
      : siteTheme === 'classique'
      ? 'from-[#F7F2FC] via-[#FCF9FF] to-[#EFE7F8]'
      : 'from-[#FAF6EE] via-[#FDFBF7] to-[#EEF6F3]';

  const gameScores = useMemo(() => {
    if (!scores || !Array.isArray(scores)) return [];
    const targetId = game.id;
    const targetShort = game.shortCode || game.id.replace('game-', '');
    return scores.filter(
      (s) =>
        s &&
        (s.gameId === targetId ||
          s.gameId === targetShort ||
          s.gameId === `game-${targetShort}` ||
          s.gameId === targetId.replace('game-', '') ||
          (game.title && s.gameTitle && s.gameTitle.toLowerCase() === game.title.toLowerCase()))
    );
  }, [scores, game.id, game.shortCode, game.title]);

  const subscriberCount = useMemo(() => {
    const subscriberPlayers = new Set<string>();
    gameScores.forEach((s) => {
      const name = (s.playerName || '').trim();
      if (
        name &&
        !name.toLowerCase().startsWith('invité') &&
        !name.toLowerCase().startsWith('invite') &&
        !name.toLowerCase().startsWith('guest') &&
        !s.isGuest &&
        name.includes('@')
      ) {
        subscriberPlayers.add(name.toLowerCase());
      }
    });
    return subscriberPlayers.size;
  }, [gameScores]);

  const guestPlaysCount = useMemo(() => {
    return gameScores.filter(
      (s) =>
        s.isGuest ||
        !s.isSubscriber ||
        (s.playerName &&
          (s.playerName.toLowerCase().startsWith('invité') ||
            s.playerName.toLowerCase().startsWith('invite') ||
            !s.playerName.includes('@')))
    ).length;
  }, [gameScores]);

  const totalPlaysCount = useMemo(() => {
    return gameScores.length || game.stats?.playsCount || 0;
  }, [gameScores, game.stats]);

  const getGameTypeLabel = (type: string) => {
    switch (type) {
      case 'wordsearch':
        return 'Mots mêlés';
      case 'quiz':
        return 'Quiz';
      case 'hangman':
        return 'Le Pendu';
      case 'crossword':
        return 'Mots croisés';
      case 'scramble':
        return 'Mots brouillés';
      case 'memory':
        return 'Mémoire';
      case 'flashcards':
        return 'Cartes éclair';
      case 'slidingpuzzle':
        return 'Puzzle coulissant';
      case 'nonogram':
        return 'Nonogramme';
      case 'takuzu':
        return 'Takuzu';
      case 'kakuro':
        return 'Kakuro';
      case 'secret_code':
        return 'Code secret';
      case 'maze':
        return 'Labyrinthe';
      case 'odd_one_out':
        return 'Trouver l’intrus';
      case 'hidden_objects':
        return 'Cherche & trouve';
      case 'sudoku':
        return 'Sudoku';
      case 'spot_difference':
        return 'Jeu des différences';
      case 'coded_phrase':
      case 'phrase':
        return 'Phrase codée';
      case 'text_ajoure':
        return 'Texte ajouré';
      case 'cryptogram':
        return 'Cryptogramme';
      case 'logical_sequence':
        return 'Suite logique';
      case 'true_false':
        return 'Vrai ou Faux';
      case 'who_am_i':
        return 'Qui suis-je ?';
      case 'association':
        return 'Association';
      case 'battleship':
        return 'Bataille navale';
      case 'magic_square':
        return 'Carré magique';
      case 'hitori':
        return 'Hitori';
      case 'futoshiki':
        return 'Futoshiki';
      case 'hashi':
        return 'Hashi (Ponts)';
      case 'slitherlink':
        return 'Slitherlink';
      case 'shadow_match':
        return 'Jeu des ombres';
      case 'logigramme':
        return 'Logigramme';
      case 'fenetres':
        return 'Les fenêtres de Valbrume';
      case 'static_local':
        return String((game.data as any)?.staticBadgeLabel || 'Jeu local');
      default:
        return type;
    }
  };

  const isStaticLocal = isStaticLocalGame(game);
  const typeLabel = getGameTypeLabel(game.gameType);
  const category = getGameCategory(game);
  const isMailClubExclusive = !isStaticLocal && (game.accessType === 'subscribers' || game.accessType === 'members');
  const effectiveCanEdit = canEdit && !isStaticLocal;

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
      if (onLockedClick) {
        onLockedClick();
      } else if (onOpenMailClub) {
        onOpenMailClub();
      } else {
        window.open(patreonUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    if (effectiveCanEdit && onEdit) {
      onEdit(game);
    } else {
      onPlay(game);
    }
  };

  const formatBestRecord = (s: PlayerScore): string => {
    const isTimeBased =
      game.gameType === 'wordsearch' || game.gameType === 'coded_phrase' || game.gameType === 'phrase';
    const isMoveBased = game.gameType === 'slidingpuzzle' || game.gameType === 'secret_code';
    const seconds = s.timeSpentSeconds ?? (s as any).timeSpent ?? 0;

    if (isTimeBased && seconds > 0) {
      const m = Math.floor(seconds / 60);
      const sec = seconds % 60;
      return m > 0 ? `Record : ${m}m ${sec < 10 ? '0' : ''}${sec}s` : `Record : ${sec}s`;
    }
    if (isMoveBased) {
      const val = s.moves || s.score;
      return game.gameType === 'secret_code' ? `Record : ${val} essais` : `Record : ${val} coups`;
    }
    return `Record : ${s.score}/${s.maxScore}`;
  };

  const topMetadataRow = (
    <div className="flex items-start justify-between gap-2 mb-2.5">
      {effectiveCanEdit ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {onToggleDraft ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleDraft(game);
              }}
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                game.isDraft
                  ? 'bg-[#FAF7F2] text-[#5C534A] border-[#D6CEC2] hover:bg-[#EFEAE1]'
                  : 'bg-[#F2F7F4] text-[#1B4332] border-[#B6D0C0] hover:bg-[#E4EFE8]'
              }`}
              title={game.isDraft ? 'Brouillon (cliquer pour publier)' : 'En ligne (cliquer pour passer en brouillon)'}
            >
              <FileText className="w-3 h-3" />
              <span>{game.isDraft ? 'Brouillon' : 'En ligne'}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onToggleAccessType) onToggleAccessType(game);
              else onToggleClubAccess?.(game);
            }}
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
              isMailClubExclusive
                ? 'bg-[#FAF4EA] text-[#8F2432] border-[#DFC9AE] hover:bg-[#F3E7D4]'
                : 'bg-[#F2F7F4] text-[#1B4332] border-[#B6D0C0] hover:bg-[#E4EFE8]'
            }`}
            title="Basculer entre Gratuit et Mail Club Sticky"
          >
            {isMailClubExclusive ? 'Mail Club Sticky' : 'Gratuit'}
          </button>
        </div>
      ) : (
        <div className="min-w-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-snug">
          <span className="font-medium text-[#5C534A]">
            {category} · {typeLabel}
          </span>
          <span className="text-[#D6CEC2]" aria-hidden="true">·</span>
          {isStaticLocal ? (
            <span className="font-semibold text-[#1B4332] whitespace-nowrap">Gratuit · Local</span>
          ) : isUnlockedByCode && isMailClubExclusive ? (
            <span className="font-semibold text-[#21463A] whitespace-nowrap">Débloqué par code</span>
          ) : isMailClubExclusive ? (
            <span className="font-semibold text-[#8F2432] whitespace-nowrap">Mail Club Sticky</span>
          ) : (
            <span className="font-semibold text-[#1B4332] whitespace-nowrap">Gratuit</span>
          )}
        </div>
      )}

      {onToggleFavorite && !isStaticLocal && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(game.id);
          }}
          className={`p-1.5 -mt-1 -mr-1 rounded-lg transition-colors cursor-pointer shrink-0 ${
            isFavorite
              ? 'text-[#C83E4D] bg-[#FFF0F2]'
              : 'text-[#8A8177] hover:text-[#C83E4D] hover:bg-[#FAF7F2]'
          }`}
          aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          title={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      )}
    </div>
  );

  const actionFooterBar = (
    <div className="mt-auto bg-gradient-to-r from-[#EBF4FA] via-[#F4FAFD] to-[#FFFFFF] px-4 py-2.5 border-t border-[#C4D7E3] flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
        {isLocked ? (
          isMemberSpace ? (
            <button
              type="button"
              onClick={onLockedClick}
              className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-4 min-h-[40px] bg-[#21463A] hover:bg-[#18352B] text-white border border-[#C99A3B]/45 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5" style={{ color: tokens.highlightHex }} />
              <span>Débloquer</span>
            </button>
          ) : onLockedClick ? (
            <button
              type="button"
              onClick={onLockedClick}
              className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-4 min-h-[40px] bg-[#B82E3D] hover:bg-[#9E2431] text-white border border-[#C99A3B]/40 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Mail Club Sticky</span>
            </button>
          ) : (
            <a
              href={patreonUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-4 min-h-[40px] bg-[#B82E3D] hover:bg-[#9E2431] text-white border border-[#C99A3B]/40 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <span>Mail Club Sticky</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )
        ) : (
          <button
            type="button"
            onClick={() => onPlay(game)}
            className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-4 min-h-[40px] bg-[#B82E3D] hover:bg-[#21463A] text-white border border-[#C99A3B]/45 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 shadow-2xs"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Jouer</span>
          </button>
        )}

        {onViewStats && !isStaticLocal && (
          <button
            type="button"
            onClick={() => onViewStats(game)}
            className="inline-flex items-center gap-1 px-2.5 py-2 bg-white hover:bg-[#FAF6EE] text-[#1D3B31] border border-[#C99A3B]/45 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title="Statistiques du jeu"
          >
            <BarChart2 className="w-3.5 h-3.5 text-[#21463A]" />
            <span>Stats</span>
          </button>
        )}

        {effectiveCanEdit && (
          <button
            type="button"
            onClick={handleCopyLink}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
              copied
                ? 'bg-[#EEF6F3] text-[#21463A] border-[#21463A]/40'
                : 'bg-white text-[#1D3B31] border-[#C99A3B]/45 hover:bg-[#FAF6EE]'
            }`}
            title="Copier le lien"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-[#21463A]" />}
            <span>{copied ? 'Copié' : 'Lien'}</span>
          </button>
        )}
      </div>

      {onDelete && !isStaticLocal && (
        <button
          type="button"
          onClick={() => setShowDeleteModal(true)}
          className="p-2 text-[#8A8177] hover:text-[#991B1B] hover:bg-[#FFF5F5] rounded-lg transition-colors cursor-pointer shrink-0"
          title="Supprimer le jeu"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );

  const deleteConfirmModal =
    showDeleteModal && onDelete ? (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E1B18]/50 backdrop-blur-xs cursor-pointer animate-fade-in"
        onClick={() => setShowDeleteModal(false)}
      >
        <div
          className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-xl border border-[#E5DDD0] cursor-default"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 text-[#C83E4D] mb-3">
            <div className="p-2.5 bg-[#FFF5F5] border border-[#F5C2C7] rounded-xl">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">Supprimer le jeu ?</h3>
          </div>
          <p className="text-[#5C534A] text-sm mb-6 leading-relaxed">
            Es-tu sûre de vouloir supprimer « {game.title} » ? Cette action est irréversible.
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowDeleteModal(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#1E1B18] bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                onDelete(game.id);
                setShowDeleteModal(false);
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#C83E4D] hover:bg-[#A9313F] transition-colors cursor-pointer"
            >
              Supprimer
            </button>
          </div>
        </div>
      </div>
    ) : null;

  if (layout === 'horizontal') {
    return (
      <article className="relative bg-white hover:bg-[#FDFBF7] rounded-[20px] border border-[#A8C1D0] hover:border-[#4E82A6] shadow-[0_3px_12px_rgba(33,67,92,0.08)] hover:shadow-[0_6px_18px_rgba(33,67,92,0.12)] transition-all grid grid-cols-1 lg:grid-cols-12 items-stretch overflow-hidden group font-postal-sans h-full">
        <div
          className={`lg:col-span-12 ${tokens.primaryBgClass} text-[#FAF6EE] px-4 py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold`}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <Gamepad2 className="w-3.5 h-3.5 shrink-0" style={{ color: tokens.highlightHex }} />
            <span className="truncate">Jeu</span>
          </span>
          <span className="whitespace-nowrap shrink-0" style={{ color: tokens.highlightHex }}>
            {category}
          </span>
        </div>
        <div
          onClick={handleCardClick}
          className="lg:col-span-5 bg-[#F4F9FC] border-b lg:border-b-0 lg:border-r border-[#C4D7E3] px-4 py-3 sm:p-5 lg:p-6 flex flex-col justify-center cursor-pointer"
          title={
            isLocked
              ? isMemberSpace
                ? 'Réservé au Mail Club Sticky ou code courrier'
                : 'Réservé aux membres du Mail Club Sticky'
              : canEdit
              ? 'Modifier ce jeu'
              : 'Lancer le jeu'
          }
        >
          {isLocked ? (
            <div className="relative overflow-hidden rounded-xl">
              <div className="filter blur-[1.5px] opacity-65 select-none pointer-events-none">
                <GameThumbnailVignette game={game} />
              </div>
              <div className="absolute inset-0 bg-[#1E1B18]/20 rounded-xl flex flex-col items-center justify-center text-center p-3">
                <div className="inline-flex items-center gap-1.5 bg-white border border-[#E5DDD0] text-[#1E1B18] px-3 py-1.5 rounded-lg text-xs font-semibold shadow-2xs">
                  <Lock className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                  <span>{isMemberSpace ? 'Mail Club ou code' : 'Mail Club Sticky'}</span>
                </div>
              </div>
            </div>
          ) : (
            <GameThumbnailVignette game={game} />
          )}
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between">
          <div className="p-4 sm:p-7 flex-1 flex flex-col justify-between gap-3.5 sm:gap-4">
            <div>
              {topMetadataRow}
              <div onClick={handleCardClick} className="cursor-pointer space-y-2">
                <h3 className="font-editorial font-semibold text-[#1D3B31] text-xl sm:text-2xl group-hover:text-[#B82E3D] transition-colors flex items-start justify-between gap-2">
                  <span className="leading-snug flex-1 break-words">{game.title}</span>
                  {canEdit && (
                    <span className="shrink-0 text-[11px] font-semibold text-[#21463A] inline-flex items-center gap-1 mt-1">
                      <Edit3 className="w-3 h-3" />
                      <span>Éditer</span>
                    </span>
                  )}
                </h3>
                {canEdit && (
                  <p className="text-[11px] font-medium text-[#5C534A]">
                    {category} · {typeLabel}
                  </p>
                )}
                <p className="text-[#5C534A] text-sm leading-relaxed">
                  {game.description}
                </p>
              </div>
            </div>

            {bestScore && !isLocked && !canEdit && (
              <div className="pt-2.5 border-t border-[#E5DDD0]/70 flex items-center gap-1.5 text-xs font-semibold text-[#21463A] tabular-nums">
                <Trophy className="w-3.5 h-3.5 shrink-0 text-[#C83E4D]" />
                <span>{formatBestRecord(bestScore)}</span>
              </div>
            )}

            {canEdit && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#5C534A] pt-2.5 border-t border-[#E5DDD0]/70 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#21463A]" />
                  {subscriberCount} {subscriberCount > 1 ? 'membres' : 'membre'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-[#1B4332]" />
                  {guestPlaysCount} {guestPlaysCount > 1 ? 'invités' : 'invité'}
                </span>
                <span className="text-[#8A8177]">
                  {totalPlaysCount} {totalPlaysCount > 1 ? 'parties' : 'partie'}
                </span>
              </div>
            )}
          </div>

          {actionFooterBar}
        </div>

        {deleteConfirmModal}
      </article>
    );
  }

  return (
    <article className="relative bg-white hover:bg-[#FDFBF7] rounded-[20px] border border-[#A8C1D0] hover:border-[#4E82A6] shadow-[0_3px_12px_rgba(33,67,92,0.08)] hover:shadow-[0_6px_18px_rgba(33,67,92,0.12)] transition-all flex flex-col justify-between overflow-hidden group font-postal-sans h-full">
      {/* Top header bar unmistakably identifying this item as a Game */}
      <div className={`${tokens.primaryBgClass} text-[#FAF6EE] px-4 py-1.5 flex items-center justify-between gap-2 text-[11px] font-bold`}>
        <span className="inline-flex items-center gap-1.5 truncate">
          <Gamepad2 className="w-3.5 h-3.5 shrink-0" style={{ color: tokens.highlightHex }} />
          <span className="truncate">Jeu</span>
        </span>
        <span className="whitespace-nowrap shrink-0" style={{ color: tokens.highlightHex }}>
          {category}
        </span>
      </div>
      <div className="p-4 flex-1 flex flex-col">
        {topMetadataRow}

        {/* CLICKABLE TITLE + THUMBNAIL */}
        <div
          onClick={handleCardClick}
          className="cursor-pointer flex-1 flex flex-col"
          title={
            isLocked
              ? isMemberSpace
                ? 'Réservé au Mail Club Sticky ou code courrier'
                : 'Réservé aux membres du Mail Club Sticky'
              : effectiveCanEdit
              ? 'Modifier ce jeu'
              : 'Lancer le jeu'
          }
        >
          <h3 className="font-editorial font-semibold text-[#1D3B31] text-base sm:text-lg mb-1 group-hover:text-[#B82E3D] transition-colors flex items-start justify-between gap-2">
            <span className="line-clamp-2 leading-snug flex-1 break-words">{game.title}</span>
            {effectiveCanEdit && (
              <span className="shrink-0 text-[11px] font-semibold text-[#21463A] inline-flex items-center gap-1 mt-1">
                <Edit3 className="w-3 h-3" />
                <span>Éditer</span>
              </span>
            )}
          </h3>

          {effectiveCanEdit && (
            <p className="text-[11px] font-medium text-[#5C534A] mb-1">
              {category} · {typeLabel}
            </p>
          )}

          {/* THUMBNAIL VIGNETTE */}
          {isLocked ? (
            <div className="relative overflow-hidden rounded-xl my-2">
              <div className="filter blur-[1.5px] opacity-65 select-none pointer-events-none">
                <GameThumbnailVignette game={game} />
              </div>
              <div className="absolute inset-0 bg-[#1E1B18]/20 rounded-xl flex flex-col items-center justify-center text-center p-3">
                <div className="inline-flex items-center gap-1.5 bg-white border border-[#E5DDD0] text-[#1E1B18] px-3 py-1.5 rounded-lg text-[11px] font-semibold shadow-2xs">
                  <Lock className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                  <span>{isMemberSpace ? 'Mail Club ou code' : 'Mail Club Sticky'}</span>
                </div>
              </div>
            </div>
          ) : (
            <GameThumbnailVignette game={game} />
          )}

          <p className="text-[#5C534A] text-xs mt-1 mb-3 line-clamp-2 leading-relaxed">
            {game.description}
          </p>
        </div>

        {/* PERSONAL BEST SCORE (MEMBER VIEW) */}
        {bestScore && !isLocked && !canEdit && (
          <div className="pt-2.5 mt-auto border-t border-[#E5DDD0]/70 flex items-center gap-1.5 text-[11px] font-semibold text-[#21463A] tabular-nums">
            <Trophy className="w-3.5 h-3.5 shrink-0 text-[#C83E4D]" />
            <span>{formatBestRecord(bestScore)}</span>
          </div>
        )}

        {/* ADMIN STATS ROW */}
        {canEdit && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#5C534A] pt-3 mt-auto border-t border-[#C99A3B]/25 tabular-nums">
            <span className="inline-flex items-center gap-1" title="Membres connectés ayant joué">
              <Users className="w-3.5 h-3.5 text-[#21463A]" />
              {subscriberCount} {subscriberCount > 1 ? 'membres' : 'membre'}
            </span>
            <span className="inline-flex items-center gap-1" title="Parties invités">
              <User className="w-3.5 h-3.5 text-[#1B4332]" />
              {guestPlaysCount} {guestPlaysCount > 1 ? 'invités' : 'invité'}
            </span>
            <span className="text-[#8A8177]">
              {totalPlaysCount} {totalPlaysCount > 1 ? 'parties' : 'partie'}
            </span>
          </div>
        )}
      </div>

      {/* FOOTER BAR */}
      {actionFooterBar}

      {deleteConfirmModal}
    </article>
  );
};
