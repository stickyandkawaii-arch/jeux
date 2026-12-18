import React, { useState, useMemo } from 'react';
import {
  Mail,
  Plus,
  Lock,
  MailOpen,
  KeyRound,
  Stamp,
  Copy,
  Check,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  BarChart3,
  ArrowLeft,
  Gamepad2,
  Search,
  ExternalLink,
  ChevronRight,
  User,
  ImagePlus,
  RotateCcw,
  X,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { PostInteraction, PostInteractionLog, PostOfficeSettings } from '../../types';
import { PostInteractionPlayer } from './PostInteractionPlayer';
import { PostInteractionCreator } from './PostInteractionCreator';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { navigateToPath } from '../../utils/appRouter';
import {
  CHRISTMAS_PAGE_BG,
  CandyCaneRibbonTrim,
  ChaletAwningStrip,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { useSiteTheme } from '../../utils/siteTheme';
import { getPublicBaseUrl, isAdminEmail } from '../../utils/categoriesAndUrls';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import postCounterImg from '../../assets/images/post_office_counter_1795943877340.jpg';
import {
  AdminBvButton,
  DirectEditToggleButton,
  DirectImageControls,
  DirectPageToolbar,
  DirectText,
} from '../common/DirectEditPrimitives';

interface PostOfficePortalProps {
  interactions: PostInteraction[];
  logs: PostInteractionLog[];
  settings: PostOfficeSettings;
  currentUserEmail: string;
  isSubscriber: boolean;
  activeInteraction: PostInteraction | null;
  onSelectInteraction: (interaction: PostInteraction | null) => void;
  onSaveInteraction: (interaction: PostInteraction) => void;
  onDeleteInteraction: (id: string) => void;
  onToggleDraft: (interaction: PostInteraction) => void;
  onRecordUnlock: (interaction: PostInteraction, enteredCode: string) => void;
  onSaveSettings: (settings: PostOfficeSettings) => void;
  onSwitchToGames: () => void;
  onSwitchToMailClub?: () => void;
  onSwitchToAdvent?: () => void;
  onOpenLoginModal: () => void;
}

export const PostOfficePortal: React.FC<PostOfficePortalProps> = ({
  interactions,
  logs,
  settings,
  currentUserEmail,
  isSubscriber,
  activeInteraction,
  onSelectInteraction,
  onSaveInteraction,
  onDeleteInteraction,
  onToggleDraft,
  onRecordUnlock,
  onSaveSettings,
  onSwitchToGames,
  onSwitchToMailClub,
  onSwitchToAdvent,
  onOpenLoginModal,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';

  const [adminView, setAdminView] = useState<'list' | 'create' | 'stats'>('list');
  const [editingInteraction, setEditingInteraction] = useState<PostInteraction | null>(null);
  const [codeLookup, setCodeLookup] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  // Direct inline & hero customization state (Admin)
  const [directEditMode, setDirectEditMode] = useState(false);
  const [showHeroEditor, setShowHeroEditor] = useState(false);
  const [draftSettings, setDraftSettings] = useState<PostOfficeSettings>(settings);
  const [heroUploadError, setHeroUploadError] = useState<string | null>(null);
  const [interactionToDelete, setInteractionToDelete] = useState<PostInteraction | null>(null);

  const startDirectEdit = () => {
    setDraftSettings(settings);
    setHeroUploadError(null);
    setAdminView('list');
    setDirectEditMode(true);
  };

  const openHeroEditor = () => {
    setDraftSettings(settings);
    setHeroUploadError(null);
    setShowHeroEditor(true);
  };

  const handleHeroFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setHeroUploadError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1400, 0.86);
      setDraftSettings((prev) => ({
        ...prev,
        heroImageUrl: dataUrl,
        hideHeroImage: false,
      }));
    } catch (err: any) {
      setHeroUploadError(err.message || 'Impossible de charger cette image.');
    }
  };

  const visibleInteractions = useMemo(() => {
    return interactions
      .filter((item) => {
        if (!isAdmin && item.isDraft) return false;
        if (typeFilter !== 'all' && item.interactionType !== typeFilter) return false;
        if (searchTerm.trim()) {
          const q = searchTerm.trim().toLowerCase();
          return (
            item.title.toLowerCase().includes(q) ||
            item.monthLabel.toLowerCase().includes(q) ||
            item.shortCode.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [interactions, isAdmin, typeFilter, searchTerm]);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    const clean = codeLookup.trim().toUpperCase().replace(/^#?P=/, '');
    if (!clean) return;

    const found = interactions.find(
      (i) =>
        (!i.isDraft || isAdmin) &&
        (i.shortCode.toUpperCase() === clean || i.id.toUpperCase() === clean)
    );

    if (found) {
      onSelectInteraction(found);
      setCodeLookup('');
    } else {
      setLookupError('Aucun pli ou coffre ne correspond à ce code postal.');
    }
  };

  const handleCopyShareLink = async (interaction: PostInteraction) => {
    const url = `${getPublicBaseUrl()}poste/${encodeURIComponent(interaction.shortCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(interaction.id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch (e) {}
  };

  const getInteractionTypeLabel = (type: PostInteraction['interactionType']) => {
    switch (type) {
      case 'vault_code':
        return 'Coffre à code';
      case 'envelope_reveal':
        return 'Enveloppe cachetée';
      case 'secret_letter':
        return 'Mot secret';
      case 'postal_stamp':
        return 'Tampon postal';
      default:
        return 'Interaction';
    }
  };

  const getInteractionIcon = (type: PostInteraction['interactionType']) => {
    switch (type) {
      case 'vault_code':
        return <Lock className="w-4 h-4" />;
      case 'envelope_reveal':
        return <MailOpen className="w-4 h-4" />;
      case 'secret_letter':
        return <KeyRound className="w-4 h-4" />;
      case 'postal_stamp':
        return <Stamp className="w-4 h-4" />;
    }
  };

  // ==========================================================
  // ADMIN CREATOR VIEW (Works whether entered from Hub or active interaction)
  // ==========================================================
  if (isAdmin && adminView === 'create') {
    return (
      <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} font-postal-sans text-[#1E1B18] flex flex-col`}>
        <OfficialShopHeader
          currentUserEmail={currentUserEmail}
          isSubscriber={isSubscriber}
          onOpenMailClub={onSwitchToMailClub}
          onOpenGames={onSwitchToGames}
          onOpenPostOffice={() => {
            setEditingInteraction(null);
            setAdminView('list');
            onSelectInteraction(null);
          }}
          onOpenAdvent={onSwitchToAdvent}
        />

        <div className="bg-white/95 border-b border-[#D4E0DC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setEditingInteraction(null);
                setAdminView('list');
              }}
              className="text-xs font-semibold text-[#37322D] hover:text-[#C83E4D] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{activeInteraction ? 'Revenir à l’interaction' : 'Retour au Bureau de Poste'}</span>
            </button>

            <span className="font-editorial text-sm font-semibold text-[#1E1B18]">
              {editingInteraction ? `Édition · ${editingInteraction.title}` : 'Nouvelle interaction'}
            </span>
          </div>
        </div>

        <FestivePineGarland />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8">
          <PostInteractionCreator
            key={editingInteraction?.id || 'new'}
            initialInteraction={editingInteraction}
            onSave={(saved) => {
              onSaveInteraction(saved);
              setEditingInteraction(null);
              setAdminView('list');
            }}
            onCancel={() => {
              setEditingInteraction(null);
              setAdminView('list');
            }}
          />
        </main>

        <Footer />
      </div>
    );
  }

  // ==========================================================
  // STANDALONE INTERACTION VIEW (e.g. opened via #p=JANVIER)
  // ==========================================================
  if (activeInteraction) {
    const requiresSubscription = activeInteraction.accessType === 'subscribers';
    const canAccess = !requiresSubscription || isSubscriber || isAdmin;

    if (activeInteraction.isDraft && !isAdmin) {
      return (
        <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} font-postal-sans flex flex-col`}>
          <OfficialShopHeader
            currentUserEmail={currentUserEmail}
            isSubscriber={isSubscriber}
            onOpenMailClub={onSwitchToMailClub}
            onOpenGames={onSwitchToGames}
            onOpenPostOffice={() => onSelectInteraction(null)}
            onOpenAdvent={onSwitchToAdvent}
          />
          <FestivePineGarland />
          <main className="flex-1 flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white border border-[#D4E0DC] rounded-2xl p-8 text-center space-y-4">
              <Mail className="w-10 h-10 text-[#B82E3D] mx-auto" />
              <h2 className="font-editorial text-2xl font-semibold text-[#21463A]">
                Pli en préparation au guichet
              </h2>
              <p className="text-sm text-[#5C534A]">
                Cette interaction est encore en cours de préparation. Reviens bientôt au Bureau de Poste.
              </p>
              <button
                type="button"
                onClick={() => onSelectInteraction(null)}
                className="px-5 py-2.5 bg-[#21463A] hover:bg-[#B82E3D] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
              >
                Retour au Bureau de Poste
              </button>
            </div>
          </main>
          <Footer />
        </div>
      );
    }

    return (
      <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} font-postal-sans flex flex-col overflow-x-clip`}>
        <OfficialShopHeader
          currentUserEmail={currentUserEmail}
          isSubscriber={isSubscriber}
          onOpenMailClub={onSwitchToMailClub}
          onOpenGames={onSwitchToGames}
          onOpenPostOffice={() => onSelectInteraction(null)}
          onOpenAdvent={onSwitchToAdvent}
        />

        {/* Clean Responsive Top Navigation Bar */}
        <div className="bg-white/95 border-b border-[#D4E0DC]">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={() => onSelectInteraction(null)}
              className="text-xs font-semibold text-[#37322D] hover:text-[#C83E4D] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Bureau de Poste Virtuel</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingInteraction(activeInteraction);
                    setAdminView('create');
                  }}
                  className="px-3 sm:px-3.5 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18] border border-[#D6CEC2] text-xs font-semibold rounded-lg cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                  <span>Modifier coffre & résultat</span>
                </button>
              )}
              {onSwitchToMailClub && (
                <button
                  type="button"
                  onClick={onSwitchToMailClub}
                  className="text-xs font-semibold text-[#6E655B] hover:text-[#C83E4D] cursor-pointer whitespace-nowrap flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Le Mail Club</span>
                </button>
              )}
              <a
                href="/jeux"
                onClick={(e) => {
                  e.preventDefault();
                  onSwitchToGames();
                }}
                className="text-xs font-semibold text-[#6E655B] hover:text-[#1E1B18] cursor-pointer whitespace-nowrap"
              >
                Salon des Jeux
              </a>
              {!currentUserEmail && (
                <button
                  type="button"
                  onClick={onOpenLoginModal}
                  className="px-3.5 py-1.5 bg-[#1E1B18] text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Connexion
                </button>
              )}
            </div>
          </div>
        </div>

        <FestivePineGarland />

        <main className="flex-1 px-4 sm:px-8 py-8 sm:py-12">
          {!canAccess ? (
            <div className="max-w-lg mx-auto bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center space-y-5">
              <div className="w-12 h-12 mx-auto rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-center justify-center text-[#C83E4D]">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#C83E4D]">
                  Réservé aux membres · {activeInteraction.monthLabel}
                </p>
                <h2 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                  {activeInteraction.title}
                </h2>
                <p className="text-sm text-[#5C534A] leading-relaxed">
                  Ce guichet postal est réservé aux abonnés du Mail Club. Connecte-toi avec ton compte ou rejoins le Club sur Patreon.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <button
                  type="button"
                  onClick={onOpenLoginModal}
                  className="px-5 py-2.5 bg-[#1E1B18] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Me connecter
                </button>
                <a
                  href="https://www.patreon.com/c/Stickyandkawaii62"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 bg-[#C83E4D] text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5"
                >
                  <span>Rejoindre le Mail Club</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <PostInteractionPlayer
              interaction={activeInteraction}
              onUnlockSuccess={(code) => onRecordUnlock(activeInteraction, code)}
              onBack={() => onSelectInteraction(null)}
              backLabel="Tous les courriers"
              onEditInteraction={
                isAdmin
                  ? () => {
                      setEditingInteraction(activeInteraction);
                      setAdminView('create');
                    }
                  : undefined
              }
            />
          )}
        </main>

        <Footer />
      </div>
    );
  }

  // ==========================================================
  // MAIN BUREAU DE POSTE HUB (VISITOR / MEMBER / ADMIN STUDIO)
  // ==========================================================
  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip`}>
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenMailClub={onSwitchToMailClub}
        onOpenGames={onSwitchToGames}
        onOpenPostOffice={() => {
          setAdminView('list');
          setEditingInteraction(null);
          onSelectInteraction(null);
        }}
        onOpenAdvent={onSwitchToAdvent}
      />

      {/* 3-Zone Responsive Top Bar Contract */}
      <div className="bg-white/95 border-b border-[#D4E0DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            Bureau de Poste
          </span>

          <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2">
            {isAdmin && (
              <>
                <DirectEditToggleButton
                  editing={directEditMode}
                  onClick={() => {
                    if (directEditMode) {
                      setDirectEditMode(false);
                      setHeroUploadError(null);
                    } else {
                      startDirectEdit();
                    }
                  }}
                />
                <AdminBvButton />
              </>
            )}
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setDirectEditMode(false);
                  setEditingInteraction(null);
                  setAdminView('create');
                }}
                className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Nouvelle interaction</span>
              </button>
            ) : currentUserEmail ? (
              <span
                title={currentUserEmail}
                className="text-xs font-medium text-[#5C534A] hidden sm:flex items-center gap-1.5 max-w-[125px] sm:max-w-[180px]"
              >
                <User className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                <span className="truncate">{currentUserEmail}</span>
              </span>
            ) : null}
          </div>

          <nav className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-center gap-x-4 gap-y-2 sm:gap-x-6 pt-2.5 lg:pt-0 border-t border-[#E5DDD0]/70 lg:border-t-0 lg:overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium text-[#5C534A]">
            <button
              type="button"
              onClick={() => {
                setAdminView('list');
                setEditingInteraction(null);
              }}
              className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                adminView === 'list'
                  ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                  : 'hover:text-[#1E1B18]'
              }`}
            >
              Guichet & Plis
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingInteraction(null);
                    setAdminView('create');
                  }}
                  className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                    adminView === 'create'
                      ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                      : 'hover:text-[#1E1B18]'
                  }`}
                >
                  Créer une interaction
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingInteraction(null);
                    setAdminView('stats');
                  }}
                  className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                    adminView === 'stats'
                      ? 'text-[#C83E4D] font-semibold border-b-2 border-[#C83E4D]'
                      : 'hover:text-[#1E1B18]'
                  }`}
                >
                  Ouvertures ({logs.length})
                </button>
              </>
            )}

            {onSwitchToMailClub && (
              <button
                type="button"
                onClick={onSwitchToMailClub}
                className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#1E1B18] flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Le Mail Club</span>
              </button>
            )}

            <a
              href="/jeux"
              onClick={(e) => {
                e.preventDefault();
                onSwitchToGames();
              }}
              className="whitespace-nowrap shrink-0 cursor-pointer py-0.5 hover:text-[#1E1B18] flex items-center gap-1.5"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span>Salon des Jeux</span>
            </a>
          </nav>
        </div>
      </div>

      <FestivePineGarland />

      {isAdmin && directEditMode && adminView === 'list' && (
        <DirectPageToolbar
          pageLabel="Bureau de Poste"
          saveLabel="Enregistrer"
          onSave={() => {
            onSaveSettings({
              ...draftSettings,
              updatedAt: Date.now(),
            });
            setDirectEditMode(false);
          }}
          onCancel={() => {
            setDirectEditMode(false);
            setHeroUploadError(null);
          }}
        />
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-10">
        {isAdmin && adminView === 'stats' ? (
          <section className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden">
            <div className="p-6 border-b border-[#EFEAE1] flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                  Registre des ouvertures du Bureau de Poste
                </h2>
                <p className="text-xs text-[#6E655B] mt-0.5">
                  Historique des coffres déverrouillés et enveloppes ouvertes par tes membres.
                </p>
              </div>
              <div className="font-postal-mono text-sm font-semibold text-[#1E1B18]">
                {logs.length} ouverture{logs.length > 1 ? 's' : ''}
              </div>
            </div>

            {logs.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <BarChart3 className="w-8 h-8 text-[#A8A29E] mx-auto" />
                <p className="text-sm font-semibold text-[#37322D]">
                  Aucune ouverture enregistrée pour l’instant
                </p>
                <p className="text-xs text-[#6E655B]">
                  Les validations de coffres et plis apparaîtront ici en temps réel.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] text-[#6E655B] border-b border-[#EFEAE1]">
                    <tr>
                      <th className="py-3 px-5 font-semibold">Date</th>
                      <th className="py-3 px-5 font-semibold">Interaction</th>
                      <th className="py-3 px-5 font-semibold">Visiteur / Membre</th>
                      <th className="py-3 px-5 font-semibold text-right">Code saisi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE1]">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#FAF7F2]/60">
                        <td className="py-3 px-5 font-postal-mono text-[#6E655B]">
                          {new Date(log.completedAt).toLocaleString('fr-FR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-5 font-semibold text-[#1E1B18]">
                          {log.interactionTitle || log.interactionId}
                        </td>
                        <td className="py-3 px-5 text-[#37322D]">{log.visitorEmail}</td>
                        <td className="py-3 px-5 text-right font-postal-mono font-semibold text-[#047857]">
                          {log.enteredCode || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : (
          <div className="flex flex-col gap-10">
            {heroUploadError && directEditMode && (
              <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold rounded-xl">
                {heroUploadError}
              </div>
            )}
            {/* HERO COUNTER SPLIT (ADAPTS TO FULL WIDTH WHEN IMAGE REMOVED — MOVES BELOW INTERACTIONS ON SMARTPHONE) */}
            {(() => {
              const isEditingHero = isAdmin && directEditMode;
              const activeHero = isEditingHero ? draftSettings : settings;
              const resolvedSubtitle =
                (activeHero.heroSubtitle ===
                'Prolongez l’expérience de votre courrier papier : ouvrez les coffres à code du mois, décachetez vos plis secrets et accédez aux résultats réservés aux abonnés.'
                  ? 'Prolonge l’expérience de ton courrier papier : ouvre les coffres à code du mois, décachette tes plis secrets et accède aux résultats réservés aux abonnés.'
                  : activeHero.heroSubtitle) ||
                'Prolonge l’expérience de ton courrier papier : ouvre les coffres à code du mois, décachette tes plis secrets et accède aux résultats réservés aux abonnés.';

              const handleDirectCounterFile = async (file: File) => {
                setHeroUploadError(null);
                try {
                  const dataUrl = await compressImageFileToDataUrl(file, 1400, 0.86);
                  setDraftSettings((prev) => ({
                    ...prev,
                    heroImageUrl: dataUrl,
                    hideHeroImage: false,
                  }));
                } catch (err: any) {
                  setHeroUploadError(err?.message || 'Impossible de charger cette image.');
                }
              };

              return (
                <section
                  className={`relative order-2 sm:order-1 rounded-[26px] overflow-hidden ${
                    isNoel
                      ? 'bg-gradient-to-b from-[#FCF6EC] via-[#FFFDF9] to-[#F4EFE5] border-2 border-[#C99A3B]/60 shadow-[0_14px_34px_rgba(33,70,58,0.10)]'
                      : siteTheme === 'hiver'
                      ? 'bg-gradient-to-b from-[#F4FAFD] via-[#FFFFFF] to-[#EDF5FA] border border-[#BFD6E8] shadow-sm'
                      : 'bg-white border border-[#E5DDD0] shadow-xs'
                  }`}
                >
                  <ChaletAwningStrip />
                  <HollySprigCorner className="top-12 sm:top-14 right-3 sm:right-4 opacity-90 z-10" />

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch relative z-10">
                    {activeHero.hideHeroImage ? (
                      <div className="lg:col-span-12 p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 sm:gap-8">
                        <div className="space-y-3 max-w-2xl flex-1">
                          <DirectText
                            editing={isEditingHero}
                            value={activeHero.eyebrow || 'Mail Club · Sticky & Kawaii'}
                            onChange={(v) => setDraftSettings((p) => ({ ...p, eyebrow: v }))}
                            as="p"
                            placeholder="Sur-titre"
                            className="text-xs font-extrabold uppercase tracking-[0.07em] text-[#B82E3D]"
                          />
                          <DirectText
                            editing={isEditingHero}
                            value={activeHero.heroTitle || 'Le Bureau de Poste Virtuel du Mail Club'}
                            onChange={(v) => setDraftSettings((p) => ({ ...p, heroTitle: v }))}
                            as="h1"
                            multiline
                            placeholder="Titre du Bureau de Poste"
                            className={`font-editorial text-3xl sm:text-4xl font-semibold leading-tight ${
                              isNoel ? 'text-[#1D3B31]' : 'text-[#1E1B18]'
                            } ${isEditingHero ? '' : 'text-balance'}`}
                          />
                          <DirectText
                            editing={isEditingHero}
                            value={resolvedSubtitle}
                            onChange={(v) => setDraftSettings((p) => ({ ...p, heroSubtitle: v }))}
                            as="p"
                            multiline
                            placeholder="Présentation..."
                            className="text-sm sm:text-base text-[#5C534A] leading-relaxed"
                          />
                          {isEditingHero && (
                            <div className="pt-2">
                              <DirectImageControls
                                imageUrl={draftSettings.heroImageUrl || ''}
                                hideImage={Boolean(draftSettings.hideHeroImage)}
                                onUploadFile={handleDirectCounterFile}
                                onChangeUrl={(val) =>
                                  setDraftSettings((prev) => ({
                                    ...prev,
                                    heroImageUrl: val,
                                    hideHeroImage: val.trim() ? false : prev.hideHeroImage,
                                  }))
                                }
                                onResetDefault={() =>
                                  setDraftSettings((prev) => ({
                                    ...prev,
                                    heroImageUrl: '',
                                    hideHeroImage: false,
                                  }))
                                }
                                onToggleHide={(hide) =>
                                  setDraftSettings((prev) => ({
                                    ...prev,
                                    hideHeroImage: hide,
                                  }))
                                }
                              />
                            </div>
                          )}
                        </div>

                        <div className="w-full lg:w-[440px] shrink-0 space-y-3">
                          {/* Direct Postal Code Lookup */}
                          <form
                            onSubmit={handleLookupSubmit}
                            className={`rounded-2xl p-4 space-y-2.5 border ${
                              isNoel
                                ? 'bg-[#FAF3E6]/90 border-[#DFC07A] shadow-xs'
                                : 'bg-[#FAF7F2] border-[#E5DDD0]'
                            }`}
                          >
                            <label
                              className={`block text-xs font-bold ${
                                isNoel ? 'text-[#1D3B31]' : 'text-[#37322D]'
                              }`}
                            >
                              Tu as un code inscrit sur ton courrier ?
                            </label>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={codeLookup}
                                onChange={(e) => {
                                  setCodeLookup(e.target.value);
                                  if (lookupError) setLookupError(null);
                                }}
                                placeholder="Ex : JANVIER"
                                className="flex-1 px-3.5 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-sm font-postal-mono font-semibold uppercase text-[#1E1B18] focus:outline-none focus:border-[#B82E3D]"
                              />
                              <button
                                type="submit"
                                className="px-5 py-2.5 bg-[#B82E3D] hover:bg-[#9E2431] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
                              >
                                Ouvrir ce pli
                              </button>
                            </div>
                            {lookupError && (
                              <p className="text-xs font-semibold text-[#991B1B]">{lookupError}</p>
                            )}
                          </form>

                          {isAdmin && !isEditingHero && (
                            <div className="flex justify-end">
                              <DirectEditToggleButton editing={false} onClick={startDirectEdit} />
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-6">
                          <div className="space-y-3 max-w-xl">
                            <DirectText
                              editing={isEditingHero}
                              value={activeHero.eyebrow || 'Mail Club · Sticky & Kawaii'}
                              onChange={(v) => setDraftSettings((p) => ({ ...p, eyebrow: v }))}
                              as="p"
                              placeholder="Sur-titre"
                              className="text-xs font-extrabold uppercase tracking-[0.07em] text-[#B82E3D]"
                            />
                            <DirectText
                              editing={isEditingHero}
                              value={activeHero.heroTitle || 'Le Bureau de Poste Virtuel du Mail Club'}
                              onChange={(v) => setDraftSettings((p) => ({ ...p, heroTitle: v }))}
                              as="h1"
                              multiline
                              placeholder="Titre du Bureau de Poste"
                              className={`font-editorial text-3xl sm:text-4xl font-semibold leading-tight ${
                                isNoel ? 'text-[#1D3B31]' : 'text-[#1E1B18]'
                              } ${isEditingHero ? '' : 'text-balance'}`}
                            />
                            <DirectText
                              editing={isEditingHero}
                              value={resolvedSubtitle}
                              onChange={(v) => setDraftSettings((p) => ({ ...p, heroSubtitle: v }))}
                              as="p"
                              multiline
                              placeholder="Présentation..."
                              className="text-sm sm:text-base text-[#5C534A] leading-relaxed"
                            />
                          </div>

                          {/* Direct Postal Code Lookup */}
                          <form
                            onSubmit={handleLookupSubmit}
                            className={`rounded-2xl p-4 space-y-2.5 max-w-lg border ${
                              isNoel
                                ? 'bg-[#FAF3E6]/90 border-[#DFC07A] shadow-xs'
                                : 'bg-[#FAF7F2] border-[#E5DDD0]'
                            }`}
                          >
                            <label
                              className={`block text-xs font-bold ${
                                isNoel ? 'text-[#1D3B31]' : 'text-[#37322D]'
                              }`}
                            >
                              Tu as un code inscrit sur ton courrier ?
                            </label>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={codeLookup}
                                onChange={(e) => {
                                  setCodeLookup(e.target.value);
                                  if (lookupError) setLookupError(null);
                                }}
                                placeholder="Ex : JANVIER"
                                className="flex-1 px-3.5 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-sm font-postal-mono font-semibold uppercase text-[#1E1B18] focus:outline-none focus:border-[#B82E3D]"
                              />
                              <button
                                type="submit"
                                className="px-5 py-2.5 bg-[#B82E3D] hover:bg-[#9E2431] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
                              >
                                Ouvrir ce pli
                              </button>
                            </div>
                            {lookupError && (
                              <p className="text-xs font-semibold text-[#991B1B]">{lookupError}</p>
                            )}
                          </form>
                        </div>

                        <div className="relative lg:col-span-5 min-h-[240px] lg:min-h-full bg-[#FAF7F2] border-t lg:border-t-0 lg:border-l border-[#DFC07A]/50">
                          <img
                            src={activeHero.heroImageUrl || postCounterImg}
                            alt="Comptoir illustré du Bureau de Poste Mail Club"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {isEditingHero ? (
                            <div className="absolute inset-x-3 bottom-3 z-20">
                              <DirectImageControls
                                imageUrl={draftSettings.heroImageUrl || ''}
                                hideImage={Boolean(draftSettings.hideHeroImage)}
                                onUploadFile={handleDirectCounterFile}
                                onChangeUrl={(val) =>
                                  setDraftSettings((prev) => ({
                                    ...prev,
                                    heroImageUrl: val,
                                    hideHeroImage: val.trim() ? false : prev.hideHeroImage,
                                  }))
                                }
                                onResetDefault={() =>
                                  setDraftSettings((prev) => ({
                                    ...prev,
                                    heroImageUrl: '',
                                    hideHeroImage: false,
                                  }))
                                }
                                onToggleHide={(hide) =>
                                  setDraftSettings((prev) => ({
                                    ...prev,
                                    hideHeroImage: hide,
                                  }))
                                }
                              />
                            </div>
                          ) : isAdmin ? (
                            <div className="absolute bottom-3 right-3">
                              <DirectEditToggleButton editing={false} onClick={startDirectEdit} />
                            </div>
                          ) : null}
                        </div>
                      </>
                    )}
                  </div>
                </section>
              );
            })()}

            {/* INTERACTIONS CATALOGUE */}
            <section className="order-1 sm:order-2 space-y-5">
              <div
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4 ${
                  isNoel ? 'border-[#DFC07A]/60' : 'border-[#E5DDD0]'
                }`}
              >
                <div>
                  <h2
                    className={`font-editorial text-xl sm:text-2xl font-semibold ${
                      isNoel ? 'text-[#1D3B31]' : 'text-[#1E1B18]'
                    }`}
                  >
                    Bureau de poste de Valbrume
                  </h2>
                  <p className="text-xs text-[#6E655B] mt-0.5">
                    {visibleInteractions.length} interaction
                    {visibleInteractions.length > 1 ? 's' : ''} au bureau de poste
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Rechercher un mois..."
                      className={`w-full pl-8 pr-3 py-2 bg-white border rounded-xl text-xs text-[#1E1B18] focus:outline-none focus:border-[#B82E3D] ${
                        isNoel ? 'border-[#DFC07A]/80' : 'border-[#D6CEC2]'
                      }`}
                    />
                  </div>

                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className={`px-3 py-2 bg-white border rounded-xl text-xs font-semibold text-[#1D3B31] cursor-pointer shrink-0 ${
                      isNoel ? 'border-[#DFC07A]/80' : 'border-[#D6CEC2]'
                    }`}
                  >
                    <option value="all">Tous les types</option>
                    <option value="vault_code">Coffres à code</option>
                    <option value="envelope_reveal">Enveloppes cachetées</option>
                    <option value="secret_letter">Mots secrets</option>
                    <option value="postal_stamp">Tampons postaux</option>
                  </select>
                </div>
              </div>

              {visibleInteractions.length === 0 ? (
                <div
                  className={`rounded-2xl p-12 text-center space-y-3 border ${
                    isNoel
                      ? 'bg-[#FFFDF9] border-[#DFC07A]/70'
                      : 'bg-white border-[#E5DDD0]'
                  }`}
                >
                  <Mail className="w-8 h-8 text-[#B82E3D]/70 mx-auto" />
                  <p className="text-sm font-semibold text-[#1D3B31]">
                    Aucune interaction trouvée
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingInteraction(null);
                        setAdminView('create');
                      }}
                      className="px-4 py-2 bg-[#B82E3D] hover:bg-[#9E2431] text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Créer une interaction</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {visibleInteractions.map((item) => {
                    const itemLogsCount = logs.filter((l) => l.interactionId === item.id).length;
                    return (
                      <article
                        key={item.id}
                        className={`relative rounded-2xl overflow-hidden flex flex-col justify-between transition-all ${
                          isNoel
                            ? 'bg-gradient-to-b from-[#FFFDF9] to-[#FAF5EC] border-2 border-[#C99A3B]/55 hover:border-[#B82E3D]/70 shadow-[0_8px_22px_rgba(33,70,58,0.07)]'
                            : 'bg-white border border-[#E5DDD0] hover:border-[#C83E4D]/60 shadow-xs'
                        }`}
                      >
                        <CandyCaneRibbonTrim />
                        {isNoel && (
                          <HollySprigCorner className="top-2.5 right-2 !w-7 !h-7 opacity-80 z-10" />
                        )}

                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4 relative z-10">
                          <div className="space-y-3">
                            {/* Zero-pill quiet metadata line */}
                            <div
                              className={`flex items-center justify-between gap-2 text-xs text-[#6E655B] ${
                                isNoel ? 'pr-7' : ''
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0 truncate">
                                <span className="text-[#B82E3D]">
                                  {getInteractionIcon(item.interactionType)}
                                </span>
                                <span className="font-semibold text-[#1D3B31]">
                                  {item.monthLabel}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{getInteractionTypeLabel(item.interactionType)}</span>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <h3
                                className={`font-editorial text-xl font-semibold leading-snug ${
                                  isNoel ? 'text-[#1D3B31]' : 'text-[#1E1B18]'
                                }`}
                              >
                                {item.title}
                              </h3>
                              <p className="text-xs text-[#5C534A] leading-relaxed line-clamp-3">
                                {item.description || item.resultPage.subtitle || 'Interaction postale du Mail Club.'}
                              </p>
                            </div>

                            <div className="text-xs text-[#6E655B] flex items-center gap-2 font-postal-mono">
                              <span>{item.accessType === 'subscribers' ? 'Abonnés' : 'Public'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{item.isDraft ? 'Brouillon' : 'Publiée'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{itemLogsCount} ouv.</span>
                            </div>
                          </div>

                          <div
                            className={`pt-3 border-t space-y-2.5 ${
                              isNoel ? 'border-[#E7D8B9]' : 'border-[#EFEAE1]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectInteraction(item)}
                              className={`w-full py-2.5 px-4 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs ${
                                isNoel
                                  ? 'bg-[#21463A] hover:bg-[#B82E3D]'
                                  : 'bg-[#1E1B18] hover:bg-[#C83E4D]'
                              }`}
                            >
                              <span>{item.openButtonLabel?.trim() || 'Ouvrir ce guichet'}</span>
                              <ChevronRight className="w-4 h-4" />
                            </button>

                            {isAdmin && (
                              <div className="flex items-center justify-between gap-1.5 pt-1 text-xs">
                                <button
                                  type="button"
                                  onClick={() => handleCopyShareLink(item)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#FAF4E8] hover:bg-[#EFE4CF] border border-[#E5D6B8] text-[#1D3B31] font-semibold flex items-center gap-1 cursor-pointer"
                                  title="Copier le lien direct"
                                >
                                  {copiedId === item.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                  <span>{copiedId === item.id ? 'Copié' : 'Lien'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onToggleDraft(item)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#FAF4E8] hover:bg-[#EFE4CF] border border-[#E5D6B8] text-[#1D3B31] font-semibold flex items-center gap-1 cursor-pointer"
                                  title={item.isDraft ? 'Publier' : 'Mettre en brouillon'}
                                >
                                  {item.isDraft ? (
                                    <Eye className="w-3.5 h-3.5 text-emerald-700" />
                                  ) : (
                                    <EyeOff className="w-3.5 h-3.5 text-amber-700" />
                                  )}
                                  <span>{item.isDraft ? 'Publier' : 'Brouillon'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingInteraction(item);
                                    setAdminView('create');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#FAF4E8] hover:bg-[#EFE4CF] border border-[#E5D6B8] text-[#1D3B31] font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Modifier</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setInteractionToDelete(item)}
                                  className="p-1.5 rounded-lg bg-[#FAF4E8] hover:bg-[#FEF2F2] border border-[#E5D6B8] text-[#B82E3D] cursor-pointer"
                                  title="Supprimer"
                                  aria-label={`Supprimer ${item.title}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {isAdmin && showHeroEditor && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hero-editor-title"
        >
          <div className="bg-white border border-[#E5DDD0] rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-[#EFEAE1] flex items-center justify-between gap-4">
              <div>
                <h2
                  id="hero-editor-title"
                  className="font-editorial text-xl font-semibold text-[#1E1B18]"
                >
                  Personnaliser le comptoir du Bureau de Poste
                </h2>
                <p className="text-xs text-[#6E655B] mt-0.5">
                  Modifie l’illustration d’accueil et les textes affichés aux visiteurs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHeroEditor(false)}
                className="p-2 rounded-lg text-[#6E655B] hover:text-[#1E1B18] hover:bg-[#FAF7F2] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Image preview & controls */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-[#37322D]">
                  Illustration du guichet
                </label>
                {draftSettings.hideHeroImage ? (
                  <div className="h-32 rounded-xl border-2 border-dashed border-[#D6CEC2] bg-[#FAF7F2] flex flex-col items-center justify-center text-center px-4">
                    <p className="text-xs font-semibold text-[#37322D]">
                      Aucune image affichée
                    </p>
                    <p className="text-[11px] text-[#6E655B] mt-1">
                      La largeur du texte et de la recherche de code s’adapte automatiquement sur toute la bannière.
                    </p>
                  </div>
                ) : (
                  <div className="relative h-48 rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2]">
                    <img
                      src={draftSettings.heroImageUrl || postCounterImg}
                      alt="Aperçu du comptoir"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="px-3.5 py-2 bg-[#1E1B18] hover:bg-[#C83E4D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5 transition-colors">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Importer une image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleHeroFileChange}
                      className="sr-only"
                    />
                  </label>

                  {(draftSettings.heroImageUrl || draftSettings.hideHeroImage) && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          heroImageUrl: '',
                          hideHeroImage: false,
                        }))
                      }
                      className="px-3.5 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Image d’origine</span>
                    </button>
                  )}

                  {!draftSettings.hideHeroImage && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((prev) => ({
                          ...prev,
                          heroImageUrl: '',
                          hideHeroImage: true,
                        }))
                      }
                      className="px-3.5 py-2 bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#C83E4D] text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer l’image (aucune)</span>
                    </button>
                  )}
                </div>

                {heroUploadError && (
                  <p className="text-xs font-semibold text-[#991B1B]">{heroUploadError}</p>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#6E655B] mb-1">
                    Ou coller l’URL d’une image
                  </label>
                  <input
                    type="url"
                    value={draftSettings.heroImageUrl || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftSettings((prev) => ({
                        ...prev,
                        heroImageUrl: val,
                        hideHeroImage: val.trim() ? false : prev.hideHeroImage,
                      }));
                    }}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                  />
                </div>
              </div>

              {/* Editable texts */}
              <div className="space-y-3 pt-2 border-t border-[#EFEAE1]">
                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Sur-titre
                  </label>
                  <input
                    type="text"
                    value={draftSettings.eyebrow || ''}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, eyebrow: e.target.value }))
                    }
                    placeholder="Mail Club · Sticky & Kawaii"
                    className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Titre du Bureau de Poste
                  </label>
                  <input
                    type="text"
                    value={draftSettings.heroTitle}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, heroTitle: e.target.value }))
                    }
                    placeholder="Le Bureau de Poste Virtuel du Mail Club"
                    className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#37322D] mb-1">
                    Texte de présentation
                  </label>
                  <textarea
                    rows={3}
                    value={draftSettings.heroSubtitle}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({ ...prev, heroSubtitle: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#FAF7F2] border-t border-[#EFEAE1] flex items-center justify-end gap-2.5 rounded-b-2xl">
              <button
                type="button"
                onClick={() => setShowHeroEditor(false)}
                className="px-4 py-2 bg-white hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveSettings({
                    ...draftSettings,
                    updatedAt: Date.now(),
                  });
                  setShowHeroEditor(false);
                }}
                className="px-5 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdmin && interactionToDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-interaction-title"
          onClick={() => setInteractionToDelete(null)}
        >
          <div
            className="bg-white border border-[#E5DDD0] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#C83E4D] flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    id="delete-interaction-title"
                    className="font-editorial text-lg font-semibold text-[#1E1B18]"
                  >
                    Supprimer cette interaction ?
                  </h2>
                  <p className="text-xs text-[#6E655B] font-postal-mono">
                    {interactionToDelete.shortCode} · {interactionToDelete.monthLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInteractionToDelete(null)}
                className="p-1.5 rounded-lg text-[#6E655B] hover:text-[#1E1B18] hover:bg-[#FAF7F2] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#5C534A] leading-relaxed">
              Veux-tu vraiment supprimer définitivement{' '}
              <strong className="text-[#1E1B18]">« {interactionToDelete.title} »</strong> du Bureau de Poste Virtuel ?
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setInteractionToDelete(null)}
                className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-lg cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = interactionToDelete.id;
                  setInteractionToDelete(null);
                  onDeleteInteraction(targetId);
                }}
                className="px-4 py-2 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Supprimer définitivement
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};
