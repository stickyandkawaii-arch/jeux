import React from 'react';
import { GameItem, PlayerScore } from '../types';
import { Play, Trophy, LogOut, Sparkles, Gamepad2, History, Clock, User, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { GameThumbnailVignette } from './GameCard';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';

interface MemberDashboardViewProps {
  currentUserEmail: string;
  subscriber?: { email: string; firstName?: string; deleteRequested?: boolean };
  unlockedGames: GameItem[];
  scores: PlayerScore[];
  onPlayGame: (game: GameItem) => void;
  onLogout: () => void;
  onUpdateAccount: (newFirstName: string, newEmail: string) => Promise<{ success: boolean; error?: string }>;
  onRequestDeletion: () => Promise<{ success: boolean; error?: string }>;
}

export const MemberDashboardView: React.FC<MemberDashboardViewProps> = ({
  currentUserEmail,
  subscriber,
  unlockedGames,
  scores,
  onPlayGame,
  onLogout,
  onUpdateAccount,
  onRequestDeletion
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

  // Account Modal state
  const [showAccountModal, setShowAccountModal] = React.useState(false);
  const [editFirstName, setEditFirstName] = React.useState(subscriber?.firstName || '');
  const [editEmail, setEditEmail] = React.useState(currentUserEmail);
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [updateError, setUpdateError] = React.useState('');
  const [updateSuccess, setUpdateSuccess] = React.useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false);
  const [deleteSuccess, setDeleteSuccess] = React.useState(subscriber?.deleteRequested || false);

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

  return (
    <div className="min-h-screen bg-[#F5EEFE] text-slate-800 font-sans flex flex-col select-none">
      {/* HEADER BOUTIQUE OFFICIELLE */}
      <OfficialShopHeader />

      {/* BANDEAU STATUT MEMBRE */}
      <div className="bg-white/95 backdrop-blur-md border-b border-[#FFE3E8] px-4 sm:px-8 py-3 shadow-2xs z-10">
        <div className="max-w-2xl mx-auto w-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#FFE4E6] rounded-2xl flex items-center justify-center text-[#E11D48] text-lg font-bold shadow-2xs">
              🐌
            </div>
            <div>
              <span className="text-sm font-black text-slate-800 block leading-tight">
                {subscriber?.firstName ? `Bonjour, ${subscriber.firstName}` : "Mon Espace Membre Gazette"}
              </span>
              <span className="text-[10px] font-bold text-[#E11D48] uppercase tracking-wider">{currentUserEmail}</span>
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
                  <span>Vos informations ont été enregistrées avec succès !</span>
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
                      Votre Prénom
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Entrez votre prénom"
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
                      placeholder="Entrez votre email"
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
                      Si vous ne souhaitez plus utiliser l'Espace Membre, vous pouvez demander la suppression de votre compte et de toutes vos données associées.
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
                      En confirmant, l'administrateur recevra un e-mail d'alerte automatique et pourra supprimer définitivement votre compte depuis l'onglet Statistiques.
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
      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-8 space-y-6">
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
