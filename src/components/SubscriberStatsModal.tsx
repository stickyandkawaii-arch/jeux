import React from 'react';
import { GameItem, PlayerScore } from '../types';
import { X, Trophy, Users, Clock, Award, Share2 } from 'lucide-react';
import { getGameShortUrl } from '../utils/categoriesAndUrls';

interface SubscriberStatsModalProps {
  game: GameItem;
  scores: PlayerScore[];
  onClose: () => void;
}

export const SubscriberStatsModal: React.FC<SubscriberStatsModalProps> = ({
  game,
  scores,
  onClose
}) => {
  const gameScores = scores.filter(s => s.gameId === game.id);
  const playUrl = getGameShortUrl(game);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-fade-in">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <div>
            <h3 className="font-bold text-slate-900 text-lg">Statistiques & Abonnés</h3>
            <p className="text-xs text-slate-500 line-clamp-1">{game.title}</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200/60 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Shareable Link Box */}
          <div className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-2xl">
            <h4 className="text-xs font-bold text-indigo-900 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Share2 className="w-4 h-4 text-indigo-600" /> Lien direct pour vos abonnés
            </h4>
            <p className="text-xs text-indigo-700 mb-3">Partagez ce lien dans votre newsletter, sur vos réseaux ou Telegram :</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={playUrl}
                className="w-full text-xs bg-white border border-indigo-200 rounded-xl px-3 py-2 text-slate-700 font-mono select-all"
              />
              <button
                onClick={() => navigator.clipboard.writeText(playUrl)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 shrink-0 shadow-xs"
              >
                Copier
              </button>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center">
              <Users className="w-6 h-6 text-indigo-600 mx-auto mb-1" />
              <div className="text-2xl font-bold text-slate-800">{gameScores.length}</div>
              <div className="text-xs text-slate-500 font-medium">Parties jouées</div>
            </div>
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center">
              <Trophy className="w-6 h-6 text-amber-500 mx-auto mb-1" />
              <div className="text-2xl font-bold text-slate-800">
                {gameScores.length > 0 ? Math.round(gameScores.reduce((acc, s) => acc + s.score, 0) / gameScores.length) : 0}
              </div>
              <div className="text-xs text-slate-500 font-medium">Score moyen</div>
            </div>
          </div>

          {/* Leaderboard */}
          <div>
            <h4 className="font-semibold text-slate-800 mb-3 flex items-center gap-2 text-sm">
              <Award className="w-4 h-4 text-indigo-600" /> Classement des abonnés
            </h4>
            {gameScores.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-sm">
                Aucun abonné n'a encore joué à ce jeu. Partagez le lien !
              </div>
            ) : (
              <div className="space-y-2">
                {gameScores.sort((a, b) => b.score - a.score).map((scoreItem, idx) => (
                  <div key={scoreItem.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                        idx === 0 ? 'bg-amber-100 text-amber-800' : idx === 1 ? 'bg-slate-200 text-slate-800' : idx === 2 ? 'bg-amber-700/20 text-amber-900' : 'bg-slate-100 text-slate-600'
                      }`}>
                        #{idx + 1}
                      </span>
                      <div>
                        <span className="font-semibold text-slate-800 text-sm">{scoreItem.playerName}</span>
                        <span className="block text-xs text-slate-400">{new Date(scoreItem.completedAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-indigo-600 text-sm">{scoreItem.score} / {scoreItem.maxScore}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1 justify-end">
                        <Clock className="w-3 h-3" /> {scoreItem.timeSpentSeconds}s
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-100 text-right">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800 transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
