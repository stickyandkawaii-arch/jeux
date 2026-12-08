import React, { useState } from 'react';
import { Users, LogOut, User, ChevronDown, Cloud, RefreshCw, DownloadCloud, RotateCcw, Mail } from 'lucide-react';
import { isAdminEmail } from '../utils/categoriesAndUrls';
import { OfficialShopHeader } from './OfficialShopHeader';
import { formatLastSyncTime, forceHardCacheReset } from '../services/cloudSync';

interface HeaderProps {
  activeTab: 'games' | 'create' | 'stats' | 'dashboard' | 'generator' | 'uploader';
  setActiveTab: (tab: 'games' | 'create' | 'stats' | 'dashboard' | 'generator' | 'uploader') => void;
  gamesCount: number;
  currentUserEmail: string;
  setCurrentUserEmail: (email: string) => void;
  onOpenLoginModal?: () => void;
  onSwitchToPostOffice?: () => void;
  onSwitchToAdvent?: () => void;
  onSwitchToMailClub?: () => void;
  onSwitchToHome?: () => void;
  onOpenChangelog?: () => void;
  onManualCloudSync?: () => Promise<void>;
  onManualCloudRestore?: () => Promise<void>;
  isSyncingCloud?: boolean;
  isRestoringCloud?: boolean;
  lastSyncTime?: number | null;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  gamesCount,
  currentUserEmail,
  setCurrentUserEmail,
  onOpenLoginModal,
  onSwitchToPostOffice,
  onSwitchToAdvent,
  onSwitchToMailClub,
  onSwitchToHome,
  onManualCloudSync,
  onManualCloudRestore,
  isSyncingCloud = false,
  isRestoringCloud = false,
  lastSyncTime = null
}) => {
  const isCreator = isAdminEmail(currentUserEmail);
  const [showAccountMenu, setShowAccountMenu] = useState(false);

  const handleLogout = () => {
    setCurrentUserEmail('');
    try {
      localStorage.removeItem('gazette_user_email');
    } catch (e) {}
    window.location.hash = '';
    setShowAccountMenu(false);
  };

  const renderAccountDropdown = (alignClass: string = "right-0") => (
    <div className={`absolute ${alignClass} top-full mt-2 w-64 bg-white border border-[#FFE3E8] rounded-2xl shadow-xl p-3 z-50 animate-fade-in text-left space-y-2`}>
      <div className="px-2.5 py-2 bg-[#FFF0F3] rounded-xl border border-[#FECDD3]">
        <p className="text-[10px] font-black text-[#E11D48] uppercase tracking-wider">
          {isCreator ? '👑 Compte Studio Admin' : '🌸 Compte Membre'}
        </p>
        <p className="text-xs font-bold text-slate-800 truncate" title={currentUserEmail}>
          {currentUserEmail}
        </p>
      </div>

      <button
        onClick={() => {
          setShowAccountMenu(false);
          setActiveTab('dashboard');
        }}
        className="w-full text-left px-3 py-2 text-xs font-bold text-slate-700 hover:bg-stone-50 rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
      >
        <Users className="w-3.5 h-3.5 text-[#FF758F]" />
        <span>{isCreator ? 'Historique & Membres' : 'Mes Parties & Succès'}</span>
      </button>

      {isCreator && onManualCloudSync && (
        <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-purple-900 font-bold">
            <span className="flex items-center gap-1">
              <Cloud className="w-3.5 h-3.5 text-purple-600" />
              <span>Cloud Firestore</span>
            </span>
            <span className="text-[10px] text-purple-600 font-medium">12h & 00h</span>
          </div>
          <p className="text-[10px] text-purple-700 leading-tight">
            Dernière synchro : <span className="font-semibold">{formatLastSyncTime(lastSyncTime)}</span>
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => {
                onManualCloudSync();
              }}
              disabled={isSyncingCloud || isRestoringCloud}
              className="flex-1 py-1.5 px-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-[11px] font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer shadow-xs disabled:opacity-50"
            >
              {isSyncingCloud ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <Cloud className="w-3 h-3" />
              )}
              <span>{isSyncingCloud ? 'Sauvegarde...' : 'Sauvegarder'}</span>
            </button>

            {onManualCloudRestore && (
              <button
                onClick={() => {
                  onManualCloudRestore();
                }}
                disabled={isSyncingCloud || isRestoringCloud}
                className="flex-1 py-1.5 px-2 bg-white hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-[11px] font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer shadow-2xs disabled:opacity-50"
              >
                {isRestoringCloud ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <DownloadCloud className="w-3 h-3" />
                )}
                <span>{isRestoringCloud ? 'Restauration...' : 'Restaurer'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="border-t border-stone-100 pt-1 space-y-1">
        <button
          onClick={() => {
            if (window.confirm("Voulez-vous forcer le nettoyage du cache du navigateur et recharger la dernière version ?")) {
              forceHardCacheReset();
            }
          }}
          className="w-full text-left px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
          title="Vide le cache navigateur, désenregistre les anciens scripts et recharge"
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
          <span>Vider le cache & Recharger</span>
        </button>

        <button
          onClick={handleLogout}
          className="w-full text-left px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-rose-600" />
          <span>Se déconnecter</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="shrink-0 z-30 w-full">
      {/* 1. OFFICIAL SHOP HEADER (BANNER + LARGE LOGO + SHOP MENU) */}
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        onOpenHome={onSwitchToHome}
        onOpenMailClub={onSwitchToMailClub}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenAdvent={onSwitchToAdvent}
        onOpenGames={() => setActiveTab('games')}
      />

      {/* 2. SOUS-MENU ÉDITORIAL UNIFIÉ (JEUX / POSTE / CALENDRIER / MON COMPTE) */}
      <div className="bg-white border-b border-[#E5DDD0] font-postal-sans">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          {/* Zone 1: Titre de l'espace */}
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#1E1B18] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            Salon des Jeux
          </span>

          {/* Zone 3: Mon Compte */}
          <div className="shrink-0 order-2 lg:order-3 relative">
            {currentUserEmail ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAccountMenu(!showAccountMenu)}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span>Mon Compte</span>
                  {isCreator && <span className="text-[11px]">👑</span>}
                  <ChevronDown className={`w-3.5 h-3.5 text-white/75 transition-transform ${showAccountMenu ? 'rotate-180' : ''}`} />
                </button>
                {showAccountMenu && renderAccountDropdown("right-0")}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLoginModal}
                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Mon Compte
              </button>
            )}
          </div>

          {/* Zone 2: Liens d'onglets & navigation entre espaces */}
          <nav className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-center gap-x-4 gap-y-2 sm:gap-x-6 pt-2.5 lg:pt-0 border-t border-[#E5DDD0]/70 lg:border-t-0 lg:overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => setActiveTab('games')}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                activeTab === 'games'
                  ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                  : 'hover:text-[#1E1B18]'
              }`}
            >
              Catalogue ({gamesCount})
            </button>

            {isCreator ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                    activeTab === 'create'
                      ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                      : 'hover:text-[#1E1B18]'
                  }`}
                >
                  Créer
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('stats')}
                  className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                    activeTab === 'stats'
                      ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                      : 'hover:text-[#1E1B18]'
                  }`}
                >
                  Statistiques
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('uploader')}
                  className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                    activeTab === 'uploader'
                      ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                      : 'hover:text-[#1E1B18]'
                  }`}
                >
                  Upload
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('generator')}
                  className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                    activeTab === 'generator'
                      ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                      : 'hover:text-[#1E1B18]'
                  }`}
                >
                  Visuels
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                  activeTab === 'dashboard'
                    ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                    : 'hover:text-[#1E1B18]'
                }`}
              >
                Mon Historique
              </button>
            )}

            {onSwitchToPostOffice && (
              <button
                type="button"
                onClick={onSwitchToPostOffice}
                className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#1E1B18] flex items-center gap-1.5 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>Bureau de Poste</span>
              </button>
            )}

            {onSwitchToMailClub && (
              <button
                type="button"
                onClick={onSwitchToMailClub}
                className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 text-[#4C2882] hover:text-[#6E3BB5] flex items-center gap-1.5 font-bold transition-colors"
              >
                <span>💌 Le Mail Club</span>
              </button>
            )}

            {onSwitchToHome && (
              <button
                type="button"
                onClick={onSwitchToHome}
                className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 text-[#C83E4D] hover:text-[#a82e3c] flex items-center gap-1.5 font-bold transition-colors"
              >
                <span>🏠 Page d’accueil</span>
              </button>
            )}
          </nav>
        </div>
      </div>
    </div>
  );
};
