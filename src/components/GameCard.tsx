import React, { useState } from 'react';
import { GameItem } from '../types';
import { Share2, Play, BarChart2, Trash2, Check, Copy, ExternalLink, Sparkles, Clock, Users, AlertCircle, Bookmark, Edit3, Heart } from 'lucide-react';
import { getGameCategory, getGameShortUrl, getGameShortCode } from '../utils/categoriesAndUrls';

interface GameCardProps {
  game: GameItem;
  onPlay: (game: GameItem) => void;
  onViewStats: (game: GameItem) => void;
  onDelete: (gameId: string) => void;
  onEdit?: (game: GameItem) => void;
  canEdit?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (gameId: string) => void;
}

export const GameThumbnailVignette: React.FC<{ game: GameItem }> = ({ game }) => {
  const { gameType, data } = game;

  // Custom Image Preview if available
  if (data?.imageUrl) {
    return (
      <div className="bg-[#FFF8F9] border border-[#FFE3E8] rounded-2xl p-2 my-3 flex items-center gap-3">
        <div className="w-20 h-20 rounded-xl overflow-hidden border border-[#FECDD3] shrink-0 bg-stone-100 shadow-2xs relative">
          <img src={data.imageUrl} alt="Aperçu du jeu" className="w-full h-full object-cover" />
        </div>
        <div className="text-left">
          <div className="text-xs font-black text-slate-800">{game.title}</div>
          <div className="text-[11px] font-bold text-[#FF758F] mt-0.5">Illustration & Jeu interactif</div>
          <div className="text-[10px] text-slate-500 font-medium mt-1">Cliquez sur un mode ci-dessous pour jouer !</div>
        </div>
      </div>
    );
  }

  if (gameType === 'quiz') {
    const q = data?.questions?.[0];
    return (
      <div className="bg-[#FFF8F9] border border-[#FFE3E8] rounded-2xl p-3 my-3 text-xs">
        <div className="font-extrabold text-slate-800 line-clamp-1 mb-2 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#FF758F]" />
          {q?.question || "Question du quiz..."}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(q?.options?.slice(0, 2) || ["Option A", "Option B"]).map((opt: string, idx: number) => (
            <div key={idx} className="bg-white border border-[#FECDD3] px-2 py-1 rounded-xl font-bold text-[10px] text-slate-700 truncate text-center shadow-2xs">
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
      <div className="bg-[#EEF2FF] border border-[#C7D2FE] rounded-2xl p-3 my-3">
        <div className="grid grid-cols-4 gap-1 w-28 mx-auto text-center font-black text-[10px] text-[#3730A3]">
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
      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-2 my-3 flex items-center gap-3">
        <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#FCD34D] shrink-0 grid grid-cols-3 gap-0.5 bg-amber-200">
          <img src={imgUrl} alt="Vignette" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-0.5 pointer-events-none">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="border border-white/40 bg-black/10" />
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs font-extrabold text-[#92400E]">Grille {data?.gridSize || 3}x{data?.gridSize || 3}</div>
          <div className="text-[10px] font-medium text-slate-500">Reconstitution d'image interactive</div>
        </div>
      </div>
    );
  }

  if (gameType === 'hangman') {
    const word = data?.items?.[0]?.word || "ABONNES";
    const masked = word.split('').map((char: string, i: number) => (i % 2 === 0 ? char : '_'));
    return (
      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-3 my-3">
        <div className="flex justify-center gap-1.5 my-1">
          {masked.map((char: string, idx: number) => (
            <span key={idx} className="w-5 h-6 bg-white border border-[#FCD34D] rounded-lg flex items-center justify-center font-black text-xs text-[#92400E] shadow-2xs">
              {char}
            </span>
          ))}
        </div>
        <div className="text-[10px] font-medium text-slate-500 text-center mt-1">Devinez le mot mystère</div>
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

    const pair1 = pairs[0] || { a: "Question 1", b: "Réponse 1" };
    const pair2 = pairs[1] || { a: "Question 2", b: "Réponse 2" };

    return (
      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-2.5 my-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          <div className="bg-white border-2 border-[#FCD34D] rounded-xl p-1.5 text-center shadow-2xs flex flex-col items-center justify-center min-h-[44px]">
            <span className="text-[11px] font-black text-slate-800 line-clamp-2 leading-tight">{pair1.a}</span>
          </div>
          <div className="bg-[#FEF3C7] border-2 border-[#FCD34D] rounded-xl p-1.5 text-center shadow-2xs flex flex-col items-center justify-center min-h-[44px]">
            <span className="text-[11px] font-black text-[#92400E] line-clamp-2 leading-tight">{pair1.b}</span>
          </div>
          <div className="bg-white border-2 border-[#FCD34D] rounded-xl p-1.5 text-center shadow-2xs flex flex-col items-center justify-center min-h-[44px]">
            <span className="text-[11px] font-black text-slate-800 line-clamp-2 leading-tight">{pair2.a}</span>
          </div>
          <div className="bg-[#FEF3C7] border-2 border-[#FCD34D] rounded-xl p-1.5 text-center shadow-2xs flex flex-col items-center justify-center min-h-[44px]">
            <span className="text-[11px] font-black text-[#92400E] line-clamp-2 leading-tight">{pair2.b}</span>
          </div>
        </div>
      </div>
    );
  }

  // Fallback vignette
  return (
    <div className="bg-[#FAF8F5] border border-stone-200/80 rounded-2xl p-3 my-3 flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-xl bg-[#FFE4E6] flex items-center justify-center text-[#E11D48] text-sm">
          🐌
        </div>
        <div className="text-left">
          <div className="text-xs font-black text-slate-800">{game.title}</div>
          <div className="text-[10px] text-slate-500 font-medium">Jeu interactif The Snail's Gazette</div>
        </div>
      </div>
      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3]">Prêt</span>
    </div>
  );
};

export const GameCard: React.FC<GameCardProps> = ({
  game,
  onPlay,
  onViewStats,
  onDelete,
  onEdit,
  canEdit = false,
  isFavorite = false,
  onToggleFavorite
}) => {
  const [copied, setCopied] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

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

  return (
    <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group">
      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3] flex items-center gap-1">
              <Bookmark className="w-3 h-3 text-[#E11D48]" />
              {category}
            </span>
            <span className={`text-xs font-bold px-3 py-0.5 rounded-full border ${typeInfo.color}`}>
              {typeInfo.label}
            </span>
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
            <span className="text-[10px] font-extrabold text-[#FF758F] bg-[#FFF0F3] px-2 py-0.5 rounded-full border border-[#FECDD3] font-mono" title="Code raccourci">
              #g={shortCode}
            </span>
          </div>
        </div>

        <div 
          onClick={() => {
            if (canEdit && onEdit) {
              onEdit(game);
            } else {
              onPlay(game);
            }
          }}
          className="cursor-pointer"
          title={canEdit ? "Cliquer pour modifier ce jeu" : "Cliquer pour lancer le jeu"}
        >
          <h3 className="font-extrabold text-slate-800 text-lg mb-1 line-clamp-1 group-hover:text-[#FF758F] transition-colors flex items-center justify-between gap-2">
            <span className="truncate">{game.title}</span>
            {canEdit && (
              <span className="shrink-0 text-[10px] font-black text-purple-700 bg-purple-100/90 px-2 py-0.5 rounded-full border border-purple-200 inline-flex items-center gap-1">
                <Edit3 className="w-2.5 h-2.5 text-purple-600" /> Modifier
              </span>
            )}
          </h3>
          
          {/* GAME THUMBNAIL / VIGNETTE */}
          <GameThumbnailVignette game={game} />
        </div>

        <p className="text-slate-500 text-xs mb-4 line-clamp-2 leading-relaxed font-medium">{game.description}</p>

        <div className="flex items-center gap-4 text-xs font-bold text-slate-500 pt-3 border-t border-stone-100">
          <span className="flex items-center gap-1.5 text-slate-700 bg-stone-100/80 px-2.5 py-1 rounded-full border border-stone-200/60 font-bold">
            <Users className="w-3.5 h-3.5 text-slate-500" />
            {game.stats?.playsCount || 0} abonnés
          </span>
        </div>
      </div>

      <div className="bg-[#FAF8F5] px-6 py-3.5 border-t border-stone-200/60 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onPlay(game)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FF758F] hover:bg-[#FF5277] text-white rounded-full text-xs font-extrabold shadow-2xs transition-all active:scale-95 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current text-white" /> Jouer
          </button>
          
          {canEdit && onEdit && (
            <button
              onClick={() => onEdit(game)}
              className="inline-flex items-center gap-1 px-3.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-full text-xs font-extrabold shadow-2xs transition-all active:scale-95 cursor-pointer"
              title="Modifier ce jeu"
            >
              <Edit3 className="w-3.5 h-3.5 text-purple-600" /> Modifier
            </button>
          )}

          <button
            onClick={() => onViewStats(game)}
            className="inline-flex items-center gap-1 px-3 py-2 bg-white hover:bg-stone-50 text-slate-700 border border-stone-200 rounded-full text-xs font-bold transition-all cursor-pointer"
            title="Statistiques abonnés"
          >
            <BarChart2 className="w-3.5 h-3.5 text-slate-500" /> Stats
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCopyLink}
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              copied 
                ? 'bg-[#FFE4E6] text-[#E11D48] border-[#FECDD3]' 
                : 'bg-white text-slate-700 border-stone-200 hover:bg-stone-50'
            }`}
            title="Copier le lien pour les abonnés"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#E11D48]" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
            <span>{copied ? "Copié !" : "Lien"}</span>
          </button>

          <button
            onClick={() => setShowDeleteModal(true)}
            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-colors cursor-pointer"
            title="Supprimer le jeu"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-xl border border-slate-100">
            <div className="flex items-center gap-3 text-rose-500 mb-4">
              <div className="p-3 bg-rose-100 rounded-full">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">Supprimer le jeu ?</h3>
            </div>
            <p className="text-slate-600 text-sm font-medium mb-6">
              Êtes-vous sûr de vouloir supprimer "{game.title}" ? Cette action est irréversible.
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
