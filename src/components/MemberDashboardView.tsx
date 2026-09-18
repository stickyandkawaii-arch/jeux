import React from 'react';
import { GameItem, PlayerScore } from '../types';
import { Play, Trophy, LogOut, Sparkles, Gamepad2, History, Clock } from 'lucide-react';
import { GameThumbnailVignette } from './GameCard';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';

interface MemberDashboardViewProps {
  currentUserEmail: string;
  unlockedGames: GameItem[];
  scores: PlayerScore[];
  onPlayGame: (game: GameItem) => void;
  onLogout: () => void;
}

export const MemberDashboardView: React.FC<MemberDashboardViewProps> = ({
  currentUserEmail,
  unlockedGames,
  scores,
  onPlayGame,
  onLogout
}) => {
  const memberScores = scores.filter(
    s => s.playerName === currentUserEmail || s.playerName === currentUserEmail.split('@')[0]
  );

  // Group best score by gameId
  const bestScoresMap = new Map<string, PlayerScore>();
  memberScores.forEach(s => {
    const existing = bestScoresMap.get(s.gameId);
    if (!existing || (s.score / s.maxScore) > (existing.score / existing.maxScore)) {
      bestScoresMap.set(s.gameId, s);
    }
  });

  return (
    <div className="min-h-screen bg-[#F5EEFE] text-slate-800 font-sans flex flex-col select-none">
      {/* HEADER BOUTIQUE OFFICIELLE */}
      <OfficialShopHeader />

      {/* BANDEAU STATUT MEMBRE */}
      <div className="bg-white/95 backdrop-blur-md border-b border-[#FFE3E8] px-4 sm:px-8 py-3 shadow-2xs z-10">
        <div className="max-w-5xl mx-auto w-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#FFE4E6] rounded-2xl flex items-center justify-center text-[#E11D48] text-lg font-bold shadow-2xs">
              🐌
            </div>
            <div>
              <span className="text-sm font-black text-slate-800 block leading-tight">Mon Espace Membre Gazette</span>
              <span className="text-[10px] font-bold text-[#E11D48] uppercase tracking-wider">{currentUserEmail}</span>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-rose-600 bg-stone-100 hover:bg-rose-50 px-3.5 py-1.5 rounded-full transition-colors cursor-pointer border border-stone-200"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Déconnexion</span>
          </button>
        </div>
      </div>

      {/* MAIN CONTAINER */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-8 space-y-6">
        <div className="text-center space-y-2 mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFE4E6] text-[#E11D48] rounded-full text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Historique & Sauvegardes</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-800">Mes Jeux Débloqués</h1>
          <p className="text-slate-500 text-xs sm:text-sm font-medium max-w-lg mx-auto">
            Retrouvez tous les jeux auxquels vous avez accédé via les liens de The Snail's Gazette. Vos records sont conservés automatiquement !
          </p>
        </div>

        {unlockedGames.length === 0 ? (
          <div className="bg-white border border-[#FFE3E8] rounded-3xl p-8 sm:p-12 text-center max-w-md mx-auto shadow-2xs space-y-4">
            <History className="w-16 h-16 text-[#FF758F]/40 mx-auto" />
            <h3 className="text-lg font-black text-slate-800">Aucun jeu dans votre historique</h3>
            <p className="text-xs text-slate-500 font-medium leading-relaxed">
              Pour débloquer un jeu dans votre espace membre, ouvrez simplement le lien direct partagé dans votre Gazette ou vos emails.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {unlockedGames.map(game => {
              const best = bestScoresMap.get(game.id);

              return (
                <div
                  key={game.id}
                  className="bg-white rounded-3xl border border-[#FFE3E8] p-5 flex flex-col justify-between shadow-2xs hover:shadow-md transition-all group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3]">
                        {game.gameType.toUpperCase()}
                      </span>
                      {best ? (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          Terminé ✨
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          Débloqué 🎁
                        </span>
                      )}
                    </div>

                    <h3 className="font-black text-slate-800 text-base mb-1 group-hover:text-[#FF758F] transition-colors line-clamp-1">
                      {game.title}
                    </h3>

                    {/* Thumbnail preview */}
                    <div className="my-2">
                      <GameThumbnailVignette game={game} />
                    </div>

                    <p className="text-slate-500 text-xs font-medium line-clamp-2 mb-4 leading-relaxed">
                      {game.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-stone-100">
                    {best ? (
                      <div className="bg-amber-50/80 border border-amber-200/80 rounded-2xl p-2.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 text-amber-900 font-black">
                          <Trophy className="w-3.5 h-3.5 text-amber-600" />
                          <span>Meilleur Score :</span>
                        </div>
                        <div className="font-black text-amber-700">
                          {best.score} / {best.maxScore} <span className="text-[10px] text-slate-400">({best.timeSpentSeconds}s)</span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 font-medium text-center py-1">
                        Prêt à jouer
                      </div>
                    )}

                    <button
                      onClick={() => onPlayGame(game)}
                      className="w-full py-2.5 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-xl text-xs shadow-2xs cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current text-white" />
                      <span>{best ? "Rejouer" : "Lancer le Jeu"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <Footer />

      {/* BOUTON REVENIR EN HAUT */}
      <ScrollToTopButton />
    </div>
  );
};
