import React, { useState } from 'react';
import { GameItem, PlayerScore } from '../types';
import { Play, Trophy, LogOut, Sparkles, Gamepad2, History, Clock, User, AlertTriangle, CheckCircle2, ShieldAlert, Heart, Lock, Sword, LayoutGrid } from 'lucide-react';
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
  isSubscriber = false
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'favorites' | 'history'>('all');
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'club'>('all');
  
  // Game code unlock input state
  const [codeInputValue, setCodeInputValue] = useState('');
  const [unlockStatus, setUnlockStatus] = useState<{ type: 'success' | 'error'; message: string; game?: GameItem } | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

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
  const gamesListToDisplay = (allGames.length > 0 ? allGames : unlockedGames).filter(game => {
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

  return (
    <div className="min-h-screen bg-[#F5EEFE] text-slate-800 font-sans flex flex-col select-none">
      {/* HEADER BOUTIQUE OFFICIELLE */}
      <OfficialShopHeader />

      {/* BANDEAU STATUT MEMBRE */}
      <div className="bg-white/95 backdrop-blur-md border-b border-[#FFE3E8] px-4 sm:px-8 py-3 shadow-2xs z-10">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#FFE4E6] rounded-2xl flex items-center justify-center text-[#E11D48] text-lg font-bold shadow-2xs">
              {isSubscriber ? '⚔️' : '🌸'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-slate-800 block leading-tight">
                  {subscriber?.firstName ? `Bonjour, ${subscriber.firstName}` : "Mon Espace Personnel"}
                </span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  isSubscriber 
                    ? 'bg-amber-100 text-amber-900 border border-amber-200' 
                    : 'bg-pink-50 text-[#E11D48] border border-pink-200'
                }`}>
                  {isSubscriber ? '⚔️ Abonné Club' : '🌸 Compte Gratuit'}
                </span>
              </div>
              <span className="text-[10px] font-bold text-slate-500">{currentUserEmail}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAccountModal(true)}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#E11D48] bg-stone-100 hover:bg-[#FFF4F6] px-3 sm:px-3.5 py-1.5 rounded-full transition-colors cursor-pointer border border-stone-200"
            >
              <User className="w-3.5 h-3.5 text-[#FF758F]" />
              <span>Mon Compte</span>
            </button>
            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-rose-600 bg-stone-100 hover:bg-rose-50 px-2 sm:px-3.5 py-1.5 rounded-full transition-colors cursor-pointer border border-stone-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </div>

      {/* ACCOUNT MODAL */}
      {showAccountModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full border border-purple-100 shadow-xl overflow-hidden animate-scale-up">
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

        {/* CODE D'ACCÈS / DÉBLOCAGE PAR CODE COURRIER */}
        <div className="bg-white/90 border border-[#FFE3E8] rounded-3xl p-4 sm:p-5 shadow-2xs max-w-xl mx-auto">
          <form onSubmit={handleUnlockSubmit} className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-slate-800">
              <span className="text-base">📬</span>
              <span>Tu as reçu un code de jeu par courrier ?</span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
              Entre le code de ton jeu ci-dessous. Dès que tu le valides, le jeu sera <strong>définitivement débloqué et non flouté</strong> sur ton compte.
            </p>
            <div className="flex gap-2">
              <input
                id="member-code-input"
                type="text"
                value={codeInputValue}
                onChange={e => setCodeInputValue(e.target.value)}
                placeholder="Ex: 178868 ou #g=178868"
                className="flex-1 px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#FF758F] font-mono uppercase transition-all duration-300"
              />
              <button
                type="submit"
                disabled={isUnlocking || !codeInputValue.trim()}
                className="px-4 py-2 bg-[#FF758F] hover:bg-[#FF4D6D] disabled:opacity-50 text-white text-xs font-black rounded-xl shadow-2xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                {isUnlocking ? "Déblocage..." : "Débloquer"}
              </button>
            </div>

            {unlockStatus && (
              <div className={`p-3 rounded-xl text-xs font-bold flex items-center justify-between gap-2 animate-fade-in ${
                unlockStatus.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-800'
              }`}>
                <div className="flex items-center gap-2">
                  {unlockStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span className="leading-snug">{unlockStatus.message}</span>
                </div>
                {unlockStatus.game && (
                  <button
                    type="button"
                    onClick={() => onPlayGame(unlockStatus.game!)}
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-black shrink-0 cursor-pointer shadow-2xs"
                  >
                    Lancer le jeu
                  </button>
                )}
              </div>
            )}
          </form>
        </div>

        {/* NAVIGATION TABS (Tous les jeux / Favoris / Historique) */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-b border-[#FFE3E8] pb-4">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'all'
                ? 'bg-[#FF758F] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-[#FFF0F3] border border-[#FFE3E8]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Tous les jeux ({allGames.length || unlockedGames.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('favorites')}
            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'favorites'
                ? 'bg-[#FF758F] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-[#FFF0F3] border border-[#FFE3E8]'
            }`}
          >
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            <span>Mes Favoris ({favorites.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'history'
                ? 'bg-[#FF758F] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-[#FFF0F3] border border-[#FFE3E8]'
            }`}
          >
            <History className="w-3.5 h-3.5 text-purple-600" />
            <span>Parties Jouées ({bestScoresMap.size})</span>
          </button>
        </div>

        {/* ACCESS FILTER PILLS (Only displayed for Free Members, placed strictly above category filter) */}
        {!isSubscriber && (
          <div className="flex flex-col items-center justify-center gap-1.5 pt-1">
            <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
              Filtrer par type d'accès :
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {[
                { id: 'all', label: 'Tous les jeux' },
                { id: 'free', label: '🌸 Jeux gratuits uniquement' },
                { id: 'club', label: '🔒 Jeux réservés au Club' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setAccessFilter(f.id as any)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                    accessFilter === f.id
                      ? 'bg-[#FF758F] text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-[#FFF0F3] border border-[#FFE3E8]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}



        {/* GAMES GRID */}
        {gamesListToDisplay.length === 0 ? (
          <div className="bg-white border border-[#FFE3E8] rounded-3xl p-8 sm:p-12 text-center max-w-md mx-auto shadow-2xs space-y-4">
            <Gamepad2 className="w-16 h-16 text-[#FF758F]/40 mx-auto" />
            <h3 className="text-lg font-black text-slate-800">
              {activeTab === 'favorites' ? "Aucun jeu favori" : activeTab === 'history' ? "Aucune partie enregistrée" : "Aucun jeu trouvé"}
            </h3>
            <p className="text-xs text-slate-500 font-medium leading-relaxed">
              {activeTab === 'favorites' 
                ? "Clique sur le cœur d'un jeu pour l'ajouter à tes favoris et le retrouver facilement !"
                : "Lance une partie pour enregistrer ton score et ta progression."
              }
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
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
      </main>

      <Footer />

      {/* BOUTON REVENIR EN HAUT */}
      <ScrollToTopButton />
    </div>
  );
};

