import React, { useState } from 'react';
import { Sparkles, Play, KeyRound, Heart, ExternalLink, ShieldCheck, Gamepad2, Gift, Sword, UserCheck } from 'lucide-react';
import { LoginScreen } from './SubscriberViews';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';

interface VisitorPortalViewProps {
  onLogin: (email: string) => void;
  onPlayCode?: (code: string) => void;
  onManualCloudSync?: () => Promise<void>;
  onManualCloudRestore?: () => Promise<void>;
  isSyncingCloud?: boolean;
  isRestoringCloud?: boolean;
  lastSyncTime?: number | null;
  gamesCount?: number;
}

export const VisitorPortalView: React.FC<VisitorPortalViewProps> = ({ 
  onLogin, 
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

  return (
    <div className="min-h-screen bg-[#F5EEFE] text-slate-800 font-sans flex flex-col items-center justify-between select-none">
      {/* 1. EN-TÊTE BOUTIQUE */}
      <OfficialShopHeader />

      {/* 2. CONTENU PRINCIPAL */}
      <main className="max-w-2xl w-full px-4 my-6 sm:my-10 space-y-6">
        
        {/* CARTE HERO : PRESENTATION SALLE DE JEUX DU CLUB DES MOUSQUETAIRES */}
        <div className="bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-9 shadow-sm text-center space-y-6 relative overflow-hidden">
          
          {/* DECORATION VAGUE D'ARRIÈRE-PLAN */}
          <div className="absolute -top-12 -right-12 w-32 h-32 bg-[#FFE4E6]/50 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-32 h-32 bg-[#FFF0F3]/80 rounded-full blur-2xl pointer-events-none" />

          {/* TITRE ET BANNIÈRE OFFICIELLE */}
          <div className="space-y-2.5 relative z-10">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-[#FFF0F3] text-[#E11D48] rounded-full text-xs font-black border border-[#FECDD3] shadow-2xs">
              <Sword className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>La Salle de Jeux du Club des Mousquetaires</span>
            </div>
            
            <h1 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight leading-snug">
              Bienvenue dans l'Espace Ludique de la Gazette !
            </h1>
            
            <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed max-w-lg mx-auto">
              Cet espace interactif est la <strong>salle de jeux exclusive des abonnés du Club des Mousquetaires</strong> de <strong>The Snail's Gazette</strong>. Vous y retrouverez chaque mois les puzzles, quiz, mots croisés et jeux interactifs originaux créés spécialement pour accompagner vos courriers papier !
            </p>
          </div>

          {/* BLOC ACCÈS MOUSQUETAIRE (PATREON) - PROMINENT CALL TO ACTION */}
          <div className="bg-gradient-to-b from-[#FFF0F3] to-[#FFE4E6]/60 border border-[#FECDD3] rounded-2xl p-5 sm:p-6 text-center space-y-3.5 shadow-xs relative z-10">
            <div className="flex items-center justify-center gap-2 text-[#E11D48]">
              <Sparkles className="w-4 h-4 fill-[#FF758F]" />
              <span className="text-xs font-black uppercase tracking-wider">Comment accéder aux jeux ?</span>
            </div>

            <p className="text-xs sm:text-sm text-slate-700 font-semibold leading-relaxed max-w-md mx-auto">
              Pour débloquer tous les jeux, recevoir votre gazette mensuelle par la poste et rejoindre notre communauté, devenez membre du <strong>Club des Mousquetaires</strong> !
            </p>

            <a
              href="https://www.patreon.com/cw/Stickyandkawaii62"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 w-full py-3.5 px-6 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-xl text-xs sm:text-sm shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95 group"
            >
              <Heart className="w-4 h-4 fill-white text-white group-hover:scale-110 transition-transform" />
              <span>Devenir Mousquetaire et s'abonner sur Patreon</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          {/* FORMULAIRE DE CODE DE JEU (POUR CEUX QUI ONT LE CODE DE LEUR GAZETTE PAPIER) */}
          <form onSubmit={handleLaunchCode} className="bg-[#FAF8F5] border border-[#FFE4E6] rounded-2xl p-3.5 sm:p-4 text-left space-y-2.5 relative z-10 overflow-hidden">
            <label className="block text-xs font-extrabold text-slate-800 flex items-center gap-1.5 flex-wrap">
              <KeyRound className="w-3.5 h-3.5 text-[#FF758F] shrink-0" />
              <span>Vous avez déjà reçu votre Gazette papier avec un code de jeu ?</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2 w-full min-w-0">
              <input
                type="text"
                value={gameCodeInput}
                onChange={(e) => setGameCodeInput(e.target.value)}
                placeholder="Ex: 178868, puzzle-septembre..."
                className="w-full sm:flex-1 min-w-0 bg-white border border-stone-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#FF758F]"
              />
              <button
                type="submit"
                disabled={!gameCodeInput.trim()}
                className="w-full sm:w-auto px-5 py-2.5 bg-[#FF758F] hover:bg-[#FF5277] disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
              >
                <Play className="w-3 h-3 fill-current shrink-0" />
                <span>Lancer le jeu</span>
              </button>
            </div>
          </form>

          {/* LIEN DE CONNEXION POUR CEUX QUI ONT DÉJÀ UN COMPTE */}
          <div className="pt-2 border-t border-[#FFE4E6]/80 text-center relative z-10 space-y-2">
            <p className="text-xs text-slate-600 font-medium">
              Vous avez déjà joué ou vous possédez un compte abonné ?
            </p>
            <button
              type="button"
              onClick={() => setShowAdminLoginModal(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white hover:bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3] rounded-xl text-xs font-black shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-95 group"
            >
              <UserCheck className="w-4 h-4 text-[#E11D48] group-hover:scale-110 transition-transform" />
              <span>Se connecter à mon compte abonné</span>
            </button>
          </div>

        </div>

        {/* CARTES DE PRÉSENTATION DES AVANTAGES DU CLUB */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
          <div className="bg-white/90 border border-[#FFE3E8] rounded-2xl p-2.5 sm:p-4 text-left shadow-2xs flex flex-col justify-between">
            <div>
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-xs sm:text-sm font-bold mb-1 sm:mb-1.5">
                ⚔️
              </div>
              <h3 className="text-[11px] sm:text-xs font-black text-slate-800 leading-tight mb-1">Club des Mousquetaires</h3>
            </div>
            <p className="text-[9px] sm:text-[11px] text-slate-600 font-medium leading-tight sm:leading-normal">
              Un univers créatif et ludique réservé aux membres abonnés Patreon.
            </p>
          </div>

          <div className="bg-white/90 border border-[#FFE3E8] rounded-2xl p-2.5 sm:p-4 text-left shadow-2xs flex flex-col justify-between">
            <div>
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center text-xs sm:text-sm font-bold mb-1 sm:mb-1.5">
                📬
              </div>
              <h3 className="text-[11px] sm:text-xs font-black text-slate-800 leading-tight mb-1">Gazette Papier & Jeux</h3>
            </div>
            <p className="text-[9px] sm:text-[11px] text-slate-600 font-medium leading-tight sm:leading-normal">
              Chaque édition contient vos accès secrets aux jeux interactifs.
            </p>
          </div>

          <div className="bg-white/90 border border-[#FFE3E8] rounded-2xl p-2.5 sm:p-4 text-left shadow-2xs flex flex-col justify-between">
            <div>
              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-xs sm:text-sm font-bold mb-1 sm:mb-1.5">
                🧩
              </div>
              <h3 className="text-[11px] sm:text-xs font-black text-slate-800 leading-tight mb-1">Puzzles & Défis Inédits</h3>
            </div>
            <p className="text-[9px] sm:text-[11px] text-slate-600 font-medium leading-tight sm:leading-normal">
              Illustrations originales de l'Escargot et défis mensuels.
            </p>
          </div>
        </div>

      </main>

      {/* PIED DE PAGE */}
      <Footer
        onAdminClick={() => {
          setShowAdminLoginModal(true);
        }}
      />

      {/* BOUTON REVENIR EN HAUT */}
      <ScrollToTopButton />

      {/* MODAL DISCRÈTE D'ADMINISTRATION (RÉSERVÉE À L'ADMINISTRATION DU SITE) */}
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
