import React, { useState } from 'react';
import { PlusCircle, LayoutGrid, BarChart3, Users, Image as ImageIcon, Upload, LogOut, Share2, Copy, Check, X, ExternalLink, ShieldCheck, User } from 'lucide-react';
import { isAdminEmail, getPublicBaseUrl } from '../utils/categoriesAndUrls';
import { OfficialShopHeader } from './OfficialShopHeader';

interface HeaderProps {
  activeTab: 'games' | 'create' | 'stats' | 'dashboard' | 'generator' | 'uploader';
  setActiveTab: (tab: 'games' | 'create' | 'stats' | 'dashboard' | 'generator' | 'uploader') => void;
  gamesCount: number;
  currentUserEmail: string;
  setCurrentUserEmail: (email: string) => void;
  onOpenLoginModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  gamesCount,
  currentUserEmail,
  setCurrentUserEmail,
  onOpenLoginModal
}) => {
  const isCreator = isAdminEmail(currentUserEmail);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedType, setCopiedType] = useState<string | null>(null);

  const publicBaseUrl = getPublicBaseUrl();
  const gazettePuzzleUrl = `${publicBaseUrl}#g=178868`;

  const copyToClipboard = (text: string, type: string) => {
    try {
      navigator.clipboard.writeText(text);
    } catch (e) {
      const input = document.createElement('input');
      input.value = text;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2500);
  };

  return (
    <div className="shrink-0 z-30">
      <OfficialShopHeader />
      <header className="bg-[#FFFBFB] border-b border-[#FFE3E8] shadow-2xs">
        {/* TOP BRANDING & ACTION BAR */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 flex items-center justify-between gap-4 border-b border-[#FFE3E8]/60">
        
        {/* BRANDING LOGO */}
        <div 
          className="flex items-center gap-3 cursor-pointer group" 
          onClick={() => setActiveTab('games')}
        >
          <div className="w-10 h-10 bg-[#FFE4E6] rounded-2xl flex items-center justify-center font-bold text-xl shadow-2xs group-hover:scale-105 transition-transform text-[#E11D48]">
            🐌
          </div>
          <div>
            <span className="text-base sm:text-lg font-black tracking-tight text-[#FF758F] block leading-none">
              Sticky & Kawaii
            </span>
            <span className="text-xs font-black text-slate-800 block leading-tight mt-0.5">
              The Snail's Gazette
            </span>
            <span className="text-[10px] font-extrabold text-[#E11D48] uppercase tracking-wider block mt-0.5">
              Salon de jeux des abonnés
            </span>
          </div>
        </div>

        {/* ACCOUNT STATUS & ACTIONS */}
        <div className="flex items-center gap-3">
          {currentUserEmail ? (
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-full border border-[#FFE3E8] shadow-2xs">
              <div className="w-6 h-6 rounded-full bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-xs font-bold">
                {isCreator ? '👑' : '✨'}
              </div>
              <div className="text-left hidden sm:block">
                <div className="text-[11px] font-extrabold text-slate-800 leading-tight">{currentUserEmail}</div>
                <div className="text-[9px] text-[#E11D48] font-bold">
                  {isCreator ? 'Compte Admin KarineCréa' : 'Abonné / Joueur'}
                </div>
              </div>
              <button
                onClick={() => {
                  setCurrentUserEmail('');
                  try {
                    localStorage.removeItem('gazette_user_email');
                  } catch (e) {}
                  window.location.hash = '';
                }}
                className="ml-1 text-[10px] bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] font-extrabold px-2.5 py-1.5 rounded-full transition-all cursor-pointer border border-[#FECDD3] flex items-center gap-1 hover:scale-105 active:scale-95 shadow-2xs"
                title="Se déconnecter"
              >
                <LogOut className="w-3 h-3 text-[#E11D48]" />
                <span>Déconnexion</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-full border border-emerald-200 shadow-2xs">
              <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-black">
                ✨
              </div>
              <div className="text-left hidden sm:block">
                <div className="text-[11px] font-extrabold text-slate-800 leading-tight">Accès Libre 🎀</div>
                <div className="text-[9px] text-emerald-600 font-bold">Tous les jeux ouverts</div>
              </div>
              {onOpenLoginModal && (
                <button
                  onClick={onOpenLoginModal}
                  className="ml-1 text-[10px] bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] font-extrabold px-2.5 py-1.5 rounded-full transition-all cursor-pointer border border-[#FECDD3] flex items-center gap-1 hover:scale-105 active:scale-95 shadow-2xs"
                  title="Connexion Espace Membre ou Admin (optionnel)"
                >
                  <User className="w-3 h-3 text-[#E11D48]" />
                  <span>Connexion / Admin</span>
                </button>
              )}
            </div>
          )}

          {/* BOUTON LIEN PUBLIC SANS LOGIN */}
          <button
            onClick={() => setShowShareModal(true)}
            className="bg-white hover:bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3] px-3 py-1.5 rounded-full text-xs font-extrabold shadow-2xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer shrink-0"
            title="Obtenir le lien public officiel pour vos abonnés (aucun compte Google requis)"
          >
            <Share2 className="w-3.5 h-3.5 text-[#E11D48]" />
            <span className="hidden sm:inline">Lien Public Abonnés</span>
            <span className="sm:hidden">Lien Public</span>
          </button>

          {isCreator && (
            <button
              onClick={() => setActiveTab('create')}
              className="bg-[#FF758F] hover:bg-[#FF5277] text-white px-3.5 py-1.5 rounded-full text-xs font-extrabold shadow-2xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer shrink-0"
            >
              <PlusCircle className="w-4 h-4 text-white" />
              <span>Nouveau Jeu</span>
            </button>
          )}
        </div>
      </div>

      {/* HORIZONTAL NAVIGATION MENU BAR - COMPACT & CLEAN (NO SCROLLBAR) */}
      <div className="max-w-7xl mx-auto px-2 sm:px-8 py-2">
        <nav className="flex items-center justify-start sm:justify-center gap-1 sm:gap-2 flex-wrap">
          <button
            onClick={() => setActiveTab('games')}
            className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'games'
                ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                : 'text-slate-600 hover:text-[#E11D48] hover:bg-[#FFE4E6]/60'
            }`}
          >
            <LayoutGrid className={`w-3.5 h-3.5 ${activeTab === 'games' ? 'text-white' : 'text-[#FF758F]'}`} />
            <span>STUDIO JEUX</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeTab === 'games' ? 'bg-white text-[#E11D48]' : 'bg-[#FFE4E6] text-[#E11D48]'
            }`}>
              {gamesCount}
            </span>
          </button>

          {isCreator ? (
            <>
              <button
                onClick={() => setActiveTab('create')}
                className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'create'
                    ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                    : 'text-slate-600 hover:text-[#E11D48] hover:bg-[#FFE4E6]/60'
                }`}
              >
                <PlusCircle className={`w-3.5 h-3.5 ${activeTab === 'create' ? 'text-white' : 'text-[#FF758F]'}`} />
                <span>CRÉER</span>
              </button>

              <button
                onClick={() => setActiveTab('stats')}
                className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'stats'
                    ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                    : 'text-slate-600 hover:text-[#E11D48] hover:bg-[#FFE4E6]/60'
                }`}
              >
                <BarChart3 className={`w-3.5 h-3.5 ${activeTab === 'stats' ? 'text-white' : 'text-[#FF758F]'}`} />
                <span>STATISTIQUES</span>
              </button>

              <button
                onClick={() => setActiveTab('dashboard')}
                className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                    : 'text-slate-600 hover:text-[#E11D48] hover:bg-[#FFE4E6]/60'
                }`}
              >
                <Users className={`w-3.5 h-3.5 ${activeTab === 'dashboard' ? 'text-white' : 'text-[#FF758F]'}`} />
                <span>HISTORIQUE</span>
              </button>

              <button
                onClick={() => setActiveTab('uploader')}
                className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'uploader'
                    ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                    : 'text-slate-600 hover:text-[#E11D48] hover:bg-[#FFE4E6]/60'
                }`}
              >
                <Upload className={`w-3.5 h-3.5 ${activeTab === 'uploader' ? 'text-white' : 'text-[#FF758F]'}`} />
                <span>UPLOAD</span>
              </button>

              <button
                onClick={() => setActiveTab('generator')}
                className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'generator'
                    ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                    : 'text-slate-600 hover:text-[#E11D48] hover:bg-[#FFE4E6]/60'
                }`}
              >
                <ImageIcon className={`w-3.5 h-3.5 ${activeTab === 'generator' ? 'text-white' : 'text-[#FF758F]'}`} />
                <span>GÉNÉRATEUR</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                  : 'text-slate-600 hover:text-[#E11D48] hover:bg-[#FFE4E6]/60'
              }`}
            >
              <Users className={`w-3.5 h-3.5 ${activeTab === 'dashboard' ? 'text-white' : 'text-[#FF758F]'}`} />
              <span>MON COMPTE & HISTORIQUE</span>
            </button>
          )}
        </nav>
      </div>
      {/* MODAL LIEN PUBLIC OFFICIEL SANS COMPTE GOOGLE */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-[#FFE3E8] shadow-2xl max-w-lg w-full overflow-hidden p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between border-b border-[#FFE3E8] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center font-bold text-lg">
                  🌍
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-800 leading-tight">Liens Publics pour vos Abonnés</h3>
                  <p className="text-[11px] text-emerald-600 font-bold flex items-center gap-1 mt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> 100% libre d'accès • Aucun compte Google requis
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowShareModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-stone-100 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* EXPLICATION IMPORTANTE DU POURQUOI DE L'ECRAN GOOGLE / PAGE NOT FOUND */}
            <div className="bg-emerald-50 border border-emerald-200/80 rounded-2xl p-4 text-left space-y-2">
              <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                <span>✨ Comment partager avec vos abonnés sans connexion Google :</span>
              </div>
              <p className="text-xs text-emerald-800 font-medium leading-relaxed">
                1. <strong>Publier en public :</strong> Cliquez sur le bouton <strong>« Partager » (Share)</strong> en haut à droite de Google AI Studio pour activer l'accès public pour tout le monde.
              </p>
              <p className="text-xs text-emerald-800 font-medium leading-relaxed">
                2. <strong>Donner le lien direct :</strong> Copiez l'un des liens ci-dessous pour l'insérer dans votre Gazette ou vos emails.
              </p>
            </div>

            {/* LIEN 1: PUZZLE COULISSANT GAZETTE */}
            <div className="text-left space-y-1.5">
              <label className="text-xs font-black text-slate-700 block">
                🧩 Lien direct du Puzzle "Gazette Septembre 2025" :
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={gazettePuzzleUrl}
                  className="w-full text-xs font-mono bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-slate-700 select-all"
                />
                <button
                  onClick={() => copyToClipboard(gazettePuzzleUrl, 'puzzle')}
                  className="px-4 py-2 bg-[#FF758F] hover:bg-[#FF5277] text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 shadow-2xs flex items-center gap-1.5"
                >
                  {copiedType === 'puzzle' ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Copié !
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copier
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* LIEN 2: SALON COMPLET DES JEUX */}
            <div className="text-left space-y-1.5">
              <label className="text-xs font-black text-slate-700 block">
                🏠 Lien de la page d'accueil de tous les jeux :
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={publicBaseUrl}
                  className="w-full text-xs font-mono bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-slate-700 select-all"
                />
                <button
                  onClick={() => copyToClipboard(publicBaseUrl, 'home')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 shadow-2xs flex items-center gap-1.5"
                >
                  {copiedType === 'home' ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Copié !
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copier
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowShareModal(false)}
                className="px-5 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 font-extrabold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
      </header>
    </div>
  );
};
