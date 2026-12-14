import React, { useState, useMemo } from 'react';
import { GameItem, PlayerScore } from '../types';
import {
  Play,
  Trophy,
  LogOut,
  Gamepad2,
  History,
  User,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Heart,
  LayoutGrid,
  X,
  Mail,
  KeyRound,
  Search,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { GameCard } from './GameCard';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';
import { navigateToPath } from '../utils/appRouter';
import {
  CHRISTMAS_PAGE_BG,
  ChaletAwningStrip,
  FestivePineGarland,
  HollySprigCorner,
} from './common/ChristmasThemeDecor';
import { getGameCategory, isAdminEmail } from '../utils/categoriesAndUrls';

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
  onOpenHome?: () => void;
  onOpenMailClub?: () => void;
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
  onOpenHome,
  onOpenMailClub,
  onOpenPostOffice,
  onOpenAdvent,
  isSubscriber = false,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'favorites' | 'history'>('all');
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'club'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Code unlock state
  const [codeInputValue, setCodeInputValue] = useState('');
  const [unlockStatus, setUnlockStatus] = useState<{
    type: 'success' | 'error';
    message: string;
    game?: GameItem;
  } | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const [showCodePopup, setShowCodePopup] = useState(false);
  const [pendingLockedGame, setPendingLockedGame] = useState<GameItem | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const memberScores = useMemo(
    () =>
      scores.filter(
        (s) => s.playerName === currentUserEmail || s.playerName === currentUserEmail.split('@')[0]
      ),
    [scores, currentUserEmail]
  );

  const bestScoresMap = useMemo(() => {
    const map = new Map<string, PlayerScore>();
    memberScores.forEach((s) => {
      const existing = map.get(s.gameId);
      if (!existing || (s.maxScore > 0 && s.score / s.maxScore > existing.score / existing.maxScore)) {
        map.set(s.gameId, s);
      }
    });
    return map;
  }, [memberScores]);

  // Account Modal state
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editFirstName, setEditFirstName] = useState(subscriber?.firstName || '');
  const [editEmail, setEditEmail] = useState(currentUserEmail);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(subscriber?.deleteRequested || false);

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
        setUpdateError(res.error || 'Une erreur est survenue lors de la mise à jour.');
      }
    } catch (err: any) {
      setUpdateError(err.message || 'Erreur de connexion.');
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
      setUpdateError(err.message || 'Erreur de connexion.');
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
            message: `« ${res.game.title} » est débloqué et ajouté à ton compte.`,
            game: res.game,
          });
          setCodeInputValue('');
        } else {
          setUnlockStatus({
            type: 'error',
            message: res.error || 'Code non reconnu. Vérifie le code indiqué sur ton courrier Mail Club Sticky.',
          });
        }
      } catch (err: any) {
        setUnlockStatus({
          type: 'error',
          message: err.message || 'Erreur lors du déblocage.',
        });
      } finally {
        setIsUnlocking(false);
      }
    } else {
      setIsUnlocking(false);
    }
  };

  const handleLockedCardAction = (game: GameItem) => {
    setUnlockStatus(null);
    const desktopInput = document.getElementById('member-code-input');
    if (desktopInput && desktopInput.offsetParent !== null) {
      desktopInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      desktopInput.focus();
      desktopInput.classList.add('ring-2', 'ring-[#21463A]');
      setTimeout(() => desktopInput.classList.remove('ring-2', 'ring-[#21463A]'), 2000);
    } else {
      setPendingLockedGame(game);
      setShowCodePopup(true);
    }
  };

  const catalogBase = useMemo(
    () => (allGames.length > 0 ? allGames : unlockedGames).filter((g) => g && !g.isDraft),
    [allGames, unlockedGames]
  );

  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    catalogBase.forEach((g) => cats.add(getGameCategory(g)));
    return ['Toutes', ...Array.from(cats)];
  }, [catalogBase]);

  const gamesListToDisplay = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogBase
      .filter((game) => {
        if (activeTab === 'favorites' && !favorites.includes(game.id)) return false;
        if (activeTab === 'history' && !bestScoresMap.has(game.id)) return false;

        if (!isSubscriber) {
          const isPublic = isPublicGame(game);
          const isUnlocked = unlockedGames.some((ug) => ug.id === game.id);
          const hasFullAccess = isPublic || isUnlocked;
          if (accessFilter === 'free' && !hasFullAccess) return false;
          if (accessFilter === 'club' && hasFullAccess) return false;
        }

        if (selectedCategory !== 'Toutes' && getGameCategory(game) !== selectedCategory) {
          return false;
        }

        if (q) {
          const matchesTitle = game.title.toLowerCase().includes(q);
          const matchesDesc = (game.description || '').toLowerCase().includes(q);
          const matchesCode = (game.shortCode || '').toLowerCase().includes(q);
          if (!matchesTitle && !matchesDesc && !matchesCode) return false;
        }

        return true;
      })
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [catalogBase, activeTab, favorites, bestScoresMap, isSubscriber, accessFilter, unlockedGames, selectedCategory, searchQuery]);

  const formatDuration = (sec?: number) => {
    if (!sec || sec <= 0) return '0s';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (m === 0) return `${s}s`;
    if (s === 0) return `${m} min`;
    return `${m}m ${s < 10 ? '0' : ''}${s}s`;
  };

  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} text-[#1E1B18] font-postal-sans flex flex-col select-none`}>
      {/* HEADER BOUTIQUE OFFICIELLE */}
      <OfficialShopHeader
        currentUserEmail={subscriber?.email || currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenHome={onOpenHome}
        onOpenMailClub={onOpenMailClub}
        onOpenPostOffice={onOpenPostOffice}
        onOpenAdvent={onOpenAdvent}
      />

      {/* SOUS-MENU ÉDITORIAL UNIFIÉ */}
      <div className="bg-white/95 border-b border-[#D4E0DC] font-postal-sans z-10 sticky top-0 sm:static">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          <div className="flex items-center gap-2.5 min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate">
              Salon des Jeux
            </span>
            <span
              className={`hidden sm:inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-md border whitespace-nowrap ${
                isSubscriber
                  ? 'bg-[#EEF6F3] text-[#21463A] border-[#CBE0D8]'
                  : 'bg-[#F3F8F6] text-[#5C534A] border-[#D4E0DC]'
              }`}
            >
              {isSubscriber ? 'Membre Mail Club Sticky' : 'Compte gratuit'}
            </span>
          </div>

          <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2">
            {isAdminEmail(currentUserEmail) && (
              <button
                type="button"
                onClick={() => {
                  if (typeof (window as any).__onOpenShopBV === 'function') {
                    (window as any).__onOpenShopBV();
                  } else if (typeof (window as any).__onOpenShop === 'function') {
                    (window as any).__onOpenShop('bv');
                  } else {
                    navigateToPath('/bv');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#532989] hover:bg-[#411E6E] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-2xs"
                title="Bureau Admin (BV)"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#F3D27A] shrink-0" />
                <span>Bureau Admin (BV)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAccountModal(true)}
              className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Mon Compte"
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>Mon Compte</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="p-2 sm:px-3 sm:py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#5C534A] hover:text-[#1E1B18] text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Déconnexion"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>

          <nav className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-center gap-x-4 gap-y-2 sm:gap-x-6 pt-2.5 lg:pt-0 border-t border-[#E5DDD0]/70 lg:border-t-0 lg:overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]"
            >
              Mes Jeux
            </button>

            {onOpenPostOffice && (
              <button
                type="button"
                onClick={onOpenPostOffice}
                className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#1E1B18] flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>Bureau de Poste</span>
              </button>
            )}
          </nav>
        </div>
      </div>

      <FestivePineGarland />

      {/* MAIN CONTAINER */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-10 py-6 sm:py-10 space-y-8">
        {/* EN-TÊTE ESPACE MEMBRE + STATUT MAIL CLUB STICKY — CHALET DE NOËL */}
        <section className="relative bg-gradient-to-b from-[#FAF6EE] via-[#FDFBF6] to-white border-2 border-[#C99A3B]/50 rounded-[28px] shadow-[0_14px_34px_rgba(33,70,58,0.10)] overflow-hidden">
          <ChaletAwningStrip />
          <HollySprigCorner className="top-12 sm:top-14 right-4 opacity-85" />
          <div className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 flex-1 min-w-0 pr-12">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#21463A] text-[#FAF6EE] border border-[#C99A3B]/50 text-xs font-bold shadow-2xs">
                <span>🎄</span>
                <span>
                  {isSubscriber
                    ? 'Membre Mail Club Sticky · Accès intégral actif'
                    : 'Chalet de Noël · Jeux publics & codes courrier'}
                </span>
              </span>
              <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1D3B31]">
                Bonjour{subscriber?.firstName ? `, ${subscriber.firstName}` : ''} !
              </h1>
              <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                {isSubscriber
                  ? 'Tous les jeux secrets du Mail Club Sticky sont débloqués sur ton compte. Retrouve tes favoris et tes meilleurs scores ci-dessous.'
                  : 'Joue librement aux jeux publics, ou débloque les créations exclusives avec les codes de tes courriers ou en rejoignant le Mail Club Sticky.'}
              </p>

            {!isSubscriber && (
              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                {onOpenMailClub && (
                  <button
                    type="button"
                    onClick={onOpenMailClub}
                    className="px-4 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Découvrir le Mail Club Sticky
                  </button>
                )}
                <a
                  href="https://www.patreon.com/c/Stickyandkawaii62"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5"
                >
                  <span>Rejoindre sur Patreon</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#5C534A]" />
                </a>
              </div>
            )}
          </div>

          {/* COMPTEURS COMPACTS (TABULAR NUMS) */}
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl px-4 py-3 text-center">
              <div className="text-lg sm:text-xl font-semibold text-[#1E1B18] tabular-nums">
                {unlockedGames.length}
              </div>
              <div className="text-[11px] text-[#5C534A] font-medium">Accessibles</div>
            </div>
            <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl px-4 py-3 text-center">
              <div className="text-lg sm:text-xl font-semibold text-[#1E1B18] tabular-nums">
                {memberScores.length}
              </div>
              <div className="text-[11px] text-[#5C534A] font-medium">Parties</div>
            </div>
            <div className="bg-white border border-[#C99A3B]/45 rounded-xl px-4 py-3 text-center">
              <div className="text-lg sm:text-xl font-semibold text-[#1D3B31] tabular-nums">
                {favorites.length}
              </div>
              <div className="text-[11px] text-[#5C534A] font-medium">Favoris</div>
            </div>
          </div>
          </div>
        </section>

        {/* SECTION JOURNAL DES SCORES & DÉBLOCAGE PAR CODE */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* DERNIÈRES PARTIES */}
          {memberScores.length > 0 && (
            <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden shadow-2xs flex flex-col">
              <div className="bg-[#FAF7F2] px-5 py-3.5 border-b border-[#E5DDD0] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#C83E4D]" />
                  <h2 className="font-editorial text-sm sm:text-base font-semibold text-[#1E1B18]">
                    Dernières parties
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(true)}
                  className="text-xs font-semibold text-[#1E1B18] bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <History className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>Tout l’historique</span>
                </button>
              </div>

              <div className="divide-y divide-[#E5DDD0]/60 flex-1">
                {[...memberScores]
                  .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))
                  .slice(0, 3)
                  .map((score, idx) => {
                    const game = catalogBase.find((g) => g.id === score.gameId);
                    const date = new Date(score.completedAt).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'short',
                    });

                    const isTimeBased =
                      game?.gameType === 'wordsearch' ||
                      game?.gameType === 'coded_phrase' ||
                      game?.gameType === 'phrase';
                    const isMoveBased =
                      game?.gameType === 'slidingpuzzle' || game?.gameType === 'secret_code';
                    const seconds = score.timeSpentSeconds ?? (score as any).timeSpent ?? 0;

                    const scoreValue = isTimeBased
                      ? seconds > 0
                        ? formatDuration(seconds)
                        : 'Terminé'
                      : isMoveBased
                      ? `${score.moves || score.score} ${game?.gameType === 'secret_code' ? 'essais' : 'coups'}`
                      : `${score.score}/${score.maxScore}`;

                    return (
                      <div
                        key={score.id || idx}
                        className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#FAF7F2]/70 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => game && onPlayGame(game)}
                            className="text-sm font-semibold text-[#1E1B18] hover:text-[#C83E4D] truncate block max-w-full text-left cursor-pointer"
                          >
                            {game?.title || 'Jeu archivé'}
                          </button>
                          <div className="text-[11px] text-[#5C534A] mt-0.5">{date}</div>
                        </div>

                        <div className="text-xs font-semibold text-[#21463A] tabular-nums shrink-0 bg-[#EEF6F3] border border-[#CBE0D8] px-2.5 py-1 rounded-lg">
                          {scoreValue}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* DÉBLOCAGE PAR CODE COURRIER */}
          <div
            className={`${
              memberScores.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12'
            } bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between gap-4`}
          >
            <form
              onSubmit={handleUnlockSubmit}
              className={
                memberScores.length > 0
                  ? 'space-y-3'
                  : 'flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5'
              }
            >
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#21463A]" />
                  <h2 className="font-editorial text-sm sm:text-base font-semibold text-[#1E1B18]">
                    Débloquer un jeu par code courrier
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                  Saisis le code inscrit sur ton courrier Mail Club Sticky pour ouvrir le jeu associé sur ton compte.
                </p>
              </div>

              <div
                className={`flex flex-col sm:flex-row gap-2.5 ${
                  memberScores.length > 0 ? '' : 'w-full lg:w-[440px] shrink-0'
                }`}
              >
                <input
                  id="member-code-input"
                  type="text"
                  value={codeInputValue}
                  onChange={(e) => setCodeInputValue(e.target.value)}
                  placeholder="Ex: 178868"
                  className="flex-1 px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] focus:outline-none focus:border-[#21463A] font-postal-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={isUnlocking || !codeInputValue.trim()}
                  className="px-4 py-2.5 bg-[#21463A] hover:bg-[#B82E3D] disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
                >
                  {isUnlocking ? 'Vérification...' : 'Débloquer'}
                </button>
              </div>
            </form>

            {unlockStatus && (
              <div
                className={`p-3 rounded-xl text-xs font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-2 border ${
                  unlockStatus.type === 'success'
                    ? 'bg-[#F2F7F4] border-[#B6D0C0] text-[#1B4332]'
                    : 'bg-[#FFF5F5] border-[#F5C2C7] text-[#991B1B]'
                }`}
              >
                <div className="flex items-start gap-2">
                  {unlockStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{unlockStatus.message}</span>
                </div>
                {unlockStatus.type === 'success' && unlockStatus.game && (
                  <button
                    type="button"
                    onClick={() => onPlayGame(unlockStatus.game!)}
                    className="px-3 py-1.5 bg-[#1B4332] text-white rounded-lg text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    Jouer
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* GALERIE UNIFIÉE AVEC ONGLETS, RECHERCHE ET FILTRES */}
        <section className="bg-white border border-[#E5DDD0] rounded-2xl shadow-2xs overflow-hidden flex flex-col">
          {/* TOOLBAR */}
          <div className="bg-[#FAF7F2] border-b border-[#E5DDD0] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Onglets principaux */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                    activeTab === 'all'
                      ? 'bg-[#1E1B18] text-white'
                      : 'bg-white text-[#5C534A] hover:text-[#1E1B18] border border-[#E5DDD0]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Tous ({catalogBase.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('favorites')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                    activeTab === 'favorites'
                      ? 'bg-[#1E1B18] text-white'
                      : 'bg-white text-[#5C534A] hover:text-[#1E1B18] border border-[#E5DDD0]'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      activeTab === 'favorites' ? 'fill-current' : 'text-[#C83E4D] fill-[#C83E4D]'
                    }`}
                  />
                  <span>Favoris ({favorites.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                    activeTab === 'history'
                      ? 'bg-[#1E1B18] text-white'
                      : 'bg-white text-[#5C534A] hover:text-[#1E1B18] border border-[#E5DDD0]'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Joués ({bestScoresMap.size})</span>
                </button>

                {!isSubscriber && (
                  <div className="flex flex-wrap items-center gap-1.5 lg:border-l lg:border-[#E5DDD0] lg:pl-3">
                    {[
                      { id: 'all', label: 'Tous accès' },
                      { id: 'free', label: 'Accessibles' },
                      { id: 'club', label: 'Mail Club Sticky' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setAccessFilter(f.id as any)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          accessFilter === f.id
                            ? 'bg-[#C83E4D] text-white'
                            : 'bg-white text-[#5C534A] hover:text-[#1E1B18] border border-[#E5DDD0]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Catégorie + Recherche */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:max-w-xl w-full lg:flex-1 lg:justify-end">
                {availableCategories.length > 2 && (
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    aria-label="Filtrer par catégorie"
                    className="bg-white border border-[#D6CEC2] rounded-xl px-3 py-2 text-xs font-semibold text-[#1E1B18] focus:outline-none focus:border-[#21463A] cursor-pointer"
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === 'Toutes' ? 'Toutes catégories' : cat}
                      </option>
                    ))}
                  </select>
                )}

                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#8A8177] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un jeu..."
                    className="w-full bg-white border border-[#D6CEC2] rounded-xl pl-9 pr-8 py-2 text-xs font-medium text-[#1E1B18] placeholder:text-[#8A8177] focus:outline-none focus:border-[#21463A]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Effacer"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8177] hover:text-[#1E1B18] p-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* GRILLE DE JEUX */}
          <div className="p-5 sm:p-7">
            {gamesListToDisplay.length === 0 ? (
              <div className="py-12 text-center max-w-md mx-auto space-y-3">
                <Gamepad2 className="w-10 h-10 text-[#C9BCAF] mx-auto" />
                <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                  {activeTab === 'favorites'
                    ? 'Aucun jeu favori'
                    : activeTab === 'history'
                    ? 'Aucune partie enregistrée'
                    : 'Aucun jeu trouvé'}
                </h3>
                <p className="text-xs text-[#5C534A] leading-relaxed">
                  {activeTab === 'favorites'
                    ? 'Clique sur le cœur d’un jeu pour le retrouver ici.'
                    : activeTab === 'history'
                    ? 'Lance une partie pour enregistrer ton premier score.'
                    : 'Ajuste tes filtres ou ta recherche pour voir plus de jeux.'}
                </p>
                {(searchQuery || selectedCategory !== 'Toutes' || accessFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('Toutes');
                      setAccessFilter('all');
                    }}
                    className="px-4 py-2 bg-[#1E1B18] text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Réinitialiser les filtres
                  </button>
                )}
              </div>
            ) : gamesListToDisplay.length === 1 ? (
              <GameCard
                key={gamesListToDisplay[0].id}
                game={gamesListToDisplay[0]}
                layout="horizontal"
                isLocked={!isSubscriber && !isPublicGame(gamesListToDisplay[0]) && !unlockedGames.some((ug) => ug.id === gamesListToDisplay[0].id)}
                isUnlockedByCode={!isPublicGame(gamesListToDisplay[0]) && unlockedGames.some((ug) => ug.id === gamesListToDisplay[0].id) && !isSubscriber}
                isFavorite={favorites.includes(gamesListToDisplay[0].id)}
                onToggleFavorite={onToggleFavorite}
                onPlay={(g) => {
                  const locked = !isSubscriber && !isPublicGame(g) && !unlockedGames.some((ug) => ug.id === g.id);
                  if (!locked) {
                    onPlayGame(g);
                  } else {
                    handleLockedCardAction(g);
                  }
                }}
                onLockedClick={() => handleLockedCardAction(gamesListToDisplay[0])}
                onOpenMailClub={onOpenMailClub}
                patreonUrl="https://www.patreon.com/c/Stickyandkawaii62"
                isMemberSpace={true}
                scores={scores}
                bestScore={bestScoresMap.get(gamesListToDisplay[0].id)}
              />
            ) : (
              <div
                className={`grid gap-5 ${
                  gamesListToDisplay.length === 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : gamesListToDisplay.length === 3
                    ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                }`}
              >
                {gamesListToDisplay.map((game) => {
                  const isPublic = isPublicGame(game);
                  const isUnlocked = unlockedGames.some((ug) => ug.id === game.id);
                  const isLocked = !isSubscriber && !isPublic && !isUnlocked;
                  const best = bestScoresMap.get(game.id);

                  return (
                    <GameCard
                      key={game.id}
                      game={game}
                      isLocked={isLocked}
                      isUnlockedByCode={!isPublic && isUnlocked && !isSubscriber}
                      isFavorite={favorites.includes(game.id)}
                      onToggleFavorite={onToggleFavorite}
                      onPlay={(g) => {
                        if (!isLocked) {
                          onPlayGame(g);
                        } else {
                          handleLockedCardAction(g);
                        }
                      }}
                      onLockedClick={() => handleLockedCardAction(game)}
                      onOpenMailClub={onOpenMailClub}
                      patreonUrl="https://www.patreon.com/c/Stickyandkawaii62"
                      isMemberSpace={true}
                      scores={scores}
                      bestScore={best}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
      <ScrollToTopButton />

      {/* POPUP DÉBLOCAGE CODE (MOBILE / TABLETTE OU CLIC DIRECT) */}
      {showCodePopup && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#1E1B18]/50 backdrop-blur-xs animate-fade-in cursor-pointer"
          onClick={() => setShowCodePopup(false)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl border border-[#E5DDD0] cursor-default space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowCodePopup(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#5C534A] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1.5 pr-8">
              <p className="text-xs font-semibold text-[#C83E4D]">
                Accès Mail Club Sticky
              </p>
              <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                {pendingLockedGame ? `Débloquer « ${pendingLockedGame.title} »` : 'Débloquer avec un code'}
              </h3>
              <p className="text-xs text-[#5C534A] leading-relaxed">
                Saisis le code reçu dans ton courrier, ou rejoins le Mail Club Sticky pour accéder à tous les jeux.
              </p>
            </div>

            <form onSubmit={handleUnlockSubmit} className="space-y-3">
              <input
                autoFocus
                type="text"
                value={codeInputValue}
                onChange={(e) => setCodeInputValue(e.target.value)}
                placeholder="Ex: 178868"
                className="w-full px-4 py-3 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-center text-base font-bold text-[#1E1B18] focus:outline-none focus:border-[#21463A] font-postal-mono uppercase"
              />
              <button
                type="submit"
                disabled={isUnlocking || !codeInputValue.trim()}
                className="w-full py-3 bg-[#21463A] hover:bg-[#B82E3D] disabled:opacity-50 text-white font-semibold rounded-xl text-xs sm:text-sm cursor-pointer transition-colors"
              >
                {isUnlocking ? 'Vérification...' : 'Valider le code'}
              </button>
            </form>

            {unlockStatus && (
              <div
                className={`p-3 rounded-xl text-xs font-medium border space-y-2 ${
                  unlockStatus.type === 'success'
                    ? 'bg-[#F2F7F4] border-[#B6D0C0] text-[#1B4332]'
                    : 'bg-[#FFF5F5] border-[#F5C2C7] text-[#991B1B]'
                }`}
              >
                <p>{unlockStatus.message}</p>
                {unlockStatus.type === 'success' && unlockStatus.game && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowCodePopup(false);
                      onPlayGame(unlockStatus.game!);
                    }}
                    className="w-full py-2 bg-[#1B4332] text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Lancer le jeu maintenant
                  </button>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-[#E5DDD0] space-y-2">
              {onOpenMailClub ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowCodePopup(false);
                    onOpenMailClub();
                  }}
                  className="w-full py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                >
                  Découvrir le Mail Club Sticky
                </button>
              ) : (
                <a
                  href="https://www.patreon.com/c/Stickyandkawaii62"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
                >
                  <span>Rejoindre le Mail Club Sticky</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ACCOUNT MODAL */}
      {showAccountModal && (
        <div
          className="fixed inset-0 bg-[#1E1B18]/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in cursor-pointer"
          onClick={() => {
            setShowAccountModal(false);
            setShowDeleteConfirm(false);
            setUpdateError('');
            setUpdateSuccess(false);
          }}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full border border-[#E5DDD0] shadow-xl overflow-hidden cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#FAF7F2] px-6 py-4 border-b border-[#E5DDD0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#C83E4D]" />
                <h3 className="font-editorial font-semibold text-base text-[#1E1B18]">Mon Compte</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAccountModal(false);
                  setShowDeleteConfirm(false);
                  setUpdateError('');
                  setUpdateSuccess(false);
                }}
                className="text-[#5C534A] hover:text-[#1E1B18] bg-white border border-[#E5DDD0] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>

            <div className="p-6 space-y-4">
              {updateSuccess && (
                <div className="p-3 bg-[#F2F7F4] border border-[#B6D0C0] text-[#1B4332] text-xs font-medium rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Tes informations ont été enregistrées.</span>
                </div>
              )}

              {updateError && (
                <div className="p-3 bg-[#FFF5F5] border border-[#F5C2C7] text-[#991B1B] text-xs font-medium rounded-xl flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{updateError}</span>
                </div>
              )}

              {!showDeleteConfirm ? (
                <form onSubmit={handleSaveAccount} className="space-y-4">
                  <div className="p-3 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl flex items-center justify-between text-xs">
                    <span className="text-[#5C534A]">Statut</span>
                    <span className="font-semibold text-[#1E1B18]">
                      {isSubscriber ? 'Membre Mail Club Sticky' : 'Compte joueur gratuit'}
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E1B18] mb-1">
                      Prénom
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Entre ton prénom"
                      value={editFirstName}
                      onChange={(e) => setEditFirstName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-medium text-[#1E1B18] focus:outline-none focus:border-[#21463A]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1E1B18] mb-1">
                      Adresse e-mail
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="Entre ton adresse e-mail"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-medium text-[#1E1B18] focus:outline-none focus:border-[#21463A]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="w-full py-2.5 bg-[#1E1B18] hover:bg-[#37322D] disabled:opacity-50 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    {isUpdating ? 'Enregistrement...' : 'Sauvegarder'}
                  </button>

                  <hr className="border-[#E5DDD0]" />

                  <div className="bg-[#FFF5F5] border border-[#F5C2C7] rounded-xl p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#991B1B]">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Suppression de compte</span>
                    </div>
                    <p className="text-[11px] text-[#5C534A] leading-relaxed">
                      Tu peux demander la suppression définitive de ton compte et de tes données associées.
                    </p>

                    {deleteSuccess ? (
                      <div className="p-2.5 bg-white border border-[#E5DDD0] text-[#1E1B18] text-[11px] font-semibold rounded-lg text-center">
                        Demande de suppression transmise à l’administrateur.
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="w-full py-2 bg-white hover:bg-[#FFE5E8] border border-[#F5C2C7] text-[#991B1B] font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                      >
                        Demander la suppression de mon compte
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="space-y-4 py-2 text-center">
                  <div className="w-11 h-11 bg-[#FFF5F5] border border-[#F5C2C7] rounded-xl flex items-center justify-center text-[#991B1B] mx-auto">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-editorial font-semibold text-[#1E1B18] text-base">
                      Confirmer la demande ?
                    </h4>
                    <p className="text-xs text-[#5C534A] leading-relaxed max-w-xs mx-auto">
                      L’administrateur recevra ta demande pour supprimer ton compte et tes données.
                    </p>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(false)}
                      className="flex-1 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] font-semibold text-xs rounded-xl cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDeleteRequest}
                      disabled={isUpdating}
                      className="flex-1 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white font-semibold text-xs rounded-xl cursor-pointer"
                    >
                      {isUpdating ? 'Envoi...' : 'Confirmer'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL HISTORIQUE DES EXPLOITS */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1E1B18]/50 backdrop-blur-xs cursor-pointer"
          onClick={() => setShowHistoryModal(false)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-2xl border border-[#E5DDD0] shadow-xl overflow-hidden flex flex-col max-h-[85vh] cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#FAF7F2] px-6 py-4 border-b border-[#E5DDD0] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <History className="w-4 h-4 text-[#C83E4D]" />
                <div>
                  <h3 className="font-editorial text-base font-semibold text-[#1E1B18]">
                    Historique des parties
                  </h3>
                  <p className="text-[11px] text-[#5C534A]">Tes scores enregistrés</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-2 hover:bg-[#EFEAE1] rounded-lg transition-colors text-[#5C534A] hover:text-[#1E1B18] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#E5DDD0]/60">
              {[...memberScores]
                .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0))
                .map((score, idx) => {
                  const game = catalogBase.find((g) => g.id === score.gameId);
                  const date = new Date(score.completedAt).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  });

                  const isTimeBased =
                    game?.gameType === 'wordsearch' ||
                    game?.gameType === 'coded_phrase' ||
                    game?.gameType === 'phrase';
                  const isMoveBased =
                    game?.gameType === 'slidingpuzzle' || game?.gameType === 'secret_code';
                  const seconds = score.timeSpentSeconds ?? (score as any).timeSpent ?? 0;

                  const scoreValue = isTimeBased
                    ? seconds > 0
                      ? formatDuration(seconds)
                      : 'Terminé'
                    : isMoveBased
                    ? `${score.moves || score.score} ${game?.gameType === 'secret_code' ? 'essais' : 'coups'}`
                    : `${score.score}/${score.maxScore}`;

                  return (
                    <div
                      key={score.id || idx}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 hover:bg-[#FAF7F2]/60 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#1E1B18] truncate">
                          {game?.title || 'Jeu archivé'}
                        </div>
                        <div className="text-xs text-[#5C534A] mt-0.5">
                          {date} · {game ? getGameCategory(game) : 'Jeu'}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="px-3 py-1 bg-[#FAF7F2] border border-[#E5DDD0] rounded-lg text-xs font-semibold text-[#21463A] tabular-nums">
                          {scoreValue}
                        </span>

                        {game && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowHistoryModal(false);
                              onPlayGame(game);
                            }}
                            className="px-3.5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Rejouer</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

              {memberScores.length === 0 && (
                <div className="py-12 text-center space-y-2">
                  <Trophy className="w-10 h-10 text-[#C9BCAF] mx-auto" />
                  <p className="text-[#5C534A] text-sm">Aucune partie enregistrée pour le moment.</p>
                </div>
              )}
            </div>

            <div className="p-4 bg-[#FAF7F2] border-t border-[#E5DDD0] flex justify-center">
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-6 py-2 bg-white border border-[#D6CEC2] hover:bg-[#EFEAE1] text-[#1E1B18] font-semibold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
