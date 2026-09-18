import React, { useState } from 'react';
import { Sparkles, User, Play, ArrowRight, Lock, Gamepad2, KeyRound, Mail, Heart, Trophy, Puzzle, Info, ExternalLink } from 'lucide-react';
import { LoginScreen } from './SubscriberViews';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';
import { CloudSyncBar } from './CloudSyncBar';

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
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginRole, setLoginRole] = useState<'member' | 'admin'>('member');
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
    <div className="min-h-screen bg-[#FFFBFB] text-slate-800 font-sans flex flex-col items-center justify-between select-none">
      {/* 1. OFFICIAL STICKY & KAWAII SHOP HEADER */}
      <OfficialShopHeader />

      {/* 2. MAIN CONTAINER */}
      <main className="max-w-2xl w-full px-4 my-6 sm:my-10 space-y-6">
        
        {/* HERO CARD */}
        <div className="bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-8 shadow-sm text-center space-y-5">
          <div className="w-14 h-14 bg-[#FFE4E6] text-[#E11D48] rounded-2xl flex items-center justify-center text-3xl mx-auto shadow-inner">
            🐌
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFF0F3] text-[#E11D48] rounded-full text-[11px] font-black border border-[#FECDD3]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Portail Interactif des Abonnés</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight">
              Bienvenue dans l'univers de la Gazette !
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed max-w-lg mx-auto">
              Vous êtes sur la plateforme de jeux en ligne de <strong>The Snail's Gazette</strong>, le courrier créatif et kawaii qui voyage par la poste.
            </p>
          </div>

          {/* CODE ENTRY FORM */}
          <form onSubmit={handleLaunchCode} className="bg-[#FAF8F5] border border-[#FFE4E6] rounded-2xl p-4 text-left space-y-2.5">
            <label className="block text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#FF758F]" />
              <span>Vous avez reçu un QR Code ou un code de jeu dans votre Gazette ?</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={gameCodeInput}
                onChange={(e) => setGameCodeInput(e.target.value)}
                placeholder="Ex: 178868, puzzle-septembre26..."
                className="flex-1 bg-white border border-stone-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#FF758F]"
              />
              <button
                type="submit"
                disabled={!gameCodeInput.trim()}
                className="px-5 py-2.5 bg-[#FF758F] hover:bg-[#FF5277] disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Jouer</span>
              </button>
            </div>
          </form>

          {/* ACTION BUTTONS (MEMBER LOGIN & BECOME SUBSCRIBER LINK) */}
          <div className="space-y-2.5 pt-1">
            <button
              onClick={() => {
                setLoginRole('member');
                setShowLoginModal(true);
              }}
              className="w-full py-3.5 bg-gradient-to-r from-[#FF758F] to-[#FF8FA3] hover:from-[#FF5277] hover:to-[#FF758F] text-white font-black rounded-2xl text-xs sm:text-sm shadow-sm transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
            >
              <User className="w-4 h-4" />
              <span>Se connecter à mon Espace Membre</span>
            </button>

            {/* BECOME A SUBSCRIBER PATREON LINK */}
            <a
              href="https://www.patreon.com/cw/Stickyandkawaii62"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3] font-black rounded-2xl text-xs sm:text-sm transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
            >
              <Heart className="w-4 h-4 text-[#E11D48] fill-[#FFE4E6]" />
              <span>Devenir abonné(e) à The Snail's Gazette</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#E11D48]" />
            </a>
          </div>
        </div>

        {/* EXPLANATORY FEATURES CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white/80 border border-[#FFE3E8] rounded-2xl p-4 text-left space-y-1.5 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-sm font-bold">
              📬
            </div>
            <h3 className="text-xs font-black text-slate-800">Le compagnon de vos courriers</h3>
            <p className="text-[11px] text-slate-600 font-medium leading-normal">
              Chaque édition de votre Gazette papier s'accompagne d'une version numérique interactive.
            </p>
          </div>

          <div className="bg-white/80 border border-[#FFE3E8] rounded-2xl p-4 text-left space-y-1.5 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center text-sm font-bold">
              🧩
            </div>
            <h3 className="text-xs font-black text-slate-800">Puzzles, Mots Croisés & Quiz</h3>
            <p className="text-[11px] text-slate-600 font-medium leading-normal">
              Reconstituez les illustrations originales de l'Escargot, résolvez les grilles et battez votre record.
            </p>
          </div>

          <div className="bg-white/80 border border-[#FFE3E8] rounded-2xl p-4 text-left space-y-1.5 shadow-2xs">
            <div className="w-8 h-8 rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-sm font-bold">
              ⭐
            </div>
            <h3 className="text-xs font-black text-slate-800">Badges & Succès du Club</h3>
            <p className="text-[11px] text-slate-600 font-medium leading-normal">
              Connectez votre adresse email pour sauvegarder vos trophées et vos étoiles de fidélité.
            </p>
          </div>
        </div>

      </main>

      {/* FOOTER */}
      <Footer
        onAdminClick={() => {
          setLoginRole('admin');
          setShowLoginModal(true);
        }}
      />

      {/* CLOUD RESTORE & BACKUP BANNER (ALWAYS ACCESSIBLE AT BOTTOM) */}
      {onManualCloudSync && onManualCloudRestore && (
        <CloudSyncBar
          lastSyncTime={lastSyncTime}
          isSyncing={isSyncingCloud}
          isRestoring={isRestoringCloud}
          onBackup={onManualCloudSync}
          onRestore={onManualCloudRestore}
        />
      )}

      {/* BOUTON REVENIR EN HAUT */}
      <ScrollToTopButton />

      {/* LOGIN SCREEN MODAL */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <LoginScreen
            onLogin={(email) => {
              setShowLoginModal(false);
              onLogin(email);
            }}
            onClose={() => setShowLoginModal(false)}
          />
        </div>
      )}
    </div>
  );
};
