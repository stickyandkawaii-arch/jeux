import React, { useState, useRef } from 'react';
import { Sparkles, Play, KeyRound, Heart, ExternalLink, Sword, UserCheck, ChevronDown, ChevronUp, Gift, BookOpen, Layers, Grid, Brain, Compass, Lock, UserPlus, LogIn, LayoutGrid, Puzzle, HelpCircle, Mail, Calendar } from 'lucide-react';
import { GameItem, PlayerScore } from '../types';
import { LoginScreen } from './SubscriberViews';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';
import { GameThumbnailVignette, GameCard } from './GameCard';
import { getGameCategory } from '../utils/categoriesAndUrls';

interface VisitorPortalViewProps {
  games?: GameItem[];
  onLogin: (email: string, isNewAccount?: boolean, firstName?: string) => void;
  onPlayGame?: (game: GameItem) => void;
  onPlayCode?: (code: string) => void;
  onOpenPostOffice?: () => void;
  onOpenAdvent?: () => void;
  onManualCloudSync?: () => Promise<void>;
  onManualCloudRestore?: () => Promise<void>;
  isSyncingCloud?: boolean;
  isRestoringCloud?: boolean;
  lastSyncTime?: number | null;
  gamesCount?: number;
  scores?: PlayerScore[];
}

export const VisitorPortalView: React.FC<VisitorPortalViewProps> = ({ 
  games = [],
  onLogin, 
  onPlayGame,
  onPlayCode,
  onOpenPostOffice,
  onOpenAdvent,
  onManualCloudSync,
  onManualCloudRestore,
  isSyncingCloud = false,
  isRestoringCloud = false,
  lastSyncTime = null,
  gamesCount = 0,
  scores = []
}) => {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [gameCodeInput, setGameCodeInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes');

  const codeSectionRef = useRef<HTMLDivElement>(null);

  // Helpers to test public and featured flags safely
  const isPublicGame = (g: GameItem) => 
    g.accessType === 'public' || 
    String(g.accessType || '').toLowerCase() === 'public' ||
    Boolean((g as any).isPublic);

  const isFeaturedGame = (g: GameItem) => 
    Boolean(g.featuredInHome && (g.featuredInHome as any) !== 'false');

  // Only published games are visible to visitors, sorted newest first (chronological order)
  const publishedGames = React.useMemo(() => {
    return (games || [])
      .filter(g => g && !g.isDraft)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [games]);

  // Filter public games safely
  const publicGames = publishedGames.filter(isPublicGame);
  
  // Spotlight game is the top featured public game or the latest public game
  const spotlightGame = React.useMemo(() => {
    const featured = publicGames.find(isFeaturedGame);
    return featured || publicGames[0] || null;
  }, [publicGames]);

  // Display all published games in the selection grid (newest first)
  const homeDisplayGames = React.useMemo(() => {
    return publishedGames;
  }, [publishedGames]);

  const handleOpenAuth = (mode: 'login' | 'signup') => {
    setAuthMode(mode);
    setShowAuthModal(true);
  };

  const handleLaunchCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = gameCodeInput.trim();
    if (!clean) return;
    if (onPlayCode) {
      onPlayCode(clean);
    } else {
      window.location.hash = `#g=${encodeURIComponent(clean)}`;
      window.location.reload();
    }
  };

  const handleLaunchGame = (game: GameItem) => {
    if (isPublicGame(game)) {
      if (onPlayGame) {
        onPlayGame(game);
      } else {
        window.location.hash = `#g=${game.shortCode || game.id.replace('game-', '')}`;
        window.location.reload();
      }
    } else {
      // Game is reserved for members: redirect to Patreon
      window.open("https://www.patreon.com/cw/Stickyandkawaii62", "_blank");
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EEFE] text-slate-800 font-sans flex flex-col items-center justify-between select-none">
      {/* 1. EN-TÊTE BOUTIQUE */}
      <OfficialShopHeader />

      {/* SOUS-MENU ÉDITORIAL UNIFIÉ (JEUX / POSTE / CALENDRIER / MON COMPTE) */}
      <div className="w-full bg-white border-b border-[#E5DDD0] font-postal-sans">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#1E1B18] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            Salon des Jeux
          </span>

          <div className="shrink-0 order-2 lg:order-3">
            <button
              type="button"
              onClick={() => handleOpenAuth('login')}
              className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Mon Compte
            </button>
          </div>

          <nav className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-center gap-x-4 gap-y-2 sm:gap-x-6 pt-2.5 lg:pt-0 border-t border-[#E5DDD0]/70 lg:border-t-0 lg:overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]"
            >
              Catalogue & Jeux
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

            {onOpenAdvent && (
              <button
                type="button"
                onClick={onOpenAdvent}
                className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 text-[#1B4332] hover:text-[#B91C1C] flex items-center gap-1.5 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Calendrier de l’Avent</span>
              </button>
            )}
          </nav>
        </div>
      </div>

      {/* 2. CONTENU PRINCIPAL */}
      <main className="max-w-6xl w-full px-4 my-6 sm:my-10 space-y-8">

        {/* APERÇU DU JEU COUP DE CŒUR DU MOMENT */}
        {spotlightGame && (
          <div className="bg-white border-2 border-emerald-200 rounded-3xl p-6 sm:p-8 shadow-sm text-center relative overflow-hidden space-y-4 max-w-2xl mx-auto w-full">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-black">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Coup de cœur du moment</span>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center text-center space-y-3">
              <div 
                className="cursor-pointer max-w-xs w-full mx-auto" 
                onClick={() => handleLaunchGame(spotlightGame)}
              >
                <GameThumbnailVignette game={spotlightGame} />
              </div>
              <div className="space-y-2 max-w-lg mx-auto">
                <h3 className="text-base sm:text-lg font-black text-slate-800">
                  {spotlightGame.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 font-medium line-clamp-3 leading-relaxed">
                  {spotlightGame.description}
                </p>
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => handleLaunchGame(spotlightGame)}
                    className="inline-flex items-center justify-center gap-2 py-3 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl text-xs sm:text-sm shadow-xs transition-all cursor-pointer active:scale-95"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>Jouer gratuitement à ce jeu</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 2 : 4 JEUX ALÉATOIRES */}
        <div id="apercu-jeux" className="space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
              Découvre ma sélection
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-lg mx-auto">
              Joue directement aux jeux publics ou découvre les aventures réservées aux membres du Club des Mousquetaires.
            </p>
          </div>

          {/* GRILLE DES CARTES DE JEUX */}
          {homeDisplayGames.length === 0 ? (
            <div className="bg-white border border-[#FFE3E8] rounded-3xl p-8 text-center">
              <p className="text-sm font-bold text-slate-600">
                Aucun jeu disponible pour le moment.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {homeDisplayGames.map((game) => {
                const isPublic = isPublicGame(game);
                return (
                  <GameCard
                    key={game.id}
                    game={game}
                    isLocked={!isPublic}
                    onPlay={() => handleLaunchGame(game)}
                    patreonUrl="https://www.patreon.com/cw/Stickyandkawaii62"
                    scores={scores}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* SECTION 3 : COMPTE GRATUIT EN VEDETTE & ESPACE CLUB */}
        <div className="bg-white border border-[#FECDD3]/80 rounded-3xl p-6 sm:p-9 shadow-sm space-y-7">
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <span className="inline-block px-3.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-black uppercase tracking-wider">
              🎮 Salle de Jeux Ouverte à Tous
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-800">
              Joue gratuitement ou rejoins le Club
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed">
              Crée ton compte joueur 100% gratuit en quelques secondes pour sauvegarder tes parties, ou rejoins les abonnés du Club pour recevoir la gazette papier.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* CARTE 1 EN VEDETTE : COMPTE GRATUIT */}
            <div className="bg-gradient-to-b from-[#FFF5F7] to-white border-2 border-[#FF758F]/50 rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-5 shadow-xs relative overflow-hidden">
              <div className="absolute top-3 right-3">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FF758F] text-white rounded-full text-[10px] font-black uppercase tracking-wider shadow-2xs">
                  <Sparkles className="w-3 h-3 fill-white" />
                  100% Gratuit
                </span>
              </div>

              <div className="space-y-3 pt-2">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#FECDD3] flex items-center justify-center text-[#E11D48] shadow-2xs">
                  <UserPlus className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800">
                    Crée ton Compte Joueur
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 font-medium pt-1">
                    Accède directement aux jeux publics gratuits sans payer :
                  </p>
                </div>

                {/* Avantages bien visibles */}
                <ul className="space-y-2 pt-1 text-xs text-slate-700 font-bold">
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-[10px] font-black">✓</span>
                    <span>Enregistre tes scores et grimpe dans les classements</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-[10px] font-black">✓</span>
                    <span>Mets tes jeux préférés en favoris d'un clic</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-[10px] font-black">✓</span>
                    <span>Aucun paiement requis, inscription en 30 secondes</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#FFE4E6]">
                <button
                  type="button"
                  onClick={() => handleOpenAuth('signup')}
                  className="w-full py-3.5 px-5 bg-gradient-to-r from-[#FF758F] to-[#FF5277] hover:from-[#FF5277] hover:to-[#E11D48] text-white rounded-xl text-sm font-black shadow-sm hover:shadow-md transition-all cursor-pointer active:scale-98 flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Créer mon compte gratuit</span>
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => handleOpenAuth('login')}
                    className="text-xs font-bold text-slate-500 hover:text-[#E11D48] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#E11D48]" />
                    <span>Déjà un compte ? <strong>Me connecter</strong></span>
                  </button>
                </div>
              </div>
            </div>

            {/* CARTE 2 : LE CLUB & CODE GAZETTE PAPIER */}
            <div ref={codeSectionRef} id="espace-codes-comptes" className="bg-[#FAF7FD] border border-[#E9D5FF] rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-[#E9D5FF] flex items-center justify-center text-purple-600 shadow-2xs">
                    <Heart className="w-6 h-6 fill-purple-100 text-purple-600" />
                  </div>
                  <span className="px-2.5 py-1 bg-purple-100 text-purple-800 rounded-full text-[10px] font-black uppercase tracking-wider">
                    💌 Courrier & Secrets
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-black text-slate-800">
                    Le Club des Mousquetaires
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 font-medium pt-1 leading-relaxed">
                    Reçois chaque mois la gazette illustrée imprimée dans ta boîte aux lettres avec des créations inédites et l'accès à tous les jeux secrets.
                  </p>
                </div>

                <a
                  href="https://www.patreon.com/cw/Stickyandkawaii62"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white font-black rounded-xl text-xs shadow-xs transition-all active:scale-98"
                >
                  <Heart className="w-3.5 h-3.5 fill-pink-300 text-pink-300" />
                  <span>Découvrir l'Abonnement Gazette</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {onOpenAdvent && (
                  <button
                    type="button"
                    onClick={onOpenAdvent}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#F2F7F4] hover:bg-[#E4EFE8] text-[#1B4332] border border-[#B6D0C0] font-black rounded-xl text-xs shadow-2xs transition-all cursor-pointer active:scale-98"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#B91C1C]" />
                    <span>Ouvrir le Calendrier de l’Avent</span>
                  </button>
                )}

                {onOpenPostOffice && (
                  <button
                    type="button"
                    onClick={onOpenPostOffice}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#FAF4EA] hover:bg-[#F3E7D4] text-[#8F2432] border border-[#DFC9AE] font-black rounded-xl text-xs shadow-2xs transition-all cursor-pointer active:scale-98"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#C83E4D]" />
                    <span>Accéder au Bureau de Poste Virtuel (Mail Club)</span>
                  </button>
                )}
              </div>

              {/* DÉBLOQUER PAR CODE */}
              <div className="pt-3 border-t border-purple-200/70 space-y-2">
                <label className="block text-xs font-black text-slate-700 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-purple-600" />
                  <span>Tu as reçu un code dans ta gazette papier ?</span>
                </label>

                <form onSubmit={handleLaunchCode} className="flex gap-2">
                  <input
                    type="text"
                    value={gameCodeInput}
                    onChange={(e) => setGameCodeInput(e.target.value)}
                    placeholder="Code secret (ex: 178868)"
                    className="flex-1 bg-white border border-purple-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="submit"
                    disabled={!gameCodeInput.trim()}
                    className="py-2 px-4 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap active:scale-98"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Ouvrir</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>

      </main>

      {/* 3. PIED DE PAGE */}
      <Footer
        onAdminClick={() => {
          handleOpenAuth('login');
        }}
      />

      {/* BOUTON REVENIR EN HAUT */}
      <ScrollToTopButton />

      {/* MODAL DE CONNEXION / INSCRIPTION */}
      {showAuthModal && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in cursor-pointer"
          onClick={() => setShowAuthModal(false)}
        >
          <div 
            className="w-full max-w-md cursor-default"
            onClick={e => e.stopPropagation()}
          >
            <LoginScreen
              initialMode={authMode}
              onLogin={(email, isNewAccount, firstName) => {
                setShowAuthModal(false);
                onLogin(email, isNewAccount, firstName);
              }}
              onClose={() => setShowAuthModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

