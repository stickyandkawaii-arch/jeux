import React, { useEffect, useState } from 'react';
import {
  Mail,
  MailOpen,
  Gamepad2,
  Sparkles,
  Check,
  Edit3,
  Eye,
  Save,
  ImagePlus,
  RotateCcw,
  Plus,
  Trash2,
  ExternalLink,
  ChevronRight,
  User,
  CheckCircle2,
} from 'lucide-react';
import { MailClubFormula, MailClubPageSettings } from '../../types';
import {
  DEFAULT_MAIL_CLUB_IMAGES,
  DEFAULT_MAIL_CLUB_SETTINGS,
} from '../../data/defaultMailClubSettings';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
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

export const MailClubPage: React.FC<MailClubPageProps> = ({
  settings,
  currentUserEmail,
  isSubscriber,
  onSaveSettings,
  onSwitchToGames,
  onSwitchToPostOffice,
  onSwitchToAdvent,
  onOpenLoginModal,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);

  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState<MailClubPageSettings>(settings);
  const [isSaving, setIsSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!editMode) {
      setDraft(settings);
    }
  }, [settings, editMode]);

  const startEditing = () => {
    setDraft(JSON.parse(JSON.stringify(settings)));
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
      setDraft((prev) => ({ ...prev, heroImageUrl: dataUrl }));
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
          idx === formulaIdx ? { ...f, imageUrl: dataUrl } : f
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

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setUploadError(null);
    try {
      const cleaned: MailClubPageSettings = {
        ...draft,
        heroEyebrow: draft.heroEyebrow?.trim() || '',
        heroTitle: draft.heroTitle.trim() || DEFAULT_MAIL_CLUB_SETTINGS.heroTitle,
        heroSubtitle: draft.heroSubtitle.trim() || DEFAULT_MAIL_CLUB_SETTINGS.heroSubtitle,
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
      setSaveNotice('La page Le Mail Club a été enregistrée avec succès.');
      setTimeout(() => setSaveNotice(null), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const activeData = settings;
  const heroSrc =
    !brokenImages.hero && (activeData.heroImageUrl || DEFAULT_MAIL_CLUB_IMAGES.hero);

  return (
    <div className="min-h-screen bg-[#F5EEFE] font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip">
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

      {/* 3-Zone Editorial Sub-Menu (Unifié Jeux / Poste / Mail Club - SANS Calendrier) */}
      <div className="bg-white border-b border-[#E5DDD0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#1E1B18] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            Le Mail Club
          </span>

          <div className="shrink-0 order-2 lg:order-3">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => (editMode ? setEditMode(false) : startEditing())}
                className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  editMode
                    ? 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] border border-[#D6CEC2]'
                    : 'bg-[#C83E4D] hover:bg-[#A9313F] text-white'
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
            ) : currentUserEmail ? (
              <span
                title={currentUserEmail}
                className="text-xs font-medium text-[#5C534A] flex items-center gap-1.5 max-w-[125px] sm:max-w-[180px]"
              >
                <User className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                <span className="truncate">{currentUserEmail}</span>
              </span>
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

            <button
              type="button"
              onClick={onSwitchToGames}
              className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#1E1B18] flex items-center gap-1.5 transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span>Salon des Jeux</span>
            </button>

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
                <Edit3 className="w-3.5 h-3.5 shrink-0" />
                <span>Éditer le contenu</span>
              </button>
            )}
          </nav>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-10">
        {saveNotice && (
          <div className="bg-white border border-emerald-200 rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-800 flex items-center gap-2 shadow-2xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}

        {isAdmin && editMode ? (
          /* ========================================================== */
          /* ADMIN FULL PAGE EDITOR                                     */
          /* ========================================================== */
          <form onSubmit={handleSave} className="space-y-6">
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#C83E4D]">
                  Éditeur de la page · Le Mail Club
                </p>
                <h1 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                  Personnaliser la présentation et les 2 formules
                </h1>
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
                  className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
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

            {/* 1. HERO EDITOR */}
            <section className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4">
              <h2 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                1. Bannière principale (Hero)
              </h2>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#37322D] mb-1">
                      Sur-titre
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
                  <div className="h-44 rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2]">
                    <img
                      src={draft.heroImageUrl || DEFAULT_MAIL_CLUB_IMAGES.hero}
                      alt="Aperçu bannière Mail Club"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5">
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
                        }))
                      }
                      className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-semibold text-[#37322D] rounded-lg cursor-pointer"
                    >
                      Image d’origine
                    </button>
                  </div>
                  <input
                    type="url"
                    value={draft.heroImageUrl || ''}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, heroImageUrl: e.target.value }))
                    }
                    placeholder="Ou URL de l’image (https://...)"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                  />
                </div>
              </div>
            </section>

            {/* 2. WHAT IS A MAIL CLUB */}
            <section className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4">
              <h2 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                2. Qu’est-ce qu’un Mail Club ?
              </h2>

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
                      className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold text-[#1E1B18]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#37322D] mb-1">
                      Explication
                    </label>
                    <textarea
                      rows={5}
                      value={draft.whatIsText}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, whatIsText: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] leading-relaxed"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#37322D]">
                      Points clés (un par ligne)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          whatIsHighlights: [...p.whatIsHighlights, 'Nouveau point fort'],
                        }))
                      }
                      className="px-2.5 py-1 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter</span>
                    </button>
                  </div>
                  {draft.whatIsHighlights.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraft((p) => ({
                            ...p,
                            whatIsHighlights: p.whatIsHighlights.map((h, i) =>
                              i === idx ? val : h
                            ),
                          }));
                        }}
                        className="flex-1 px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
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
                        aria-label="Supprimer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 3. SUBSCRIPTION PRINCIPLE STEPS */}
            <section className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                  3. Le principe d’abonnement (étapes)
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      principleSteps: [
                        ...p.principleSteps,
                        { title: 'Nouvelle étape', description: '' },
                      ],
                    }))
                  }
                  className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter une étape</span>
                </button>
              </div>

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
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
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
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                {draft.principleSteps.map((step, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#C83E4D]">
                        Étape {idx + 1}
                      </span>
                      {draft.principleSteps.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              principleSteps: p.principleSteps.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-xs text-[#C83E4D] hover:underline cursor-pointer"
                        >
                          Retirer
                        </button>
                      )}
                    </div>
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
                      placeholder="Titre de l'étape"
                      className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                    />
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
                      placeholder="Description..."
                      className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* 4. BOTH FORMULAS EDITOR */}
            <section className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                  4. Les deux formules d’abonnement (visuel, nom, description, contenu…)
                </h2>
                <p className="text-xs text-[#6E655B] mt-0.5">
                  Modifiez librement chaque formule à tout moment selon vos thèmes du mois.
                </p>
              </div>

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
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Sous-titre des formules
                  </label>
                  <input
                    type="text"
                    value={draft.formulasSubtitle || ''}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, formulasSubtitle: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                {draft.formulas.map((formula, idx) => {
                  const defaultFormulaImg =
                    idx === 0
                      ? DEFAULT_MAIL_CLUB_IMAGES.formula1
                      : DEFAULT_MAIL_CLUB_IMAGES.formula2;
                  return (
                    <div
                      key={formula.id || idx}
                      className="p-5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-editorial text-base font-semibold text-[#1E1B18]">
                          Formule {idx + 1} · {formula.name || 'Sans nom'}
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#37322D] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(formula.highlighted)}
                            onChange={(e) =>
                              updateFormula(idx, { highlighted: e.target.checked })
                            }
                          />
                          <span>Mettre en avant</span>
                        </label>
                      </div>

                      {/* Formula Image */}
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-[#37322D]">
                          Visuel de la formule
                        </label>
                        <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#E5DDD0] bg-white">
                          <img
                            src={formula.imageUrl || defaultFormulaImg}
                            alt={formula.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="px-3 py-1.5 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5">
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
                            onClick={() =>
                              updateFormula(idx, { imageUrl: defaultFormulaImg })
                            }
                            className="px-3 py-1.5 bg-white border border-[#D6CEC2] text-xs font-semibold text-[#37322D] rounded-lg cursor-pointer"
                          >
                            Image d’origine
                          </button>
                        </div>
                        <input
                          type="url"
                          value={formula.imageUrl || ''}
                          onChange={(e) => updateFormula(idx, { imageUrl: e.target.value })}
                          placeholder="Ou URL du visuel (https://...)"
                          className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                            className="px-2.5 py-1 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer"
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
                            Texte du bouton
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
                            Lien d’abonnement (URL)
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
            </section>

            {/* 5. SPACES ACCESS TEXT */}
            <section className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-4">
              <h2 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                5. Section d’accès au Bureau de Poste & Salon des Jeux
              </h2>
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
            </section>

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
                className="px-6 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Enregistrement...' : 'Enregistrer les modifications'}</span>
              </button>
            </div>
          </form>
        ) : (
          /* ========================================================== */
          /* PUBLIC PRESENTATION VIEW                                   */
          /* ========================================================== */
          <>
            {/* 1. HERO PRESENTATION */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden">
              <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
                <div className="space-y-3.5 max-w-xl">
                  {activeData.heroEyebrow && (
                    <p className="text-xs font-semibold text-[#C83E4D]">
                      {activeData.heroEyebrow}
                    </p>
                  )}
                  <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E1B18] leading-tight text-balance">
                    {activeData.heroTitle}
                  </h1>
                  <p className="text-sm sm:text-base text-[#5C534A] leading-relaxed">
                    {activeData.heroSubtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#formules-mail-club"
                    onClick={(e) => {
                      e.preventDefault();
                      document
                        .getElementById('formules-mail-club')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-5 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2"
                  >
                    <span>Découvrir les deux formules</span>
                    <ChevronRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={onSwitchToPostOffice}
                    className="px-4 py-3 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-2"
                  >
                    <Mail className="w-4 h-4 text-[#C83E4D]" />
                    <span>Bureau de Poste</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSwitchToGames}
                    className="px-4 py-3 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-2"
                  >
                    <Gamepad2 className="w-4 h-4 text-[#532989]" />
                    <span>Salon des Jeux</span>
                  </button>
                </div>
              </div>

              <div className="relative lg:col-span-5 min-h-[250px] lg:min-h-full bg-[#FAF7F2] border-t lg:border-t-0 lg:border-l border-[#E5DDD0]">
                {heroSrc ? (
                  <img
                    src={heroSrc}
                    alt={activeData.heroTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenImages((p) => ({ ...p, hero: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-[#6E655B] bg-gradient-to-br from-[#FAF7F2] to-[#F5EEFE]">
                    <MailOpen className="w-10 h-10 text-[#C83E4D] mb-2" />
                    <p className="font-editorial text-lg font-semibold text-[#1E1B18]">
                      Courrier créatif Sticky & Kawaii
                    </p>
                  </div>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="absolute bottom-3 right-3 px-3.5 py-2 bg-[#1E1B18]/90 hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-xl shadow-md transition-colors cursor-pointer flex items-center gap-1.5 backdrop-blur-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Modifier visuels & textes</span>
                  </button>
                )}
              </div>
            </section>

            {/* 2. QU'EST-CE QU'UN MAIL CLUB ? */}
            <section className="bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 space-y-3">
                <p className="text-xs font-semibold text-[#C83E4D]">
                  Le concept papier
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E1B18]">
                  {activeData.whatIsTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#5C534A] leading-relaxed whitespace-pre-line">
                  {activeData.whatIsText}
                </p>
              </div>

              <div className="lg:col-span-6 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 space-y-3">
                <p className="text-xs font-semibold text-[#37322D]">
                  Ce que vous aimez dans le courrier du mois
                </p>
                <ul className="space-y-2.5">
                  {activeData.whatIsHighlights.map((highlight, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-[#37322D]"
                    >
                      <span className="w-5 h-5 rounded-md bg-white border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span className="leading-snug">{highlight}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            {/* 3. PRINCIPE D'ABONNEMENT (3 ÉTAPES) */}
            <section className="space-y-5">
              <div className="max-w-2xl space-y-1.5">
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E1B18]">
                  {activeData.principleTitle}
                </h2>
                {activeData.principleSubtitle && (
                  <p className="text-sm text-[#5C534A]">{activeData.principleSubtitle}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {activeData.principleSteps.map((step, idx) => (
                  <article
                    key={idx}
                    className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-2.5"
                  >
                    <h3 className="font-editorial text-lg font-semibold text-[#1E1B18] leading-snug">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                      {step.description}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            {/* 4. LES DEUX FORMULES */}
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
                    !brokenImages[imgKey] && (formula.imageUrl || defaultImg);

                  return (
                    <article
                      key={formula.id || idx}
                      className={`bg-white rounded-2xl overflow-hidden flex flex-col justify-between transition-colors ${
                        formula.highlighted
                          ? 'border-2 border-[#C83E4D] shadow-sm'
                          : 'border border-[#E5DDD0]'
                      }`}
                    >
                      <div>
                        <div className="aspect-[4/3] w-full bg-[#FAF7F2] border-b border-[#EFEAE1] overflow-hidden relative">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={formula.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#6E655B]">
                              <Sparkles className="w-8 h-8 text-[#C83E4D] mb-2" />
                              <span className="font-editorial text-lg font-semibold text-[#1E1B18]">
                                {formula.name}
                              </span>
                            </div>
                          )}
                        </div>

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
                              ? 'bg-[#C83E4D] hover:bg-[#A9313F] text-white'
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

            {/* 5. ACCÈS BUREAU DE POSTE & SALON DES JEUX */}
            <section className="space-y-5">
              <div className="max-w-2xl space-y-1">
                <h2 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                  {activeData.spacesTitle || 'Prolonge ton courrier en ligne'}
                </h2>
                {activeData.spacesSubtitle && (
                  <p className="text-sm text-[#5C534A]">{activeData.spacesSubtitle}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#C83E4D] flex items-center justify-center">
                      <MailOpen className="w-5 h-5" />
                    </div>
                    <h3 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                      Bureau de Poste Virtuel
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                      Décachette les plis secrets du mois, ouvre les coffres à code avec les indices de ton courrier et télécharge tes récompenses.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onSwitchToPostOffice}
                    className="w-full py-2.5 px-4 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Accéder au Bureau de Poste</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-[#532989] flex items-center justify-center">
                      <Gamepad2 className="w-5 h-5" />
                    </div>
                    <h3 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                      Salon des Jeux en ligne
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                      Retrouve les jeux de mots, puzzles et énigmes gratuits ainsi que les jeux exclusifs débloqués avec ton abonnement.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onSwitchToGames}
                    className="w-full py-2.5 px-4 bg-[#1E1B18] hover:bg-[#532989] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Accéder au Salon des Jeux</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <Footer />
      <ScrollToTopButton />
    </div>
  );
};
