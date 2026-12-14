import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Home,
  Sparkles,
  ShoppingBag,
  Gamepad2,
  ShieldCheck,
  Heart,
  Palette,
  ArrowRight,
  Mail,
} from 'lucide-react';
import { Category, CategoryItem } from '../types';
import { renderCategoryIcon, getCategoryColorConfig } from '../utils/categoryHelpers';
import { ShopTabRoute, navigateToPath } from '../../utils/appRouter';

interface SidebarDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  categories: CategoryItem[];
  onSelectCategory: (category: Category | 'all') => void;
  selectedCategory: Category | 'all';
  onOpenAdmin: () => void;
  isAdminLoggedIn: boolean;
  onSwitchToHome?: () => void;
  onSwitchToShop?: (tab?: ShopTabRoute) => void;
  onSwitchToMailClub?: () => void;
  onSwitchToGames?: () => void;
  onSwitchToContact?: () => void;
}

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  isOpen,
  onClose,
  categories,
  onSelectCategory,
  selectedCategory,
  onOpenAdmin,
  isAdminLoggedIn,
  onSwitchToHome,
  onSwitchToShop,
  onSwitchToMailClub,
  onSwitchToGames,
  onSwitchToContact,
}) => {
  const triggerNav = (cb?: () => void, fallbackPath?: string) => {
    onClose();
    if (cb) {
      cb();
    } else if (fallbackPath) {
      navigateToPath(fallbackPath);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#1B3A30]/35 backdrop-blur-xs z-50 transition-opacity"
          />

          {/* Drawer Menu */}
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 280 }}
            className="fixed inset-y-0 left-0 w-full max-w-xs sm:max-w-sm bg-white border-r border-[#D4E0DC] shadow-2xl z-50 flex flex-col overflow-y-auto"
            aria-label="Menu latéral Sticky and Kawaii"
          >
            {/* Drawer Header */}
            <div className="p-5 border-b border-[#D4E0DC] bg-[#FAF6EE] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 flex items-center justify-center">
                  <img
                    src="/assets/logo.png"
                    alt="Sticky and kawaii"
                    className="w-full h-auto object-contain"
                  />
                </div>
                <div>
                  <h2 className="font-editorial text-lg font-extrabold text-[#21463A]">
                    Sticky &amp; Kawaii
                  </h2>
                  <p className="text-[11px] text-[#5C534A] font-semibold">
                    Le Blog &amp; Coulisses de l&apos;Atelier
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-2 rounded-xl text-[#5C534A] hover:text-[#21463A] hover:bg-[#EEF6F3] transition-colors cursor-pointer"
                aria-label="Fermer le menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Sections */}
            <div className="p-5 space-y-6 flex-1">
              {/* All Blog Articles */}
              <div>
                <button
                  onClick={() => {
                    onSelectCategory('all');
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#21463A] text-white shadow-xs'
                      : 'text-[#21463A] hover:bg-[#EEF6F3]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Home className="w-4 h-4" />
                    <span>Tous les articles</span>
                  </div>
                  <ArrowRight className="w-4 h-4 opacity-70" />
                </button>
              </div>

              {/* Categories */}
              <div>
                <span className="text-[11px] font-bold text-[#7A6F65] uppercase tracking-wider block mb-2 px-1">
                  Catégories du blog
                </span>
                <div className="space-y-1.5">
                  {categories.map((cat) => {
                    const isSelected = selectedCategory === cat.name;
                    const colorCfg = getCategoryColorConfig(cat.color);
                    return (
                      <button
                        key={cat.id || cat.name}
                        onClick={() => {
                          onSelectCategory(cat.name);
                          onClose();
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#EEF6F3] border-[#21463A] text-[#21463A] shadow-xs'
                            : 'bg-white border-transparent hover:bg-[#FAF6EE] hover:border-[#D4E0DC] text-[#37433E]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 font-bold text-sm">
                            <span className={colorCfg.text}>
                              {renderCategoryIcon(cat.icon, 'w-4 h-4')}
                            </span>
                            <span>{cat.name}</span>
                          </div>
                          {isSelected && (
                            <span className="w-2 h-2 rounded-full bg-[#B82E3D]" />
                          )}
                        </div>
                        {cat.description && (
                          <p className="text-[11px] text-[#5C534A] mt-1 pl-6">
                            {cat.description}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Main Navigation Links (SPA) */}
              <div>
                <span className="text-[11px] font-bold text-[#7A6F65] uppercase tracking-wider block mb-2 px-1">
                  Explorer l&apos;Atelier
                </span>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => triggerNav(onSwitchToHome, '#accueil')}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-extrabold text-[#21463A] bg-[#FAF6EE] border border-[#E6D9C3] hover:bg-[#EEF6F3] tracking-[0.05em] uppercase transition-colors cursor-pointer"
                  >
                    <span>ACCUEIL</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C99A3B]" />
                  </button>

                  {/* Boutique with submenus */}
                  <div className="rounded-xl border border-[#D4E0DC] bg-[#F7FBF9] p-2.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => triggerNav(() => onSwitchToShop?.('all'), '/boutique')}
                      className="w-full flex items-center justify-between text-xs font-extrabold text-[#21463A] hover:text-[#B82E3D] tracking-[0.05em] uppercase px-1 py-1 cursor-pointer"
                    >
                      <span>BOUTIQUE</span>
                      <ShoppingBag className="w-3.5 h-3.5 text-[#B82E3D]" />
                    </button>
                    <div className="pl-2.5 border-l-2 border-[#D4E0DC] space-y-1 mt-1">
                      <button
                        type="button"
                        onClick={() => triggerNav(() => onSwitchToShop?.('all'), '/boutique')}
                        className="w-full flex items-center gap-2 text-xs font-semibold text-[#37433E] hover:text-[#B82E3D] py-1 cursor-pointer"
                      >
                        <Heart className="w-3 h-3 text-[#B82E3D]" />
                        <span>Tous les produits</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerNav(() => onSwitchToShop?.('collections_actuelles'), '/boutique/collections-actuelles')}
                        className="w-full flex items-center gap-2 text-xs font-semibold text-[#37433E] hover:text-[#B82E3D] py-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3 text-[#C99A3B]" />
                        <span>Collections actuelles</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerNav(() => onSwitchToShop?.('hors_collections'), '/boutique/hors-collections')}
                        className="w-full flex items-center gap-2 text-xs font-semibold text-[#37433E] hover:text-[#B82E3D] py-1 cursor-pointer"
                      >
                        <Palette className="w-3 h-3 text-[#21463A]" />
                        <span>Hors collections</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerNav(onSwitchToMailClub, '/mailclub')}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-extrabold text-[#21463A] hover:bg-[#EEF6F3] tracking-[0.05em] uppercase transition-colors cursor-pointer"
                  >
                    <span>LE MAIL CLUB</span>
                    <Mail className="w-3.5 h-3.5 text-[#C99A3B]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerNav(onSwitchToGames, '/jeux')}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-extrabold text-[#21463A] hover:bg-[#EEF6F3] tracking-[0.05em] uppercase transition-colors cursor-pointer"
                  >
                    <span>SALON DES JEUX</span>
                    <Gamepad2 className="w-3.5 h-3.5 text-[#21463A]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerNav(onSwitchToContact, '/contact')}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-extrabold text-[#21463A] hover:bg-[#EEF6F3] tracking-[0.05em] uppercase transition-colors cursor-pointer"
                  >
                    <span>ME CONTACTER</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                  </button>
                </div>
              </div>

              {/* Author Note */}
              <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#E6D9C3] text-[#4E3E2E]">
                <div className="flex items-start gap-2.5">
                  <Heart className="w-4 h-4 text-[#B82E3D] shrink-0 mt-0.5 fill-[#B82E3D]/20" />
                  <div className="text-xs">
                    <p className="font-bold text-[#21463A]">Le mot de Karine ✨</p>
                    <p className="text-[11px] text-[#5C534A] mt-0.5 leading-relaxed">
                      Chaque article est rédigé avec tendresse pour partager notre amour des stickers mignons et des loisirs créatifs !
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Drawer Footer / Admin (visible only when connected to BV) */}
            {isAdminLoggedIn && (
              <div className="p-4 border-t border-[#D4E0DC] bg-[#F7FBF9]">
                <button
                  onClick={() => {
                    onClose();
                    onOpenAdmin();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold bg-[#EEF6F3] hover:bg-[#DCECE6] text-[#21463A] border border-[#D4E0DC] transition-all cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#B82E3D]" />
                  <span>Studio Auteur (Blog)</span>
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
