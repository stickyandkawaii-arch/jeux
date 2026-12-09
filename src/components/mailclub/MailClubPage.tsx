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
  Sliders,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  MailClubFormula,
  MailClubPageSettings,
  MailClubSectionId,
} from '../../types';
import {
  DEFAULT_MAIL_CLUB_IMAGES,
  DEFAULT_MAIL_CLUB_SECTION_ORDER,
  DEFAULT_MAIL_CLUB_SETTINGS,
} from '../../data/defaultMailClubSettings';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import {
  CHRISTMAS_PAGE_BG,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';

interface MailClubPageProps {
  settings: MailClubPageSettings;
  currentUserEmail: string;
  isSubscriber: boolean;
  onSaveSettings: (settings: MailClubPageSettings) => Promise<void> | void;
  onSwitchToGames: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToAdvent?: () => void;
  onOpenLoginModal: () => void;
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
    label: 'Accès Bureau de Poste & Salon des Jeux',
    badge: 'Passerelles',
    description: 'Cartes d’accès rapide vers le Bureau de Poste Virtuel et le Salon des Jeux',
    icon: <Gamepad2 className="w-4 h-4 text-[#047857]" />,
  },
};

export const MailClubPage: React.FC<MailClubPageProps> = ({
  settings,
  currentUserEmail,
  isSubscriber,
  onSaveSettings,
  onSwitchToGames,
  onSwitchToPostOffice,
  onSwitchToAdvent,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);

  const [editMode, setEditMode] = useState(false);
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
    });
    setUploadError(null);
    setSaveNotice(null);
    setEditMode(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
          idx === formulaIdx ? { ...f, imageUrl: dataUrl, hideImage: false } : f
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

  const deleteSection = (id: MailClubSectionId) => {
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
        formulas: draft.formulas.map((f) => ({
          ...f,
          badge: f.badge?.trim() || '',
          name: f.name.trim() || 'Formule Mail Club',
          priceLabel: f.priceLabel.trim() || '',
          billingNote: f.billingNote?.trim() || '',
          description: f.description.trim() || '',
          imageUrl: f.hideImage ? '' : (f.imageUrl || ''),
          hideImage: Boolean(f.hideImage),
          contents: f.contents.map((c) => c.trim()).filter(Boolean),
          ctaLabel: f.ctaLabel.trim() || 'Choisir cette formule',
          ctaUrl: f.ctaUrl.trim() || 'https://www.patreon.com/c/Stickyandkawaii62',
        })),
        spacesTitle: draft.spacesTitle?.trim() || DEFAULT_MAIL_CLUB_SETTINGS.spacesTitle,
        spacesSubtitle:
          draft.spacesSubtitle?.trim() || DEFAULT_MAIL_CLUB_SETTINGS.spacesSubtitle,
        updatedAt: Date.now(),
      };
      await onSaveSettings(cleaned);
      setEditMode(false);
      setSaveNotice('La disposition et les modifications de la page ont été enregistrées avec succès.');
      setTimeout(() => setSaveNotice(null), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const activeData = settings;
  const activeOrder = ensureOrder(activeData.sectionsOrder);
  const activeHiddenSet = new Set(ensureHidden(activeData.hiddenSections));

  const draftOrder = ensureOrder(draft.sectionsOrder);
  const draftHiddenSet = new Set(ensureHidden(draft.hiddenSections));

  const heroSrc =
    !brokenImages.hero && (activeData.heroImageUrl || DEFAULT_MAIL_CLUB_IMAGES.hero);

  // =========================================================================
  // PUBLIC SECTION RENDERERS
  // =========================================================================

  const renderPublicHero = () => {
    const showHeroImage = !activeData.hideHeroImage && Boolean(heroSrc);

    return (
      <section
        className={`relative grid grid-cols-1 ${
          showHeroImage ? 'lg:grid-cols-12 gap-0 lg:gap-6' : ''
        } items-stretch bg-white border border-[#D4E0DC] rounded-2xl overflow-hidden shadow-2xs`}
      >
        <HollySprigCorner className="top-3 right-3 opacity-80 z-10" />
        <div
          className={`${
            showHeroImage ? 'lg:col-span-7' : 'w-full'
          } p-4 sm:p-10 flex flex-col justify-between space-y-4 sm:space-y-6 relative`}
        >
          <div className={`space-y-2.5 sm:space-y-3.5 ${showHeroImage ? 'max-w-xl' : 'w-full'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              {activeData.heroEyebrow && (
                <p className="text-[11px] sm:text-xs font-semibold text-[#C83E4D]">
                  {activeData.heroEyebrow}
                </p>
              )}
              {!showHeroImage && isAdmin && (
                <button
                  type="button"
                  onClick={startEditing}
                  className="ml-auto px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-[11px] sm:text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span>Modifier la page</span>
                </button>
              )}
            </div>
            <h1
              className={`font-editorial text-2xl sm:text-4xl font-semibold text-[#1E1B18] leading-tight ${
                showHeroImage ? 'text-balance' : ''
              }`}
            >
              {activeData.heroTitle}
            </h1>
            <p className="text-xs sm:text-base text-[#5C534A] leading-relaxed">
              {activeData.heroSubtitle}
            </p>
          </div>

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
              href="https://jeux.stickyandkawaii.eu/"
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

            {isAdmin && (
              <button
                type="button"
                onClick={startEditing}
                className="absolute bottom-2.5 right-2.5 sm:bottom-3 sm:right-3 px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[#1E1B18]/90 hover:bg-[#C83E4D] text-white text-[11px] sm:text-xs font-semibold rounded-lg sm:rounded-xl shadow-md transition-colors cursor-pointer flex items-center gap-1.5 backdrop-blur-xs"
              >
                <Edit3 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Modifier la page</span>
              </button>
            )}
          </div>
        )}
      </section>
    );
  };

  const renderPublicWhatIs = () => (
    <section className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 items-start shadow-2xs">
      <div className="lg:col-span-6 space-y-2.5 sm:space-y-3">
        <p className="text-[11px] sm:text-xs font-semibold text-[#C83E4D]">
          Le concept papier
        </p>
        <h2 className="font-editorial text-xl sm:text-3xl font-semibold text-[#1E1B18]">
          {activeData.whatIsTitle}
        </h2>
        <p className="text-xs sm:text-base text-[#5C534A] leading-relaxed whitespace-pre-line">
          {activeData.whatIsText}
        </p>
      </div>

      <div className="lg:col-span-6 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl sm:rounded-2xl overflow-hidden">
        {/* SMARTPHONE UNIQUEMENT (< md) : liste dépliante */}
        <div className="md:hidden">
          <button
            type="button"
            onClick={() => setHighlightsExpanded((prev) => !prev)}
            aria-expanded={highlightsExpanded}
            className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F3ECE2]/80 transition-colors"
          >
            <span className="text-xs font-semibold text-[#37322D]">
              Ce que tu aimes dans le courrier du mois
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

        {/* TABLETTE & ORDINATEUR (md+) : toujours affiché */}
        <div className="hidden md:block p-5 sm:p-6 space-y-3.5">
          <p className="text-sm font-semibold text-[#37322D]">
            Ce que tu aimes dans le courrier du mois
          </p>
          <ul className="space-y-2.5">
            {activeData.whatIsHighlights.map((highlight, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-sm text-[#37322D]"
              >
                <span className="w-5 h-5 rounded-md bg-white border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <Check className="w-3.5 h-3.5" />
                </span>
                <span className="leading-snug">{highlight}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );

  const renderPublicPrinciple = () => (
    <section className="space-y-3 sm:space-y-5">
      <div className="max-w-2xl space-y-1 sm:space-y-1.5">
        <h2 className="font-editorial text-xl sm:text-3xl font-semibold text-[#1E1B18]">
          {activeData.principleTitle}
        </h2>
        {activeData.principleSubtitle && (
          <p className="text-xs sm:text-sm text-[#5C534A]">{activeData.principleSubtitle}</p>
        )}
      </div>

      {/* MOBILE: 3 compact interactive buttons on 1 line opening a popup */}
      <div className="grid grid-cols-3 gap-2 md:hidden">
        {activeData.principleSteps.map((step, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setActiveStepModalIdx(idx)}
            className="bg-white hover:bg-[#FAF7F2] active:scale-95 border border-[#E5DDD0] hover:border-[#C83E4D] rounded-xl py-3 px-2 flex flex-col items-center justify-center text-center gap-1 shadow-2xs transition-all cursor-pointer"
          >
            <span className="w-6 h-6 rounded-full bg-[#C83E4D] text-white text-xs font-bold flex items-center justify-center">
              {idx + 1}
            </span>
            <span className="text-xs font-bold text-[#1E1B18] leading-tight">
              Étape {idx + 1}
            </span>
            <span className="text-[10px] font-semibold text-[#C83E4D]">
              Découvrir →
            </span>
          </button>
        ))}
      </div>

      {/* DESKTOP: 3 full cards side by side */}
      <div className="hidden md:grid md:grid-cols-3 gap-5">
        {activeData.principleSteps.map((step, idx) => (
          <article
            key={idx}
            className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-2.5 shadow-2xs min-w-0"
          >
            <h3 className="font-editorial text-lg font-semibold text-[#1E1B18] leading-snug">
              {step.title}
            </h3>
            <p className="text-sm text-[#5C534A] leading-relaxed">
              {step.description}
            </p>
          </article>
        ))}
      </div>
    </section>
  );

  const renderPublicFormulas = () => (
    <section id="formules-mail-club" className="space-y-5 scroll-mt-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DDD0] pb-4">
        <div className="space-y-1">
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E1B18]">
            {activeData.formulasTitle}
          </h2>
          {activeData.formulasSubtitle && (
            <p className="text-sm text-[#5C534A]">{activeData.formulasSubtitle}</p>
          )}
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={startEditing}
            className="self-start sm:self-auto px-3.5 py-2 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5 shrink-0"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#C83E4D]" />
            <span>Modifier les formules</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {activeData.formulas.map((formula, idx) => {
          const defaultImg =
            idx === 0
              ? DEFAULT_MAIL_CLUB_IMAGES.formula1
              : DEFAULT_MAIL_CLUB_IMAGES.formula2;
          const imgKey = `formula-${idx}`;
          const imgSrc =
            !formula.hideImage && !brokenImages[imgKey] && (formula.imageUrl || defaultImg);

          return (
            <article
              key={formula.id || idx}
              className={`bg-white rounded-2xl overflow-hidden flex flex-col justify-between transition-colors shadow-2xs ${
                formula.highlighted
                  ? 'border-2 border-[#C83E4D]'
                  : 'border border-[#E5DDD0]'
              }`}
            >
              <div>
                {imgSrc && (
                  <div className="aspect-[4/3] w-full bg-[#FAF7F2] border-b border-[#EFEAE1] overflow-hidden relative">
                    <img
                      src={imgSrc}
                      alt={formula.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="p-6 sm:p-7 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                      {formula.badge && (
                        <p className="text-xs font-semibold text-[#C83E4D]">
                          {formula.badge}
                        </p>
                      )}
                      <h3 className="font-editorial text-2xl font-semibold text-[#1E1B18] mt-0.5">
                        {formula.name}
                      </h3>
                    </div>

                    <div className="text-left sm:text-right">
                      <div className="font-postal-mono text-2xl font-bold text-[#C83E4D]">
                        {formula.priceLabel}
                      </div>
                      {formula.billingNote && (
                        <p className="text-[11px] text-[#6E655B]">
                          {formula.billingNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-[#5C534A] leading-relaxed">
                    {formula.description}
                  </p>

                  <div className="pt-2 border-t border-[#EFEAE1] space-y-2.5">
                    <p className="text-xs font-semibold text-[#37322D]">
                      Contenu du courrier chaque mois :
                    </p>
                    <ul className="space-y-2">
                      {formula.contents.map((item, cIdx) => (
                        <li
                          key={cIdx}
                          className="flex items-start gap-2.5 text-xs sm:text-sm text-[#37322D]"
                        >
                          <Check className="w-4 h-4 text-[#C83E4D] shrink-0 mt-0.5" />
                          <span className="leading-snug">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="px-6 sm:px-7 pb-6 sm:pb-7 pt-2">
                <a
                  href={formula.ctaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full py-3 px-5 rounded-xl text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
                    formula.highlighted
                      ? 'bg-[#C83E4D] hover:bg-[#A9313F] text-white shadow-2xs'
                      : 'bg-[#1E1B18] hover:bg-[#C83E4D] text-white'
                  }`}
                >
                  <span>{formula.ctaLabel}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );

  const renderPublicSpaces = () => (
    <section className="space-y-3 sm:space-y-5">
      <div className="max-w-2xl space-y-1">
        <h2 className="font-editorial text-xl sm:text-3xl font-semibold text-[#1E1B18]">
          {activeData.spacesTitle || 'Prolonge ton courrier en ligne'}
        </h2>
        {activeData.spacesSubtitle && (
          <p className="text-xs sm:text-sm text-[#5C534A]">{activeData.spacesSubtitle}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-5">
        <div className="bg-white border border-[#E5DDD0] rounded-xl sm:rounded-2xl p-3.5 sm:p-6 flex flex-col justify-between space-y-3 sm:space-y-4 shadow-2xs min-w-0">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center">
              <MailOpen className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <h3 className="font-editorial text-sm sm:text-xl font-semibold text-[#1E1B18] leading-tight">
              Bureau de Poste Virtuel
            </h3>
            <p className="text-xs sm:text-sm text-[#5C534A] leading-snug sm:leading-relaxed">
              Décachette les plis secrets du mois, ouvre les coffres à code avec les indices de ton courrier et télécharge tes récompenses exclusives.
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToPostOffice}
            className="w-full py-2.5 px-2.5 sm:py-3 sm:px-4 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap antialiased shadow-2xs"
          >
            <span>Bureau de Poste</span>
            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          </button>
        </div>

        <div className="bg-white border border-[#D4E0DC] rounded-xl sm:rounded-2xl p-3.5 sm:p-6 flex flex-col justify-between space-y-3 sm:space-y-4 shadow-2xs min-w-0">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] flex items-center justify-center">
              <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <h3 className="font-editorial text-sm sm:text-xl font-semibold text-[#21463A] leading-tight">
              Salon des Jeux en ligne
            </h3>
            <p className="text-xs sm:text-sm text-[#5C534A] leading-snug sm:leading-relaxed">
              Retrouve les jeux de mots, mots croisés, puzzles et énigmes gratuits ainsi que tous les jeux exclusifs débloqués avec ton abonnement.
            </p>
          </div>
          <a
            href="https://jeux.stickyandkawaii.eu/"
            onClick={(e) => {
              e.preventDefault();
              onSwitchToGames();
            }}
            className="w-full py-2.5 px-2.5 sm:py-3 sm:px-4 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap antialiased shadow-2xs"
          >
            <span>Salon des Jeux</span>
            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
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

      <div className="space-y-6 pt-2">
        {draft.formulas.map((formula, idx) => {
          const defaultImg =
            idx === 0
              ? DEFAULT_MAIL_CLUB_IMAGES.formula1
              : DEFAULT_MAIL_CLUB_IMAGES.formula2;
          const currentImg = formula.imageUrl || defaultImg;

          return (
            <div
              key={formula.id || idx}
              className={`p-5 rounded-2xl border ${
                formula.highlighted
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
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(formula.highlighted)}
                    onChange={(e) =>
                      updateFormula(idx, { highlighted: e.target.checked })
                    }
                    className="rounded border-[#D6CEC2] text-[#C83E4D] focus:ring-[#C83E4D]"
                  />
                  <span>Mettre en avant cette formule (contour bordeaux)</span>
                </label>
              </div>

              {/* Visuel de formule */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                {formula.hideImage ? (
                  <div className="sm:col-span-3 aspect-[4/3] rounded-xl border border-dashed border-[#D6CEC2] bg-white flex flex-col items-center justify-center p-2 text-center">
                    <EyeOff className="w-5 h-5 text-[#A8A29E] mb-1" />
                    <span className="text-[10px] font-semibold text-[#6E655B]">
                      Image supprimée
                    </span>
                  </div>
                ) : (
                  <div className="sm:col-span-3 aspect-[4/3] rounded-xl overflow-hidden border border-[#D6CEC2] bg-white">
                    <img
                      src={currentImg}
                      alt={formula.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="sm:col-span-9 space-y-2">
                  <label className="block text-xs font-semibold text-[#37322D]">
                    Photo / Illustration de la formule
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Changer le visuel</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadFormulaImage(idx, e)}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => updateFormula(idx, { imageUrl: defaultImg, hideImage: false })}
                      className="px-3 py-1.5 bg-white border border-[#D6CEC2] text-xs font-semibold text-[#37322D] rounded-lg cursor-pointer hover:bg-[#FAF7F2]"
                    >
                      Image par défaut
                    </button>
                    {!formula.hideImage && (
                      <button
                        type="button"
                        onClick={() => updateFormula(idx, { imageUrl: '', hideImage: true })}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-[#C83E4D] rounded-lg cursor-pointer inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Supprimer l’image</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={formula.hideImage ? '' : (formula.imageUrl || '')}
                    onChange={(e) => updateFormula(idx, { imageUrl: e.target.value, hideImage: false })}
                    placeholder="Ou lien de l’image (https://...)"
                    className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-xs"
                  />
                </div>
              </div>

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
                    placeholder="Ex : 9 € / mois"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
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
                    Lien d’abonnement (URL externe)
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

  const renderSectionEditorCard = (
    sectionId: MailClubSectionId,
    index: number,
    total: number
  ) => {
    const isHidden = draftHiddenSet.has(sectionId);
    const meta = SECTIONS_META[sectionId];

    return (
      <div
        key={sectionId}
        id={`editor-section-${sectionId}`}
        className={`bg-white border rounded-2xl overflow-hidden transition-all shadow-2xs ${
          isHidden ? 'border-amber-300 bg-amber-50/15' : 'border-[#E5DDD0]'
        }`}
      >
        {/* Header with Title, Position & Controls */}
        <div className="p-4 sm:p-5 bg-[#FAF7F2] border-b border-[#EFEAE1] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white border border-[#E5DDD0] shadow-2xs">
              {meta.icon}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold text-[#C83E4D] uppercase tracking-wider">
                  Position {index + 1} / {total}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#EFEAE1] text-[#5C534A]">
                  {meta.badge}
                </span>
                {isHidden && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                    <EyeOff className="w-3 h-3" />
                    Masquée / Supprimée
                  </span>
                )}
              </div>
              <h3 className="font-editorial text-base sm:text-lg font-semibold text-[#1E1B18]">
                {meta.label}
              </h3>
            </div>
          </div>

          {/* Action buttons (Monter / Descendre / Supprimer ou Restaurer) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => moveSectionUp(sectionId)}
              className="px-2.5 py-1.5 bg-white hover:bg-[#EFEAE1] disabled:opacity-25 border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-lg cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1 transition-colors"
              title="Monter cette section vers le haut de la page"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Monter</span>
            </button>
            <button
              type="button"
              disabled={index === total - 1}
              onClick={() => moveSectionDown(sectionId)}
              className="px-2.5 py-1.5 bg-white hover:bg-[#EFEAE1] disabled:opacity-25 border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-lg cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1 transition-colors"
              title="Descendre cette section vers le bas de la page"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Descendre</span>
            </button>

            {isHidden ? (
              <button
                type="button"
                onClick={() => restoreSection(sectionId)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 shadow-2xs transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Restaurer / Réafficher</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => deleteSection(sectionId)}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-[#C83E4D] border border-rose-200 text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                title="Supprimer ou masquer cette section de la page publique"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Supprimer la section</span>
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        {isHidden ? (
          <div className="p-5 bg-amber-50/40 text-xs text-[#5C534A] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Cette section est actuellement <strong>masquée / supprimée</strong> de la page publique. Vos textes restent en mémoire et peuvent être réactivés à tout moment.
              </span>
            </div>
            <button
              type="button"
              onClick={() => restoreSection(sectionId)}
              className="text-xs font-bold text-[#C83E4D] hover:underline cursor-pointer"
            >
              Réactiver cette section →
            </button>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-4">
            {renderSectionEditorContent(sectionId)}
          </div>
        )}
      </div>
    );
  };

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

          {(isAdmin || currentUserEmail) && (
            <div className="shrink-0 order-2 lg:order-3">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => (editMode ? setEditMode(false) : startEditing())}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    editMode
                      ? 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] border border-[#D6CEC2]'
                      : 'bg-[#C83E4D] hover:bg-[#A9313F] text-white shadow-2xs'
                  }`}
                >
                  {editMode ? (
                    <>
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>Voir la page</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3.5 h-3.5 shrink-0" />
                      <span>Modifier la page</span>
                    </>
                  )}
                </button>
              ) : (
                <span
                  title={currentUserEmail}
                  className="text-xs font-medium text-[#5C534A] flex items-center gap-1.5 max-w-[125px] sm:max-w-[180px]"
                >
                  <User className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                  <span className="truncate">{currentUserEmail}</span>
                </span>
              )}
            </div>
          )}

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
              href="https://jeux.stickyandkawaii.eu/"
              onClick={(e) => {
                e.preventDefault();
                onSwitchToGames();
              }}
              className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#1E1B18] flex items-center gap-1.5 transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span>Salon des Jeux</span>
            </a>

            {isAdmin && (
              <button
                type="button"
                onClick={startEditing}
                className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 flex items-center gap-1.5 transition-colors ${
                  editMode
                    ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                    : 'hover:text-[#1E1B18]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5 shrink-0" />
                <span>Ordre & Contenu</span>
              </button>
            )}
          </nav>
        </div>
      </div>

      <FestivePineGarland />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-8 py-5 sm:py-8 space-y-6 sm:space-y-10">
        {saveNotice && (
          <div className="bg-white border border-emerald-200 rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-800 flex items-center gap-2 shadow-2xs animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}

        {isAdmin && !editMode && activeHiddenSet.size > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs font-semibold text-amber-900 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Mode Admin : {activeHiddenSet.size} section{activeHiddenSet.size > 1 ? 's sont' : ' est'} actuellement masquée{activeHiddenSet.size > 1 ? 's' : ''} sur la page publique.
              </span>
            </div>
            <button
              type="button"
              onClick={startEditing}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
            >
              Gérer les sections →
            </button>
          </div>
        )}

        {isAdmin && editMode ? (
          /* ========================================================== */
          /* ADMIN FULL PAGE EDITOR WITH SECTION REORDER & DELETE       */
          /* ========================================================== */
          <form onSubmit={handleSave} className="space-y-6">
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
              <div>
                <p className="text-xs font-semibold text-[#C83E4D]">
                  Éditeur de la page · Le Mail Club
                </p>
                <h1 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                  Personnaliser l'ordre, masquer ou modifier les sections
                </h1>
                <p className="text-xs text-[#5C534A] mt-0.5">
                  Utilisez les boutons « Monter » / « Descendre » pour réordonner et « Supprimer » pour retirer une section.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(JSON.parse(JSON.stringify(DEFAULT_MAIL_CLUB_SETTINGS)));
                  }}
                  className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Textes par défaut</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="px-4 py-2 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#5C534A] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Enregistrement...' : 'Enregistrer la page'}</span>
                </button>
              </div>
            </div>

            {uploadError && (
              <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold rounded-xl">
                {uploadError}
              </div>
            )}

            {/* TOP SECTION MANAGER BOARD */}
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE1] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D]">
                    <LayoutGrid className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-editorial text-base sm:text-lg font-semibold text-[#1E1B18]">
                      Ordre et visibilité des 5 sections de la page
                    </h2>
                    <p className="text-xs text-[#5C534A]">
                      Organisez les blocs dans l'ordre que vous voulez ou masquez ceux dont vous ne voulez pas.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={resetSectionsOrderAndVisibility}
                  className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Réinitialiser l'ordre d'origine</span>
                </button>
              </div>

              {/* Quick section list pills */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {draftOrder.map((secId, idx) => {
                  const meta = SECTIONS_META[secId];
                  const isHidden = draftHiddenSet.has(secId);
                  return (
                    <div
                      key={secId}
                      className={`p-3 rounded-xl border flex flex-col justify-between space-y-2.5 transition-all ${
                        isHidden
                          ? 'border-amber-300 bg-amber-50/30'
                          : 'border-[#E5DDD0] bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-white border border-[#D6CEC2] text-[10px] font-extrabold text-[#C83E4D] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-xs font-bold text-[#1E1B18] truncate">
                            {meta.label}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-stone-200/60">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSectionUp(secId)}
                            className="p-1 bg-white hover:bg-stone-100 disabled:opacity-20 border border-stone-200 rounded text-stone-700 cursor-pointer disabled:cursor-not-allowed"
                            title="Monter"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draftOrder.length - 1}
                            onClick={() => moveSectionDown(secId)}
                            className="p-1 bg-white hover:bg-stone-100 disabled:opacity-20 border border-stone-200 rounded text-stone-700 cursor-pointer disabled:cursor-not-allowed"
                            title="Descendre"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>

                        {isHidden ? (
                          <button
                            type="button"
                            onClick={() => restoreSection(secId)}
                            className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold cursor-pointer"
                          >
                            Restaurer
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => deleteSection(secId)}
                            className="px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-[#C83E4D] border border-rose-200 rounded text-[10px] font-bold cursor-pointer"
                            title="Supprimer"
                          >
                            Supprimer
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* DYNAMIC ORDERED EDITORS */}
            <div className="space-y-6">
              {draftOrder.map((sectionId, index) =>
                renderSectionEditorCard(sectionId, index, draftOrder.length)
              )}
            </div>

            {/* BOTTOM SAVE BUTTONS */}
            <div className="flex justify-end gap-3 pb-4">
              <button
                type="button"
                onClick={() => setEditMode(false)}
                className="px-5 py-2.5 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-2 shadow-2xs"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}</span>
              </button>
            </div>
          </form>
        ) : (
          /* ========================================================== */
          /* PUBLIC PRESENTATION VIEW (RESPECTS ORDER & HIDDEN)         */
          /* ========================================================== */
          <div className="space-y-6 sm:space-y-10">
            {activeOrder
              .filter((secId) => !activeHiddenSet.has(secId))
              .map((secId) => (
                <React.Fragment key={secId}>
                  {renderPublicSection(secId)}
                </React.Fragment>
              ))}

            {/* EMPTY STATE IF ALL SECTIONS HIDDEN */}
            {activeOrder.filter((secId) => !activeHiddenSet.has(secId)).length === 0 && (
              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-12 text-center space-y-4 shadow-2xs">
                <MailOpen className="w-12 h-12 text-[#C83E4D] mx-auto opacity-70" />
                <h2 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                  Toutes les sections sont actuellement masquées
                </h2>
                <p className="text-sm text-[#5C534A] max-w-md mx-auto">
                  Aucune section n'est actuellement visible sur cette page. Vous pouvez réactiver les sections depuis votre interface d'édition.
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
        )}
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

              <div className="p-5 sm:p-6 space-y-3">
                <h3
                  id="mailclub-step-modal-title"
                  className="font-editorial text-xl font-semibold text-[#1E1B18] leading-snug"
                >
                  {activeData.principleSteps[activeStepModalIdx].title}
                </h3>
                <p className="text-sm text-[#5C534A] leading-relaxed">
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
