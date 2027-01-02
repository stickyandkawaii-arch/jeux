import React, { useEffect, useState } from 'react';
import {
  Mail,
  MailOpen,
  Gamepad2,
  Sparkles,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Save,
  ImagePlus,
  RotateCcw,
  Plus,
  Trash2,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  User,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  HelpCircle,
  ListOrdered,
  LayoutGrid,
  AlertTriangle,
  Calendar,
  Lock,
  X,
  ShieldCheck,
} from 'lucide-react';
import {
  MailClubFormula,
  MailClubPageSettings,
  MailClubSectionId,
  ShopStoreSettings,
  ShopSubscriptionPlanType,
} from '../../types';
import {
  DEFAULT_MAIL_CLUB_IMAGES,
  DEFAULT_MAIL_CLUB_SECTION_ORDER,
  DEFAULT_MAIL_CLUB_SETTINGS,
} from '../../data/defaultMailClubSettings';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { navigateToPath } from '../../utils/appRouter';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import {
  CHRISTMAS_PAGE_BG,
  CandyCaneRibbonTrim,
  ChaletAwningStrip,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  computeMailClubDeliverySchedule,
  getDefaultFranceShippingCents,
  getMailClubPlanAmountCents,
  resolveMailClubShipmentWeightGrams,
} from '../../utils/mailClubEdition';
import { useSiteTheme } from '../../utils/siteTheme';
import { refreshDynamicMailClubHeroSubtitle } from '../../utils/seasonalNotices';
import {
  MailClubFormulasGrid,
  resolveFormulaPopupImageUrl,
} from './MailClubFormulasGrid';
import { MailClubEditionsShowcase } from './MailClubEditionsShowcase';
import {
  PublicMailClubEditionsResponse,
  fetchPublicMailClubEditions,
} from '../../utils/mailClubEditionsClient';
import {
  AdminBvButton,
  DirectEditToggleButton,
  DirectImageControls,
  DirectPageToolbar,
  DirectSectionFrame,
  DirectText,
} from '../common/DirectEditPrimitives';

interface MailClubPageProps {
  settings: MailClubPageSettings;
  storeSettings?: ShopStoreSettings;
  currentUserEmail: string;
  isSubscriber: boolean;
  onSaveSettings: (settings: MailClubPageSettings) => Promise<void> | void;
  onSwitchToGames: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToAccount?: () => void;
  onSwitchToAdvent?: () => void;
  onOpenLoginModal: () => void;
  onSubscribeFormula?: (
    formula: MailClubFormula,
    initialPlan?: ShopSubscriptionPlanType,
    editionContext?: { editionId?: string; editionMonthKey?: string }
  ) => void;
}

const ensureOrder = (rawOrder?: MailClubSectionId[]): MailClubSectionId[] => {
  const base = Array.isArray(rawOrder) ? rawOrder : [];
  const set = new Set<MailClubSectionId>();
  const res: MailClubSectionId[] = [];
  base.forEach((id) => {
    if (DEFAULT_MAIL_CLUB_SECTION_ORDER.includes(id) && !set.has(id)) {
      set.add(id);
      res.push(id);
    }
  });
  DEFAULT_MAIL_CLUB_SECTION_ORDER.forEach((id) => {
    if (!set.has(id)) {
      set.add(id);
      res.push(id);
    }
  });
  return res;
};

const ensureHidden = (rawHidden?: MailClubSectionId[]): MailClubSectionId[] => {
  if (!Array.isArray(rawHidden)) return [];
  return rawHidden.filter((id) => DEFAULT_MAIL_CLUB_SECTION_ORDER.includes(id));
};

interface SectionMeta {
  id: MailClubSectionId;
  label: string;
  badge: string;
  description: string;
  icon: React.ReactNode;
}

const SECTIONS_META: Record<MailClubSectionId, SectionMeta> = {
  hero: {
    id: 'hero',
    label: 'Bannière d’accueil (Hero)',
    badge: 'En-tête',
    description: 'Sur-titre, grand titre, présentation et visuel d’accueil du Mail Club',
    icon: <MailOpen className="w-4 h-4 text-[#C83E4D]" />,
  },
  what_is: {
    id: 'what_is',
    label: 'Qu’est-ce qu’un Mail Club ?',
    badge: 'Concept',
    description: 'Texte explicatif du concept papier et points forts avec coches',
    icon: <HelpCircle className="w-4 h-4 text-[#BE185D]" />,
  },
  principle: {
    id: 'principle',
    label: 'Principe d’abonnement (3 étapes)',
    badge: 'Étapes',
    description: 'Les 3 étapes clés entre l’atelier, la boîte aux lettres et les espaces interactifs',
    icon: <ListOrdered className="w-4 h-4 text-[#D97706]" />,
  },
  formulas: {
    id: 'formulas',
    label: 'Les deux formules d’abonnement',
    badge: 'Tarifs & Formules',
    description: 'Cartes détaillées des formules (La Lettre et Le Club) avec tarifs, contenus et boutons',
    icon: <Sparkles className="w-4 h-4 text-[#21463A]" />,
  },
  spaces: {
    id: 'spaces',
    label: 'Accès Bureau de Poste, Salon des Jeux & Espace Privé',
    badge: 'Passerelles',
    description: 'Cartes d’accès rapide vers le Bureau de Poste Virtuel, le Salon des Jeux et l’Espace Privé',
    icon: <Gamepad2 className="w-4 h-4 text-[#047857]" />,
  },
};

export const MailClubPage: React.FC<MailClubPageProps> = ({
  settings,
  storeSettings,
  currentUserEmail,
  isSubscriber,
  onSaveSettings,
  onSwitchToGames,
  onSwitchToPostOffice,
  onSwitchToAccount,
  onSwitchToAdvent,
  onSubscribeFormula,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);
  const siteTheme = useSiteTheme();

  const [editMode, setEditMode] = useState(false);
  const [previewDraft, setPreviewDraft] = useState(false);
  const [directSettingsSection, setDirectSettingsSection] =
    useState<MailClubSectionId | null>(null);
  const [draft, setDraft] = useState<MailClubPageSettings>(() => ({
    ...settings,
    sectionsOrder: ensureOrder(settings.sectionsOrder),
    hiddenSections: ensureHidden(settings.hiddenSections),
  }));
  const [isSaving, setIsSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [highlightsExpanded, setHighlightsExpanded] = useState(false);
  const [activeStepModalIdx, setActiveStepModalIdx] = useState<number | null>(null);
  const [editionsData, setEditionsData] = useState<PublicMailClubEditionsResponse | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicMailClubEditions().then((data) => {
      if (active && data) setEditionsData(data);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!editMode) {
      setDraft({
        ...settings,
        sectionsOrder: ensureOrder(settings.sectionsOrder),
        hiddenSections: ensureHidden(settings.hiddenSections),
      });
    }
  }, [settings, editMode]);

  const startEditing = () => {
    setDraft({
      ...JSON.parse(JSON.stringify(settings)),
      sectionsOrder: ensureOrder(settings.sectionsOrder),
      hiddenSections: ensureHidden(settings.hiddenSections),
      heroSubtitle: refreshDynamicMailClubHeroSubtitle(settings.heroSubtitle || ''),
    });
    setUploadError(null);
    setSaveNotice(null);
    setPreviewDraft(false);
    setDirectSettingsSection(null);
    setEditMode(true);
  };

  const handleUploadHeroImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1400, 0.86);
      setDraft((prev) => ({ ...prev, heroImageUrl: dataUrl, hideHeroImage: false }));
    } catch (err: any) {
      setUploadError(err?.message || 'Impossible de charger cette image.');
    }
  };

  const handleUploadFormulaImage = async (
    formulaIdx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1200, 0.86);
      setDraft((prev) => ({
        ...prev,
        formulas: prev.formulas.map((f, idx) =>
          idx === formulaIdx
            ? { ...f, imageUrl: dataUrl, hideImage: false, noPopupImage: false }
            : f
        ),
      }));
    } catch (err: any) {
      setUploadError(err?.message || 'Impossible de charger cette image.');
    }
  };

  const updateFormula = (idx: number, patch: Partial<MailClubFormula>) => {
    setDraft((prev) => ({
      ...prev,
      formulas: prev.formulas.map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    }));
  };

  // Section Ordering and Visibility helpers
  const moveSectionUp = (id: MailClubSectionId) => {
    setDraft((prev) => {
      const curOrder = ensureOrder(prev.sectionsOrder);
      const idx = curOrder.indexOf(id);
      if (idx <= 0) return prev;
      const nextOrder = [...curOrder];
      const temp = nextOrder[idx - 1];
      nextOrder[idx - 1] = nextOrder[idx];
      nextOrder[idx] = temp;
      return { ...prev, sectionsOrder: nextOrder };
    });
  };

  const moveSectionDown = (id: MailClubSectionId) => {
    setDraft((prev) => {
      const curOrder = ensureOrder(prev.sectionsOrder);
      const idx = curOrder.indexOf(id);
      if (idx < 0 || idx >= curOrder.length - 1) return prev;
      const nextOrder = [...curOrder];
      const temp = nextOrder[idx + 1];
      nextOrder[idx + 1] = nextOrder[idx];
      nextOrder[idx] = temp;
      return { ...prev, sectionsOrder: nextOrder };
    });
  };

  const hideSection = (id: MailClubSectionId) => {
    setDraft((prev) => {
      const curHidden = ensureHidden(prev.hiddenSections);
      if (curHidden.includes(id)) return prev;
      return { ...prev, hiddenSections: [...curHidden, id] };
    });
  };

  const restoreSection = (id: MailClubSectionId) => {
    setDraft((prev) => {
      const curHidden = ensureHidden(prev.hiddenSections);
      return { ...prev, hiddenSections: curHidden.filter((x) => x !== id) };
    });
  };

  const resetSectionsOrderAndVisibility = () => {
    setDraft((prev) => ({
      ...prev,
      sectionsOrder: [...DEFAULT_MAIL_CLUB_SECTION_ORDER],
      hiddenSections: [],
      hideScheduleBanner: false,
      hideShippingComparison: false,
      formulas: prev.formulas.map((f) => ({ ...f, hidden: false })),
    }));
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setUploadError(null);
    try {
      const cleaned: MailClubPageSettings = {
        ...draft,
        sectionsOrder: ensureOrder(draft.sectionsOrder),
        hiddenSections: ensureHidden(draft.hiddenSections),
        heroEyebrow: draft.heroEyebrow?.trim() || '',
        heroTitle: draft.heroTitle.trim() || DEFAULT_MAIL_CLUB_SETTINGS.heroTitle,
        heroSubtitle: draft.heroSubtitle.trim() || DEFAULT_MAIL_CLUB_SETTINGS.heroSubtitle,
        heroImageUrl: draft.hideHeroImage ? '' : (draft.heroImageUrl || ''),
        hideHeroImage: Boolean(draft.hideHeroImage),
        whatIsTitle: draft.whatIsTitle.trim() || DEFAULT_MAIL_CLUB_SETTINGS.whatIsTitle,
        whatIsText: draft.whatIsText.trim() || DEFAULT_MAIL_CLUB_SETTINGS.whatIsText,
        whatIsHighlightsTitle:
          draft.whatIsHighlightsTitle?.trim() ||
          DEFAULT_MAIL_CLUB_SETTINGS.whatIsHighlightsTitle ||
          'Ce que tu aimes dans le courrier du mois',
        whatIsHighlights: draft.whatIsHighlights.map((h) => h.trim()).filter(Boolean),
        principleTitle:
          draft.principleTitle.trim() || DEFAULT_MAIL_CLUB_SETTINGS.principleTitle,
        principleSubtitle: draft.principleSubtitle?.trim() || '',
        principleSteps: draft.principleSteps
          .map((s) => ({ title: s.title.trim(), description: s.description.trim() }))
          .filter((s) => s.title || s.description),
        formulasTitle:
          draft.formulasTitle.trim() || DEFAULT_MAIL_CLUB_SETTINGS.formulasTitle,
        formulasSubtitle: draft.formulasSubtitle?.trim() || '',
        formulas: draft.formulas.map((f, fIdx) => {
          const resolvedImg = resolveFormulaPopupImageUrl(f, fIdx);
          return {
            ...f,
            badge: f.badge?.trim() || '',
            name: f.name.trim() || 'Formule Mail Club',
            priceLabel: f.priceLabel.trim() || '',
            billingNote: f.billingNote?.trim() || '',
            description: f.description.trim() || '',
            imageUrl: resolvedImg,
            hideImage: !resolvedImg,
            noPopupImage: !resolvedImg,
            contents: f.contents.map((c) => c.trim()).filter(Boolean),
            ctaLabel: f.ctaLabel.trim() || 'Choisir cette formule',
            ctaUrl: f.ctaUrl.trim() || 'https://www.patreon.com/c/Stickyandkawaii62',
          };
        }),
        spacesTitle: draft.spacesTitle?.trim() || DEFAULT_MAIL_CLUB_SETTINGS.spacesTitle,
        spacesSubtitle:
          draft.spacesSubtitle?.trim() || DEFAULT_MAIL_CLUB_SETTINGS.spacesSubtitle,
        updatedAt: Date.now(),
      };
      await onSaveSettings(cleaned);
      setEditMode(false);
      setPreviewDraft(false);
      setDirectSettingsSection(null);
      setSaveNotice('La disposition et les modifications de la page ont été enregistrées avec succès.');
      setTimeout(() => setSaveNotice(null), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const isDirectEditing = isAdmin && editMode && !previewDraft;
  const activeData = isAdmin && editMode ? draft : settings;
  const activeOrder = ensureOrder(activeData.sectionsOrder);
  const activeHiddenSet = new Set(ensureHidden(activeData.hiddenSections));

  const heroSrc =
    !brokenImages.hero && (activeData.heroImageUrl || DEFAULT_MAIL_CLUB_IMAGES.hero);

  // =========================================================================
  // PUBLIC SECTION RENDERERS
  // =========================================================================

  const renderPublicHero = () => {
    const showHeroImage = !activeData.hideHeroImage && Boolean(heroSrc);

    const handleDirectHeroFile = async (file: File) => {
      setUploadError(null);
      try {
        const dataUrl = await compressImageFileToDataUrl(file, 1400, 0.86);
        setBrokenImages((p) => ({ ...p, hero: false }));
        setDraft((prev) => ({ ...prev, heroImageUrl: dataUrl, hideHeroImage: false }));
      } catch (err: any) {
        setUploadError(err?.message || 'Impossible de charger cette image.');
      }
    };

    return (
      <section className="relative bg-gradient-to-b from-[#FFFDF9] to-[#FAF4EC] border-2 border-[#C99A3B]/45 rounded-3xl overflow-hidden shadow-[0_12px_28px_rgba(33,70,58,0.08)]">
        <ChaletAwningStrip />
        <div
          className={`relative grid grid-cols-1 ${
            showHeroImage ? 'lg:grid-cols-12 gap-0 lg:gap-6' : ''
          } items-stretch`}
        >
          <HollySprigCorner className="bottom-2 right-2 sm:top-2.5 sm:bottom-auto sm:right-2.5 opacity-85 z-10" />
          <div
            className={`${
              showHeroImage ? 'lg:col-span-7' : 'w-full'
            } p-4 sm:p-10 flex flex-col justify-between space-y-4 sm:space-y-6 relative`}
          >
            <div className={`space-y-2.5 sm:space-y-3.5 sm:pr-12 ${showHeroImage ? 'max-w-xl' : 'w-full'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                {(activeData.heroEyebrow || isDirectEditing) && (
                  <DirectText
                    editing={isDirectEditing}
                    value={activeData.heroEyebrow || ''}
                    onChange={(v) => setDraft((p) => ({ ...p, heroEyebrow: v }))}
                    as="p"
                    placeholder="Sur-titre (ex : Sticky & Kawaii · Mail Club)"
                    className="text-[11px] sm:text-xs font-semibold text-[#C83E4D]"
                  />
                )}
                {!showHeroImage && isAdmin && !editMode && (
                  <div className="ml-auto">
                    <DirectEditToggleButton editing={false} onClick={startEditing} />
                  </div>
                )}
              </div>
              <DirectText
                editing={isDirectEditing}
                value={activeData.heroTitle}
                onChange={(v) => setDraft((p) => ({ ...p, heroTitle: v }))}
                as="h1"
                multiline
                placeholder="Titre principal du Mail Club"
                className={`font-editorial text-2xl sm:text-4xl font-semibold text-[#1E1B18] leading-tight ${
                  showHeroImage && !isDirectEditing ? 'text-balance' : ''
                }`}
              />
              <DirectText
                editing={isDirectEditing}
                value={
                  isDirectEditing
                    ? activeData.heroSubtitle
                    : refreshDynamicMailClubHeroSubtitle(activeData.heroSubtitle || '')
                }
                onChange={(v) => setDraft((p) => ({ ...p, heroSubtitle: v }))}
                as="p"
                multiline
                placeholder="Texte d’introduction..."
                className="text-xs sm:text-base text-[#5C534A] leading-relaxed"
              />
            </div>

            {!showHeroImage && isDirectEditing && (
              <div className="pt-1">
                <DirectImageControls
                  imageUrl={draft.heroImageUrl || ''}
                  hideImage={Boolean(draft.hideHeroImage)}
                  onUploadFile={handleDirectHeroFile}
                  onChangeUrl={(val) => {
                    setBrokenImages((p) => ({ ...p, hero: false }));
                    setDraft((p) => ({ ...p, heroImageUrl: val, hideHeroImage: false }));
                  }}
                  onResetDefault={() => {
                    setBrokenImages((p) => ({ ...p, hero: false }));
                    setDraft((p) => ({
                      ...p,
                      heroImageUrl: DEFAULT_MAIL_CLUB_IMAGES.hero,
                      hideHeroImage: false,
                    }));
                  }}
                  onToggleHide={(hide) =>
                    setDraft((p) => ({
                      ...p,
                      hideHeroImage: hide,
                      heroImageUrl: hide ? '' : (p.heroImageUrl || DEFAULT_MAIL_CLUB_IMAGES.hero),
                    }))
                  }
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-0.5 sm:pt-1">
              <a
                href="#formules-mail-club"
                onClick={(e) => {
                  e.preventDefault();
                  document
                    .getElementById('formules-mail-club')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-3.5 py-2 sm:px-5 sm:py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-[11px] sm:text-sm font-semibold rounded-lg sm:rounded-xl transition-colors inline-flex items-center gap-1.5 sm:gap-2 shadow-2xs"
              >
                <span>Découvrir les deux formules</span>
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </a>
              <button
                type="button"
                onClick={onSwitchToPostOffice}
                className="px-2.5 py-2 sm:px-4 sm:py-3 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-[11px] sm:text-sm font-semibold rounded-lg sm:rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5 sm:gap-2"
              >
                <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C83E4D]" />
                <span>Bureau de Poste</span>
              </button>
              <a
                href="/jeux"
                onClick={(e) => {
                  e.preventDefault();
                  onSwitchToGames();
                }}
                className="px-2.5 py-2 sm:px-4 sm:py-3 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-[11px] sm:text-sm font-semibold rounded-lg sm:rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5 sm:gap-2"
              >
                <Gamepad2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#21463A]" />
                <span>Salon des Jeux</span>
              </a>
            </div>
          </div>

          {showHeroImage && (
            <div className="relative lg:col-span-5 h-44 sm:h-64 lg:h-auto lg:min-h-[340px] bg-[#FAF7F2] border-t lg:border-t-0 lg:border-l border-[#E5DDD0] overflow-hidden">
              <img
                src={heroSrc as string}
                alt={activeData.heroTitle}
                referrerPolicy="no-referrer"
                onError={() => setBrokenImages((p) => ({ ...p, hero: true }))}
                className="w-full h-full object-cover object-[center_35%]"
              />

              {isDirectEditing ? (
                <div className="absolute inset-x-2.5 bottom-2.5 z-20">
                  <DirectImageControls
                    imageUrl={draft.heroImageUrl || ''}
                    hideImage={Boolean(draft.hideHeroImage)}
                    onUploadFile={handleDirectHeroFile}
                    onChangeUrl={(val) => {
                      setBrokenImages((p) => ({ ...p, hero: false }));
                      setDraft((p) => ({ ...p, heroImageUrl: val, hideHeroImage: false }));
                    }}
                    onResetDefault={() => {
                      setBrokenImages((p) => ({ ...p, hero: false }));
                      setDraft((p) => ({
                        ...p,
                        heroImageUrl: DEFAULT_MAIL_CLUB_IMAGES.hero,
                        hideHeroImage: false,
                      }));
                    }}
                    onToggleHide={(hide) =>
                      setDraft((p) => ({
                        ...p,
                        hideHeroImage: hide,
                        heroImageUrl: hide ? '' : (p.heroImageUrl || DEFAULT_MAIL_CLUB_IMAGES.hero),
                      }))
                    }
                  />
                </div>
              ) : isAdmin && !editMode ? (
                <div className="absolute bottom-2.5 right-2.5 sm:bottom-3 sm:right-3 z-10">
                  <DirectEditToggleButton editing={false} onClick={startEditing} />
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>
    );
  };

  const renderPublicWhatIs = () => (
    <section
      className={`relative rounded-3xl overflow-hidden shadow-[0_10px_28px_rgba(33,70,58,0.07)] ${
        siteTheme === 'noel'
          ? 'bg-gradient-to-b from-[#FCF7EE] via-[#FFFDF9] to-[#F7F3EA] border-2 border-[#C99A3B]/55'
          : 'bg-[#FFFDF9] border border-[#C99A3B]/40'
      }`}
    >
      <CandyCaneRibbonTrim />
      <HollySprigCorner className="top-3 right-3 opacity-80 z-10" />
      <HollySprigCorner className="bottom-2 right-2 opacity-45" />
      <div className="px-4 py-4 sm:px-9 sm:py-7 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 items-start relative z-10">
        <div className="lg:col-span-6 space-y-2 sm:space-y-3">
          <DirectText
            editing={isDirectEditing}
            value={activeData.whatIsTitle}
            onChange={(v) => setDraft((p) => ({ ...p, whatIsTitle: v }))}
            as="h2"
            multiline
            placeholder="Titre du concept"
            className="font-editorial text-xl sm:text-3xl font-semibold text-[#21463A] leading-tight"
          />
          <DirectText
            editing={isDirectEditing}
            value={activeData.whatIsText}
            onChange={(v) => setDraft((p) => ({ ...p, whatIsText: v }))}
            as="p"
            multiline
            placeholder="Texte explicatif du concept..."
            className="text-xs sm:text-base text-[#5C534A] leading-relaxed whitespace-pre-line"
          />
        </div>

        <div className="lg:col-span-6 bg-[#FAF4EC] border border-[#E5DDD0] rounded-2xl overflow-hidden relative z-10">
          {!isDirectEditing && (
            <div className="md:hidden">
              <button
                type="button"
                onClick={() => setHighlightsExpanded((prev) => !prev)}
                aria-expanded={highlightsExpanded}
                className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F3ECE2]/80 transition-colors"
              >
                <span className="text-xs font-semibold text-[#37322D]">
                  {activeData.whatIsHighlightsTitle ||
                    DEFAULT_MAIL_CLUB_SETTINGS.whatIsHighlightsTitle ||
                    'Ce que tu aimes dans le courrier du mois'}
                </span>
                <span className="w-7 h-7 rounded-lg bg-white border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center shrink-0 shadow-2xs">
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      highlightsExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {highlightsExpanded && (
                <div className="px-4 pb-4 pt-1 border-t border-[#E5DDD0]/70 animate-fade-in">
                  <ul className="space-y-2.5 pt-2.5">
                    {activeData.whatIsHighlights.map((highlight, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-xs text-[#37322D]"
                      >
                        <span className="w-5 h-5 rounded-md bg-white border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                        <span className="leading-snug">{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TABLETTE & ORDINATEUR (et toujours affiché en édition directe) */}
          <div className={`${isDirectEditing ? 'block' : 'hidden md:block'} p-5 sm:p-6 space-y-3.5`}>
            <DirectText
              editing={isDirectEditing}
              value={
                activeData.whatIsHighlightsTitle ??
                DEFAULT_MAIL_CLUB_SETTINGS.whatIsHighlightsTitle ??
                'Ce que tu aimes dans le courrier du mois'
              }
              onChange={(v) => setDraft((p) => ({ ...p, whatIsHighlightsTitle: v }))}
              as="p"
              placeholder="Titre des points clés"
              className="text-sm font-semibold text-[#37322D]"
            />
            <ul className="space-y-2.5">
              {activeData.whatIsHighlights.map((highlight, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-[#37322D]"
                >
                  <span className="w-5 h-5 rounded-md bg-white border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <DirectText
                      editing={isDirectEditing}
                      value={highlight}
                      onChange={(val) =>
                        setDraft((p) => ({
                          ...p,
                          whatIsHighlights: p.whatIsHighlights.map((h, i) =>
                            i === idx ? val : h
                          ),
                        }))
                      }
                      as="span"
                      placeholder="Point clé..."
                      className="leading-snug block"
                    />
                  </div>
                  {isDirectEditing && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          whatIsHighlights: p.whatIsHighlights.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1 text-[#C83E4D] hover:bg-[#FEF2F2] rounded cursor-pointer shrink-0"
                      title="Supprimer ce point"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {isDirectEditing && (
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    whatIsHighlights: [...p.whatIsHighlights, 'Nouveau point clé'],
                  }))
                }
                className="px-3 py-1.5 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#C83E4D]" />
                <span>Ajouter un point clé</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );

  const renderPublicPrinciple = () => (
    <section className="space-y-3 sm:space-y-5">
      <div className="w-full space-y-1 sm:space-y-1.5">
        <DirectText
          editing={isDirectEditing}
          value={activeData.principleTitle}
          onChange={(v) => setDraft((p) => ({ ...p, principleTitle: v }))}
          as="h2"
          placeholder="Titre du principe"
          className="font-editorial text-xl sm:text-3xl font-semibold text-[#21463A]"
        />
        {(activeData.principleSubtitle || isDirectEditing) && (
          <DirectText
            editing={isDirectEditing}
            value={activeData.principleSubtitle || ''}
            onChange={(v) => setDraft((p) => ({ ...p, principleSubtitle: v }))}
            as="p"
            placeholder="Sous-titre (optionnel)"
            className="text-xs sm:text-sm text-[#5C534A]"
          />
        )}
      </div>

      {/* MOBILE: 3 compact interactive buttons on 1 line opening a popup (hidden during inline editing) */}
      {!isDirectEditing && (
        <div className="grid grid-cols-3 gap-2 md:hidden">
          {activeData.principleSteps.map((step, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveStepModalIdx(idx)}
              className="bg-[#FFFDF9] hover:bg-[#FAF4EC] active:scale-95 border border-[#C99A3B]/45 hover:border-[#B82E3D] rounded-xl py-3 px-2 flex flex-col items-center justify-center text-center gap-1 shadow-2xs transition-all cursor-pointer"
            >
              <span
                className={`w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center ${
                  idx % 2 === 0 ? 'bg-[#B82E3D]' : 'bg-[#21463A]'
                }`}
              >
                {idx + 1}
              </span>
              <span className="text-xs font-bold text-[#1E1B18] leading-tight">
                Étape {idx + 1}
              </span>
              <span className="text-[10px] font-semibold text-[#B82E3D]">
                Découvrir →
              </span>
            </button>
          ))}
        </div>
      )}

      {/* DESKTOP (et toutes tailles en édition directe): 3 full cards side by side */}
      <div className={`${isDirectEditing ? 'grid grid-cols-1 md:grid-cols-3' : 'hidden md:grid md:grid-cols-3'} gap-5`}>
        {activeData.principleSteps.map((step, idx) => (
          <article
            key={idx}
            className="relative bg-[#FFFDF9] border border-[#C99A3B]/45 rounded-2xl p-6 space-y-2.5 shadow-[0_6px_18px_rgba(33,70,58,0.05)] min-w-0 overflow-hidden"
          >
            <div
              className={`absolute top-0 inset-x-0 h-1 ${
                idx % 2 === 0 ? 'bg-[#B82E3D]' : 'bg-[#21463A]'
              }`}
            />
            <HollySprigCorner className="bottom-1 right-1 opacity-35" />
            <DirectText
              editing={isDirectEditing}
              value={step.title}
              onChange={(val) =>
                setDraft((p) => ({
                  ...p,
                  principleSteps: p.principleSteps.map((s, i) =>
                    i === idx ? { ...s, title: val } : s
                  ),
                }))
              }
              as="h3"
              placeholder={`Étape ${idx + 1}`}
              className="font-editorial text-lg font-semibold text-[#21463A] leading-snug relative z-10"
            />
            <DirectText
              editing={isDirectEditing}
              value={step.description}
              onChange={(val) =>
                setDraft((p) => ({
                  ...p,
                  principleSteps: p.principleSteps.map((s, i) =>
                    i === idx ? { ...s, description: val } : s
                  ),
                }))
              }
              as="p"
              multiline
              placeholder="Description de l’étape..."
              className="text-sm text-[#5C534A] leading-relaxed relative z-10"
            />
          </article>
        ))}
      </div>
    </section>
  );

  const renderPublicFormulas = () => {
    const baseSchedule1m = computeMailClubDeliverySchedule(Date.now(), 1, activeData);
    const visibleFormulas = (activeData.formulas || []).filter((f) => !f.hidden);
    const minOneTimeFrShippingCents =
      visibleFormulas.length > 0
        ? Math.min(
            ...visibleFormulas.map((formula, idx) => {
              const weightGrams = resolveMailClubShipmentWeightGrams({
                formula,
                formulaIndex: idx,
                startMonthYearKey: baseSchedule1m.startMonthYearKey,
                storeSettings,
              });
              return getDefaultFranceShippingCents(storeSettings?.shippingRules, weightGrams);
            })
          )
        : getDefaultFranceShippingCents(storeSettings?.shippingRules, 0);
    return (
      <section
        id="formules-mail-club"
        className="bg-white border border-[#E7DEC8] rounded-3xl sm:rounded-[28px] p-3 sm:p-5 lg:p-6 shadow-[0_8px_28px_rgba(33,70,58,0.06)] space-y-3 sm:space-y-4 scroll-mt-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 border-b border-[#EFE8DC] pb-2.5">
          <div className="space-y-0.5 flex-1 min-w-0">
            <DirectText
              editing={isDirectEditing}
              value={activeData.formulasTitle}
              onChange={(v) => setDraft((p) => ({ ...p, formulasTitle: v }))}
              as="h2"
              placeholder="Titre des formules"
              className="font-editorial text-xl sm:text-3xl font-semibold text-[#21463A] leading-tight"
            />
            {(activeData.formulasSubtitle || isDirectEditing) && (
              <DirectText
                editing={isDirectEditing}
                value={activeData.formulasSubtitle || ''}
                onChange={(v) => setDraft((p) => ({ ...p, formulasSubtitle: v }))}
                as="p"
                placeholder="Sous-titre des formules (optionnel)"
                className="text-xs sm:text-sm text-[#5C534A]"
              />
            )}
          </div>

          {isAdmin && !editMode && (
            <DirectEditToggleButton
              editing={false}
              onClick={startEditing}
              label="Modifier les formules"
            />
          )}
        </div>

        {editionsData && !isDirectEditing ? (
          <MailClubEditionsShowcase
            editionsData={editionsData}
            mailClubSettings={activeData}
            storeSettings={storeSettings}
            onSubscribeFormula={onSubscribeFormula}
          />
        ) : (
          <>
            {/* M+1 EXPEDITION BANNER */}
            {!activeData.hideScheduleBanner && (
              <div className="bg-[#EEF6F3] border border-[#CBE0D8] rounded-xl sm:rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-[#21463A]">
                <span className="inline-flex items-center gap-1.5 sm:gap-2 font-semibold">
                  <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#B82E3D] shrink-0" />
                  <span>
                    Toute commande passée en <strong>{baseSchedule1m.purchaseMonthLabel}</strong> démarre avec le courrier de{' '}
                    <strong>{baseSchedule1m.startMonthLabel}</strong>.
                  </span>
                </span>
                <span className="font-postal-mono text-[10.5px] sm:text-[11px] font-bold bg-white/90 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border border-[#D4E0DC] text-[#21463A]">
                  Prochain courrier : {baseSchedule1m.startMonthLabel}
                </span>
              </div>
            )}

            {/* SHIPPING / PRICE DIFFERENCE EXPLANATION BANNER */}
            {!activeData.hideShippingComparison && (
              <div className="bg-[#FFF8EB] border border-[#E5C98B] rounded-xl sm:rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 text-[11px] sm:text-xs">
                <p className="font-bold text-[#7D4B08]">
                  💡 Pourquoi le tarif diffère entre Abonnement et Achat sans abonnement ?
                </p>
                <p className="text-[#5C534A] leading-snug mt-0.5">
                  <strong>Avec abonnement :</strong> frais d’envoi postaux <strong>inclus</strong> dans le prix mensuel (rien à ajouter au paiement).{' '}
                  <strong>Sans abonnement (1 mois) :</strong> frais d’envoi <strong>non inclus</strong> (ajoutés au paiement selon le pays, dès {formatPriceCents(minOneTimeFrShippingCents, 'EUR')} en France).
                </p>
              </div>
            )}

            <MailClubFormulasGrid
              mailClubSettings={activeData}
              storeSettings={storeSettings}
              isAdmin={isAdmin}
              editMode={isDirectEditing}
              onPatchFormula={(formulaId, formulaIndex, patch) => {
                setDraft((prev) => ({
                  ...prev,
                  formulas: (prev.formulas || []).map((f, i) =>
                    f.id === formulaId || i === formulaIndex ? { ...f, ...patch } : f
                  ),
                }));
              }}
              onUpdateFormulaImage={async (formulaId, formulaIndex, nextImageUrl) => {
                const nextFormulas = (activeData.formulas || []).map((f, i) =>
                  f.id === formulaId || i === formulaIndex
                    ? {
                        ...f,
                        imageUrl: nextImageUrl,
                        hideImage: !nextImageUrl,
                        noPopupImage: !nextImageUrl,
                        thumbnailCrop: nextImageUrl ? f.thumbnailCrop : undefined,
                      }
                    : f
                );
                const nextSettings: MailClubPageSettings = {
                  ...activeData,
                  formulas: nextFormulas,
                  updatedAt: Date.now(),
                };
                setDraft(nextSettings);
                if (!editMode) {
                  await onSaveSettings(nextSettings);
                }
              }}
              onUpdateFormulaCrop={async (formulaId, formulaIndex, nextCrop) => {
                const nextFormulas = (activeData.formulas || []).map((f, i) =>
                  f.id === formulaId || i === formulaIndex
                    ? { ...f, thumbnailCrop: nextCrop }
                    : f
                );
                const nextSettings: MailClubPageSettings = {
                  ...activeData,
                  formulas: nextFormulas,
                  updatedAt: Date.now(),
                };
                setDraft(nextSettings);
                if (!editMode) {
                  await onSaveSettings(nextSettings);
                }
              }}
              onSubscribeFormula={onSubscribeFormula}
            />
          </>
        )}
      </section>
    );
  };

  const renderPublicSpaces = () => (
    <section
      className={`relative rounded-3xl sm:rounded-[28px] overflow-hidden ${
        siteTheme === 'noel'
          ? 'bg-gradient-to-b from-[#FCF6EC] via-[#FFFDF9] to-[#F3F8F5] border-2 border-[#C99A3B]/55 shadow-[0_12px_30px_rgba(33,70,58,0.08)]'
          : siteTheme === 'hiver'
          ? 'bg-gradient-to-b from-[#F4FAFD] via-[#FFFFFF] to-[#EDF5FA] border border-[#BFD6E8] shadow-sm'
          : 'bg-gradient-to-b from-[#FAF7FE] via-[#FFFFFF] to-[#F5EFFC] border border-[#DCD0EE] shadow-sm'
      }`}
    >
      <CandyCaneRibbonTrim />
      <HollySprigCorner className="top-3 right-3 sm:top-4 sm:right-4 opacity-85 z-10" />
      <div className="p-4 sm:p-7 lg:p-8 space-y-4 sm:space-y-5 relative z-10">
        <div className="w-full space-y-1 pr-10">
          <DirectText
            editing={isDirectEditing}
            value={activeData.spacesTitle || 'L’expérience continue en ligne !'}
            onChange={(v) => setDraft((p) => ({ ...p, spacesTitle: v }))}
            as="h2"
            placeholder="Titre de la section"
            className="font-editorial text-xl sm:text-3xl font-semibold text-[#21463A]"
          />
          {(activeData.spacesSubtitle || isDirectEditing) && (
            <DirectText
              editing={isDirectEditing}
              value={activeData.spacesSubtitle || ''}
              onChange={(v) => setDraft((p) => ({ ...p, spacesSubtitle: v }))}
              as="p"
              placeholder="Sous-titre (optionnel)"
              className="text-xs sm:text-sm text-[#5C534A]"
            />
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-5">
          <div className="relative bg-white border border-[#B82E3D]/30 rounded-2xl p-4 sm:p-6 flex flex-col justify-between space-y-3 sm:space-y-4 shadow-[0_6px_18px_rgba(184,46,61,0.06)] min-w-0 overflow-hidden">
            <HollySprigCorner className="top-2 right-2 !w-8 !h-8 sm:!w-10 sm:!h-10 opacity-75" />
            <div className="space-y-2 relative z-10">
              <div className="flex items-center gap-3 pr-10">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FAF4EC] border border-[#E5DDD0] text-[#B82E3D] flex items-center justify-center shrink-0">
                  <MailOpen className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <h3 className="font-editorial text-base sm:text-xl font-semibold text-[#1E1B18] leading-snug">
                  Bureau de Poste Virtuel
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                Décachette les plis secrets du mois, ouvre les coffres à code avec les indices de ton courrier et télécharge tes récompenses exclusives.
              </p>
            </div>
            <button
              type="button"
              onClick={onSwitchToPostOffice}
              className="relative z-10 w-full py-2.5 px-3 sm:py-3 sm:px-4 bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap antialiased shadow-2xs"
            >
              <span>Bureau de Poste</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </div>

          <div className="relative bg-white border border-[#21463A]/30 rounded-2xl p-4 sm:p-6 flex flex-col justify-between space-y-3 sm:space-y-4 shadow-[0_6px_18px_rgba(33,70,58,0.06)] min-w-0 overflow-hidden">
            <HollySprigCorner className="top-2 right-2 !w-8 !h-8 sm:!w-10 sm:!h-10 opacity-75" />
            <div className="space-y-2 relative z-10">
              <div className="flex items-center gap-3 pr-10">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] flex items-center justify-center shrink-0">
                  <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <h3 className="font-editorial text-base sm:text-xl font-semibold text-[#21463A] leading-snug">
                  Salon des Jeux en ligne
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                Retrouve les jeux de mots, mots croisés, puzzles et énigmes gratuits ainsi que tous les jeux exclusifs débloqués avec ton abonnement.
              </p>
            </div>
            <a
              href="/jeux"
              onClick={(e) => {
                e.preventDefault();
                onSwitchToGames();
              }}
              className="relative z-10 w-full py-2.5 px-3 sm:py-3 sm:px-4 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap antialiased shadow-2xs"
            >
              <span>Salon des Jeux</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </a>
          </div>
        </div>

        {/* Espace Privé Mail Club integrated as a full-width companion banner below */}
        <div className="bg-white border border-[#DFD5C5] rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_4px_14px_rgba(30,27,24,0.04)] min-w-0">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FAF4EC] border border-[#E5DDD0] text-[#8A4F09] flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <h3 className="font-editorial text-base sm:text-lg font-semibold text-[#1E1B18] leading-snug">
                Espace Privé Mail Club
              </h3>
              <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                Retrouve aussi les visuels inédits, news de l’atelier et bonus éphémères du mois réservés aux abonnés directement depuis ton espace privé.
              </p>
            </div>
          </div>
          <a
            href="/mon-compte"
            onClick={(e) => {
              e.preventDefault();
              if (onSwitchToAccount) {
                onSwitchToAccount();
              } else {
                navigateToPath('/mon-compte');
              }
            }}
            className={`shrink-0 w-full sm:w-auto px-5 py-2.5 sm:py-3 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap antialiased shadow-2xs ${
              siteTheme === 'noel'
                ? 'bg-[#21463A] hover:bg-[#B82E3D]'
                : 'bg-[#1E1B18] hover:bg-[#B82E3D]'
            }`}
          >
            <span>Ouvrir mon Espace Privé</span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </a>
        </div>
      </div>
    </section>
  );

  const renderPublicSection = (sectionId: MailClubSectionId) => {
    switch (sectionId) {
      case 'hero':
        return renderPublicHero();
      case 'what_is':
        return renderPublicWhatIs();
      case 'principle':
        return renderPublicPrinciple();
      case 'formulas':
        return renderPublicFormulas();
      case 'spaces':
        return renderPublicSpaces();
      default:
        return null;
    }
  };

  // =========================================================================
  // SECTION EDITORS CONTENT
  // =========================================================================

  const renderHeroEditorContent = () => (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-3">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Sur-titre (Eyebrow)
          </label>
          <input
            type="text"
            value={draft.heroEyebrow || ''}
            onChange={(e) =>
              setDraft((p) => ({ ...p, heroEyebrow: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Titre principal
          </label>
          <input
            type="text"
            value={draft.heroTitle}
            onChange={(e) =>
              setDraft((p) => ({ ...p, heroTitle: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Texte d’introduction
          </label>
          <textarea
            rows={3}
            value={draft.heroSubtitle}
            onChange={(e) =>
              setDraft((p) => ({ ...p, heroSubtitle: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
          />
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <label className="block text-xs font-semibold text-[#37322D]">
          Visuel d’accueil
        </label>
        {draft.hideHeroImage ? (
          <div className="h-44 rounded-xl border border-dashed border-[#D6CEC2] bg-[#FAF7F2] flex flex-col items-center justify-center p-4 text-center space-y-2">
            <EyeOff className="w-6 h-6 text-[#A8A29E]" />
            <p className="text-xs font-semibold text-[#37322D]">
              Image supprimée
            </p>
            <p className="text-[11px] text-[#6E655B]">
              Le texte de présentation s’adapte automatiquement sur toute la largeur.
            </p>
          </div>
        ) : (
          <div className="h-44 rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2]">
            <img
              src={draft.heroImageUrl || DEFAULT_MAIL_CLUB_IMAGES.hero}
              alt="Aperçu bannière Mail Club"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <label className="px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Importer un visuel</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleUploadHeroImage}
              className="sr-only"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              setDraft((p) => ({
                ...p,
                heroImageUrl: DEFAULT_MAIL_CLUB_IMAGES.hero,
                hideHeroImage: false,
              }))
            }
            className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-semibold text-[#37322D] rounded-lg cursor-pointer hover:bg-[#EFEAE1]"
          >
            Image d’origine
          </button>
          {!draft.hideHeroImage && (
            <button
              type="button"
              onClick={() =>
                setDraft((p) => ({
                  ...p,
                  heroImageUrl: '',
                  hideHeroImage: true,
                }))
              }
              className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-[#C83E4D] rounded-lg cursor-pointer inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Supprimer l’image</span>
            </button>
          )}
        </div>
        <input
          type="url"
          value={draft.hideHeroImage ? '' : (draft.heroImageUrl || '')}
          onChange={(e) =>
            setDraft((p) => ({
              ...p,
              heroImageUrl: e.target.value,
              hideHeroImage: false,
            }))
          }
          placeholder="Ou URL de l’image (https://...)"
          className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
        />
      </div>
    </div>
  );

  const renderWhatIsEditorContent = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Titre de la section
          </label>
          <input
            type="text"
            value={draft.whatIsTitle}
            onChange={(e) =>
              setDraft((p) => ({ ...p, whatIsTitle: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Texte explicatif du concept
          </label>
          <textarea
            rows={5}
            value={draft.whatIsText}
            onChange={(e) =>
              setDraft((p) => ({ ...p, whatIsText: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs leading-relaxed"
          />
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Titre de l’encadré des points clés
          </label>
          <input
            type="text"
            value={
              draft.whatIsHighlightsTitle ??
              DEFAULT_MAIL_CLUB_SETTINGS.whatIsHighlightsTitle ??
              'Ce que tu aimes dans le courrier du mois'
            }
            onChange={(e) =>
              setDraft((p) => ({ ...p, whatIsHighlightsTitle: e.target.value }))
            }
            maxLength={240}
            placeholder="Ce que tu aimes dans le courrier du mois"
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
          />
        </div>

        <div className="flex items-center justify-between">
          <label className="block text-xs font-semibold text-[#37322D]">
            Points clés / Ce que contient le courrier
          </label>
          <button
            type="button"
            onClick={() =>
              setDraft((p) => ({
                ...p,
                whatIsHighlights: [...p.whatIsHighlights, 'Nouveau point clé'],
              }))
            }
            className="px-2.5 py-1 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Ajouter</span>
          </button>
        </div>

        <div className="space-y-2">
          {draft.whatIsHighlights.map((hl, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={hl}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((p) => ({
                    ...p,
                    whatIsHighlights: p.whatIsHighlights.map((h, i) =>
                      i === idx ? val : h
                    ),
                  }));
                }}
                className="flex-1 px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
              />
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    whatIsHighlights: p.whatIsHighlights.filter((_, i) => i !== idx),
                  }))
                }
                className="p-2 text-[#C83E4D] hover:bg-[#FEF2F2] rounded-lg cursor-pointer"
                aria-label="Supprimer ce point"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderPrincipleEditorContent = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Titre de la section
          </label>
          <input
            type="text"
            value={draft.principleTitle}
            onChange={(e) =>
              setDraft((p) => ({ ...p, principleTitle: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Sous-titre
          </label>
          <input
            type="text"
            value={draft.principleSubtitle || ''}
            onChange={(e) =>
              setDraft((p) => ({ ...p, principleSubtitle: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
          />
        </div>
      </div>

      <div className="space-y-3 pt-2">
        <label className="block text-xs font-semibold text-[#37322D]">
          Les étapes de l’abonnement
        </label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {draft.principleSteps.map((step, idx) => (
            <div
              key={idx}
              className="p-4 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#C83E4D] uppercase">
                  Étape {idx + 1}
                </span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                  Titre de l’étape
                </label>
                <input
                  type="text"
                  value={step.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((p) => ({
                      ...p,
                      principleSteps: p.principleSteps.map((s, i) =>
                        i === idx ? { ...s, title: val } : s
                      ),
                    }));
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#37322D] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={step.description}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((p) => ({
                      ...p,
                      principleSteps: p.principleSteps.map((s, i) =>
                        i === idx ? { ...s, description: val } : s
                      ),
                    }));
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderFormulasEditorContent = () => (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Titre de la section formules
          </label>
          <input
            type="text"
            value={draft.formulasTitle}
            onChange={(e) =>
              setDraft((p) => ({ ...p, formulasTitle: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#37322D] mb-1">
            Sous-titre
          </label>
          <input
            type="text"
            value={draft.formulasSubtitle || ''}
            onChange={(e) =>
              setDraft((p) => ({ ...p, formulasSubtitle: e.target.value }))
            }
            className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
          />
        </div>
      </div>

      {/* M+1 Issue Numbering Anchor */}
      <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#CBE0D8] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#21463A]">
              Numérotation des courriers (expédition toujours à M+1)
            </p>
            <p className="text-[11px] text-[#4A5A54]">
              Ex : le N° 1 est Janvier 2027 → un achat d’abonnement en décembre 2026 expédie le N° 1.
            </p>
          </div>
          <span className="text-[11px] font-bold text-[#21463A] bg-white px-3 py-1 rounded-lg border border-[#CBE0D8]">
            Aperçu aujourd’hui : {computeMailClubDeliverySchedule(Date.now(), 1, draft).summaryText}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block">
            <span className="block text-[11px] font-semibold text-[#37322D] mb-1">
              Mois du numéro de référence (1–12)
            </span>
            <input
              type="number"
              min={1}
              max={12}
              value={draft.firstIssueMonth ?? 1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  firstIssueMonth: Math.min(12, Math.max(1, Number(e.target.value) || 1)),
                }))
              }
              className="w-full px-3 py-1.5 bg-white border border-[#CBE0D8] rounded-lg text-xs font-postal-mono font-bold"
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold text-[#37322D] mb-1">
              Année du numéro de référence
            </span>
            <input
              type="number"
              min={2024}
              max={2035}
              value={draft.firstIssueYear ?? 2027}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  firstIssueYear: Math.max(2024, Number(e.target.value) || 2027),
                }))
              }
              className="w-full px-3 py-1.5 bg-white border border-[#CBE0D8] rounded-lg text-xs font-postal-mono font-bold"
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-semibold text-[#37322D] mb-1">
              Numéro attribué à ce mois
            </span>
            <input
              type="number"
              min={1}
              max={999}
              value={draft.firstIssueNumber ?? 1}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  firstIssueNumber: Math.max(1, Number(e.target.value) || 1),
                }))
              }
              className="w-full px-3 py-1.5 bg-white border border-[#CBE0D8] rounded-lg text-xs font-postal-mono font-bold"
            />
          </label>
        </div>
        <div className="pt-2 border-t border-[#CBE0D8] flex flex-wrap gap-4">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#21463A] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(draft.hideScheduleBanner)}
              onChange={(e) =>
                setDraft((p) => ({ ...p, hideScheduleBanner: e.target.checked }))
              }
              className="rounded border-[#CBE0D8] text-[#B82E3D]"
            />
            <span>Rendre invisible le bandeau d’expédition (M+1)</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#21463A] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(draft.hideShippingComparison)}
              onChange={(e) =>
                setDraft((p) => ({ ...p, hideShippingComparison: e.target.checked }))
              }
              className="rounded border-[#CBE0D8] text-[#B82E3D]"
            />
            <span>Rendre invisible l’explication différence de prix / frais de port</span>
          </label>
        </div>
      </div>

      <div className="space-y-6 pt-2">
        {draft.formulas.map((formula, idx) => {
          return (
            <div
              key={formula.id || idx}
              className={`p-5 rounded-2xl border ${
                formula.hidden
                  ? 'border-amber-300 bg-amber-50/35'
                  : formula.highlighted
                  ? 'border-[#C83E4D] bg-[#FAF7F2]'
                  : 'border-[#E5DDD0] bg-[#FAF7F2]/60'
              } space-y-4`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#C83E4D] text-white text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="font-editorial text-base font-semibold text-[#1E1B18]">
                    {formula.name || `Formule ${idx + 1}`}
                  </span>
                  {formula.hidden && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold inline-flex items-center gap-1">
                      <EyeOff className="w-3 h-3" />
                      Invisible
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => updateFormula(idx, { hidden: !formula.hidden })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                      formula.hidden
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900'
                    }`}
                  >
                    {formula.hidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Rendre visible</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Rendre invisible</span>
                      </>
                    )}
                  </button>

                  <label className="flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formula.highlighted)}
                      onChange={(e) =>
                        updateFormula(idx, { highlighted: e.target.checked })
                      }
                      className="rounded border-[#D6CEC2] text-[#C83E4D] focus:ring-[#C83E4D]"
                    />
                    <span>Mettre en avant</span>
                  </label>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-[#E5DDD0] flex flex-wrap items-center gap-4 text-xs">
                <span className="font-bold text-[#21463A]">Formats visibles sur cette carte :</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-[#1E1B18]">
                  <input
                    type="checkbox"
                    checked={formula.allowRecurringMonthly !== false}
                    onChange={(e) =>
                      updateFormula(idx, { allowRecurringMonthly: e.target.checked })
                    }
                    className="accent-[#21463A]"
                  />
                  <span>Abonnement mensuel (FDP inclus)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-[#1E1B18]">
                  <input
                    type="checkbox"
                    checked={formula.allowFixed1Month !== false}
                    onChange={(e) =>
                      updateFormula(idx, { allowFixed1Month: e.target.checked })
                    }
                    className="accent-[#21463A]"
                  />
                  <span>1 mois sans abo (+ FDP)</span>
                </label>
              </div>

              {/* Visuel de formule (ouvert en popup via le bouton "Découvrir le contenu du mois que tu recevras") */}
              {(() => {
                const resolvedImg = resolveFormulaPopupImageUrl(formula, idx);
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    {!resolvedImg ? (
                      <div className="sm:col-span-3 aspect-[4/3] rounded-xl border border-dashed border-[#D6CEC2] bg-white flex flex-col items-center justify-center p-2 text-center">
                        <EyeOff className="w-5 h-5 text-[#A8A29E] mb-1" />
                        <span className="text-[10px] font-semibold text-[#6E655B]">
                          Aucun visuel (affichera « Visuel du contenu du mois en attente »)
                        </span>
                      </div>
                    ) : (
                      <div className="sm:col-span-3 aspect-[4/3] rounded-xl overflow-hidden border border-[#D6CEC2] bg-white">
                        <img
                          src={resolvedImg}
                          alt={formula.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="sm:col-span-9 space-y-2">
                      <label className="block text-xs font-semibold text-[#37322D]">
                        Image du contenu du mois (s’ouvre en popup au clic sur « Découvrir le contenu du mois que tu recevras »)
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Charger un visuel</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleUploadFormulaImage(idx, e)}
                            className="sr-only"
                          />
                        </label>
                        {Boolean(resolvedImg) && (
                          <button
                            type="button"
                            onClick={() =>
                              updateFormula(idx, {
                                imageUrl: '',
                                hideImage: true,
                                noPopupImage: true,
                              })
                            }
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-[#C83E4D] rounded-lg cursor-pointer inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Retirer l’image (mettre en attente)</span>
                          </button>
                        )}
                      </div>
                      <input
                        type="url"
                        value={resolvedImg}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateFormula(idx, {
                            imageUrl: val,
                            hideImage: !val.trim(),
                            noPopupImage: !val.trim(),
                          });
                        }}
                        placeholder="Ou lien de l’image (https://...) — laisser vide pour afficher « Visuel en attente »"
                        className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Champs principaux */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Sur-titre / Badge
                  </label>
                  <input
                    type="text"
                    value={formula.badge || ''}
                    onChange={(e) => updateFormula(idx, { badge: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Nom de la formule
                  </label>
                  <input
                    type="text"
                    value={formula.name}
                    onChange={(e) => updateFormula(idx, { name: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Tarif affiché
                  </label>
                  <input
                    type="text"
                    value={formula.priceLabel}
                    onChange={(e) =>
                      updateFormula(idx, { priceLabel: e.target.value })
                    }
                    placeholder="Ex : 12 € / mois"
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-postal-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Mention livraison / rythme
                  </label>
                  <input
                    type="text"
                    value={formula.billingNote || ''}
                    onChange={(e) =>
                      updateFormula(idx, { billingNote: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Prix achat 1 mois sans abonnement (€) — optionnel
                  </label>
                  <input
                    type="number"
                    step="0.10"
                    min="0"
                    value={
                      typeof formula.oneMonthPriceCents === 'number' && formula.oneMonthPriceCents > 0
                        ? (formula.oneMonthPriceCents / 100).toFixed(2)
                        : ''
                    }
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      updateFormula(idx, {
                        oneMonthPriceCents:
                          Number.isFinite(val) && val > 0 ? Math.round(val * 100) : undefined,
                      });
                    }}
                    placeholder={`Défaut : ${(getMailClubPlanAmountCents(formula, 'fixed_1_month') / 100).toFixed(2)} €`}
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-postal-mono font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#37322D] mb-1">
                  Description de la formule
                </label>
                <textarea
                  rows={2}
                  value={formula.description}
                  onChange={(e) =>
                    updateFormula(idx, { description: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                />
              </div>

              {/* Contenus inclus */}
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Intitulé du bouton « Découvrir le contenu » (nb de produits)
                  </label>
                  <input
                    type="text"
                    value={formula.contentsLabel || ''}
                    onChange={(e) =>
                      updateFormula(idx, { contentsLabel: e.target.value })
                    }
                    placeholder={`Défaut : Découvrir les ${formula.contents.filter((c) => c.trim()).length} produit${formula.contents.filter((c) => c.trim()).length > 1 ? 's' : ''} inclus`}
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#37322D]">
                    Contenu de l’enveloppe
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      updateFormula(idx, {
                        contents: [...formula.contents, 'Nouvel élément inclus'],
                      })
                    }
                    className="px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer hover:bg-[#FAF7F2]"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Ajouter</span>
                  </button>
                </div>

                {formula.contents.map((line, lineIdx) => (
                  <div key={lineIdx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={line}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateFormula(idx, {
                          contents: formula.contents.map((c, cIdx) =>
                            cIdx === lineIdx ? val : c
                          ),
                        });
                      }}
                      className="flex-1 px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateFormula(idx, {
                          contents: formula.contents.filter(
                            (_, cIdx) => cIdx !== lineIdx
                          ),
                        })
                      }
                      className="p-1.5 text-[#C83E4D] hover:bg-[#FEF2F2] rounded-lg cursor-pointer"
                      aria-label="Supprimer cette ligne"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Mode d’abonnement
                  </label>
                  <select
                    value={formula.billingMode || 'sumup_recurring'}
                    onChange={(e) =>
                      updateFormula(idx, {
                        billingMode: e.target.value as 'sumup_recurring' | 'external',
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold"
                  >
                    <option value="sumup_recurring">Paiement mensuel SumUp sur le site</option>
                    <option value="external">Lien externe (Patreon, etc.)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Texte du bouton d’action
                  </label>
                  <input
                    type="text"
                    value={formula.ctaLabel}
                    onChange={(e) =>
                      updateFormula(idx, { ctaLabel: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Lien de secours (si mode externe)
                  </label>
                  <input
                    type="url"
                    value={formula.ctaUrl}
                    onChange={(e) => updateFormula(idx, { ctaUrl: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderSpacesEditorContent = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Titre de section
        </label>
        <input
          type="text"
          value={draft.spacesTitle || ''}
          onChange={(e) =>
            setDraft((p) => ({ ...p, spacesTitle: e.target.value }))
          }
          className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-[#37322D] mb-1">
          Sous-titre
        </label>
        <input
          type="text"
          value={draft.spacesSubtitle || ''}
          onChange={(e) =>
            setDraft((p) => ({ ...p, spacesSubtitle: e.target.value }))
          }
          className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
        />
      </div>
    </div>
  );

  const renderSectionEditorContent = (sectionId: MailClubSectionId) => {
    switch (sectionId) {
      case 'hero':
        return renderHeroEditorContent();
      case 'what_is':
        return renderWhatIsEditorContent();
      case 'principle':
        return renderPrincipleEditorContent();
      case 'formulas':
        return renderFormulasEditorContent();
      case 'spaces':
        return renderSpacesEditorContent();
      default:
        return null;
    }
  };

  const visibleActiveSections = activeOrder.filter((secId) => !activeHiddenSet.has(secId));
  const hiddenActiveSections = activeOrder.filter((secId) => activeHiddenSet.has(secId));



  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip`}>
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenMailClub={() => {
          setEditMode(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenGames={onSwitchToGames}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenAdvent={onSwitchToAdvent}
      />

      {/* 3-Zone Editorial Sub-Menu (Unifié Jeux / Poste / Mail Club) */}
      <div className="bg-white/95 border-b border-[#D4E0DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            Le Mail Club
          </span>

          <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2">
            {!isAdmin && currentUserEmail && (
              <span
                title={currentUserEmail}
                className="text-xs font-medium text-[#5C534A] hidden sm:flex items-center gap-1.5 max-w-[125px] sm:max-w-[180px]"
              >
                <User className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                <span className="truncate">{currentUserEmail}</span>
              </span>
            )}
            {isAdmin && (
              <>
                <DirectEditToggleButton
                  editing={editMode}
                  onClick={() => {
                    if (editMode) {
                      setEditMode(false);
                      setPreviewDraft(false);
                      setDirectSettingsSection(null);
                    } else {
                      startEditing();
                    }
                  }}
                />
                <AdminBvButton />
              </>
            )}
          </div>

          <nav className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-center gap-x-4 gap-y-2 sm:gap-x-6 pt-2.5 lg:pt-0 border-t border-[#E5DDD0]/70 lg:border-t-0 lg:overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => {
                setEditMode(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                !editMode
                  ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                  : 'hover:text-[#1E1B18]'
              }`}
            >
              Présentation & Formules
            </button>

            <button
              type="button"
              onClick={onSwitchToPostOffice}
              className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#1E1B18] flex items-center gap-1.5 transition-colors"
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>Bureau de Poste</span>
            </button>

            <a
              href="/jeux"
              onClick={(e) => {
                e.preventDefault();
                onSwitchToGames();
              }}
              className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#1E1B18] flex items-center gap-1.5 transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span>Salon des Jeux</span>
            </a>
          </nav>
        </div>
      </div>

      <FestivePineGarland />

      {isAdmin && editMode && (
        <DirectPageToolbar
          pageLabel="Le Mail Club"
          isSaving={isSaving}
          saveLabel="Enregistrer et publier"
          onSave={() => void handleSave()}
          onCancel={() => {
            setEditMode(false);
            setPreviewDraft(false);
            setDirectSettingsSection(null);
          }}
          extraActions={
            <>
              <button
                type="button"
                onClick={() => setPreviewDraft((p) => !p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  previewDraft
                    ? 'bg-[#C99A3B] text-[#1E1B18] border-[#C99A3B]'
                    : 'bg-white/10 hover:bg-white/20 text-[#FAF6EE] border-white/20'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{previewDraft ? 'Reprendre l’édition' : 'Aperçu visiteur'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(JSON.parse(JSON.stringify(DEFAULT_MAIL_CLUB_SETTINGS)));
                }}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-[#FAF6EE] border border-white/20 text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Textes par défaut</span>
              </button>
            </>
          }
        />
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-8 py-5 sm:py-8 space-y-6 sm:space-y-10">
        {saveNotice && (
          <div className="bg-white border border-emerald-200 rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-800 flex items-center gap-2 shadow-2xs animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}

        {uploadError && (
          <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold rounded-xl">
            {uploadError}
          </div>
        )}

        {isDirectEditing && hiddenActiveSections.length > 0 && (
          <div className="bg-amber-50/90 border border-amber-300 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-amber-900 inline-flex items-center gap-1.5">
                <EyeOff className="w-3.5 h-3.5" />
                <span>Blocs masqués :</span>
              </span>
              {hiddenActiveSections.map((secId) => (
                <button
                  key={secId}
                  type="button"
                  onClick={() => restoreSection(secId)}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 border border-amber-300 text-[#1E1B18] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3 text-emerald-700" />
                  <span>Réactiver « {SECTIONS_META[secId].badge} »</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={resetSectionsOrderAndVisibility}
              className="text-xs font-bold text-[#21463A] hover:underline cursor-pointer"
            >
              Tout réafficher (ordre d’origine)
            </button>
          </div>
        )}

        {/* LIVE PAGE PRESENTATION (ALWAYS RENDERED DIRECTLY) */}
        <div className="space-y-6 sm:space-y-10">
          {visibleActiveSections.map((secId, index) => (
            <DirectSectionFrame
              key={secId}
              editing={isDirectEditing}
              label={SECTIONS_META[secId].label}
              canMoveUp={index > 0}
              canMoveDown={index < visibleActiveSections.length - 1}
              onMoveUp={() => moveSectionUp(secId)}
              onMoveDown={() => moveSectionDown(secId)}
              onHide={() => hideSection(secId)}
              settingsOpen={directSettingsSection === secId}
              onOpenSettings={() =>
                setDirectSettingsSection((cur) => (cur === secId ? null : secId))
              }
              settingsPanel={renderSectionEditorContent(secId)}
            >
              {renderPublicSection(secId)}
            </DirectSectionFrame>
          ))}

          {/* EMPTY STATE IF ALL SECTIONS HIDDEN */}
          {visibleActiveSections.length === 0 && (
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-12 text-center space-y-4 shadow-2xs">
              <MailOpen className="w-12 h-12 text-[#C83E4D] mx-auto opacity-70" />
              <h2 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                Toutes les sections sont actuellement masquées
              </h2>
              <p className="text-sm text-[#5C534A] max-w-md mx-auto">
                Aucune section n'est actuellement visible sur cette page. Tu peux réactiver les sections depuis le mode édition.
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    resetSectionsOrderAndVisibility();
                    startEditing();
                  }}
                  className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-xl cursor-pointer shadow-2xs"
                >
                  Réinitialiser les sections par défaut
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      {/* POPUP MODAL POUR LES ÉTAPES SUR MOBILE */}
      {activeStepModalIdx !== null &&
        activeData.principleSteps[activeStepModalIdx] && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-fade-in"
            onClick={() => setActiveStepModalIdx(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mailclub-step-modal-title"
          >
            <div
              className="w-full max-w-md bg-white border border-[#E5DDD0] rounded-2xl shadow-xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 bg-[#FAF7F2] border-b border-[#E5DDD0] flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#C83E4D]">
                  <span className="w-6 h-6 rounded-full bg-[#C83E4D] text-white text-xs font-bold flex items-center justify-center">
                    {activeStepModalIdx + 1}
                  </span>
                  <span>
                    Étape {activeStepModalIdx + 1} sur{' '}
                    {activeData.principleSteps.length}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveStepModalIdx(null)}
                  className="p-1.5 rounded-lg bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] cursor-pointer transition-colors"
                  aria-label="Fermer la fenêtre"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 sm:p-6 space-y-2.5">
                <h3
                  id="mailclub-step-modal-title"
                  className="font-editorial text-base sm:text-lg font-semibold text-[#1E1B18] leading-snug"
                >
                  {activeData.principleSteps[activeStepModalIdx].title}
                </h3>
                <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                  {activeData.principleSteps[activeStepModalIdx].description}
                </p>
              </div>

              <div className="px-5 py-3.5 bg-[#FAF7F2] border-t border-[#E5DDD0] flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={activeStepModalIdx === 0}
                  onClick={() =>
                    setActiveStepModalIdx((prev) =>
                      prev !== null && prev > 0 ? prev - 1 : prev
                    )
                  }
                  className="px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#EFEAE1] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-[#37322D] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Précédent</span>
                </button>

                {activeStepModalIdx < activeData.principleSteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveStepModalIdx((prev) =>
                        prev !== null ? prev + 1 : prev
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <span>Étape suivante</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveStepModalIdx(null)}
                    className="px-4 py-2 rounded-xl bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Fermer
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

      <Footer />
      <ScrollToTopButton />
    </div>
  );
};
