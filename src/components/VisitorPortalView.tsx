import React, { useState, useRef } from 'react';
import { Sparkles, Play, KeyRound, Heart, ExternalLink, Sword, UserCheck, ChevronDown, ChevronUp, Gift, BookOpen, Layers, Grid, Brain, Compass, Lock, UserPlus, LogIn, LayoutGrid, Puzzle, HelpCircle } from 'lucide-react';
import { GameItem } from '../types';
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
  onManualCloudSync?: () => Promise<void>;
  onManualCloudRestore?: () => Promise<void>;
  isSyncingCloud?: boolean;
  isRestoringCloud?: boolean;
  lastSyncTime?: number | null;
  gamesCount?: number;
}

export const VisitorPortalView: React.FC<VisitorPortalViewProps> = ({ 
  games = [],
  onLogin, 
  onPlayGame,
  onPlayCode,
  onManualCloudSync,
  onManualCloudRestore,
  isSyncingCloud = false,
  isRestoringCloud = false,
  lastSyncTime = null,
  gamesCount = 0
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

  // Only published games are visible to visitors
  const publishedGames = games.filter(g => !g.isDraft);

  // Filter public games safely
  const publicGames = publishedGames.filter(isPublicGame);
  
  // Sort public games: featured first, then newest first
  const sortedPublicGames = [...publicGames].sort((a, b) => {
    const aFeat = isFeaturedGame(a);
    const bFeat = isFeaturedGame(b);
    if (aFeat && !bFeat) return -1;
    if (!aFeat && bFeat) return 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  // Spotlight game is the top featured public game or the latest public game
  const spotlightGame = sortedPublicGames[0] || null;

  // Generate exactly 3 random games for the home preview (1 public gratuit, 2 abonnés payants)
  // We exclude the spotlightGame from the public list to avoid duplication on the homepage
  const homeRandomGames = React.useMemo(() => {
    if (!games || games.length === 0) return [];
    
    const published = games.filter(g => !g.isDraft);
    const publicList = published.filter(isPublicGame);
    const membersList = published.filter(g => !isPublicGame(g));

    // Fisher-Yates shuffle
    const shuffle = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    // Filter out spotlightGame from publicList if possible to ensure variety
    const remainingPublic = spotlightGame 
      ? publicList.filter(g => g.id !== spotlightGame.id) 
      : publicList;

    const finalPublicSource = remainingPublic.length > 0 ? remainingPublic : publicList;

    const shuffledPublic = shuffle(finalPublicSource);
    const shuffledMembers = shuffle(membersList);

    // Aim for 2 public & 2 member (total of 4 games)
    let pickPublicCount = 2;
    let pickMemberCount = 2;

    if (shuffledPublic.length < pickPublicCount) {
      pickPublicCount = shuffledPublic.length;
      pickMemberCount = Math.min(shuffledMembers.length, 4 - pickPublicCount);
    } else if (shuffledMembers.length < pickMemberCount) {
      pickMemberCount = shuffledMembers.length;
      pickPublicCount = Math.min(shuffledPublic.length, 4 - pickMemberCount);
    }

    const selectedPublic = shuffledPublic.slice(0, pickPublicCount);
    const selectedMembers = shuffledMembers.slice(0, pickMemberCount);

    return [...selectedPublic, ...selectedMembers];
  }, [games, spotlightGame]);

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

          {/* GRILLE DES 4 CARTES DE JEUX */}
          {homeRandomGames.length === 0 ? (
            <div className="bg-white border border-[#FFE3E8] rounded-3xl p-8 text-center">
              <p className="text-sm font-bold text-slate-600">
                Aucun jeu disponible pour le moment.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {homeRandomGames.map((game) => {
                const isPublic = isPublicGame(game);
                return (
                  <GameCard
                    key={game.id}
                    game={game}
                    isLocked={!isPublic}
                    onPlay={() => handleLaunchGame(game)}
                    patreonUrl="https://www.patreon.com/cw/Stickyandkawaii62"
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* SECTION 3 : INSCRIPTIONS & CONNEXIONS ALIGNÉES */}
        <div className="bg-gradient-to-b from-[#FFF0F3] via-white to-[#FFE4E6]/40 border border-[#FECDD3] rounded-3xl p-6 sm:p-9 text-center lg:text-left space-y-8 shadow-sm">
          
          <div className="text-center space-y-2 max-w-2xl mx-auto">
            <h2 className="text-xl sm:text-2xl font-black text-slate-800">
              Envie d'ouvrir toute la Salle de jeux ?
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
              Chaque mois, les membres reçoivent par la poste un univers illustré à découvrir, accompagné de nouveaux jeux et rendez-vous créatifs. Tu accèdes également aux jeux exclusifs.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start pt-4 border-t border-[#FFE4E6]">
            
            {/* COLONNE GAUCHE : INSCRIPTIONS & DÉCOUVERTES */}
            <div className="space-y-5">
              <div className="space-y-1.5 text-center lg:text-left pb-1">
                <h3 className="text-base sm:text-lg font-black text-slate-800 flex items-center justify-center lg:justify-start gap-1.5">
                  <span className="text-pink-500">✨</span>
                  <span>Inscriptions & Découvertes</span>
                </h3>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                  Crée ton compte gratuit ou rejoins le Club des Mousquetaires pour recevoir ta gazette.
                </p>
              </div>

              <div className="space-y-4">
                {/* Option A : Compte gratuit */}
                <div className="bg-white border border-[#FFE3E8] rounded-2xl p-5 text-center flex flex-col space-y-4 shadow-2xs">
                  <div className="space-y-1.5 text-center">
                    <span className="inline-block px-2.5 py-0.5 bg-[#FFF0F3] text-[#E11D48] rounded-full text-[10px] font-black uppercase tracking-wider">
                      🌸 Option 100% Gratuite
                    </span>
                    <h4 className="text-sm sm:text-base font-black text-slate-800">Compte Gratuit</h4>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                      Enregistre tes scores, conserve tes favoris et accède à tout notre catalogue public gratuit.
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => handleOpenAuth('signup')}
                      className="w-full py-2.5 px-4 bg-[#FF758F] hover:bg-[#FF5277] text-white rounded-xl text-xs font-black shadow-2xs transition-all cursor-pointer active:scale-95 inline-flex items-center justify-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Créer mon compte gratuit</span>
                    </button>
                  </div>
                </div>

                {/* Option B : Club Abonné */}
                <div className="bg-[#FFF9FA] border border-[#FECDD3] rounded-2xl p-5 text-center flex flex-col space-y-4 shadow-2xs">
                  <div className="space-y-1.5 text-center">
                    <h4 className="text-sm sm:text-base font-black text-slate-800">Le Club des Mousquetaires</h4>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                      Reçois chaque mois la gazette illustrée chez toi et débloque l'intégralité des jeux secrets.
                    </p>
                  </div>
                  <div>
                    <a
                      href="https://www.patreon.com/cw/Stickyandkawaii62"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-800 hover:bg-slate-900 text-white font-black rounded-xl text-xs shadow-2xs transition-all cursor-pointer active:scale-95 group"
                    >
                      <Heart className="w-3.5 h-3.5 fill-[#FF758F] text-[#FF758F] group-hover:scale-110 transition-transform" />
                      <span>Découvrir l'Abonnement</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* COLONNE DROITE : CONNEXIONS & ACCÈS DIRECTS */}
            <div ref={codeSectionRef} id="espace-codes-comptes" className="space-y-5 lg:border-l lg:border-[#FFE4E6] lg:pl-8">
              <div className="space-y-1.5 text-center lg:text-left pb-1">
                <h3 className="text-base sm:text-lg font-black text-slate-800 flex items-center justify-center lg:justify-start gap-1.5">
                  <span className="text-rose-500">🔑</span>
                  <span>Connexions & Accès Directs</span>
                </h3>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                  Connecte-toi à ton espace personnel ou débloque un jeu secret avec ton code abonné.
                </p>
              </div>

              <div className="space-y-4">
                {/* Option C : Connexion Compte personnel */}
                <div className="bg-white border border-[#FECDD3] rounded-2xl p-5 text-left flex flex-col space-y-4 shadow-2xs">
                  <div className="space-y-1.5">
                    <label className="block text-xs sm:text-sm font-black text-slate-800 flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-[#E11D48]" />
                      <span>Ton compte personnel</span>
                    </label>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                      Connecte-toi pour retrouver tes favoris, tes parties sauvegardées et tes scores enregistrés.
                    </p>
                  </div>
                  <div className="pt-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenAuth('login')}
                      className="w-full py-2.5 px-4 bg-white hover:bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3] rounded-xl text-xs font-black transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <LogIn className="w-4 h-4 text-[#E11D48] shrink-0" />
                      <span>Me connecter à mon espace</span>
                    </button>
                  </div>
                </div>

                {/* Option D : Formulaire de code secret */}
                <form onSubmit={handleLaunchCode} className="bg-white border border-[#FFE4E6] rounded-2xl p-5 text-left flex flex-col space-y-4 shadow-2xs">
                  <div className="space-y-1.5">
                    <label className="block text-xs sm:text-sm font-black text-slate-800 flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4 text-[#FF758F]" />
                      <span>Tu as reçu un code via ton abonnement ?</span>
                    </label>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                      Saisis le code d'accès secret obtenu grâce à ton abonnement (courrier, Patreon, etc.).
                    </p>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={gameCodeInput}
                      onChange={(e) => setGameCodeInput(e.target.value)}
                      placeholder="Entre ton code (ex: 178868)"
                      className="w-full bg-white border border-stone-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#FF758F]"
                    />
                    <button
                      type="submit"
                      disabled={!gameCodeInput.trim()}
                      className="w-full py-2.5 px-4 bg-[#FF758F] hover:bg-[#FF5277] disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Play className="w-3 h-3 fill-current shrink-0" />
                      <span>Débloquer le jeu</span>
                    </button>
                  </div>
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
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <LoginScreen
            initialMode={authMode}
            onLogin={(email, isNewAccount, firstName) => {
              setShowAuthModal(false);
              onLogin(email, isNewAccount, firstName);
            }}
            onClose={() => setShowAuthModal(false)}
          />
        </div>
      )}
    </div>
  );
};

