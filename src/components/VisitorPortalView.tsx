import React, { useState } from 'react';
import { Sparkles, User, ShieldCheck, Play, ArrowRight, Lock } from 'lucide-react';
import { LoginScreen } from './SubscriberViews';

interface VisitorPortalViewProps {
  onLogin: (email: string) => void;
}

export const VisitorPortalView: React.FC<VisitorPortalViewProps> = ({ onLogin }) => {
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginRole, setLoginRole] = useState<'member' | 'admin'>('member');

  return (
    <div className="min-h-screen bg-[#FFFBFB] text-slate-800 font-sans flex flex-col items-center justify-between p-4 sm:p-8 select-none">
      {/* HEADER LOGO */}
      <header className="w-full max-w-4xl flex items-center justify-between py-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 bg-[#FFE4E6] rounded-2xl flex items-center justify-center text-[#E11D48] text-xl font-bold shadow-2xs">
            🐌
          </div>
          <div>
            <span className="text-base font-black text-[#FF758F] block leading-none">The Snail's Gazette</span>
            <span className="text-xs font-black text-slate-800 block mt-0.5">Espace Jeux & Activités</span>
          </div>
        </div>

        <button
          onClick={() => {
            setLoginRole('member');
            setShowLoginModal(true);
          }}
          className="bg-white hover:bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3] px-4 py-2 rounded-full text-xs font-black shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
        >
          <User className="w-3.5 h-3.5 text-[#E11D48]" />
          <span>Espace Membre</span>
        </button>
      </header>

      {/* HERO CARD */}
      <main className="max-w-xl w-full bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-10 shadow-sm text-center space-y-6 my-auto">
        <div className="w-16 h-16 bg-[#FFE4E6] text-[#E11D48] rounded-3xl flex items-center justify-center text-3xl mx-auto shadow-inner">
          ✨
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFF0F3] text-[#E11D48] rounded-full text-[11px] font-black border border-[#FECDD3]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Portail des Abonnés</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-800">
            Bienvenue sur The Snail's Gazette
          </h1>
          <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed max-w-md mx-auto">
            Les jeux interactifs de The Snail's Gazette sont accessibles directement via les <strong>liens partagés</strong> dans vos publications et emails.
          </p>
        </div>

        <div className="bg-[#FAF8F5] border border-stone-200/80 rounded-2xl p-4 text-left space-y-2 text-xs text-slate-600 font-medium">
          <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
            <span>💡 Comment jouer ?</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-500 pl-1">
            <li>Cliquez sur le lien direct du jeu (ex: <code className="text-[#E11D48] font-bold">#g=...</code>) inclus dans votre gazette.</li>
            <li>Vous accédez immédiatement au jeu pour jouer en invité ou avec votre compte membre.</li>
            <li>Vos jeux joués restent débloqués dans votre Espace Membre.</li>
          </ul>
        </div>

        <div className="space-y-3 pt-2">
          <button
            onClick={() => {
              setLoginRole('member');
              setShowLoginModal(true);
            }}
            className="w-full py-3.5 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-sm transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
          >
            <User className="w-4 h-4" />
            <span>Accéder à mon Espace Membre (Jeux débloqués)</span>
          </button>
        </div>
      </main>

      {/* FOOTER WITH DISCREET ADMIN ACCESS */}
      <footer className="w-full max-w-4xl text-center py-4 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 gap-2">
        <span>© The Snail's Gazette • Sticky & Kawaii</span>
        <button
          onClick={() => {
            setLoginRole('admin');
            setShowLoginModal(true);
          }}
          className="hover:text-slate-600 text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 text-slate-400 hover:underline"
        >
          <Lock className="w-3 h-3" />
          <span>Accès Studio Créateur (Admin)</span>
        </button>
      </footer>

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
