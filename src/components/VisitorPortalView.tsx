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

  // Filter public games safely
  const publicGames = games.filter(isPublicGame);
  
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

  // Generate 6 random games for the home preview (50% public gratuit, 50% abonné payant)
  const homeRandomGames = React.useMemo(() => {
    if (!games || games.length === 0) return [];
    
    const publicList = games.filter(isPublicGame);
    const membersList = games.filter(g => !isPublicGame(g));

    // Fisher-Yates shuffle
    const shuffle = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const shuffledPublic = shuffle(publicList);
    const shuffledMembers = shuffle(membersList);

    // Aim for 3 public & 3 member (or balanced based on available)
    let pickPublicCount = 3;
    let pickMemberCount = 3;

    if (shuffledPublic.length < pickPublicCount) {
      pickPublicCount = shuffledPublic.length;
      pickMemberCount = Math.min(shuffledMembers.length, 6 - pickPublicCount);
    } else if (shuffledMembers.length < pickMemberCount) {
      pickMemberCount = shuffledMembers.length;
      pickPublicCount = Math.min(shuffledPublic.length, 6 - pickMemberCount);
    }

    const selectedPublic = shuffledPublic.slice(0, pickPublicCount);
    const selectedMembers = shuffledMembers.slice(0, pickMemberCount);

    return shuffle([...selectedPublic, ...selectedMembers]);
  }, [games]);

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

  // Filter the 9 random home games by category if selected
  const displayedHomeGames = homeRandomGames.filter(g => {
    if (selectedCategory !== 'Toutes' && getGameCategory(g) !== selectedCategory) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F5EEFE] text-slate-800 font-sans flex flex-col items-center justify-between select-none">
      {/* 1. EN-TÊTE BOUTIQUE */}
      <OfficialShopHeader />

      {/* 2. CONTENU PRINCIPAL */}
      <main className="max-w-4xl w-full px-4 my-6 sm:my-10 space-y-8">
        
        {/* SECTION 1 : HAUT DE PAGE / BANNIÈRE D'ACCUEIL */}
        <div className="bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-10 shadow-sm text-center space-y-6 relative overflow-hidden">
          {/* Décors doux d'arrière-plan */}
          <div className="absolute -top-12 -right-12 w-40 h-40 bg-[#FFE4E6]/50 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-[#FFF0F3]/80 rounded-full blur-2xl pointer-events-none" />

          {/* Bandeau officiel */}
          <div className="space-y-3 relative z-10">
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#FFF0F3] text-[#E11D48] rounded-full text-xs font-black border border-[#FECDD3] shadow-2xs">
              <Sword className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>La Salle de jeux des Mousquetaires</span>
            </div>
            
            <h1 className="text-2xl sm:text-4xl font-black text-slate-800 tracking-tight leading-tight">
              Bienvenue dans la Salle de jeux !
            </h1>
            
            <p className="text-slate-600 text-xs sm:text-base font-medium leading-relaxed max-w-xl mx-auto">
              Des puzzles, quiz et petits jeux illustrés dans l’univers de <strong>The Snail’s Gazette</strong>. Créez votre compte gratuitement pour sauvegarder vos parties et vos jeux favoris !
            </p>
          </div>

          {/* Boutons d'action Hero : Créer mon compte gratuit + Me connecter */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 relative z-10 max-w-lg mx-auto">
            <button
              type="button"
              onClick={() => handleOpenAuth('signup')}
              className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95"
            >
              <UserPlus className="w-4 h-4 text-white" />
              <span>Créer mon compte gratuit</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenAuth('login')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3] font-black rounded-2xl text-xs sm:text-sm transition-all cursor-pointer active:scale-95"
            >
              <LogIn className="w-4 h-4 text-[#E11D48]" />
              <span>Me connecter</span>
            </button>
          </div>
        </div>

        {/* BLOC NOTIFICATION EN DESSOUS DU BLOC BIENVENUE */}
        <div className="text-center bg-white border border-[#FFE4E6] rounded-2xl p-4 max-w-xl mx-auto shadow-2xs">
          <p className="text-xs sm:text-sm text-slate-700 font-bold flex items-center justify-center gap-2">
            <span className="text-base">🎁</span>
            <span>De nouveaux jeux gratuits seront régulièrement ajoutés. Revenez tenter votre chance !</span>
          </p>
        </div>

        {/* APERÇU DU JEU COUP DE CŒUR DU MOMENT */}
        {spotlightGame && (
          <div className="bg-white border-2 border-emerald-200 rounded-3xl p-6 sm:p-8 shadow-sm text-center relative overflow-hidden space-y-4 max-w-2xl mx-auto w-full">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-black">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Coup de cœur du moment</span>
              </div>
              <span className="text-[11px] font-bold text-slate-500 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200">
                {getGameCategory(spotlightGame)}
              </span>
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

        {/* SECTION 2 : 9 JEUX ALÉATOIRES (50% GRATUITS / 50% MEMBRES PAYANTS) */}
        <div id="apercu-jeux" className="space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-white text-[#E11D48] rounded-full text-xs font-black border border-[#FECDD3] shadow-2xs">
              <span>🎮</span>
              <span>Aperçu des jeux</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
              Découvrez notre sélection
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-lg mx-auto">
              Jouez directement aux jeux publics ou découvrez les aventures réservées aux membres du Club des Mousquetaires.
            </p>
          </div>

          {/* FILTRES PAR CATÉGORIE */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {[
              { id: 'Toutes', label: 'Toutes les catégories' },
              { id: 'Mots', label: 'Mots & Lettres' },
              { id: 'Mémoire', label: 'Mémoire' },
              { id: 'Logique', label: 'Logique & Puzzles' },
              { id: 'Quiz', label: 'Quiz' },
            ].map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-[#FF758F] text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-[#FFF0F3] border border-[#FFE3E8]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* GRILLE DES 6 CARTES DE JEUX */}
          {displayedHomeGames.length === 0 ? (
            <div className="bg-white border border-[#FFE3E8] rounded-3xl p-8 text-center space-y-2">
              <p className="text-sm font-bold text-slate-600">
                Aucun jeu de cette sélection ne correspond à cette catégorie.
              </p>
              <button
                onClick={() => setSelectedCategory('Toutes')}
                className="text-xs text-[#E11D48] font-bold underline cursor-pointer"
              >
                Afficher toute la sélection
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedHomeGames.map((game) => {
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

        {/* SECTION 3 : PRÉSENTATION DE L'ABONNEMENT ET COMPTE GRATUIT DANS UN SEUL ET UNIQUE BLOC UNIFIÉ */}
        <div className="bg-gradient-to-b from-[#FFF0F3] via-white to-[#FFE4E6]/40 border border-[#FECDD3] rounded-3xl p-6 sm:p-9 text-center space-y-8 shadow-sm">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-[#E11D48] rounded-full text-xs font-black border border-[#FECDD3] shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>Abonnement & Découverte • Le Club des Mousquetaires</span>
            </div>
            
            <h2 className="text-xl sm:text-2xl font-black text-slate-800">
              Envie d'ouvrir toute la Salle de jeux ?
            </h2>
            
            <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-xl mx-auto">
              Chaque mois, les membres reçoivent par la poste un univers illustré à découvrir, accompagné de nouveaux jeux et rendez-vous créatifs. Ils accèdent également aux jeux exclusifs.
            </p>
          </div>

          {/* Les 2 options d'accès de manière unifiée */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl mx-auto">
            {/* Option A : Compte gratuit */}
            <div className="bg-white border border-[#FFE3E8] rounded-2xl p-5 text-center flex flex-col justify-between space-y-4 shadow-2xs">
              <div className="space-y-1.5 text-center">
                <span className="inline-block px-2.5 py-0.5 bg-[#FFF0F3] text-[#E11D48] rounded-full text-[10px] font-black uppercase tracking-wider">
                  🌸 Option 100% Gratuite
                </span>
                <h3 className="text-sm font-black text-slate-800">Compte Gratuit</h3>
                <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                  Enregistrez vos scores, conservez vos favoris et accédez à tout notre catalogue public gratuit.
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
            <div className="bg-[#FFF9FA] border border-[#FECDD3] rounded-2xl p-5 text-center flex flex-col justify-between space-y-4 shadow-2xs">
              <div className="space-y-1.5 text-center">
                <span className="inline-block px-2.5 py-0.5 bg-[#FFE4E6] text-[#E11D48] rounded-full text-[10px] font-black uppercase tracking-wider">
                  📬 Gazette Papier + Exclusivités
                </span>
                <h3 className="text-sm font-black text-slate-800">Le Club des Mousquetaires</h3>
                <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                  Recevez chaque mois la gazette papier illustrée chez vous et débloquez l'intégralité des jeux secrets.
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

          {/* Cartes d'avantages du Club */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-6 border-t border-[#FFE4E6]">
            <div className="bg-white/95 border border-[#FFE3E8] rounded-2xl p-3.5 text-left shadow-2xs">
              <div className="w-7 h-7 rounded-lg bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-sm font-bold mb-1.5">
                📬
              </div>
              <h3 className="text-xs font-black text-slate-800 mb-0.5">Courrier Papier Mensuel</h3>
              <p className="text-[11px] text-slate-500 font-medium leading-snug">
                Une enveloppe illustrée et remplie de surprises dans votre boîte aux lettres.
              </p>
            </div>

            <div className="bg-white/95 border border-[#FFE3E8] rounded-2xl p-3.5 text-left shadow-2xs">
              <div className="w-7 h-7 rounded-lg bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center text-sm font-bold mb-1.5">
                ⚔️
              </div>
              <h3 className="text-xs font-black text-slate-800 mb-0.5">Jeux & Quêtes Exclusifs</h3>
              <p className="text-[11px] text-slate-500 font-medium leading-snug">
                Débloquez tous les puzzles secrets réservés aux membres abonnés.
              </p>
            </div>

            <div className="bg-white/95 border border-[#FFE3E8] rounded-2xl p-3.5 text-left shadow-2xs">
              <div className="w-7 h-7 rounded-lg bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-sm font-bold mb-1.5">
                ✨
              </div>
              <h3 className="text-xs font-black text-slate-800 mb-0.5">Archives & Classement</h3>
              <p className="text-[11px] text-slate-500 font-medium leading-snug">
                Conservez vos scores, vos réussites et rejouez à tous les anciens numéros.
              </p>
            </div>
          </div>
        </div>

        {/* SECTION 4 : CODE D'ACCÈS ABONNEMENT ET CONNEXION COMPTE */}
        <div ref={codeSectionRef} id="espace-codes-comptes" className="bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-9 shadow-sm space-y-6 scroll-mt-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFF0F3] text-[#E11D48] rounded-full text-xs font-black border border-[#FECDD3]">
              <Sword className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>Accès Abonnés & Codes d'accès</span>
            </div>
            
            <h2 className="text-xl sm:text-2xl font-black text-slate-800">
              Déjà inscrit ou membre du club ?
            </h2>
            
            <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed max-w-md mx-auto">
              Débloquez un jeu grâce au code secret reçu avec votre abonnement ou connectez-vous à votre espace personnel.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch pt-2">
            {/* Formulaire de code de jeu reçu grâce à l'abonnement */}
            <form onSubmit={handleLaunchCode} className="bg-[#FAF8F5] border border-[#FFE4E6] rounded-2xl p-5 text-left flex flex-col justify-between space-y-3.5">
              <div>
                <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5 mb-1">
                  <KeyRound className="w-4 h-4 text-[#FF758F]" />
                  <span>Vous avez reçu un code via votre abonnement ?</span>
                </label>
                <p className="text-[11px] text-slate-500 font-medium">
                  Saisissez le code d'accès secret obtenu grâce à votre abonnement (courrier, Patreon, etc.).
                </p>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={gameCodeInput}
                  onChange={(e) => setGameCodeInput(e.target.value)}
                  placeholder="Entrez votre code (ex: 178868)"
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

            {/* Boutons de connexion et création de compte */}
            <div className="bg-[#FFF9FA] border border-[#FECDD3] rounded-2xl p-5 text-left flex flex-col justify-between space-y-3.5">
              <div>
                <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5 mb-1">
                  <UserCheck className="w-4 h-4 text-[#E11D48]" />
                  <span>Votre compte personnel</span>
                </label>
                <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                  Créez gratuitement votre compte ou connectez-vous pour retrouver vos favoris et vos parties sauvegardées.
                </p>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleOpenAuth('signup')}
                  className="w-full py-2.5 px-4 bg-[#FF758F] hover:bg-[#FF5277] text-white rounded-xl text-xs font-black shadow-2xs transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4 text-white" />
                  <span>Créer mon compte gratuit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAuth('login')}
                  className="w-full py-2 px-4 bg-white hover:bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3] rounded-xl text-xs font-black transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4 text-[#E11D48]" />
                  <span>Me connecter</span>
                </button>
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

