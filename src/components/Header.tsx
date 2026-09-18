import React, { useState } from 'react';
import { PlusCircle, LayoutGrid, BarChart3, Users, Image as ImageIcon, Upload, LogOut, User, ChevronDown, Cloud, RefreshCw, DownloadCloud, RotateCcw } from 'lucide-react';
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

  return (
    <div className="shrink-0 z-30 w-full">
      {/* 1. OFFICIAL SHOP HEADER (BANNER + LARGE LOGO + SHOP MENU) */}
      <OfficialShopHeader />

      {/* 2. CENTERED STUDIO NAVIGATION BAR (SINGLE CENTERED ROW WITH TABS + "MON COMPTE" AT THE END) */}
      <div className="bg-[#F5EEFE] border-b border-[#FFE3E8] shadow-2xs py-2 px-3 sm:px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
          
          {/* TABS NAVIGATION */}
          <nav className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center">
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
                <span>MON HISTORIQUE</span>
              </button>
            )}
          </nav>

          {/* "MON COMPTE" BUTTON (CENTERED AT THE END OF THE ROW) */}
          <div className="relative">
            {currentUserEmail ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setShowAccountMenu(!showAccountMenu)}
                  className="bg-white hover:bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3] px-3.5 py-1.5 rounded-full text-xs font-black shadow-2xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                >
                  <User className="w-3.5 h-3.5 text-[#E11D48]" />
                  <span>Mon Compte</span>
                  {isCreator && <span className="text-xs">👑</span>}
                  <ChevronDown className="w-3.5 h-3.5 text-stone-500" />
                </button>

                {/* DROPDOWN MENU FOR ACCOUNT */}
                {showAccountMenu && (
                  <div className="absolute right-0 sm:left-1/2 sm:-translate-x-1/2 top-full mt-2 w-56 bg-white border border-[#FFE3E8] rounded-2xl shadow-xl p-3 z-50 animate-fade-in text-left space-y-2">
                    <div className="px-2 py-1.5 bg-[#FFF0F3] rounded-xl border border-[#FECDD3]">
                      <p className="text-[10px] font-bold text-[#E11D48] uppercase tracking-wider">
                        {isCreator ? 'Compte Studio Admin' : 'Compte Membre'}
                      </p>
                      <p className="text-xs font-semibold text-slate-700 truncate" title={currentUserEmail}>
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
                )}
              </div>
            ) : (
              <button
                onClick={onOpenLoginModal}
                className="bg-white hover:bg-[#FFF0F3] text-[#E11D48] border border-[#FECDD3] px-3.5 py-1.5 rounded-full text-xs font-black shadow-2xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-[#E11D48]" />
                <span>Mon Compte</span>
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};
