import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  EyeOff,
  HelpCircle,
  Mail,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ShopFaqSettings, ShopStoreSettings } from '../../types';
import { ShopTabRoute, navigateToPath } from '../../utils/appRouter';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { useSiteTheme } from '../../utils/siteTheme';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import {
  CHRISTMAS_PAGE_BG,
  CandyCaneRibbonTrim,
  ChaletAwningStrip,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { resolveFaqSettings } from '../../data/defaultFaqContent';
import {
  AdminBvButton,
  DirectEditToggleButton,
  DirectPageToolbar,
  DirectText,
} from '../common/DirectEditPrimitives';

export interface ShopFaqPageProps {
  settings: ShopStoreSettings;
  currentUserEmail?: string | null;
  isSubscriber?: boolean;
  onSaveSettings?: (next: ShopStoreSettings) => Promise<void> | void;
  onSwitchToHome: () => void;
  onSwitchToShop: (tab?: ShopTabRoute) => void;
  onSwitchToMailClub: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToGames: () => void;
  onSwitchToAdvent: () => void;
  onSwitchToContact: () => void;
  onSwitchToBlog?: () => void;
  onSwitchToAccount?: () => void;
  onOpenAdminFaq?: () => void;
}

export const ShopFaqPage: React.FC<ShopFaqPageProps> = ({
  settings,
  currentUserEmail,
  isSubscriber,
  onSaveSettings,
  onSwitchToHome,
  onSwitchToShop,
  onSwitchToMailClub,
  onSwitchToPostOffice,
  onSwitchToGames,
  onSwitchToAdvent,
  onSwitchToContact,
  onSwitchToBlog,
  onSwitchToAccount,
  onOpenAdminFaq,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const isWinterTheme = siteTheme === 'noel' || siteTheme === 'hiver';
  const isAdmin = isAdminEmail(currentUserEmail);

  const savedFaq = useMemo(() => resolveFaqSettings(settings), [settings]);
  const [isDirectEditing, setIsDirectEditing] = useState(false);
  const [draftFaq, setDraftFaq] = useState<ShopFaqSettings>(() => resolveFaqSettings(settings));
  const [savingFaq, setSavingFaq] = useState(false);

  useEffect(() => {
    if (!isDirectEditing) {
      setDraftFaq(resolveFaqSettings(settings));
    }
  }, [settings, isDirectEditing]);

  const faq = isAdmin && isDirectEditing ? draftFaq : savedFaq;
  const editing = isAdmin && isDirectEditing && Boolean(onSaveSettings);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>(() => {
    const firstItem = faq.categories[0]?.items[0];
    return firstItem ? { [firstItem.id]: true } : {};
  });

  useEffect(() => {
    const firstItem = faq.categories[0]?.items[0];
    if (firstItem && Object.keys(openIds).length === 0) {
      setOpenIds({ [firstItem.id]: true });
    }
  }, [faq.categories]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSaveFaq = async () => {
    if (!onSaveSettings) return;
    setSavingFaq(true);
    try {
      const cleaned: ShopFaqSettings = {
        ...draftFaq,
        menuLabel: (draftFaq.menuLabel || '').trim() || 'Foire Aux Questions',
        eyebrow: (draftFaq.eyebrow || '').trim() || 'Foire aux questions',
        title: (draftFaq.title || '').trim() || 'Questions fréquentes',
        subtitle: (draftFaq.subtitle || '').trim(),
        categories: draftFaq.categories.map((cat, idx) => ({
          id: cat.id || `faq-cat-${idx + 1}`,
          title: cat.title.trim() || `Catégorie ${idx + 1}`,
          description: (cat.description || '').trim(),
          items: cat.items.map((it, itemIdx) => ({
            id: it.id || `faq-item-${idx + 1}-${itemIdx + 1}`,
            question: it.question.trim() || `Question ${itemIdx + 1}`,
            answer: it.answer.trim(),
          })),
        })),
        updatedAt: Date.now(),
      };
      await onSaveSettings({
        ...settings,
        faqSettings: cleaned,
        updatedAt: Date.now(),
      });
      setDraftFaq(cleaned);
      setIsDirectEditing(false);
    } finally {
      setSavingFaq(false);
    }
  };

  const filteredCategories = useMemo(() => {
    if (editing) {
      return faq.categories.filter((cat) => activeCategoryId === 'all' || cat.id === activeCategoryId);
    }
    const q = searchQuery.trim().toLowerCase();
    return faq.categories
      .filter((cat) => activeCategoryId === 'all' || cat.id === activeCategoryId)
      .map((cat) => {
        if (!q) return cat;
        const catMatch =
          cat.title.toLowerCase().includes(q) ||
          (cat.description || '').toLowerCase().includes(q);
        const matchingItems = catMatch
          ? cat.items
          : cat.items.filter(
              (item) =>
                item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q)
            );
        return { ...cat, items: matchingItems };
      })
      .filter((cat) => cat.items.length > 0);
  }, [faq.categories, activeCategoryId, searchQuery, editing]);

  const totalQuestions = useMemo(
    () => faq.categories.reduce((sum, cat) => sum + cat.items.length, 0),
    [faq.categories]
  );

  const canViewFaq = faq.enabled || isAdmin;

  return (
    <div
      className={`min-h-screen font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip ${CHRISTMAS_PAGE_BG}`}
    >
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenHome={onSwitchToHome}
        onOpenShop={onSwitchToShop}
        onOpenMailClub={onSwitchToMailClub}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenGames={onSwitchToGames}
        onOpenAdvent={onSwitchToAdvent}
        onOpenContact={onSwitchToContact}
        onOpenBlog={onSwitchToBlog}
        onOpenAccount={onSwitchToAccount}
      />

      {/* SOUS-MENU ÉDITORIAL UNIFIÉ (FAQ & BV) */}
      <div className="w-full bg-white/95 border-b border-[#D4E0DC] font-postal-sans z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            {faq.menuLabel || 'Foire Aux Questions'}
          </span>

          <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2">
            {isAdmin && onSaveSettings && (
              <DirectEditToggleButton
                editing={isDirectEditing}
                onClick={() => {
                  if (isDirectEditing) {
                    setIsDirectEditing(false);
                    setDraftFaq(resolveFaqSettings(settings));
                  } else {
                    setDraftFaq(resolveFaqSettings(settings));
                    setSearchQuery('');
                    setActiveCategoryId('all');
                    setIsDirectEditing(true);
                  }
                }}
              />
            )}
            {isAdmin && <AdminBvButton />}
          </div>
        </div>
      </div>

      {editing && (
        <DirectPageToolbar
          pageLabel="Foire Aux Questions"
          isSaving={savingFaq}
          onSave={handleSaveFaq}
          onCancel={() => {
            setDraftFaq(resolveFaqSettings(settings));
            setIsDirectEditing(false);
          }}
          extraActions={
            <>
              <button
                type="button"
                onClick={() =>
                  setDraftFaq((prev) => ({ ...prev, enabled: !prev.enabled }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  draftFaq.enabled
                    ? 'bg-emerald-600/25 text-emerald-200 border-emerald-400/50'
                    : 'bg-amber-500/25 text-amber-200 border-amber-400/50'
                }`}
              >
                {draftFaq.enabled ? 'Page activée' : 'Page désactivée'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setDraftFaq((prev) => ({ ...prev, showInMenu: !prev.showInMenu }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                  draftFaq.showInMenu
                    ? 'bg-white/15 text-white border-white/30'
                    : 'bg-white/5 text-white/65 border-white/15'
                }`}
              >
                {draftFaq.showInMenu ? 'Visible dans le menu' : 'Masquée du menu'}
              </button>
              {onOpenAdminFaq && (
                <button
                  type="button"
                  onClick={onOpenAdminFaq}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#FAF6EE] border border-white/20 text-xs font-semibold cursor-pointer"
                >
                  JSON (BV)
                </button>
              )}
            </>
          }
        />
      )}

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10 py-5 sm:py-8 space-y-6">
        {/* Admin draft preview banner when FAQ is still inactive */}
        {isAdmin && !faq.enabled && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50/95 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-950 font-medium">
              <EyeOff className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Mode aperçu admin :</strong> la page FAQ est actuellement désactivée pour les
                visiteurs.
              </span>
            </div>
            {editing ? (
              <button
                type="button"
                onClick={() => setDraftFaq((prev) => ({ ...prev, enabled: true }))}
                className="px-3.5 py-1.5 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>Activer la page FAQ</span>
              </button>
            ) : onOpenAdminFaq ? (
              <button
                type="button"
                onClick={onOpenAdminFaq}
                className="px-3.5 py-1.5 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Activer / Modifier dans Configuration</span>
              </button>
            ) : null}
          </div>
        )}

        {!canViewFaq ? (
          <section className="relative rounded-[26px] shadow-md border-2 border-[#C99A3B]/55 bg-gradient-to-b from-[#FFFDF9] via-[#FDF8EE] to-[#F7EFE0] overflow-hidden text-center">
            <ChaletAwningStrip />
            {isWinterTheme && (
              <div className="-mt-2">
                <FestivePineGarland className="h-12 sm:h-[60px]" />
              </div>
            )}
            <div className="px-6 py-12 space-y-4 max-w-lg mx-auto">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFF6E5] border border-[#DFC07A] flex items-center justify-center text-[#B82E3D]">
                <HelpCircle className="w-7 h-7" />
              </div>
              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1D3B31]">
                La FAQ arrive bientôt
              </h1>
              <p className="text-sm text-[#5C534A] leading-relaxed">
                Cette page est en cours de préparation à l’atelier. En attendant, n’hésite pas à me
                contacter directement pour toute question !
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => onSwitchToShop('all')}
                  className="px-5 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <ShoppingBag className="w-4 h-4 text-[#FBE192]" />
                  <span>Retour à la boutique</span>
                </button>
                <button
                  type="button"
                  onClick={onSwitchToContact}
                  className="px-5 py-2.5 rounded-xl bg-white hover:bg-[#FAF6EE] border border-[#D9C7A7] text-[#1D3B31] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#B82E3D]" />
                  <span>Me contacter</span>
                </button>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* CHRISTMAS CHALET HERO CARD */}
            <section
              className={`relative rounded-2xl sm:rounded-[26px] shadow-md overflow-hidden ${
                isNoel
                  ? 'border-2 border-[#C99A3B]/60 bg-gradient-to-b from-[#FFFDF9] via-[#FDF7EA] to-[#F7EEE0]'
                  : siteTheme === 'hiver'
                    ? 'border border-[#BFD6E8] bg-gradient-to-b from-[#FFFFFF] via-[#F4FAFD] to-[#EAF3F9]'
                    : 'border border-[#DCD0EE] bg-gradient-to-b from-[#FFFFFF] via-[#FAF7FE] to-[#F3ECFB]'
              }`}
            >
              <div className="relative w-full select-none overflow-hidden" aria-hidden="true">
                <ChaletAwningStrip />
                {isWinterTheme && (
                  <div className="-mt-2">
                    <FestivePineGarland className="h-12 sm:h-[60px]" />
                  </div>
                )}
              </div>

              {isWinterTheme && (
                <HollySprigCorner className="top-[70px] sm:top-[80px] right-2.5 sm:right-3 !w-8 !h-8 sm:!w-9 sm:!h-9 opacity-90" />
              )}

              {/* Subtle golden snowflakes along outer hero edges in Noël theme */}
              {isNoel && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 1000 220"
                  preserveAspectRatio="xMidYMid slice"
                  className="absolute inset-0 w-full h-full pointer-events-none select-none opacity-45"
                >
                  {[
                    { x: 58, y: 176, s: 0.95 },
                    { x: 942, y: 172, s: 1.0 },
                    { x: 890, y: 122, s: 0.65 },
                  ].map((sf, idx) => (
                    <g
                      key={idx}
                      transform={`translate(${sf.x}, ${sf.y}) scale(${sf.s})`}
                      stroke="#C99A3B"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    >
                      <line x1="0" y1="-11" x2="0" y2="11" />
                      <line x1="-11" y1="0" x2="11" y2="0" />
                      <line x1="-7.5" y1="-7.5" x2="7.5" y2="7.5" />
                      <line x1="7.5" y1="-7.5" x2="-7.5" y2="7.5" />
                    </g>
                  ))}
                </svg>
              )}

              <div className="relative z-10 px-4 sm:px-8 pt-2 pb-6 sm:pb-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pr-10 sm:pr-12">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="text-xs sm:text-[13px] font-semibold tracking-wide text-[#B82E3D] flex flex-wrap items-center gap-1.5">
                      {isNoel && !editing && (
                        <>
                          <span>Chalet de Noël</span>
                          <span className="text-[#C99A3B]" aria-hidden="true">
                            ·
                          </span>
                        </>
                      )}
                      <DirectText
                        editing={editing}
                        value={faq.eyebrow || ''}
                        placeholder="Foire aux questions"
                        onChange={(val) => setDraftFaq((prev) => ({ ...prev, eyebrow: val }))}
                        className="text-[#21463A]"
                      />
                    </div>
                    <DirectText
                      as="h1"
                      editing={editing}
                      value={faq.title || ''}
                      placeholder="Questions fréquentes"
                      onChange={(val) => setDraftFaq((prev) => ({ ...prev, title: val }))}
                      className="font-editorial text-2xl sm:text-4xl font-bold text-[#1D3B31] leading-tight"
                    />
                    {(faq.subtitle || editing) && (
                      <DirectText
                        as="p"
                        multiline
                        editing={editing}
                        value={faq.subtitle || ''}
                        placeholder="Sous-titre de la FAQ…"
                        onChange={(val) => setDraftFaq((prev) => ({ ...prev, subtitle: val }))}
                        className="text-xs sm:text-sm text-[#5C534A] leading-relaxed"
                      />
                    )}
                  </div>

                  {isAdmin && onOpenAdminFaq && !editing && (
                    <button
                      type="button"
                      onClick={onOpenAdminFaq}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#C99A3B]/55 text-[#21463A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap self-start sm:self-end shrink-0"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#B82E3D]" />
                      <span>Gérer la FAQ (JSON)</span>
                    </button>
                  )}
                </div>

                {/* Search & Category Filter Row */}
                <div className="pt-3 border-t border-[#E5D8C3] space-y-3">
                  <div className="relative w-full">
                    <Search className="w-4 h-4 text-[#7D746A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Rechercher un mot-clé (livraison, Mail Club, carte cadeau, retour...)"
                      className="w-full h-11 pl-10 pr-4 bg-white border border-[#DFD1B8] focus:border-[#B82E3D] rounded-xl text-xs sm:text-sm text-[#1E1B18] placeholder:text-[#8E8478] focus:outline-none select-text shadow-2xs"
                    />
                  </div>

                  {faq.categories.length > 1 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveCategoryId('all')}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                          activeCategoryId === 'all'
                            ? 'bg-[#21463A] text-white border-[#21463A] shadow-2xs'
                            : 'bg-white hover:bg-[#FAF4E8] text-[#1D3B31] border-[#E0D1B8]'
                        }`}
                      >
                        Toutes ({totalQuestions})
                      </button>
                      {faq.categories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setActiveCategoryId(cat.id)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                            activeCategoryId === cat.id
                              ? 'bg-[#B82E3D] text-white border-[#B82E3D] shadow-2xs'
                              : 'bg-white hover:bg-[#FAF4E8] text-[#1D3B31] border-[#E0D1B8]'
                          }`}
                        >
                          {cat.title} ({cat.items.length})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* FAQ CATEGORIES & ACCORDION CARDS */}
            {filteredCategories.length === 0 && !editing ? (
              <div className="bg-white border border-[#E5DDD0] rounded-3xl p-8 text-center space-y-3 shadow-2xs">
                <p className="font-editorial text-lg font-bold text-[#1D3B31]">
                  Aucune question ne correspond à « {searchQuery} »
                </p>
                <p className="text-xs sm:text-sm text-[#5C534A]">
                  Essaie un autre mot-clé ou écris-moi directement via le formulaire de contact.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategoryId('all');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE7D8] border border-[#DFD1B8] text-xs font-bold text-[#1D3B31] cursor-pointer"
                >
                  Afficher toutes les questions
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {filteredCategories.map((category, catIdx) => (
                  <section
                    key={category.id}
                    className={`rounded-3xl overflow-hidden shadow-sm ${
                      isNoel
                        ? 'bg-white border border-[#E4CFA8]'
                        : 'bg-white border border-[#E2DDD6]'
                    }`}
                  >
                    <div
                      className={`px-5 sm:px-7 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
                        isNoel
                          ? 'bg-gradient-to-r from-[#FDF8EE] via-[#FFFDF8] to-[#FDF5EA] border-[#EFE2C8]'
                          : 'bg-[#FAF8F5] border-[#EFE8DC]'
                      }`}
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="font-editorial text-lg sm:text-xl font-bold text-[#1D3B31] flex items-center gap-2">
                          <span
                            className={`w-6 h-6 rounded-lg inline-flex items-center justify-center text-xs font-extrabold shrink-0 ${
                              catIdx % 2 === 0
                                ? 'bg-[#B82E3D]/12 text-[#B82E3D] border border-[#B82E3D]/25'
                                : 'bg-[#21463A]/12 text-[#21463A] border border-[#21463A]/25'
                            }`}
                          >
                            {catIdx + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <DirectText
                              editing={editing}
                              value={category.title}
                              placeholder="Titre de la catégorie"
                              onChange={(val) =>
                                setDraftFaq((prev) => ({
                                  ...prev,
                                  categories: prev.categories.map((c) =>
                                    c.id === category.id ? { ...c, title: val } : c
                                  ),
                                }))
                              }
                            />
                          </div>
                        </div>
                        {(category.description || editing) && (
                          <div className="pl-8">
                            <DirectText
                              as="p"
                              editing={editing}
                              value={category.description || ''}
                              placeholder="Courte description de la catégorie (facultatif)…"
                              onChange={(val) =>
                                setDraftFaq((prev) => ({
                                  ...prev,
                                  categories: prev.categories.map((c) =>
                                    c.id === category.id ? { ...c, description: val } : c
                                  ),
                                }))
                              }
                              className="text-xs text-[#6E655C]"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-bold text-[#7D746A] whitespace-nowrap">
                          {category.items.length}{' '}
                          {category.items.length > 1 ? 'questions' : 'question'}
                        </span>
                        {editing && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftFaq((prev) => ({
                                  ...prev,
                                  categories: prev.categories.map((c) =>
                                    c.id === category.id
                                      ? {
                                          ...c,
                                          items: [
                                            ...c.items,
                                            {
                                              id: `faq-${Date.now()}`,
                                              question: 'Nouvelle question',
                                              answer: 'Ta réponse ici…',
                                            },
                                          ],
                                        }
                                      : c
                                  ),
                                }))
                              }
                              className="px-2.5 py-1 rounded-lg bg-[#21463A] hover:bg-[#17332A] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Question</span>
                            </button>
                            {faq.categories.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftFaq((prev) => ({
                                    ...prev,
                                    categories: prev.categories.filter((c) => c.id !== category.id),
                                  }))
                                }
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#C83E4D] border border-rose-200 cursor-pointer"
                                title="Supprimer cette catégorie"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="divide-y divide-[#F0E8DA]">
                      {category.items.map((item) => {
                        const isOpen = editing || Boolean(openIds[item.id]) || Boolean(searchQuery.trim());
                        return (
                          <div key={item.id} className="transition-colors">
                            {editing ? (
                              <div className="px-5 sm:px-7 py-4 flex items-center justify-between gap-3 bg-[#FFFBF4]">
                                <div className="flex-1 min-w-0">
                                  <DirectText
                                    editing
                                    value={item.question}
                                    placeholder="Intitulé de la question…"
                                    onChange={(val) =>
                                      setDraftFaq((prev) => ({
                                        ...prev,
                                        categories: prev.categories.map((c) =>
                                          c.id === category.id
                                            ? {
                                                ...c,
                                                items: c.items.map((it) =>
                                                  it.id === item.id ? { ...it, question: val } : it
                                                ),
                                              }
                                            : c
                                        ),
                                      }))
                                    }
                                    className="text-sm sm:text-[15px] font-bold text-[#B82E3D]"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftFaq((prev) => ({
                                      ...prev,
                                      categories: prev.categories.map((c) =>
                                        c.id === category.id
                                          ? {
                                              ...c,
                                              items: c.items.filter((it) => it.id !== item.id),
                                            }
                                          : c
                                      ),
                                    }))
                                  }
                                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#C83E4D] border border-rose-200 cursor-pointer shrink-0"
                                  title="Supprimer cette question"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => toggleItem(item.id)}
                                aria-expanded={isOpen}
                                className="w-full px-5 sm:px-7 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FFFBF4] transition-colors cursor-pointer"
                              >
                                <span
                                  className={`text-sm sm:text-[15px] font-bold leading-snug ${
                                    isOpen ? 'text-[#B82E3D]' : 'text-[#1E1B18]'
                                  }`}
                                >
                                  {item.question}
                                </span>
                                <span
                                  className={`w-7 h-7 rounded-lg shrink-0 inline-flex items-center justify-center border transition-all ${
                                    isOpen
                                      ? 'bg-[#B82E3D] text-white border-[#B82E3D] rotate-180'
                                      : 'bg-[#FAF6EE] text-[#21463A] border-[#E4D7C0]'
                                  }`}
                                >
                                  <ChevronDown className="w-4 h-4" />
                                </span>
                              </button>
                            )}

                            {isOpen && (
                              <div className="px-5 sm:px-7 pb-5 pt-0.5 text-xs sm:text-sm text-[#4A423B] leading-relaxed whitespace-pre-line select-text">
                                <div className="pl-3.5 border-l-2 border-[#D8B25D]/75">
                                  <DirectText
                                    as="div"
                                    multiline
                                    editing={editing}
                                    value={item.answer}
                                    placeholder="Réponse détaillée…"
                                    onChange={(val) =>
                                      setDraftFaq((prev) => ({
                                        ...prev,
                                        categories: prev.categories.map((c) =>
                                          c.id === category.id
                                            ? {
                                                ...c,
                                                items: c.items.map((it) =>
                                                  it.id === item.id ? { ...it, answer: val } : it
                                                ),
                                              }
                                            : c
                                        ),
                                      }))
                                    }
                                    className="text-xs sm:text-sm text-[#4A423B] leading-relaxed"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}

                {editing && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftFaq((prev) => ({
                          ...prev,
                          categories: [
                            ...prev.categories,
                            {
                              id: `faq-cat-${Date.now()}`,
                              title: 'Nouvelle catégorie',
                              description: '',
                              items: [
                                {
                                  id: `faq-${Date.now()}`,
                                  question: 'Première question de cette catégorie',
                                  answer: 'Ta réponse détaillée ici…',
                                },
                              ],
                            },
                          ],
                        }))
                      }
                      className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF6EE] border border-dashed border-[#C99A3B] text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Plus className="w-4 h-4 text-[#B82E3D]" />
                      <span>Ajouter une catégorie FAQ</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* CHRISTMAS CONTACT CALLOUT CARD */}
            <section
              className={`relative rounded-3xl overflow-hidden shadow-md ${
                isNoel
                  ? 'border-2 border-[#C99A3B]/60 bg-gradient-to-br from-[#FFFDF9] via-[#FDF5E7] to-[#F9ECE2]'
                  : 'border border-[#E5DDD0] bg-white'
              }`}
            >
              <CandyCaneRibbonTrim className="h-2" />
              {isNoel && <HollySprigCorner className="top-3 right-3 opacity-90" />}
              <div className="px-5 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-12 sm:pr-14">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#B82E3D] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#C99A3B]" />
                    <span>Besoin d’un coup de main ?</span>
                  </p>
                  <h3 className="font-editorial text-xl font-bold text-[#1D3B31]">
                    Tu n’as pas trouvé la réponse à ta question ?
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5C534A]">
                    Écris-moi directement, je te répondrai avec plaisir depuis l’atelier !
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onSwitchToContact}
                  className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#B82E3D] to-[#981F2D] hover:from-[#9F2433] hover:to-[#7E1824] text-white border border-[#E6C26E]/75 text-xs sm:text-sm font-bold shadow-sm inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer shrink-0 transition-all"
                >
                  <Mail className="w-4 h-4 text-[#FBE192]" />
                  <span>Me contacter</span>
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      <Footer settings={settings} />
    </div>
  );
};

