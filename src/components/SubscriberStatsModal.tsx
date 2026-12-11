import React, { useState } from 'react';
import { GameItem, PlayerScore } from '../types';
import { X, Trophy, Users, Clock, Award, Share2, User, Sparkles, CheckCircle2, ChevronRight } from 'lucide-react';
import { getGameShortUrl } from '../utils/categoriesAndUrls';

interface SubscriberStatsModalProps {
  game: GameItem;
  scores: PlayerScore[];
  onClose: () => void;
  subscribers?: { email: string; firstName?: string; role?: string; isSubscriber?: boolean }[];
}

export const SubscriberStatsModal: React.FC<SubscriberStatsModalProps> = ({
  game,
  scores,
  onClose,
  subscribers = []
}) => {
  const [activeView, setActiveView] = useState<'all' | 'subscribers' | 'guests'>('all');
  const [copied, setCopied] = useState(false);

  // All scores for this specific game (handles id variations e.g. game-178868, 178868, title)
  const isGameMatch = (s: PlayerScore) => {
    if (!s || !s.gameId) return false;
    const targetId = game.id;
    const targetShort = game.shortCode || game.id.replace('game-', '');
    return s.gameId === targetId || 
           s.gameId === targetShort || 
           s.gameId === `game-${targetShort}` || 
           s.gameId === targetId.replace('game-', '') ||
           (game.title && s.gameTitle && s.gameTitle.toLowerCase() === game.title.toLowerCase());
  };
  const gameScores = scores.filter(isGameMatch);
  const playUrl = getGameShortUrl(game);

  // Helper to distinguish subscriber vs guest
  const isScoreFromSubscriber = (s: PlayerScore): boolean => {
    if (s.isSubscriber === true) return true;
    if (s.isGuest === true) return false;
    if (!s.playerName) return false;
    const name = s.playerName.trim().toLowerCase();
    if (name.startsWith('invité') || name.startsWith('invite') || name === 'guest' || name === 'anonyme' || name === 'visiteur' || name === 'voyageur') {
      return false;
    }
    if (name.includes('@')) return true;
    // Check if matches known subscribers
    if (subscribers.some(sub => sub.email && sub.email.toLowerCase() === name)) {
      return true;
    }
    return false;
  };

  const subscriberScores = gameScores.filter(isScoreFromSubscriber);
  const guestScores = gameScores.filter(s => !isScoreFromSubscriber(s));

  // =========================================================================
  // DEDUPLICATED SUBSCRIBER LEADERBOARD (1 SINGLE POSITION PER SUBSCRIBER)
  // =========================================================================
  interface SubscriberBestEntry {
    subscriberKey: string;
    displayName: string;
    bestScore: PlayerScore;
    totalPlays: number;
    allScores: PlayerScore[];
  }

  const subscriberMap = new Map<string, SubscriberBestEntry>();

  subscriberScores.forEach(s => {
    const rawName = (s.playerName || 'Abonné').trim();
    const key = rawName.toLowerCase();

    // Check if we have a matching subscriber with first name
    const matchedSub = subscribers.find(sub => sub.email && sub.email.toLowerCase() === key);
    const displayName = matchedSub?.firstName ? `${matchedSub.firstName} (${matchedSub.email})` : rawName;

    const existing = subscriberMap.get(key);
    if (!existing) {
      subscriberMap.set(key, {
        subscriberKey: key,
        displayName,
        bestScore: s,
        totalPlays: 1,
        allScores: [s]
      });
    } else {
      existing.totalPlays += 1;
      existing.allScores.push(s);

      // Compare to determine if this new score is strictly better than previous best
      // 1. Higher score
      // 2. If equal score, lower timeSpentSeconds (if > 0)
      // 3. If equal time, lower moves (if > 0)
      // 4. If equal, more recent completedAt
      const currentBest = existing.bestScore;
      const isTimeBasedGame = game.gameType === 'wordsearch' || game.gameType === 'coded_phrase' || game.gameType === 'phrase';
      let isNewBetter = false;
      if (isTimeBasedGame) {
        isNewBetter = (s.timeSpentSeconds > 0 && (currentBest.timeSpentSeconds === 0 || s.timeSpentSeconds < currentBest.timeSpentSeconds)) ||
          (s.timeSpentSeconds === currentBest.timeSpentSeconds && s.score > currentBest.score);
      } else {
        isNewBetter = 
          s.score > currentBest.score ||
          (s.score === currentBest.score && s.timeSpentSeconds > 0 && (currentBest.timeSpentSeconds === 0 || s.timeSpentSeconds < currentBest.timeSpentSeconds)) ||
          (s.score === currentBest.score && s.timeSpentSeconds === currentBest.timeSpentSeconds && s.moves !== undefined && currentBest.moves !== undefined && s.moves < currentBest.moves) ||
          (s.score === currentBest.score && s.timeSpentSeconds === currentBest.timeSpentSeconds && (s.completedAt || 0) > (currentBest.completedAt || 0));
      }

      if (isNewBetter) {
        existing.bestScore = s;
      }
    }
  });

  // Sort deduplicated subscriber leaderboard by performance
  const isTimeBasedGame = game.gameType === 'wordsearch' || game.gameType === 'coded_phrase' || game.gameType === 'phrase';
  const isWordSearch = game.gameType === 'wordsearch';

  const subscriberLeaderboard = Array.from(subscriberMap.values()).sort((a, b) => {
    if (isTimeBasedGame) {
      if (a.bestScore.timeSpentSeconds > 0 && b.bestScore.timeSpentSeconds > 0 && a.bestScore.timeSpentSeconds !== b.bestScore.timeSpentSeconds) {
        return a.bestScore.timeSpentSeconds - b.bestScore.timeSpentSeconds;
      }
      return b.bestScore.score - a.bestScore.score;
    }
    if (b.bestScore.score !== a.bestScore.score) {
      return b.bestScore.score - a.bestScore.score;
    }
    if (a.bestScore.timeSpentSeconds > 0 && b.bestScore.timeSpentSeconds > 0 && a.bestScore.timeSpentSeconds !== b.bestScore.timeSpentSeconds) {
      return a.bestScore.timeSpentSeconds - b.bestScore.timeSpentSeconds;
    }
    if (a.bestScore.moves !== undefined && b.bestScore.moves !== undefined && a.bestScore.moves !== b.bestScore.moves) {
      return a.bestScore.moves - b.bestScore.moves;
    }
    return (b.bestScore.completedAt || 0) - (a.bestScore.completedAt || 0);
  });

  // Guest scores sorted by most recent
  const sortedGuestScores = [...guestScores].sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));

  // Compute metrics
  const avgSubScore = subscriberScores.length > 0 
    ? Math.round(subscriberScores.reduce((acc, s) => acc + s.score, 0) / subscriberScores.length) 
    : 0;
  const avgGuestScore = guestScores.length > 0 
    ? Math.round(guestScores.reduce((acc, s) => acc + s.score, 0) / guestScores.length) 
    : 0;

  const handleCopyLink = () => {
    try {
      navigator.clipboard.writeText(playUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      const input = document.createElement('input');
      input.value = playUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const formatDate = (ts?: number) => {
    if (!ts) return 'Date inconnue';
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(ts));
  };

  return (
    <div 
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-fade-in cursor-pointer"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden cursor-default"
        onClick={e => e.stopPropagation()}
      >
        
        {/* MODAL HEADER */}
        <div className="p-5 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-gradient-to-r from-slate-50 to-pink-50/30 shrink-0">
          <div className="min-w-0 flex-1 pr-3">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-pink-100 text-[#E11D48] border border-pink-200">
                Statistiques du jeu
              </span>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs text-slate-500 font-bold truncate">
                {gameScores.length} parties au total
              </span>
            </div>
            <h3 className="font-black text-slate-900 text-lg sm:text-xl leading-tight break-words">{game.title}</h3>
          </div>
          <button 
            onClick={onClose} 
            className="p-2.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200/60 transition-colors cursor-pointer shrink-0"
            title="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* MODAL BODY */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          
          {/* SHAREABLE LINK BOX */}
          <div className="p-4 bg-[#FFF0F3] border border-[#FECDD3] rounded-2xl">
            <h4 className="text-xs font-black text-[#E11D48] uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Share2 className="w-4 h-4 text-[#E11D48]" /> Lien direct pour vos joueurs
            </h4>
            <p className="text-xs text-slate-600 mb-2.5 font-medium">
              Partagez ce lien direct dans votre newsletter, sur vos réseaux sociaux ou dans un message :
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={playUrl}
                className="w-full text-xs bg-white border border-[#FECDD3] rounded-xl px-3 py-2 text-slate-700 font-mono select-all focus:outline-none"
              />
              <button
                onClick={handleCopyLink}
                className="px-4 py-2 bg-[#FF758F] hover:bg-[#FF5277] text-white rounded-xl text-xs font-extrabold shrink-0 shadow-2xs transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                {copied ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                    <span>Copié !</span>
                  </>
                ) : (
                  <span>Copier</span>
                )}
              </button>
            </div>
          </div>

          {/* QUICK METRICS DASHBOARD */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-center">
              <Users className="w-5 h-5 text-indigo-600 mx-auto mb-1" />
              <div className="text-xl sm:text-2xl font-black text-slate-800">{gameScores.length}</div>
              <div className="text-[11px] text-slate-500 font-bold">Total parties</div>
            </div>

            <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200 text-center">
              <Award className="w-5 h-5 text-amber-600 mx-auto mb-1" />
              <div className="text-xl sm:text-2xl font-black text-amber-900">{subscriberLeaderboard.length}</div>
              <div className="text-[11px] text-amber-700 font-bold">Abonnés classés</div>
            </div>

            <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200 text-center">
              <User className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
              <div className="text-xl sm:text-2xl font-black text-emerald-900">{guestScores.length}</div>
              <div className="text-[11px] text-emerald-700 font-bold">Parties invités</div>
            </div>

            <div className="p-3.5 bg-pink-50/70 rounded-2xl border border-pink-200 text-center">
              <Trophy className="w-5 h-5 text-[#E11D48] mx-auto mb-1" />
              <div className="text-xl sm:text-2xl font-black text-[#E11D48]">
                {gameScores.length > 0 ? Math.round(gameScores.reduce((acc, s) => acc + s.score, 0) / gameScores.length) : 0}
              </div>
              <div className="text-[11px] text-pink-700 font-bold">Score moyen</div>
            </div>
          </div>

          {/* VIEW SWITCHER TABS */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl">
            <button
              onClick={() => setActiveView('all')}
              className={`flex-1 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                activeView === 'all'
                  ? 'bg-white text-slate-800 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Vue Complète
            </button>
            <button
              onClick={() => setActiveView('subscribers')}
              className={`flex-1 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeView === 'subscribers'
                  ? 'bg-white text-amber-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>✉️ Mail Club Sticky</span>
              <span className="text-[10px] px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded-full font-black">
                {subscriberLeaderboard.length}
              </span>
            </button>
            <button
              onClick={() => setActiveView('guests')}
              className={`flex-1 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeView === 'guests'
                  ? 'bg-white text-emerald-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>👤 Invités</span>
              <span className="text-[10px] px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded-full font-black">
                {guestScores.length}
              </span>
            </button>
          </div>

          {/* ========================================================================= */}
          {/* ENCART 1: CLASSEMENT DES ABONNÉS (1 PLACE UNIQUE PAR ABONNÉ) */}
          {/* ========================================================================= */}
          {(activeView === 'all' || activeView === 'subscribers') && (
            <div className="bg-white border-2 border-amber-200/80 rounded-3xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center text-sm font-black shrink-0">
                    🏆
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm sm:text-base flex items-center gap-2">
                      <span>Classement officiel des abonnés</span>
                      <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                        {subscriberLeaderboard.length} classé{subscriberLeaderboard.length > 1 ? 's' : ''}
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Chaque abonné occupe <strong>une seule place</strong> avec son meilleur record personnel.
                    </p>
                  </div>
                </div>

                {subscriberScores.length > 0 && (
                  <div className="text-left sm:text-right text-xs font-bold text-amber-900 shrink-0">
                    <span>Moyenne abonnés : </span>
                    <span className="text-amber-700 font-black">{avgSubScore} pts</span>
                  </div>
                )}
              </div>

              {subscriberLeaderboard.length === 0 ? (
                <div className="text-center py-8 bg-amber-50/40 rounded-2xl border border-dashed border-amber-200 text-amber-800/80 text-xs sm:text-sm font-medium p-4">
                  <Award className="w-8 h-8 text-amber-400 mx-auto mb-2 opacity-80" />
                  <p className="font-bold text-slate-700">Aucun abonné n'a encore enregistré de score pour ce jeu.</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Partagez le lien direct avec vos abonnés pour qu'ils s'affrontent au classement !
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {subscriberLeaderboard.map((entry, idx) => {
                    const s = entry.bestScore;
                    const isTop1 = idx === 0;
                    const isTop2 = idx === 1;
                    const isTop3 = idx === 2;

                    return (
                      <div 
                        key={entry.subscriberKey} 
                        className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                          isTop1 
                            ? 'bg-gradient-to-r from-amber-50/90 to-yellow-50/70 border-amber-300 shadow-xs' 
                            : isTop2 
                            ? 'bg-slate-50 border-slate-300' 
                            : isTop3 
                            ? 'bg-orange-50/60 border-orange-200' 
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Rank Badge */}
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                            isTop1 
                              ? 'bg-amber-400 text-amber-950 shadow-2xs' 
                              : isTop2 
                              ? 'bg-slate-300 text-slate-800' 
                              : isTop3 
                              ? 'bg-orange-300 text-orange-950' 
                              : 'bg-slate-100 text-slate-600'
                          }`}>
                            {isTop1 ? '🥇 #1' : isTop2 ? '🥈 #2' : isTop3 ? '🥉 #3' : `#${idx + 1}`}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-black text-slate-800 text-xs sm:text-sm truncate">
                                {entry.displayName}
                              </span>
                              {entry.totalPlays > 1 && (
                                <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100/90 px-2 py-0.5 rounded-full whitespace-nowrap">
                                  {entry.totalPlays} parties jouées
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400 font-medium block mt-0.5">
                              Meilleur record établi le {formatDate(s.completedAt)}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          {isTimeBasedGame ? (
                            <>
                              <div className="font-black text-emerald-700 text-sm sm:text-base flex items-center justify-end gap-1">
                                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                                {s.timeSpentSeconds > 0 ? `${Math.floor(s.timeSpentSeconds / 60)}m ${s.timeSpentSeconds % 60}s` : '0s'}
                              </div>
                              {isWordSearch && (
                                <div className="text-[11px] text-slate-500 font-bold mt-0.5">
                                  {s.score} / {s.maxScore || s.score} mots
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              <div className="font-black text-indigo-700 text-sm sm:text-base">
                                {s.score} <span className="text-xs text-slate-400 font-normal">/ {s.maxScore || 100}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 font-bold flex items-center gap-2 justify-end mt-0.5">
                                {s.timeSpentSeconds > 0 && (
                                  <span className="flex items-center gap-0.5">
                                    <Clock className="w-3 h-3 text-slate-400" /> {s.timeSpentSeconds}s
                                  </span>
                                )}
                                {s.moves !== undefined && s.moves > 0 && (
                                  <span className="text-[10px] text-purple-600 bg-purple-50 px-1.5 py-0.2 rounded-md font-extrabold">
                                    {s.moves} coups
                                  </span>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* ENCART 2: PARTIES DES INVITÉS & VISITEURS (ENCART DÉDIÉ À PART) */}
          {/* ========================================================================= */}
          {(activeView === 'all' || activeView === 'guests') && (
            <div className="bg-white border-2 border-emerald-200/80 rounded-3xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-sm font-black shrink-0">
                    👤
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm sm:text-base flex items-center gap-2">
                      <span>Parties des Invités & Voyageurs</span>
                      <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        {sortedGuestScores.length} partie{sortedGuestScores.length > 1 ? 's' : ''}
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Historique complet des parties jouées librement par les voyageurs sans compte abonné.
                    </p>
                  </div>
                </div>

                {sortedGuestScores.length > 0 && (
                  <div className="text-left sm:text-right text-xs font-bold text-emerald-900 shrink-0">
                    <span>Moyenne invités : </span>
                    <span className="text-emerald-700 font-black">{avgGuestScore} pts</span>
                  </div>
                )}
              </div>

              {sortedGuestScores.length === 0 ? (
                <div className="text-center py-8 bg-emerald-50/40 rounded-2xl border border-dashed border-emerald-200 text-emerald-800/80 text-xs sm:text-sm font-medium p-4">
                  <User className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
                  <p className="font-bold text-slate-700">Aucune partie d'invité enregistrée pour ce jeu.</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Les parties jouées en accès libre ou voyageur apparaîtront automatiquement ici.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {sortedGuestScores.map((scoreItem, idx) => (
                    <div 
                      key={scoreItem.id || `guest-${idx}`} 
                      className="p-3 bg-emerald-50/30 hover:bg-emerald-50/60 rounded-xl border border-emerald-100 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center text-[10px] font-black shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-slate-800 text-xs truncate">
                              {scoreItem.playerName || 'Invité'}
                            </span>
                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100/70 px-1.5 py-0.2 rounded-md">
                              Voyageur
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-medium block">
                            {formatDate(scoreItem.completedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {isTimeBasedGame ? (
                          <>
                            <div className="font-extrabold text-emerald-800 text-xs sm:text-sm flex items-center justify-end gap-1">
                              <Clock className="w-3 h-3 text-emerald-600" />
                              {scoreItem.timeSpentSeconds > 0 ? `${Math.floor(scoreItem.timeSpentSeconds / 60)}m ${scoreItem.timeSpentSeconds % 60}s` : '0s'}
                            </div>
                            {isWordSearch && (
                              <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                                {scoreItem.score} / {scoreItem.maxScore || scoreItem.score} mots
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <div className="font-extrabold text-emerald-800 text-xs sm:text-sm">
                              {scoreItem.score} <span className="text-[10px] text-slate-400 font-normal">/ {scoreItem.maxScore || 100}</span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1.5 justify-end">
                              {scoreItem.timeSpentSeconds > 0 && (
                                <span className="flex items-center gap-0.5">
                                  <Clock className="w-2.5 h-2.5 text-slate-400" /> {scoreItem.timeSpentSeconds}s
                                </span>
                              )}
                              {scoreItem.moves !== undefined && scoreItem.moves > 0 && (
                                <span className="text-slate-600 font-bold">
                                  • {scoreItem.moves} coups
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* MODAL FOOTER */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500 font-medium truncate">
            {subscriberLeaderboard.length} abonné{subscriberLeaderboard.length > 1 ? 's' : ''} classé{subscriberLeaderboard.length > 1 ? 's' : ''} • {guestScores.length} partie{guestScores.length > 1 ? 's' : ''} invité{guestScores.length > 1 ? 's' : ''}
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer shrink-0"
          >
            Fermer
          </button>
        </div>

      </div>
    </div>
  );
};
