import React, { useState, useRef } from 'react';
import { Sparkles, Play, KeyRound, Heart, ExternalLink, Sword, UserCheck, ChevronDown, ChevronUp, Gift, BookOpen, Layers, Grid, Brain, Compass } from 'lucide-react';
import { GameItem } from '../types';
import { LoginScreen } from './SubscriberViews';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';
import { GameThumbnailVignette } from './GameCard';
import { getGameCategory } from '../utils/categoriesAndUrls';

interface VisitorPortalViewProps {
  games?: GameItem[];
  onLogin: (email: string) => void;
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
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);
  const [gameCodeInput, setGameCodeInput] = useState('');
  const [showFreeGamesSection, setShowFreeGamesSection] = useState(false);
  const [showAllFreeGames, setShowAllFreeGames] = useState(false);

  const freeGamesRef = useRef<HTMLDivElement>(null);
  const memberSectionRef = useRef<HTMLDivElement>(null);

  // Filter public games safely
  const publicGames = games.filter(g => 
    g.accessType === 'public' || 
    String(g.accessType || '').toLowerCase() === 'public' ||
    (!g.accessType && (g as any).isPublic)
  );
  
  // Sort public games: featured first, then newest first
  const sortedPublicGames = [...publicGames].sort((a, b) => {
    if (a.featuredInHome && !b.featuredInHome) return -1;
    if (!a.featuredInHome && b.featuredInHome) return 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  // Spotlight game is the top featured public game or the latest public game
  const spotlightGame = sortedPublicGames[0] || null;

  // Featured games (or top 3 if none flagged)
  const featuredGames = sortedPublicGames.filter(g => g.featuredInHome);
  const initialDisplayList = featuredGames.length > 0 
    ? featuredGames 
    : sortedPublicGames.slice(0, 3);

  const displayGames = showAllFreeGames ? sortedPublicGames : initialDisplayList;
  const hasMoreGames = sortedPublicGames.length > initialDisplayList.length;

  const scrollToSection = (ref: React.RefObject<HTMLDivElement | null>) => {
    if (ref.current) {
      ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDiscoverFreeGames = () => {
    setShowFreeGamesSection(true);
    setTimeout(() => {
      if (freeGamesRef.current) {
        freeGamesRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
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
    if (onPlayGame) {
      onPlayGame(game);
    } else {
      window.location.hash = `#g=${game.shortCode || game.id.replace('game-', '')}`;
      window.location.reload();
    }
  };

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
              Des puzzles, quiz et petits jeux illustrés dans l’univers de <strong>The Snail’s Gazette</strong>. Certains jeux sont accessibles gratuitement : à vous de jouer !
            </p>
          </div>

          {/* Boutons d'action Hero */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 relative z-10 max-w-md mx-auto">
            <button
              type="button"
              onClick={handleDiscoverFreeGames}
              className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95"
            >
              <Sparkles className="w-4 h-4 fill-white" />
              <span>Découvrir les jeux gratuits</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection(memberSectionRef)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-5 bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3] font-black rounded-2xl text-xs sm:text-sm transition-all cursor-pointer active:scale-95"
            >
              <UserCheck className="w-4 h-4" />
              <span>Je suis déjà membre</span>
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

        {/* APERÇU DU JEU GRATUIT MIS EN AVANT OU DERNIER JEU GRATUIT CRÉÉ */}
        {spotlightGame && (
          <div className="bg-white border-2 border-emerald-200 rounded-3xl p-6 sm:p-7 shadow-sm text-left relative overflow-hidden space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-black">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>{spotlightGame.featuredInHome ? 'Jeu gratuit mis en avant' : 'Dernier jeu gratuit créé'}</span>
              </div>
              <span className="text-[11px] font-bold text-slate-500 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200">
                {getGameCategory(spotlightGame)}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div 
                className="w-full sm:w-48 cursor-pointer shrink-0" 
                onClick={() => handleLaunchGame(spotlightGame)}
              >
                <GameThumbnailVignette game={spotlightGame} />
              </div>
              <div className="flex-1 space-y-2 text-left">
                <h3 className="text-base sm:text-lg font-black text-slate-800">
                  {spotlightGame.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 font-medium line-clamp-3 leading-relaxed">
                  {spotlightGame.description}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleLaunchGame(spotlightGame)}
                    className="inline-flex items-center gap-2 py-2.5 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl text-xs sm:text-sm shadow-xs transition-all cursor-pointer active:scale-95"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>Jouer gratuitement à ce jeu</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 2 : LES JEUX GRATUITS (S'AFFICHE UNIQUEMENT QUAND ON CLIQUE SUR 'DÉCOUVRIR LES JEUX GRATUITS') */}
        {showFreeGamesSection && (
          <div ref={freeGamesRef} id="jeux-gratuits" className="space-y-6 scroll-mt-6 animate-fade-in">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-black">
                <span>🌸</span>
                <span>Accès libre & gratuit</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
                Les jeux gratuits
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-lg mx-auto">
                Jouez immédiatement sans compte, sans abonnement et sans aucun code requis.
              </p>
            </div>

            {/* GRILLE DES CARTES DE JEUX GRATUITS */}
            {displayGames.length === 0 ? (
              <div className="bg-white border border-[#FFE3E8] rounded-3xl p-8 text-center space-y-2">
                <p className="text-sm font-bold text-slate-600">
                  Les jeux gratuits sont en cours de préparation pour votre univers.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {displayGames.map((game) => {
                  const category = getGameCategory(game);
                  return (
                    <div 
                      key={game.id}
                      className="bg-white rounded-3xl border border-[#FFE3E8] shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group p-5 space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            🌸 Jeu Gratuit
                          </span>
                          <span className="text-[11px] font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full border border-slate-200">
                            {category}
                          </span>
                        </div>

                        <div className="text-left">
                          <h3 className="font-extrabold text-slate-800 text-base group-hover:text-[#FF758F] transition-colors line-clamp-1">
                            {game.title}
                          </h3>
                          <p className="text-slate-500 text-xs mt-1 line-clamp-2 leading-relaxed font-medium">
                            {game.description}
                          </p>
                        </div>

                        {/* Vignette d'aperçu */}
                        <div className="cursor-pointer" onClick={() => handleLaunchGame(game)}>
                          <GameThumbnailVignette game={game} />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleLaunchGame(game)}
                        className="w-full py-3 px-4 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                      >
                        <Play className="w-4 h-4 fill-white" />
                        <span>Jouer gratuitement</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bouton pour afficher plus de jeux gratuits si dispo */}
            {hasMoreGames && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setShowAllFreeGames(!showAllFreeGames)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3] rounded-full text-xs font-black shadow-2xs transition-all cursor-pointer active:scale-95"
                >
                  {showAllFreeGames ? (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      <span>Réduire la liste des jeux</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4" />
                      <span>Voir tous les jeux gratuits ({publicGames.length} jeux)</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* SECTION 3 : PRÉSENTATION DE L'ABONNEMENT */}
        <div className="bg-gradient-to-b from-[#FFF0F3] via-white to-[#FFE4E6]/40 border border-[#FECDD3] rounded-3xl p-6 sm:p-9 text-center space-y-6 shadow-sm">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-[#E11D48] rounded-full text-xs font-black border border-[#FECDD3] shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>Abonnement & Découverte</span>
            </div>
            
            <h2 className="text-xl sm:text-2xl font-black text-slate-800">
              Envie d’ouvrir toute la Salle de jeux ?
            </h2>
            
            <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-xl mx-auto">
              Chaque mois, les membres reçoivent par la poste un univers illustré à découvrir, accompagné de nouveaux jeux et rendez-vous créatifs. Ils accèdent également aux jeux exclusifs et aux archives de l’application.
            </p>
          </div>

          <div>
            <a
              href="https://www.patreon.com/cw/Stickyandkawaii62"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 py-3.5 px-8 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95 group"
            >
              <Heart className="w-4 h-4 fill-white text-white group-hover:scale-110 transition-transform" />
              <span>Découvrir le Club des Mousquetaires</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          {/* Cartes d'avantages du Club */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#FFE4E6]">
            <div className="bg-white/90 border border-[#FFE3E8] rounded-2xl p-3.5 text-left shadow-2xs">
              <div className="w-7 h-7 rounded-lg bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-sm font-bold mb-1.5">
                📬
              </div>
              <h3 className="text-xs font-black text-slate-800 mb-0.5">Courrier Papier Mensuel</h3>
              <p className="text-[11px] text-slate-500 font-medium leading-snug">
                Une enveloppe illustrée et remplie de surprises dans votre boîte aux lettres.
              </p>
            </div>

            <div className="bg-white/90 border border-[#FFE3E8] rounded-2xl p-3.5 text-left shadow-2xs">
              <div className="w-7 h-7 rounded-lg bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center text-sm font-bold mb-1.5">
                ⚔️
              </div>
              <h3 className="text-xs font-black text-slate-800 mb-0.5">Jeux & Quêtes Exclusifs</h3>
              <p className="text-[11px] text-slate-500 font-medium leading-snug">
                Débloquez tous les puzzles secrets réservés aux membres abonnés.
              </p>
            </div>

            <div className="bg-white/90 border border-[#FFE3E8] rounded-2xl p-3.5 text-left shadow-2xs">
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

        {/* SECTION 4 : ESPACE RÉSERVÉ AUX ABONNÉS */}
        <div ref={memberSectionRef} id="espace-membres" className="bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-9 shadow-sm space-y-6 scroll-mt-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFF0F3] text-[#E11D48] rounded-full text-xs font-black border border-[#FECDD3]">
              <Sword className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>Espace Abonnés Mousquetaires</span>
            </div>
            
            <h2 className="text-xl sm:text-2xl font-black text-slate-800">
              Déjà membre du club ?
            </h2>
            
            <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed max-w-md mx-auto">
              Retrouvez les jeux exclusifs de votre courrier mensuel et vos anciennes parties.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch pt-2">
            {/* Formulaire de code de jeu reçu dans le courrier */}
            <form onSubmit={handleLaunchCode} className="bg-[#FAF8F5] border border-[#FFE4E6] rounded-2xl p-5 text-left flex flex-col justify-between space-y-3.5">
              <div>
                <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5 mb-1">
                  <KeyRound className="w-4 h-4 text-[#FF758F]" />
                  <span>Code de jeu reçu par courrier</span>
                </label>
                <p className="text-[11px] text-slate-500 font-medium">
                  Saisissez le code secret inscrit sur votre Gazette papier.
                </p>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={gameCodeInput}
                  onChange={(e) => setGameCodeInput(e.target.value)}
                  placeholder="Entrez votre code de jeu (ex: 178868)"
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

            {/* Bouton de connexion au compte abonné */}
            <div className="bg-[#FFF9FA] border border-[#FECDD3] rounded-2xl p-5 text-left flex flex-col justify-between space-y-3.5">
              <div>
                <label className="block text-xs font-black text-slate-800 flex items-center gap-1.5 mb-1">
                  <UserCheck className="w-4 h-4 text-[#E11D48]" />
                  <span>Votre compte Mousquetaire</span>
                </label>
                <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                  Vous avez déjà créé votre compte de mousquetaire lors d’un jeu ? Retrouvez vos scores, vos réussites et vos favoris enregistrés.
                </p>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowAdminLoginModal(true)}
                  className="w-full py-3 px-4 bg-white hover:bg-[#FFF0F3] text-[#E11D48] border-2 border-[#FECDD3] rounded-xl text-xs sm:text-sm font-black shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
                >
                  <UserCheck className="w-4 h-4 text-[#E11D48]" />
                  <span>Me connecter à mon compte</span>
                </button>
              </div>
            </div>
          </div>
        </div>

      </main>

      {/* 3. PIED DE PAGE */}
      <Footer
        onAdminClick={() => {
          setShowAdminLoginModal(true);
        }}
      />

      {/* BOUTON REVENIR EN HAUT */}
      <ScrollToTopButton />

      {/* MODAL DE CONNEXION ABONNÉ / ADMIN */}
      {showAdminLoginModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <LoginScreen
            onLogin={(email) => {
              setShowAdminLoginModal(false);
              onLogin(email);
            }}
            onClose={() => setShowAdminLoginModal(false)}
          />
        </div>
      )}
    </div>
  );
};
