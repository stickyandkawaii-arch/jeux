import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  Loader2,
  Lock,
  Plus,
  Settings2,
  Stamp,
  Trash2,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import stampJanvierImg from '../../assets/images/stamp_janvier_coffre_cle_1798819424692.jpg';
import stampFevrierImg from '../../assets/images/stamp_fevrier_roue_moulin_1798819424892.jpg';
import {
  PassportStampAccessTier,
  PassportStampActivityType,
  PassportStampDefinition,
  PassportStampInkColor,
  PassportStampViewItem,
} from '../../types';
import {
  AccountPreviewMode,
  AdminPassportActivityOption,
  deleteAdminPassportStamp,
  fetchAdminPassportStamps,
  fetchMyStampBooklet,
  saveAdminPassportStamp,
} from '../../utils/passportStampsClient';
import { ValbrumeArchiveRewardCard } from '../common/ValbrumeArchiveRewardCard';

interface StampPassportSectionProps {
  userKey?: string;
  isAdminHint?: boolean;
  previewMode?: AccountPreviewMode;
  onOpenActivity?: (activityShortCodeOrId: string) => void;
  onOpenPostOffice?: () => void;
  onOpenMailClub?: () => void;
  embedded?: boolean;
}

const DEFAULT_STAMP_IMAGES: Record<string, string> = {
  janvier_coffre_cle: stampJanvierImg,
  fevrier_roue_moulin: stampFevrierImg,
};

const INK_STYLES: Record<
  PassportStampInkColor,
  { ring: string; label: string; dot: string; bgSoft: string; hex: string }
> = {
  navy: {
    ring: 'border-[#1A2B4C]/45',
    label: 'text-[#1A2B4C]',
    dot: 'bg-[#1A2B4C]',
    bgSoft: 'bg-[#1A2B4C]/6',
    hex: '#1A2B4C',
  },
  burgundy: {
    ring: 'border-[#7A2334]/45',
    label: 'text-[#7A2334]',
    dot: 'bg-[#7A2334]',
    bgSoft: 'bg-[#7A2334]/6',
    hex: '#7A2334',
  },
  forest: {
    ring: 'border-[#21463A]/45',
    label: 'text-[#21463A]',
    dot: 'bg-[#21463A]',
    bgSoft: 'bg-[#21463A]/6',
    hex: '#21463A',
  },
  gold: {
    ring: 'border-[#9A6B1C]/45',
    label: 'text-[#875D16]',
    dot: 'bg-[#C99A3B]',
    bgSoft: 'bg-[#C99A3B]/10',
    hex: '#C99A3B',
  },
  sepia: {
    ring: 'border-[#5C4332]/45',
    label: 'text-[#5C4332]',
    dot: 'bg-[#5C4332]',
    bgSoft: 'bg-[#5C4332]/8',
    hex: '#5C4332',
  },
};

function resolveStampImageSrc(stamp: PassportStampDefinition): string {
  if (stamp.imageUrl && stamp.imageUrl.trim()) return stamp.imageUrl.trim();
  if (stamp.defaultImageKey && DEFAULT_STAMP_IMAGES[stamp.defaultImageKey]) {
    return DEFAULT_STAMP_IMAGES[stamp.defaultImageKey];
  }
  return '';
}

function formatFrenchShortDate(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return '';
  const d = new Date(ts);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatIsoToFrench(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function getTierLabel(tier: PassportStampAccessTier): string {
  if (tier === 'resident') return 'Résidents';
  if (tier === 'voyageur') return 'Voyageurs & Résidents';
  return 'Membres Mail Club';
}

const EMPTY_ADMIN_FORM = {
  id: '',
  editionKey: '2027-03',
  monthLabel: 'Mars 2027',
  title: '',
  imageUrl: '',
  defaultImageKey: '' as '' | 'janvier_coffre_cle' | 'fevrier_roue_moulin',
  inkColor: 'forest' as PassportStampInkColor,
  activityType: 'post_interaction' as PassportStampActivityType,
  activityId: '',
  activityLabel: '',
  activityShortCode: '',
  unlockCondition: '',
  accessTier: 'resident' as PassportStampAccessTier,
  publishDate: '2027-03-01',
};

export const StampPassportSection: React.FC<StampPassportSectionProps> = ({
  userKey,
  isAdminHint = false,
  previewMode = 'actual' as AccountPreviewMode,
  onOpenActivity,
  onOpenPostOffice,
  onOpenMailClub,
  embedded = false,
}) => {
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [isServerAdmin, setIsServerAdmin] = useState(false);
  const [stamps, setStamps] = useState<PassportStampViewItem[]>([]);
  const [selectedStamp, setSelectedStamp] = useState<PassportStampViewItem | null>(null);

  // Admin management modal
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminStamps, setAdminStamps] = useState<
    (PassportStampDefinition & { activityIsDraft?: boolean })[]
  >([]);
  const [adminActivities, setAdminActivities] = useState<AdminPassportActivityOption[]>([]);
  const [adminForm, setAdminForm] = useState(EMPTY_ADMIN_FORM);
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminSuccess, setAdminSuccess] = useState<string | null>(null);

  const loadBooklet = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchMyStampBooklet(previewMode as AccountPreviewMode);
      setHasAccess(data.hasAccess);
      setIsServerAdmin(data.isAdmin);
      setStamps(data.stamps);
      setSelectedStamp((prev) => {
        if (!prev) return null;
        return data.stamps.find((s) => s.id === prev.id) || null;
      });
    } catch {
      setHasAccess(false);
      setStamps([]);
    } finally {
      setLoading(false);
    }
  }, [previewMode]);

  useEffect(() => {
    void loadBooklet();
  }, [loadBooklet, userKey, previewMode]);

  useEffect(() => {
    if (!selectedStamp && !showAdminModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showAdminModal) setShowAdminModal(false);
        else setSelectedStamp(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedStamp, showAdminModal]);

  const openAdminStudio = async () => {
    setAdminError(null);
    setAdminSuccess(null);
    setShowAdminModal(true);
    setAdminLoading(true);
    try {
      const data = await fetchAdminPassportStamps();
      setAdminStamps(data.stamps);
      setAdminActivities(data.activities);
    } catch (err: any) {
      setAdminError(err?.message || 'Impossible de charger les tampons.');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleEditStamp = (def: PassportStampDefinition) => {
    setAdminError(null);
    setAdminSuccess(null);
    setAdminForm({
      id: def.id,
      editionKey: def.editionKey || '2027-03',
      monthLabel: def.monthLabel || '',
      title: def.title || '',
      imageUrl: def.imageUrl || '',
      defaultImageKey: def.defaultImageKey || '',
      inkColor: def.inkColor || 'navy',
      activityType: def.activityType || 'post_interaction',
      activityId: def.activityId || '',
      activityLabel: def.activityLabel || '',
      activityShortCode: def.activityShortCode || '',
      unlockCondition: def.unlockCondition || '',
      accessTier: def.accessTier || 'all',
      publishDate: def.publishDate || `${def.editionKey || '2027-03'}-01`,
    });
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAdminError('Format accepté : PNG, JPG ou WEBP.');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setAdminError('L’illustration ne doit pas dépasser 2,5 Mo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAdminForm((prev) => ({
        ...prev,
        imageUrl: String(reader.result || ''),
        defaultImageKey: '',
      }));
      setAdminError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAdminStamp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);
    setAdminSuccess(null);
    setAdminSaving(true);
    try {
      const nextList = await saveAdminPassportStamp({
        id: adminForm.id || undefined,
        editionKey: adminForm.editionKey,
        monthLabel: adminForm.monthLabel,
        title: adminForm.title,
        imageUrl: adminForm.imageUrl || undefined,
        defaultImageKey: adminForm.imageUrl ? '' : adminForm.defaultImageKey,
        inkColor: adminForm.inkColor,
        activityType: adminForm.activityType,
        activityId: adminForm.activityId,
        activityLabel: adminForm.activityLabel || undefined,
        activityShortCode: adminForm.activityShortCode || undefined,
        unlockCondition: adminForm.unlockCondition,
        accessTier: adminForm.accessTier,
        publishDate: adminForm.publishDate,
      });
      setAdminStamps(nextList);
      setAdminForm(EMPTY_ADMIN_FORM);
      setAdminSuccess('Tampon enregistré dans le carnet.');
      await loadBooklet();
    } catch (err: any) {
      setAdminError(err?.message || 'Erreur lors de la sauvegarde.');
    } finally {
      setAdminSaving(false);
    }
  };

  const handleDeleteAdminStamp = async (stampId: string) => {
    setAdminError(null);
    setAdminSuccess(null);
    try {
      const nextList = await deleteAdminPassportStamp(stampId);
      setAdminStamps(nextList);
      if (adminForm.id === stampId) setAdminForm(EMPTY_ADMIN_FORM);
      setAdminSuccess('Tampon retiré du catalogue.');
      await loadBooklet();
    } catch (err: any) {
      setAdminError(err?.message || 'Impossible de supprimer ce tampon.');
    }
  };

  if (loading) {
    return (
      <div
        className={
          embedded
            ? 'py-8 flex items-center justify-center gap-2 text-xs text-[#6E655B]'
            : 'rounded-[24px] bg-white border border-[#D4E0DC] px-5 py-8 flex items-center justify-center gap-2 text-xs text-[#6E655B]'
        }
      >
        <Loader2 className="w-4 h-4 animate-spin text-[#21463A]" />
        <span>Chargement du carnet de tampons...</span>
      </div>
    );
  }

  // Inviting teaser booklet for non-subscribed customers (no private progress or draft leaks!)
  if (!hasAccess) {
    return (
      <div
        className={
          embedded
            ? 'rounded-2xl border border-[#E5DDD0] overflow-hidden'
            : 'rounded-[24px] bg-white border border-[#D4E0DC] overflow-hidden shadow-xs'
        }
      >
        <div className="px-4 sm:px-6 py-4 bg-[#EEF6F3] border-b border-[#D4E0DC] space-y-1.5">
          <div className="flex items-center gap-2">
            <Stamp className="w-4 h-4 text-[#B82E3D] shrink-0" />
            <h4 className="font-editorial text-lg font-bold text-[#21463A]">
              Mon carnet de tampons
            </h4>
          </div>
          <p className="text-sm text-[#5C534A] leading-relaxed">
            Rejoins le Mail Club pour collectionner chaque mois un cachet illustré exclusif de Valbrume et conserver les documents d’archives que tu débloques dans ton compte.
          </p>
        </div>

        <div className="p-4 sm:p-6 space-y-5 bg-white">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            {/* Aperçu visuel public : tampon de Janvier 2027 */}
            <div className="rounded-2xl border border-[#D4E0DC] bg-[#F3F8F6] p-3 flex flex-col items-center text-center gap-2">
              <span className="font-postal-mono text-xs uppercase tracking-[0.06em] font-semibold text-[#21463A]">
                Janvier 2027
              </span>
              <div className="relative w-20 h-20 sm:w-[88px] sm:h-[88px] flex items-center justify-center">
                <img
                  src={stampJanvierImg}
                  alt="Aperçu du tampon de Janvier 2027"
                  className="w-full h-full object-contain rounded-full mix-blend-multiply opacity-95 contrast-[1.05]"
                />
              </div>
              <h5 className="font-editorial text-sm font-bold text-[#1E1B18] leading-snug">
                Le Coffre et la Clé
              </h5>
              <span className="text-xs font-semibold text-[#B82E3D]">
                Exclusif Mail Club
              </span>
            </div>

            {/* Emplacements mystères des mois suivants */}
            {['Édition suivante', 'Prochain mois', 'À venir', 'À venir', 'À venir'].map(
              (label, idx) => (
                <div
                  key={`${label}-${idx}`}
                  className="rounded-2xl border border-dashed border-[#D4E0DC] bg-[#FAF6EE]/60 p-3 flex flex-col items-center justify-between text-center gap-2"
                >
                  <span className="font-postal-mono text-xs uppercase tracking-[0.04em] font-semibold text-[#5C534A]">
                    {label}
                  </span>
                  <div className="w-20 h-20 sm:w-[88px] sm:h-[88px] rounded-full border-2 border-dashed border-[#D4E0DC] bg-white/80 flex items-center justify-center">
                    <Lock className="w-5 h-5 text-[#6E655B]/60" />
                  </div>
                  <h5 className="font-editorial text-sm font-semibold text-[#5C534A] leading-snug">
                    Cachet secret
                  </h5>
                  <span className="text-xs font-medium text-[#5C534A]">
                    À collectionner
                  </span>
                </div>
              )
            )}
          </div>

          <div className="rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-editorial text-base font-bold text-[#21463A]">
                Prêt à recevoir ton premier courrier de Valbrume ?
              </p>
              <p className="text-sm text-[#5C534A] leading-relaxed">
                Chaque édition du Mail Club t’ouvre de nouvelles activités au Bureau de Poste et des cachets illustrés à garder à vie.
              </p>
            </div>
            {onOpenMailClub && (
              <button
                type="button"
                onClick={onOpenMailClub}
                className="px-5 py-2.5 rounded-full bg-[#B82E3D] hover:bg-[#9C2331] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
              >
                <span>Découvrir le Mail Club</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const unlockedCount = stamps.filter((s) => s.unlocked).length;
  const canManageAdmin = isServerAdmin || isAdminHint;

  const progressPct = stamps.length > 0 ? Math.round((unlockedCount / stamps.length) * 100) : 0;

  return (
    <div
      className={
        embedded
          ? 'rounded-2xl bg-[#F3F8F6] border border-[#D4E0DC] p-4 sm:p-5 space-y-4'
          : 'rounded-[24px] bg-white border border-[#D4E0DC] overflow-hidden shadow-xs'
      }
    >
      {/* Booklet Header */}
      <div
        className={
          embedded
            ? 'flex flex-wrap items-center justify-between gap-3'
            : 'px-4 sm:px-6 py-4 bg-[#FAF6EE] border-b border-[#D4E0DC] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3'
        }
      >
        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div className="flex items-center gap-2 min-w-0">
              {embedded && (
                <div className="w-7 h-7 rounded-lg bg-white border border-[#D4E0DC] flex items-center justify-center shrink-0">
                  <Stamp className="w-3.5 h-3.5 text-[#B82E3D]" />
                </div>
              )}
              {!embedded && <Stamp className="w-4 h-4 text-[#B82E3D] shrink-0" />}
              <h4
                className={
                  embedded
                    ? 'font-editorial text-base font-bold text-[#21463A]'
                    : 'font-editorial text-lg font-bold text-[#21463A] leading-tight'
                }
              >
                Carnet de tampons
              </h4>
            </div>
            <div className="inline-flex items-center gap-2">
              <span className="text-sm font-bold text-[#21463A] bg-white border border-[#D4E0DC] rounded-full px-3 py-0.5 tabular-nums whitespace-nowrap">
                {unlockedCount} / {stamps.length}
              </span>
              {embedded && stamps.length > 0 && (
                <div className="w-20 h-2 rounded-full bg-white border border-[#D4E0DC] overflow-hidden hidden sm:block">
                  <div
                    className="h-full rounded-full bg-[#21463A] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
            </div>
          </div>
          {!embedded && (
            <p className="text-sm text-[#5C534A] leading-relaxed">
              Pour valider un tampon, réussis l’activité du mois au Bureau de Poste de Valbrume : dès qu’elle est validée, le cachet passe automatiquement en couleur avec ta date de réussite. Les activités accessibles dépendent de ta formule (Voyageur ou Résident).
            </p>
          )}
        </div>

        {(isServerAdmin || (!embedded && onOpenPostOffice)) && (
          <div className="flex flex-wrap items-center gap-2 sm:justify-end pt-0.5 sm:pt-0 shrink-0">
            {isServerAdmin && (
              <button
                type="button"
                onClick={openAdminStudio}
                className="px-3.5 py-2 rounded-full bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Settings2 className="w-4 h-4 shrink-0" />
                <span>Gérer les tampons</span>
              </button>
            )}
            {!embedded && onOpenPostOffice && (
              <button
                type="button"
                onClick={onOpenPostOffice}
                className="px-3 py-2 rounded-xl text-sm font-semibold text-[#21463A] hover:text-[#B82E3D] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>Bureau de Poste</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Booklet Grid */}
      <div className={embedded ? '' : 'p-4 sm:p-6 bg-white'}>
        {stamps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4E0DC] bg-white px-4 py-8 text-center text-sm text-[#5C534A]">
            Aucun tampon publié pour le moment. Les prochains cachets de Valbrume apparaîtront ici dès leur ouverture.
          </div>
        ) : (
          <div
            className={
              embedded
                ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-3.5'
                : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3'
            }
          >
            {stamps.map((stamp) => {
              const ink = INK_STYLES[stamp.inkColor] || INK_STYLES.navy;
              const imgSrc = resolveStampImageSrc(stamp);
              const dateLabel = formatFrenchShortDate(stamp.unlockedAt);

              return (
                <button
                  key={stamp.id}
                  type="button"
                  onClick={() => setSelectedStamp(stamp)}
                  className={`group relative rounded-2xl border p-4 flex flex-col items-center text-center gap-2.5 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A] ${
                    stamp.unlocked
                      ? 'bg-white border-[#D4E0DC] hover:border-[#21463A] hover:-translate-y-0.5 hover:shadow-sm'
                      : 'bg-white border-dashed border-[#D4E0DC] hover:border-[#21463A]'
                  }`}
                >
                  {/* Top-right status badge */}
                  {stamp.unlocked ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#21463A] text-white flex items-center justify-center"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#EEF6F3] border border-[#D4E0DC] text-[#5C534A] flex items-center justify-center"
                    >
                      <Lock className="w-3 h-3" />
                    </span>
                  )}

                  {/* Month / Year Heading */}
                  <span
                    className={`font-postal-mono text-xs uppercase tracking-[0.06em] font-semibold leading-tight pt-0.5 ${
                      stamp.unlocked ? 'text-[#21463A]' : 'text-[#5C534A]'
                    }`}
                  >
                    {stamp.monthLabel}
                  </span>

                  {/* Circular Vintage Stamp Impression */}
                  <div
                    className={`relative flex items-center justify-center rounded-full border border-[#D4E0DC] ${
                      embedded ? 'w-24 h-24 sm:w-[104px] sm:h-[104px]' : 'w-20 h-20 sm:w-[88px] sm:h-[88px]'
                    } ${stamp.unlocked ? 'bg-[#EEF6F3]' : 'bg-[#FAF6EE]'}`}
                  >
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={stamp.title}
                        className={`w-[88%] h-[88%] object-contain rounded-full mix-blend-multiply transition-all duration-300 ${
                          stamp.unlocked
                            ? 'grayscale-0 opacity-100 contrast-[1.06] brightness-[1.03] group-hover:scale-[1.04]'
                            : 'grayscale opacity-40 contrast-[0.9] brightness-[1.05]'
                        }`}
                      />
                    ) : (
                      <div
                        className={`w-16 h-16 rounded-full border-2 border-dashed flex items-center justify-center ${
                          stamp.unlocked ? `${ink.ring} ${ink.bgSoft}` : 'border-[#D4E0DC] bg-white'
                        }`}
                      >
                        <Stamp
                          className={`w-6 h-6 ${stamp.unlocked ? ink.label : 'text-[#5C534A]/70'}`}
                        />
                      </div>
                    )}
                  </div>

                  {/* Stamp Title */}
                  <h5
                    className={`font-editorial text-[15px] font-bold leading-snug ${
                      stamp.unlocked ? 'text-[#1E1B18]' : 'text-[#5C534A]'
                    }`}
                  >
                    {stamp.title}
                  </h5>

                  {/* Status Line */}
                  <p
                    className={`text-xs font-semibold leading-tight px-2.5 py-1 rounded-full ${
                      stamp.unlocked
                        ? 'bg-[#EEF6F3] text-[#21463A]'
                        : 'bg-[#FAF6EE] text-[#5C534A]'
                    }`}
                  >
                    {stamp.unlocked ? `Obtenu le ${dateLabel}` : 'À débloquer'}
                  </p>

                  {/* Discreet formula / future markers */}
                  {!stamp.isPublished && isServerAdmin && (
                    <span className="font-postal-mono text-xs text-[#B82E3D]">
                      Programmée · {formatIsoToFrench(stamp.publishDate)}
                    </span>
                  )}
                  {!stamp.unlocked && stamp.accessTier === 'resident' && !stamp.canAccessActivity && (
                    <span className="text-xs text-[#B82E3D]">Formule Résident</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Stamp Detail Modal */}
      {selectedStamp &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9990] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
            onClick={() => setSelectedStamp(null)}
          >
            <div
              className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-white border border-[#D4E0DC] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Top Bar */}
              <div className="sticky top-0 z-10 px-5 py-4 bg-[#FAF6EE] border-b border-[#D4E0DC] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-postal-mono text-[10px] uppercase tracking-[0.16em] text-[#B82E3D] font-semibold">
                    {selectedStamp.monthLabel} · {getTierLabel(selectedStamp.accessTier)}
                  </p>
                  <h3 className="font-editorial text-lg sm:text-xl font-bold text-[#21463A] truncate">
                    {selectedStamp.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStamp(null)}
                  aria-label="Fermer"
                  className="p-1.5 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-6">
                {/* Centered Stamp Showcase */}
                <div className="flex flex-col sm:flex-row items-center gap-5 rounded-2xl bg-[#F3F8F6] border border-[#D4E0DC] p-5">
                  <div className="w-32 h-32 sm:w-36 sm:h-36 shrink-0 flex items-center justify-center">
                    {resolveStampImageSrc(selectedStamp) ? (
                      <img
                        src={resolveStampImageSrc(selectedStamp)}
                        alt={selectedStamp.title}
                        className={`w-full h-full object-contain rounded-full mix-blend-multiply ${
                          selectedStamp.unlocked
                            ? 'grayscale-0 opacity-100 contrast-[1.06] brightness-[1.03]'
                            : 'grayscale opacity-45 contrast-[0.9] brightness-[1.05]'
                        }`}
                      />
                    ) : (
                      <Stamp className="w-12 h-12 text-[#6E655B]" />
                    )}
                  </div>

                  <div className="space-y-2 text-center sm:text-left min-w-0">
                    {selectedStamp.unlocked ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#21463A]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Réussi le {formatFrenchShortDate(selectedStamp.unlockedAt)}</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6E655B]">
                        <Lock className="w-4 h-4 shrink-0" />
                        <span>À débloquer</span>
                      </div>
                    )}

                    <p className="text-xs sm:text-[13px] text-[#4A423A] leading-relaxed">
                      {selectedStamp.unlockCondition}
                    </p>

                    {selectedStamp.activityLabel && (
                      <p className="text-[11px] text-[#6E655B]">
                        Activité associée :{' '}
                        <span className="font-semibold text-[#21463A]">
                          {selectedStamp.activityLabel}
                        </span>
                      </p>
                    )}

                    {!selectedStamp.unlocked && (
                      <div className="pt-2">
                        {selectedStamp.canAccessActivity ? (
                          <button
                            type="button"
                            onClick={() => {
                              const target =
                                selectedStamp.activityShortCode || selectedStamp.activityId;
                              setSelectedStamp(null);
                              if (target && onOpenActivity) onOpenActivity(target);
                              else onOpenPostOffice?.();
                            }}
                            className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <span>Accéder à l’activité</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <p className="text-xs text-[#B82E3D] font-medium">
                            Cette activité est réservée aux membres Résidents du Club Sticky.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Official Mayor Thank-You Letter (e.g. Février 2027) */}
                {selectedStamp.unlocked && selectedStamp.completionLetter && (
                  <div className="rounded-2xl border border-[#D4E0DC] bg-white p-5 sm:p-7 space-y-4 shadow-xs">
                    <div className="text-center border-b border-[#D4E0DC] pb-3.5 space-y-1">
                      <p className="font-postal-mono text-[11px] uppercase tracking-[0.22em] text-[#B82E3D] font-bold">
                        {selectedStamp.completionLetter.subtitle}
                      </p>
                      <h4 className="font-editorial text-lg sm:text-xl font-bold text-[#21463A]">
                        {selectedStamp.completionLetter.headline}
                      </h4>
                    </div>

                    <div className="space-y-3 text-sm text-[#2E2A26] leading-relaxed whitespace-pre-line font-editorial">
                      {selectedStamp.completionLetter.body}
                    </div>

                    <div className="pt-4 border-t border-[#D4E0DC] flex flex-col items-end text-right">
                      {selectedStamp.completionLetter.signatureImageUrl && (
                        <img
                          src={selectedStamp.completionLetter.signatureImageUrl}
                          alt="Signature"
                          className="h-12 object-contain mb-1 mix-blend-multiply"
                        />
                      )}
                      <p className="font-editorial text-base font-bold text-[#21463A]">
                        {selectedStamp.completionLetter.signatureName || 'Henri Delcourt'}
                      </p>
                      <p className="text-xs text-[#6E655B]">
                        {selectedStamp.completionLetter.signatureTitle || 'Maire de Valbrume'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Protected Archive Reward Preview + Download (strictly only once unlocked) */}
                {selectedStamp.unlocked && selectedStamp.reward && (
                  <ValbrumeArchiveRewardCard
                    reward={selectedStamp.reward}
                    isAdmin={canManageAdmin}
                    compact
                    onRewardUpdated={(updated) => {
                      setSelectedStamp((prev) =>
                        prev ? { ...prev, reward: updated } : prev
                      );
                      setStamps((prev) =>
                        prev.map((item) =>
                          item.id === selectedStamp.id ? { ...item, reward: updated } : item
                        )
                      );
                    }}
                  />
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Admin Stamp Management Modal */}
      {showAdminModal &&
        isServerAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9995] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
            onClick={() => setShowAdminModal(false)}
          >
            <div
              className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-[24px] bg-white border border-[#D4E0DC] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 px-5 py-4 bg-[#21463A] text-white flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-lg font-bold">
                    Administration · Carnet de tampons
                  </h3>
                  <p className="text-[11px] text-white/80">
                    Ajoute ou modifie les cachets mensuels, leurs droits d’accès et leur date de publication.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdminModal(false)}
                  aria-label="Fermer"
                  className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-5 gap-6">
                {/* Existing Stamps List */}
                <div className="lg:col-span-2 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-editorial text-sm font-bold text-[#21463A]">
                      Tampons configurés ({adminStamps.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminForm(EMPTY_ADMIN_FORM);
                        setAdminError(null);
                        setAdminSuccess(null);
                      }}
                      className="text-xs font-semibold text-[#B82E3D] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Nouveau</span>
                    </button>
                  </div>

                  {adminLoading ? (
                    <div className="py-8 flex justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-[#21463A]" />
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {adminStamps.map((def) => {
                        const img = resolveStampImageSrc(def);
                        return (
                          <div
                            key={def.id}
                            className={`rounded-xl border p-3 flex items-center gap-3 ${
                              adminForm.id === def.id
                                ? 'bg-[#FAF6EE] border-[#21463A]'
                                : 'bg-white border-[#D4E0DC]'
                            }`}
                          >
                            <div className="w-11 h-11 shrink-0 rounded-full bg-[#F3F8F6] border border-[#D4E0DC] flex items-center justify-center overflow-hidden">
                              {img ? (
                                <img
                                  src={img}
                                  alt={def.title}
                                  className="w-full h-full object-contain mix-blend-multiply"
                                />
                              ) : (
                                <Stamp className="w-5 h-5 text-[#6E655B]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-postal-mono text-[10px] text-[#B82E3D] uppercase">
                                {def.monthLabel} · {getTierLabel(def.accessTier)}
                              </p>
                              <p className="text-xs font-bold text-[#1E1B18] truncate">
                                {def.title}
                              </p>
                              <p className="text-[10px] text-[#6E655B] flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                <span>Publié le {formatIsoToFrench(def.publishDate)}</span>
                              </p>
                              {def.activityIsDraft && (
                                <p className="text-[10px] font-semibold text-[#9A5B13]">
                                  Activité en brouillon (masqué du carnet)
                                </p>
                              )}
                            </div>
                            <div className="flex flex-col gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleEditStamp(def)}
                                title="Modifier"
                                className="p-1.5 rounded-lg hover:bg-[#EEF6F3] text-[#21463A] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAdminStamp(def.id)}
                                title="Supprimer"
                                className="p-1.5 rounded-lg hover:bg-[#FDF3F2] text-[#B82E3D] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Create / Edit Form */}
                <form
                  onSubmit={handleSaveAdminStamp}
                  className="lg:col-span-3 rounded-2xl bg-[#FAF6EE]/60 border border-[#D4E0DC] p-4 sm:p-5 space-y-4"
                >
                  <h4 className="font-editorial text-sm font-bold text-[#21463A]">
                    {adminForm.id ? 'Modifier le tampon' : 'Ajouter un nouveau tampon mensuel'}
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[#37322D]">Clé mois (AAAA-MM)</span>
                      <input
                        type="month"
                        required
                        value={adminForm.editionKey}
                        onChange={(e) =>
                          setAdminForm((p) => ({ ...p, editionKey: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[#37322D]">Mois et année affichés</span>
                      <input
                        type="text"
                        required
                        placeholder="Ex : Mars 2027"
                        value={adminForm.monthLabel}
                        onChange={(e) =>
                          setAdminForm((p) => ({ ...p, monthLabel: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[#37322D]">Nom du tampon</span>
                      <input
                        type="text"
                        required
                        placeholder="Ex : La Lanterne du Port"
                        value={adminForm.title}
                        onChange={(e) => setAdminForm((p) => ({ ...p, title: e.target.value }))}
                        className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[#37322D]">Couleur d’encre</span>
                      <select
                        value={adminForm.inkColor}
                        onChange={(e) =>
                          setAdminForm((p) => ({
                            ...p,
                            inkColor: e.target.value as PassportStampInkColor,
                          }))
                        }
                        className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                      >
                        <option value="navy">Bleu nuit</option>
                        <option value="burgundy">Bordeaux</option>
                        <option value="forest">Vert sapin</option>
                        <option value="gold">Or ancien</option>
                        <option value="sepia">Sépia</option>
                      </select>
                    </label>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <span className="font-semibold text-[#37322D]">Illustration du tampon</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] font-semibold cursor-pointer inline-flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Importer PNG/JPG</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleImageFileUpload}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="url"
                        placeholder="Ou URL HTTPS d’illustration..."
                        value={adminForm.imageUrl.startsWith('data:') ? '' : adminForm.imageUrl}
                        onChange={(e) =>
                          setAdminForm((p) => ({
                            ...p,
                            imageUrl: e.target.value,
                            defaultImageKey: e.target.value ? '' : p.defaultImageKey,
                          }))
                        }
                        className="flex-1 min-w-[180px] rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[#37322D]">Type d’activité</span>
                      <select
                        value={adminForm.activityType}
                        onChange={(e) =>
                          setAdminForm((p) => ({
                            ...p,
                            activityType: e.target.value as PassportStampActivityType,
                          }))
                        }
                        className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                      >
                        <option value="post_interaction">Mission du Bureau de Poste</option>
                        <option value="game">Jeu / Parcours</option>
                        <option value="manual">Validation manuelle</option>
                      </select>
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[#37322D]">Activité associée</span>
                      {adminForm.activityType === 'post_interaction' && adminActivities.length > 0 ? (
                        <select
                          value={adminForm.activityId}
                          onChange={(e) => {
                            const selected = adminActivities.find((a) => a.id === e.target.value);
                            setAdminForm((p) => ({
                              ...p,
                              activityId: e.target.value,
                              activityLabel: selected?.title || p.activityLabel,
                              activityShortCode: selected?.shortCode || p.activityShortCode,
                            }));
                          }}
                          className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                        >
                          <option value="">— Choisir une mission —</option>
                          {adminActivities.map((act) => (
                            <option key={act.id} value={act.id}>
                              {act.title} {act.monthLabel ? `(${act.monthLabel})` : ''}
                              {act.isDraft ? ' — Brouillon' : ''}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          placeholder="Identifiant de l’activité"
                          value={adminForm.activityId}
                          onChange={(e) =>
                            setAdminForm((p) => ({ ...p, activityId: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                        />
                      )}
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-[#37322D]">Condition de déblocage</span>
                    <textarea
                      rows={2}
                      required
                      placeholder="Ex : Terminer le coffre ou valider le rapport d’enquête."
                      value={adminForm.unlockCondition}
                      onChange={(e) =>
                        setAdminForm((p) => ({ ...p, unlockCondition: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[#37322D]">Droits d’accès</span>
                      <select
                        value={adminForm.accessTier}
                        onChange={(e) =>
                          setAdminForm((p) => ({
                            ...p,
                            accessTier: e.target.value as PassportStampAccessTier,
                          }))
                        }
                        className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                      >
                        <option value="all">Tous les membres Mail Club</option>
                        <option value="voyageur">Voyageurs & Résidents</option>
                        <option value="resident">Résidents uniquement</option>
                      </select>
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-[#37322D]">Date de publication</span>
                      <input
                        type="date"
                        required
                        value={adminForm.publishDate}
                        onChange={(e) =>
                          setAdminForm((p) => ({ ...p, publishDate: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#D4E0DC] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                  </div>

                  {adminError && (
                    <div className="rounded-lg bg-[#FDF3F2] border border-[#E5B8B4] px-3 py-2 text-xs text-[#7A2334] flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B82E3D]" />
                      <span>{adminError}</span>
                    </div>
                  )}
                  {adminSuccess && (
                    <div className="rounded-lg bg-[#F4F9F6] border border-[#B8D5C4] px-3 py-2 text-xs text-[#21463A] flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#047857]" />
                      <span>{adminSuccess}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={adminSaving}
                      className="px-4 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#17352B] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      {adminSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{adminForm.id ? 'Enregistrer les modifications' : 'Ajouter ce tampon'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
