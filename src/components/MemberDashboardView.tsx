import React, { useState } from 'react';
import { GameItem, PlayerScore } from '../types';
import { Play, Trophy, LogOut, Sparkles, Gamepad2, History, Clock, User, AlertTriangle, CheckCircle2, ShieldAlert, Heart, Lock, Sword, LayoutGrid, X, Mail, Calendar } from 'lucide-react';
import { GameThumbnailVignette, GameCard } from './GameCard';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';
import { getGameCategory } from '../utils/categoriesAndUrls';

interface MemberDashboardViewProps {
  currentUserEmail: string;
  subscriber?: { email: string; firstName?: string; deleteRequested?: boolean; role?: string };
  allGames?: GameItem[];
  unlockedGames: GameItem[];
  scores: PlayerScore[];
  favorites?: string[];
  onToggleFavorite?: (gameId: string) => void;
  onPlayGame: (game: GameItem) => void;
  onUnlockGameWithCode?: (code: string) => Promise<{ success: boolean; game?: GameItem; error?: string }>;
  onLogout: () => void;
  onUpdateAccount: (newFirstName: string, newEmail: string) => Promise<{ success: boolean; error?: string }>;
  onRequestDeletion: () => Promise<{ success: boolean; error?: string }>;
  onOpenPostOffice?: () => void;
  onOpenAdvent?: () => void;
  isSubscriber?: boolean;
}

export const MemberDashboardView: React.FC<MemberDashboardViewProps> = ({
  currentUserEmail,
  subscriber,
  allGames = [],
  unlockedGames,
  scores,
  favorites = [],
  onToggleFavorite,
  onPlayGame,
  onUnlockGameWithCode,
  onLogout,
  onUpdateAccount,
  onRequestDeletion,
  onOpenPostOffice,
  onOpenAdvent,
  isSubscriber = false
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'favorites' | 'history'>('all');
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'club'>('all');
  
  // Game code unlock input state
  const [codeInputValue, setCodeInputValue] = useState('');
  const [unlockStatus, setUnlockStatus] = useState<{ type: 'success' | 'error'; message: string; game?: GameItem } | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const [showCodePopup, setShowCodePopup] = useState(false);

  const [showHistoryModal, setShowHistoryModal] = useState(false);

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

  // Account Modal state
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editFirstName, setEditFirstName] = useState(subscriber?.firstName || '');
  const [editEmail, setEditEmail] = useState(currentUserEmail);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(subscriber?.deleteRequested || false);

  // Sync state if subscriber prop changes
  React.useEffect(() => {
    if (subscriber) {
      setEditFirstName(subscriber.firstName || '');
      setEditEmail(subscriber.email || currentUserEmail);
      setDeleteSuccess(!!subscriber.deleteRequested);
    }
  }, [subscriber, currentUserEmail]);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    setUpdateError('');
    setUpdateSuccess(false);

    try {
      const res = await onUpdateAccount(editFirstName.trim(), editEmail.trim().toLowerCase());
      if (res.success) {
        setUpdateSuccess(true);
        setTimeout(() => setUpdateSuccess(false), 4000);
      } else {
        setUpdateError(res.error || "Une erreur est survenue lors de la mise à jour.");
      }
    } catch (err: any) {
      setUpdateError(err.message || "Erreur de connexion.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleConfirmDeleteRequest = async () => {
    setIsUpdating(true);
    setUpdateError('');

    try {
      const res = await onRequestDeletion();
      if (res.success) {
        setDeleteSuccess(true);
        setShowDeleteConfirm(false);
        setUpdateSuccess(true);
        setTimeout(() => setUpdateSuccess(false), 4000);
      } else {
        setUpdateError(res.error || "Impossible d'envoyer la demande de suppression.");
      }
    } catch (err: any) {
      setUpdateError(err.message || "Erreur de connexion.");
    } finally {
      setIsUpdating(false);
    }
  };

  const isPublicGame = (g: GameItem) =>
    g.accessType === 'public' ||
    String(g.accessType || '').toLowerCase() === 'public' ||
    Boolean((g as any).isPublic);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = codeInputValue.trim().replace(/^#?g=/, '');
    if (!cleanCode) return;
    
    setIsUnlocking(true);
    setUnlockStatus(null);
    
    if (onUnlockGameWithCode) {
      try {
        const res = await onUnlockGameWithCode(cleanCode);
        if (res.success && res.game) {
          setUnlockStatus({
            type: 'success',
            message: `🎉 Jeu "${res.game.title}" débloqué avec succès ! Il apparaîtra désormais toujours non flouté et accessible sur ton compte.`,
            game: res.game
          });
          setCodeInputValue('');
        } else {
          setUnlockStatus({
            type: 'error',
            message: res.error || "Code non reconnu. Vérifie les chiffres indiqués sur ton courrier."
          });
        }
      } catch (err: any) {
        setUnlockStatus({
          type: 'error',
          message: err.message || "Erreur lors du déblocage."
        });
      } finally {
        setIsUnlocking(false);
      }
    } else {
      setIsUnlocking(false);
    }
  };

  // Filter games based on active tab, access type (for free members), and category
  const filteredGames = (allGames.length > 0 ? allGames : unlockedGames).filter(game => {
    // Draft games are strictly hidden from members and subscribers
    if (game.isDraft) return false;

    if (activeTab === 'favorites') {
      if (!favorites.includes(game.id)) return false;
    } else if (activeTab === 'history') {
      if (!bestScoresMap.has(game.id)) return false;
    }
    
    // Access Filter for free members
    if (!isSubscriber) {
      const isPublic = isPublicGame(game);
      const isUnlocked = unlockedGames.some(ug => ug.id === game.id);
      const hasFullAccess = isPublic || isUnlocked;
      if (accessFilter === 'free' && !hasFullAccess) {
        return false;
      }
      if (accessFilter === 'club' && hasFullAccess) {
        return false;
      }
    }

    return true;
  });

  // Sort games by date: newest first (chronological order)
  const gamesListToDisplay = [...filteredGames].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  return (
    <div className="min-h-screen bg-[#F5EEFE] text-slate-800 font-sans flex flex-col select-none">
      {/* HEADER BOUTIQUE OFFICIELLE */}
      <OfficialShopHeader currentUserEmail={subscriber?.email} isSubscriber={isSubscriber} />

      {/* BANDEAU STATUT MEMBRE */}
      <div className="bg-white/95 backdrop-blur-md border-b border-[#FFE3E8] px-3 sm:px-8 py-2.5 sm:py-3 shadow-2xs z-10 sticky top-0 sm:static">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-[#FFE4E6] rounded-xl sm:rounded-2xl flex items-center justify-center text-[#E11D48] text-sm sm:text-lg font-bold shadow-2xs shrink-0">
              {isSubscriber ? '⚔️' : '🌸'}
            </div>
            <div className="min-w-0 flex flex-col justify-center">
              <span className="text-sm sm:text-base font-black text-slate-800 truncate leading-tight">
                {subscriber?.firstName ? `Bonjour, ${subscriber.firstName}` : "Mon Espace"}
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`inline-flex items-center w-fit text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap shadow-2xs ${
                  isSubscriber 
                    ? 'bg-amber-100 text-amber-900 border border-amber-300' 
                    : 'bg-pink-50 text-[#E11D48] border border-pink-200'
                }`}>
                  {isSubscriber ? '⚔️ Abonné Club' : '🌸 Non abonné'}
                </span>
              </div>
              <span className="hidden sm:block text-[10px] font-bold text-slate-500 truncate mt-0.5">{currentUserEmail}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onOpenAdvent && (
              <button
                onClick={onOpenAdvent}
                className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-[#1B4332] bg-[#F2F7F4] hover:bg-[#E4EFE8] p-2 sm:px-3.5 sm:py-1.5 rounded-full transition-colors cursor-pointer border border-[#B6D0C0] shadow-xs sm:shadow-none whitespace-nowrap"
                title="Calendrier de l'Avent"
              >
                <Calendar className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#B91C1C]" />
                <span className="hidden sm:inline">Calendrier de l’Avent</span>
              </button>
            )}
            {onOpenPostOffice && (
              <button
                onClick={onOpenPostOffice}
                className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-[#8F2432] bg-[#FAF4EA] hover:bg-[#F3E7D4] p-2 sm:px-3.5 sm:py-1.5 rounded-full transition-colors cursor-pointer border border-[#DFC9AE] shadow-xs sm:shadow-none whitespace-nowrap"
                title="Bureau de Poste Virtuel"
              >
                <Mail className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#C83E4D]" />
                <span className="hidden sm:inline">Bureau de Poste</span>
              </button>
            )}
            <button
              onClick={() => setShowAccountModal(true)}
              className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-slate-700 hover:text-[#E11D48] bg-white sm:bg-stone-100 hover:bg-[#FFF4F6] p-2 sm:px-3.5 sm:py-1.5 rounded-full transition-colors cursor-pointer border border-stone-200 shadow-xs sm:shadow-none"
              title="Mon Compte"
            >
              <User className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#FF758F]" />
              <span className="hidden sm:inline">Mon Compte</span>
            </button>
            <button
              onClick={onLogout}
              className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-bold text-slate-600 hover:text-rose-600 bg-white sm:bg-stone-100 hover:bg-rose-50 p-2 sm:px-3.5 sm:py-1.5 rounded-full transition-colors cursor-pointer border border-stone-200 shadow-xs sm:shadow-none"
              title="Déconnexion"
            >
              <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </div>

      {/* ACCOUNT MODAL */}
      {showAccountModal && (
        <div 
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in cursor-pointer"
          onClick={() => {
            setShowAccountModal(false);
            setShowDeleteConfirm(false);
            setUpdateError('');
            setUpdateSuccess(false);
          }}
        >
          <div 
            className="bg-white rounded-3xl max-w-md w-full border border-purple-100 shadow-xl overflow-hidden animate-scale-up cursor-default"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#FF758F] to-[#FF4D6D] p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-pink-100" />
                <h3 className="font-extrabold text-base tracking-tight">Mon Compte</h3>
              </div>
              <button
                onClick={() => {
                  setShowAccountModal(false);
                  setShowDeleteConfirm(false);
                  setUpdateError('');
                  setUpdateSuccess(false);
                }}
                className="text-white/80 hover:text-white bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer"
              >
                Fermer
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              {updateSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-2xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Tes informations ont été enregistrées avec succès !</span>
                </div>
              )}

              {updateError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold rounded-2xl flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{updateError}</span>
                </div>
              )}

              {/* Standard editing form */}
              {!showDeleteConfirm ? (
                <form onSubmit={handleSaveAccount} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                      Ton Prénom
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Entre ton prénom"
                      value={editFirstName}
                      onChange={e => setEditFirstName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#FF758F] focus:border-transparent transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                      Adresse E-mail
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="Entre ton adresse e-mail"
                      value={editEmail}
                      onChange={e => setEditEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#FF758F] focus:border-transparent transition-all"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className="flex-1 py-2.5 bg-[#FF758F] hover:bg-[#FF4D6D] disabled:opacity-50 text-white font-black rounded-xl text-xs shadow-2xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      {isUpdating ? "Enregistrement..." : "Sauvegarder"}
                    </button>
                  </div>

                  <hr className="border-stone-100 my-4" />

                  {/* Account Deletion Request Section */}
                  <div className="bg-rose-50/50 border border-rose-100 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-rose-800">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Zone de danger</span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                      Si tu ne souhaites plus utiliser ton compte, tu peux demander la suppression de ton compte et de toutes tes données associées.
                    </p>
                    
                    {deleteSuccess ? (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-black rounded-xl text-center">
                        ⏳ Demande de suppression envoyée à l'administrateur.
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="w-full py-2 bg-white hover:bg-rose-50 border border-rose-200 hover:border-rose-300 text-rose-600 font-extrabold text-[11px] rounded-xl transition-all cursor-pointer"
                      >
                        Demander la suppression de mon compte
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                /* Deletion confirmation view */
                <div className="space-y-4 py-2">
                  <div className="w-12 h-12 bg-rose-100 rounded-full flex items-center justify-center text-rose-600 mx-auto">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div className="text-center space-y-1">
                    <h4 className="font-extrabold text-slate-800 text-sm">Confirmer la demande de suppression ?</h4>
                    <p className="text-[11px] text-slate-500 font-medium leading-relaxed max-w-xs mx-auto">
                      En confirmant, l'administrateur pourra supprimer définitivement ton compte et tes données associées.
                    </p>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(false)}
                      className="flex-1 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 font-extrabold text-xs rounded-xl cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDeleteRequest}
                      disabled={isUpdating}
                      className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl cursor-pointer"
                    >
                      {isUpdating ? "Envoi..." : "Confirmer"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTAINER */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8 space-y-6">
        <div className="text-center space-y-2 mb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFE4E6] text-[#E11D48] rounded-full text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Historique & Sauvegardes</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-800">
            Mon Espace de Jeux
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm font-medium max-w-lg mx-auto">
            Retrouve tous tes jeux favoris, reprends tes parties en cours et découvre les nouveaux jeux !
          </p>
        </div>

        {/* SECTION : JOURNAL & CODE (Sur la même ligne sur ordinateur) */}
        <div className="flex flex-col lg:flex-row items-stretch gap-6 max-w-7xl mx-auto w-full">
          {/* JOURNAL DES DERNIERS SCORES */}
          {memberScores.length > 0 && (
            <div className="flex-[1.5]">
              <div className="bg-white border border-[#FFE3E8] h-full rounded-3xl overflow-hidden shadow-sm flex flex-col">
                {/* Header du Journal */}
                <div className="bg-[#FFF0F3] px-3.5 sm:px-6 py-2.5 sm:py-3 border-b border-[#FFE3E8] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="bg-[#FF758F] p-1.5 rounded-lg shadow-sm shrink-0">
                      <Trophy className="w-3.5 h-3.5 text-white" />
                    </div>
                    <h2 className="text-xs font-black text-slate-800 uppercase tracking-tight hidden sm:block whitespace-nowrap">Journal de tes exploits</h2>
                    <h2 className="text-[12px] font-black text-slate-800 uppercase tracking-tight sm:hidden whitespace-nowrap">Dernier exploit</h2>
                  </div>
                  <button 
                    onClick={() => setShowHistoryModal(true)}
                    className="group flex items-center gap-1 text-[9px] sm:text-xs font-black text-white uppercase tracking-tight sm:tracking-widest bg-[#FF758F] hover:bg-[#FF4D6D] px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl transition-all shadow-xs sm:shadow-md active:scale-95 shrink-0 whitespace-nowrap"
                  >
                    <span>Voir l'historique</span>
                    <History className="w-3 h-3 sm:w-3.5 sm:h-3.5 group-hover:rotate-[-45deg] transition-transform" />
                  </button>
                </div>

                {/* Liste unifiée */}
                <div className="divide-y divide-[#FFF0F3] flex-1 overflow-y-auto">
                  {[...memberScores]
                    .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))
                    .slice(0, 3) 
                    .map((score, idx) => {
                      const game = allGames.find(g => g.id === score.gameId);
                      const date = new Date(score.completedAt).toLocaleDateString('fr-FR', {
                        day: 'numeric',
                        month: 'short'
                      });
                      
                      const isTimeBased = game?.gameType === 'wordsearch' || game?.gameType === 'coded_phrase' || game?.gameType === 'phrase';
                      const isMoveBased = game?.gameType === 'slidingpuzzle' || game?.gameType === 'secret_code';
                      const percentage = (!isMoveBased && !isTimeBased && score.maxScore > 0) ? Math.round((score.score / score.maxScore) * 100) : null;
                      
                      const formatDuration = (sec?: number) => {
                        if (!sec || sec <= 0) return '0s';
                        const m = Math.floor(sec / 60);
                        const s = sec % 60;
                        if (m === 0) return `${s}s`;
                        if (s === 0) return `${m} min`;
                        return `${m}m ${s < 10 ? '0' : ''}${s}s`;
                      };

                      // Handle the "puzzle", "secret_code" (moves) and time-based games (coded_phrase, wordsearch)
                      const scoreValue = isTimeBased 
                        ? (score.timeSpent ? formatDuration(score.timeSpent) : 'Succès')
                        : isMoveBased 
                        ? (score.moves || score.score) 
                        : score.score;
                      const scoreLabel = isTimeBased ? 'Temps ⏱️' : isMoveBased ? (game?.gameType === 'secret_code' ? 'Tentatives' : 'Coups') : 'Points';

                      return (
                        <div 
                          key={score.id || idx}
                          className={`group flex items-center gap-2 sm:gap-4 px-3 sm:px-6 py-3 sm:py-4 hover:bg-[#FFFBFB] transition-all ${idx === 0 ? 'flex' : 'hidden sm:flex'}`}
                        >
                          {/* Date / Timeline Point */}
                          <div className="flex flex-col items-center min-w-[50px] sm:min-w-[65px] shrink-0">
                            <span className="text-xs sm:text-sm font-black text-[#FF758F] uppercase tracking-tight text-center leading-tight">{date}</span>
                            <div className="w-2 sm:w-2.5 h-2 sm:h-2.5 rounded-full bg-[#FFE3E8] group-hover:bg-[#FF758F] group-hover:scale-125 transition-all mt-1 shadow-xs" />
                          </div>

                          {/* Game Title & Progress */}
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-col">
                              <button 
                                onClick={() => game && onPlayGame(game)}
                                className="inline-flex w-fit items-center gap-1 text-[12px] sm:text-sm font-black text-slate-700 truncate group-hover:text-[#E11D48] transition-colors text-left hover:underline decoration-2 underline-offset-4 cursor-pointer"
                              >
                                {game?.title || "Mission Secrète"}
                                <Play className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                              </button>
                              
                              {percentage !== null ? (
                                <div className="flex items-center gap-2 mt-1.5 sm:mt-2">
                                  <div className="w-16 sm:w-32 h-1.5 sm:h-2 bg-slate-100 rounded-full overflow-hidden shadow-inner border border-slate-50">
                                    <div 
                                      className="h-full bg-gradient-to-r from-[#FF758F] to-[#E11D48] rounded-full transition-all duration-1000"
                                      style={{ width: `${Math.min(100, percentage)}%` }}
                                    />
                                  </div>
                                  <span className="text-[9px] sm:text-[10px] font-black text-[#FF758F]">{percentage}%</span>
                                </div>
                              ) : (
                                !isMoveBased ? (
                                  <div className="mt-1 flex items-center">
                                    <div className="px-1.5 py-0.5 bg-purple-50 text-purple-600 rounded-md text-[8px] sm:text-[9px] font-black uppercase tracking-wider">
                                      Terminé
                                    </div>
                                  </div>
                                ) : null
                              )}
                            </div>
                          </div>

                          {/* Score Badge */}
                          <div className="flex flex-col items-center justify-center min-w-[60px] sm:min-w-[85px] shrink-0 bg-white group-hover:bg-[#FFF0F3] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl border border-slate-100 sm:border-2 sm:border-slate-50 group-hover:border-[#FFE3E8] shadow-xs group-hover:shadow-sm transition-all">
                            {isMoveBased ? (
                              <>
                                <span className="text-sm sm:text-xl font-black text-[#E11D48] leading-none">{scoreValue}</span>
                                <span className="text-[7px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5 sm:mt-1">{scoreLabel}</span>
                              </>
                            ) : (
                              <>
                                <div className="flex items-baseline gap-0.5">
                                  <span className="text-sm sm:text-xl font-black text-[#E11D48] leading-none">{score.score}</span>
                                  <span className="text-[8px] sm:text-[xs] font-bold text-slate-400">/{score.maxScore}</span>
                                </div>
                                <span className="text-[7px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5 sm:mt-1">Points</span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* CODE D'ACCÈS / DÉBLOCAGE PAR CODE COURRIER */}
          <div className="flex-1">
            {/* Version Bureau : Toujours visible */}
            <div className="hidden lg:block bg-white/90 border border-[#FFE3E8] h-full rounded-3xl p-6 shadow-sm">
              <form onSubmit={handleUnlockSubmit} className="space-y-4 h-full flex flex-col">
                <div className="flex items-center gap-2 text-sm font-black text-slate-800">
                  <span className="text-xl">📬</span>
                  <span>Code par courrier</span>
                </div>
                <p className="text-[11px] text-slate-500 font-medium leading-relaxed flex-1">
                  Clique ci-dessous et saisis le code de ton courrier pour débloquer ton jeu.
                </p>
                <div className="space-y-3 pt-2">
                  <input
                    id="member-code-input"
                    type="text"
                    value={codeInputValue}
                    onChange={e => setCodeInputValue(e.target.value)}
                    placeholder="Ex: 178868"
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#FF758F] font-mono uppercase transition-all"
                  />
                  <button
                    type="submit"
                    disabled={isUnlocking || !codeInputValue.trim()}
                    className="w-full py-3 bg-[#FF758F] hover:bg-[#FF4D6D] disabled:opacity-50 text-white text-xs font-black rounded-xl shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isUnlocking ? "Déblocage..." : "Débloquer mon jeu"}
                  </button>
                </div>

                {unlockStatus && (
                  <div className={`mt-3 p-3 rounded-xl text-[10px] font-bold flex items-start gap-2 animate-fade-in ${
                    unlockStatus.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border border-rose-200 text-rose-800'
                  }`}>
                    {unlockStatus.type === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    )}
                    <span className="leading-snug">{unlockStatus.message}</span>
                  </div>
                )}
              </form>
            </div>

            {/* Version Mobile : Bouton qui ouvre la Popup */}
            <div className="lg:hidden">
              <button
                onClick={() => setShowCodePopup(true)}
                className="w-full py-4 bg-white border-2 border-[#FFE3E8] rounded-2xl flex items-center justify-center gap-3 text-slate-700 font-black text-sm shadow-sm active:scale-95 transition-all"
              >
                <span className="text-xl">📬</span>
                <div className="flex flex-col items-start">
                  <span>Tu as reçu un code de jeu ?</span>
                  <span className="text-[10px] text-[#FF758F] font-bold">Clique ici pour le renseigner</span>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* POPUP CODE MOBILE */}
        {showCodePopup && (
          <div 
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in lg:hidden cursor-pointer"
            onClick={() => setShowCodePopup(false)}
          >
            <div 
              className="bg-white w-full max-w-sm rounded-[2rem] p-6 shadow-2xl border-4 border-[#FFE3E8] animate-scale-in cursor-default"
              onClick={e => e.stopPropagation()}
            >
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-[#FFF0F3] rounded-2xl flex items-center justify-center text-3xl mx-auto shadow-inner">
                  📬
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-black text-slate-800 tracking-tight">Code par courrier</h3>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed px-2">
                    Clique ci-dessous et saisis le code de ton courrier.
                  </p>
                </div>

                <form onSubmit={(e) => { handleUnlockSubmit(e); if (unlockStatus?.type === 'success') setShowCodePopup(false); }} className="space-y-3 pt-2">
                  <input
                    autoFocus
                    type="text"
                    value={codeInputValue}
                    onChange={e => setCodeInputValue(e.target.value)}
                    placeholder="Ex: 178868"
                    className="w-full px-4 py-3 bg-stone-50 border border-stone-100 rounded-xl text-center text-lg font-black text-slate-800 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-[#FF758F] font-mono uppercase"
                  />
                  <button
                    type="submit"
                    disabled={isUnlocking || !codeInputValue.trim()}
                    className="w-full py-3.5 bg-[#FF758F] text-white font-black rounded-xl text-sm shadow-lg shadow-rose-100 transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    {isUnlocking ? "Déblocage..." : "Valider le code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCodePopup(false)}
                    className="w-full py-2 text-slate-400 font-bold text-xs uppercase tracking-widest pt-2"
                  >
                    Fermer
                  </button>
                </form>

                {unlockStatus && (
                  <div className={`p-3 rounded-xl text-[10px] font-bold text-left animate-fade-in ${
                    unlockStatus.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border border-rose-200 text-rose-800'
                  }`}>
                    <span className="leading-snug">{unlockStatus.message}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* BLOC MAÎTRE : GALERIE DE JEUX UNIFIÉE */}
        <div className="bg-white/95 border border-[#FFE3E8] rounded-[2.5rem] shadow-sm overflow-hidden flex flex-col">
          {/* TOOLBAR UNIFIÉE (Header du bloc) */}
          <div className="bg-[#FFFBFB] border-b border-[#FFE3E8] p-4 lg:p-5">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
              {/* 1. Onglets Principaux */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3 lg:px-4 py-1.5 lg:py-2 rounded-full text-[10px] lg:text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'all'
                      ? 'bg-[#FF758F] text-white shadow-md'
                      : 'bg-white text-slate-600 hover:bg-[#FFF0F3] border border-[#FFE3E8]'
                  }`}
                >
                  <LayoutGrid className="w-3 h-3 lg:w-3.5 h-3.5" />
                  <span>Tous les jeux ({allGames.length || unlockedGames.length})</span>
                </button>

                <button
                  onClick={() => setActiveTab('favorites')}
                  className={`px-3 lg:px-4 py-1.5 lg:py-2 rounded-full text-[10px] lg:text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'favorites'
                      ? 'bg-[#FF758F] text-white shadow-md'
                      : 'bg-white text-slate-600 hover:bg-[#FFF0F3] border border-[#FFE3E8]'
                  }`}
                >
                  <Heart className={`w-3 h-3 lg:w-3.5 h-3.5 ${activeTab === 'favorites' ? 'fill-white' : 'text-rose-500 fill-rose-500'}`} />
                  <span>Favoris ({favorites.length})</span>
                </button>

                <button
                  onClick={() => setActiveTab('history')}
                  className={`px-3 lg:px-4 py-1.5 lg:py-2 rounded-full text-[10px] lg:text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeTab === 'history'
                      ? 'bg-[#FF758F] text-white shadow-md'
                      : 'bg-white text-slate-600 hover:bg-[#FFF0F3] border border-[#FFE3E8]'
                  }`}
                >
                  <History className={`w-3 h-3 lg:w-3.5 h-3.5 ${activeTab === 'history' ? 'text-white' : 'text-purple-600'}`} />
                  <span>Joués ({bestScoresMap.size})</span>
                </button>
              </div>

              {/* 2. Sous-filtres d'accès (Seulement pour les non-abonnés) */}
              {!isSubscriber && (
                <div className="flex flex-wrap items-center justify-center gap-2 lg:border-l lg:border-[#FFE3E8] lg:pl-4">
                  <span className="hidden lg:inline text-[9px] font-black text-slate-400 uppercase tracking-widest mr-1">Accès :</span>
                  {[
                    { id: 'all', label: 'Tous', icon: '🎮' },
                    { id: 'free', label: 'Gratuits', icon: '🌸' },
                    { id: 'club', label: 'Club', icon: '🔒' }
                  ].map(f => (
                    <button
                      key={f.id}
                      onClick={() => setAccessFilter(f.id as any)}
                      className={`px-3 lg:px-3.5 py-1.5 rounded-lg text-[10px] lg:text-[11px] font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                        accessFilter === f.id
                          ? 'bg-[#E11D48] text-white shadow-sm'
                          : 'bg-white text-slate-700 hover:border-[#FF758F] border border-[#FFE3E8]'
                      }`}
                    >
                      <span className="text-xs">{f.icon}</span>
                      <span>{f.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* CORPS DE LA GALERIE (Grille de jeux) */}
          <div className="p-6 sm:p-8 bg-white/50">
            {gamesListToDisplay.length === 0 ? (
              <div className="py-12 sm:py-20 text-center max-w-md mx-auto space-y-5">
                <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto border border-[#FFE3E8]">
                  <Gamepad2 className="w-10 h-10 text-slate-300" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-black text-slate-800">
                    {activeTab === 'favorites' ? "Aucun jeu favori" : activeTab === 'history' ? "Aucune partie enregistrée" : "Aucun jeu trouvé"}
                  </h3>
                  <p className="text-xs text-slate-400 font-bold leading-relaxed px-4">
                    {activeTab === 'favorites' 
                      ? "Clique sur le cœur d'un jeu pour l'ajouter à tes favoris et le retrouver facilement !"
                      : "Lance une partie pour enregistrer ton score et ta progression."
                    }
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {gamesListToDisplay.map(game => {
                  const isPublic = isPublicGame(game);
                  const isLocked = !isSubscriber && !isPublic && !unlockedGames.some(ug => ug.id === game.id);
                  const best = bestScoresMap.get(game.id);

                  return (
                    <GameCard
                      key={game.id}
                      game={game}
                      isLocked={isLocked}
                      isFavorite={favorites.includes(game.id)}
                      onToggleFavorite={onToggleFavorite}
                      onPlay={(g) => {
                        if (!isLocked) {
                          onPlayGame(g);
                        } else {
                          const input = document.getElementById('member-code-input');
                          if (input) {
                            input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            input.focus();
                            input.classList.add('ring-4', 'ring-[#FF758F]/50');
                            setTimeout(() => input.classList.remove('ring-4', 'ring-[#FF758F]/50'), 2000);
                          }
                        }
                      }}
                      patreonUrl="https://www.patreon.com/cw/Stickyandkawaii62"
                      isMemberSpace={true}
                      scores={scores}
                      onLockedClick={() => {
                        const input = document.getElementById('member-code-input');
                        if (input) {
                          input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          input.focus();
                          input.classList.add('ring-4', 'ring-[#FF758F]/50');
                          setTimeout(() => input.classList.remove('ring-4', 'ring-[#FF758F]/50'), 2000);
                        }
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />

      {/* BOUTON REVENIR EN HAUT */}
      <ScrollToTopButton />

      {/* MODAL HISTORIQUE DES EXPLOITS */}
      {showHistoryModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200 cursor-pointer"
          onClick={() => setShowHistoryModal(false)}
        >
          <div 
            className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200 cursor-default"
            onClick={e => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="bg-[#FFF0F3] px-6 py-4 border-b border-[#FFE3E8] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-[#FF758F] p-2 rounded-xl shadow-sm text-white">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-800">Historique complet</h3>
                  <p className="text-[10px] text-[#FF758F] font-bold uppercase tracking-wider">Tes records passés</p>
                </div>
              </div>
              <button 
                onClick={() => setShowHistoryModal(false)}
                className="p-2 hover:bg-white/50 rounded-xl transition-colors text-slate-400 hover:text-[#FF758F]"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Liste complète des scores */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#FFF0F3] p-2">
              {[...memberScores]
                .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))
                .map((score, idx) => {
                  const game = allGames.find(g => g.id === score.gameId);
                  const date = new Date(score.completedAt).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  });
                  
                  const isTimeBased = game?.gameType === 'wordsearch' || game?.gameType === 'coded_phrase' || game?.gameType === 'phrase';
                  const isMoveBased = game?.gameType === 'slidingpuzzle' || game?.gameType === 'secret_code';
                  
                  const formatDuration = (sec?: number) => {
                    if (!sec || sec <= 0) return '0s';
                    const m = Math.floor(sec / 60);
                    const s = sec % 60;
                    if (m === 0) return `${s}s`;
                    if (s === 0) return `${m} min`;
                    return `${m}m ${s < 10 ? '0' : ''}${s}s`;
                  };

                  const scoreValue = isTimeBased 
                    ? (score.timeSpent ? formatDuration(score.timeSpent) : 'Succès')
                    : isMoveBased 
                    ? (score.moves || score.score) 
                    : score.score;
                  const scoreLabel = isTimeBased ? 'Temps ⏱️' : isMoveBased ? (game?.gameType === 'secret_code' ? 'Tentatives' : 'Coups') : 'Points';

                  return (
                    <div 
                      key={score.id || idx}
                      className="group w-full flex flex-col sm:flex-row sm:items-center gap-4 px-4 py-5 hover:bg-[#FFFBFB] transition-all rounded-3xl text-left border border-transparent hover:border-[#FFE3E8] mb-2"
                    >
                      <div className="flex items-center gap-4 flex-1">
                        <div className="flex flex-col items-center min-w-[70px] sm:min-w-[85px] shrink-0">
                          <span className="text-xs sm:text-sm font-black text-[#FF758F] uppercase text-center leading-tight">{date}</span>
                          <div className="w-2 h-2 rounded-full bg-[#FFE3E8] mt-1.5" />
                        </div>

                        {/* Aperçu du jeu */}
                        {game?.data?.imageUrl && (
                          <div 
                            className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-white shadow-sm shrink-0 bg-white cursor-pointer hover:scale-105 transition-transform"
                            onClick={() => game && onPlayGame(game)}
                          >
                            <img 
                              src={game.data.imageUrl} 
                              alt="" 
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <h4 
                            className="text-sm sm:text-base font-black text-slate-700 truncate group-hover:text-[#E11D48] transition-colors cursor-pointer hover:underline underline-offset-4"
                            onClick={() => game && onPlayGame(game)}
                          >
                            {game?.title || "Jeu Archivé"}
                          </h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-lg text-[10px] font-bold">
                              {game?.category || "Divers"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Score & Bouton d'action */}
                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-6 pl-[81px] sm:pl-0">
                        <div className="flex flex-col items-center justify-center min-w-[75px] bg-white px-3 py-2 rounded-2xl border-2 border-[#FFE3E8] shadow-xs">
                          <span className="text-lg font-black text-[#E11D48] leading-none">{scoreValue}</span>
                          <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-1">{scoreLabel}</span>
                        </div>

                        {game && (
                          <button
                            onClick={() => {
                              setShowHistoryModal(false);
                              onPlayGame(game);
                            }}
                            className="px-4 py-2.5 bg-[#FF758F] hover:bg-[#FF4D6D] text-white rounded-xl text-[11px] font-black shadow-sm active:scale-95 transition-all flex items-center gap-1.5"
                          >
                            <Play className="w-3 h-3 fill-white" />
                            <span className="hidden sm:inline">Tenter de faire mieux</span>
                            <span className="sm:hidden">Rejouer</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

              {memberScores.length === 0 && (
                <div className="py-12 text-center space-y-3">
                  <Trophy className="w-12 h-12 text-slate-200 mx-auto" />
                  <p className="text-slate-400 font-bold text-sm">Aucun exploit pour le moment !</p>
                </div>
              )}
            </div>

            {/* Footer Modal */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-center">
              <button 
                onClick={() => setShowHistoryModal(false)}
                className="px-8 py-2.5 bg-white border-2 border-slate-200 hover:border-[#FF758F] text-slate-600 hover:text-[#FF758F] font-black text-xs rounded-xl transition-all active:scale-95 shadow-sm"
              >
                Fermer l'historique
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

