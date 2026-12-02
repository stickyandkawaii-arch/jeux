import React, { useState } from 'react';
import { PlusCircle, LayoutGrid, BarChart3, Users, Image as ImageIcon, Upload, LogOut, User, ChevronDown, Cloud, RefreshCw, DownloadCloud, RotateCcw, Sparkles, Menu, X, Mail, Calendar } from 'lucide-react';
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
  onManualCloudSync,
  onManualCloudRestore,
  isSyncingCloud = false,
  isRestoringCloud = false,
  lastSyncTime = null
}) => {
  const isCreator = isAdminEmail(currentUserEmail);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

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
      <OfficialShopHeader />

      {/* 2. STUDIO NAVIGATION BAR */}
      <div className="bg-[#F5EEFE] border-b border-[#FFE3E8] shadow-2xs py-2 sm:py-2.5 px-3 sm:px-6">
        <div className="max-w-7xl mx-auto">
          
          {/* A. NEW ULTRA-CLEAN MOBILE NAVIGATION BAR (sm:hidden) */}
          <div className="sm:hidden space-y-2">
            {/* Mobile Top Bar: Menu Button on Left + Account on Right */}
            <div className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-2xl border border-[#FFE3E8] shadow-xs">
              {/* Menu Toggle Button */}
              <button
                onClick={() => {
                  setIsMobileNavOpen(!isMobileNavOpen);
                  if (showAccountMenu) setShowAccountMenu(false);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-2xs active:scale-95 cursor-pointer border ${
                  isMobileNavOpen
                    ? 'bg-rose-600 text-white border-rose-700'
                    : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-950'
                }`}
              >
                {isMobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                <span>{isMobileNavOpen ? 'Fermer le menu' : 'Menu des jeux'}</span>
                <span className="text-[10px] bg-white/20 text-white px-1.5 py-0.2 rounded-full font-bold">
                  {gamesCount}
                </span>
              </button>

              {/* Right: Account Button */}
              <div className="flex items-center gap-1.5 shrink-0">
                {currentUserEmail ? (
                  <button
                    onClick={() => {
                      setShowAccountMenu(!showAccountMenu);
                      if (isMobileNavOpen) setIsMobileNavOpen(false);
                    }}
                    className="px-3 py-1.5 bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3] rounded-xl text-xs font-black shadow-2xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                    title="Mon Compte"
                  >
                    <User className="w-3.5 h-3.5 text-[#E11D48]" />
                    <span>Mon Compte</span>
                    {isCreator && <span className="text-[11px]">👑</span>}
                  </button>
                ) : (
                  <button
                    onClick={onOpenLoginModal}
                    className="px-3 py-1.5 bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] border border-[#FECDD3] rounded-xl text-xs font-black shadow-2xs transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-[#E11D48]" />
                    <span>Connexion</span>
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Account Menu Dropdown */}
            {showAccountMenu && (
              <div className="relative z-50">
                {renderAccountDropdown("right-0")}
              </div>
            )}

            {/* Mobile Navigation Drawer / Dropdown Panel */}
            {isMobileNavOpen && (
              <div className="bg-white rounded-2xl border-2 border-[#FFE3E8] p-3 shadow-xl space-y-2 animate-fade-in z-40">
                <div className="text-[10px] font-black uppercase text-purple-700 tracking-wider px-1 pb-1.5 border-b border-[#FFE3E8] flex items-center justify-between">
                  <span>Navigation Principale</span>
                  <span className="text-[10px] bg-purple-100 text-purple-900 px-2 py-0.5 rounded-full font-black">
                    {gamesCount} {gamesCount > 1 ? 'jeux disponibles' : 'jeu disponible'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-1.5 pt-1">
                  <button
                    onClick={() => {
                      setActiveTab('games');
                      setIsMobileNavOpen(false);
                    }}
                    className={`w-full p-2.5 rounded-xl text-xs font-black flex items-center justify-between transition-all cursor-pointer ${
                      activeTab === 'games'
                        ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs'
                        : 'bg-stone-50 hover:bg-[#FFF0F3] text-slate-700 border border-stone-200/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <LayoutGrid className="w-4 h-4" />
                      <span>STUDIO JEUX (Catalogue)</span>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      activeTab === 'games' ? 'bg-white text-[#E11D48]' : 'bg-[#FFE4E6] text-[#E11D48]'
                    }`}>
                      {gamesCount}
                    </span>
                  </button>

                  {isCreator ? (
                    <>
                      <button
                        onClick={() => {
                          setActiveTab('create');
                          setIsMobileNavOpen(false);
                        }}
                        className={`w-full p-2.5 rounded-xl text-xs font-black flex items-center gap-2.5 transition-all cursor-pointer ${
                          activeTab === 'create'
                            ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs'
                            : 'bg-stone-50 hover:bg-[#FFF0F3] text-slate-700 border border-stone-200/60'
                        }`}
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>CRÉER UN JEU</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveTab('stats');
                          setIsMobileNavOpen(false);
                        }}
                        className={`w-full p-2.5 rounded-xl text-xs font-black flex items-center gap-2.5 transition-all cursor-pointer ${
                          activeTab === 'stats'
                            ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs'
                            : 'bg-stone-50 hover:bg-[#FFF0F3] text-slate-700 border border-stone-200/60'
                        }`}
                      >
                        <BarChart3 className="w-4 h-4" />
                        <span>STATISTIQUES & RÉSULTATS</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveTab('uploader');
                          setIsMobileNavOpen(false);
                        }}
                        className={`w-full p-2.5 rounded-xl text-xs font-black flex items-center gap-2.5 transition-all cursor-pointer ${
                          activeTab === 'uploader'
                            ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs'
                            : 'bg-stone-50 hover:bg-[#FFF0F3] text-slate-700 border border-stone-200/60'
                        }`}
                      >
                        <Upload className="w-4 h-4" />
                        <span>UPLOAD D'IMAGES</span>
                      </button>

                      <button
                        onClick={() => {
                          setActiveTab('generator');
                          setIsMobileNavOpen(false);
                        }}
                        className={`w-full p-2.5 rounded-xl text-xs font-black flex items-center gap-2.5 transition-all cursor-pointer ${
                          activeTab === 'generator'
                            ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs'
                            : 'bg-stone-50 hover:bg-[#FFF0F3] text-slate-700 border border-stone-200/60'
                        }`}
                      >
                        <ImageIcon className="w-4 h-4" />
                        <span>GÉNÉRATEUR VISUELS</span>
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setActiveTab('dashboard');
                        setIsMobileNavOpen(false);
                      }}
                      className={`w-full p-2.5 rounded-xl text-xs font-black flex items-center gap-2.5 transition-all cursor-pointer ${
                        activeTab === 'dashboard'
                          ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs'
                          : 'bg-stone-50 hover:bg-[#FFF0F3] text-slate-700 border border-stone-200/60'
                      }`}
                    >
                      <Users className="w-4 h-4" />
                      <span>MON HISTORIQUE & SUCCÈS</span>
                    </button>
                  )}

                  {onSwitchToAdvent && (
                    <button
                      onClick={() => {
                        setIsMobileNavOpen(false);
                        onSwitchToAdvent();
                      }}
                      className="w-full p-2.5 rounded-xl text-xs font-black flex items-center gap-2.5 transition-all cursor-pointer bg-[#F2F7F4] hover:bg-[#E4EFE8] text-[#1B4332] border border-[#B6D0C0]"
                    >
                      <Calendar className="w-4 h-4 text-[#B91C1C]" />
                      <span>CALENDRIER DE L'AVENT</span>
                    </button>
                  )}

                  {onSwitchToPostOffice && (
                    <button
                      onClick={() => {
                        setIsMobileNavOpen(false);
                        onSwitchToPostOffice();
                      }}
                      className="w-full p-2.5 rounded-xl text-xs font-black flex items-center gap-2.5 transition-all cursor-pointer bg-[#FFF9F2] hover:bg-[#F5E6D3] text-[#8F2432] border border-[#E6D3BC]"
                    >
                      <Mail className="w-4 h-4 text-[#C83E4D]" />
                      <span>BUREAU DE POSTE (MAIL CLUB)</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* B. DESKTOP VIEW (hidden sm:flex): Single centered bar with unified tactile pill tabs */}
          <div className="hidden sm:flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
            <nav className="flex items-center gap-2 flex-wrap justify-center">
              <button
                onClick={() => setActiveTab('games')}
                className={`px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer ${
                  activeTab === 'games'
                    ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs ring-2 ring-[#FF758F]/25 scale-[1.02]'
                    : 'bg-white hover:bg-[#FFF0F3] text-slate-700 border border-[#FFE3E8] hover:text-[#E11D48]'
                }`}
              >
                <LayoutGrid className={`w-3.5 h-3.5 ${activeTab === 'games' ? 'text-white' : 'text-[#FF758F]'}`} />
                <span>STUDIO JEUX</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                  activeTab === 'games' ? 'bg-white text-[#E11D48]' : 'bg-[#FFE4E6] text-[#E11D48]'
                }`}>
                  {gamesCount}
                </span>
              </button>

              {isCreator ? (
                <>
                  <button
                    onClick={() => setActiveTab('create')}
                    className={`px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer ${
                      activeTab === 'create'
                        ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs ring-2 ring-[#FF758F]/25 scale-[1.02]'
                        : 'bg-white hover:bg-[#FFF0F3] text-slate-700 border border-[#FFE3E8] hover:text-[#E11D48]'
                    }`}
                  >
                    <PlusCircle className={`w-3.5 h-3.5 ${activeTab === 'create' ? 'text-white' : 'text-[#FF758F]'}`} />
                    <span>CRÉER</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('stats')}
                    className={`px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer ${
                      activeTab === 'stats'
                        ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs ring-2 ring-[#FF758F]/25 scale-[1.02]'
                        : 'bg-white hover:bg-[#FFF0F3] text-slate-700 border border-[#FFE3E8] hover:text-[#E11D48]'
                    }`}
                  >
                    <BarChart3 className={`w-3.5 h-3.5 ${activeTab === 'stats' ? 'text-white' : 'text-[#FF758F]'}`} />
                    <span>STATISTIQUES</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('uploader')}
                    className={`px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer ${
                      activeTab === 'uploader'
                        ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs ring-2 ring-[#FF758F]/25 scale-[1.02]'
                        : 'bg-white hover:bg-[#FFF0F3] text-slate-700 border border-[#FFE3E8] hover:text-[#E11D48]'
                    }`}
                  >
                    <Upload className={`w-3.5 h-3.5 ${activeTab === 'uploader' ? 'text-white' : 'text-[#FF758F]'}`} />
                    <span>UPLOAD</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('generator')}
                    className={`px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer ${
                      activeTab === 'generator'
                        ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs ring-2 ring-[#FF758F]/25 scale-[1.02]'
                        : 'bg-white hover:bg-[#FFF0F3] text-slate-700 border border-[#FFE3E8] hover:text-[#E11D48]'
                    }`}
                  >
                    <ImageIcon className={`w-3.5 h-3.5 ${activeTab === 'generator' ? 'text-white' : 'text-[#FF758F]'}`} />
                    <span>GÉNÉRATEUR</span>
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className={`px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer ${
                    activeTab === 'dashboard'
                      ? 'bg-gradient-to-r from-[#FF758F] to-[#FF5277] text-white shadow-xs ring-2 ring-[#FF758F]/25 scale-[1.02]'
                      : 'bg-white hover:bg-[#FFF0F3] text-slate-700 border border-[#FFE3E8] hover:text-[#E11D48]'
                  }`}
                >
                  <Users className={`w-3.5 h-3.5 ${activeTab === 'dashboard' ? 'text-white' : 'text-[#FF758F]'}`} />
                  <span>MON HISTORIQUE</span>
                </button>
              )}

              {onSwitchToAdvent && (
                <button
                  onClick={onSwitchToAdvent}
                  className="px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer bg-[#F2F7F4] hover:bg-[#E4EFE8] text-[#1B4332] border border-[#B6D0C0] whitespace-nowrap"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#B91C1C]" />
                  <span>CALENDRIER DE L'AVENT</span>
                </button>
              )}

              {onSwitchToPostOffice && (
                <button
                  onClick={onSwitchToPostOffice}
                  className="px-4 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer bg-[#FFF9F2] hover:bg-[#F5E6D3] text-[#8F2432] border border-[#E6D3BC] whitespace-nowrap"
                >
                  <Mail className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>BUREAU DE POSTE</span>
                </button>
              )}
            </nav>

            {/* Desktop "Mon Compte" Button */}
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
                    <ChevronDown className={`w-3.5 h-3.5 text-stone-500 transition-transform ${showAccountMenu ? 'rotate-180' : ''}`} />
                  </button>
                  {showAccountMenu && renderAccountDropdown("left-1/2 -translate-x-1/2")}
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
    </div>
  );
};
