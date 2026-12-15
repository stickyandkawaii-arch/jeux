import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileJson,
  Gift,
  ImagePlus,
  Lock,
  MailOpen,
  RotateCcw,
  Save,
  Sparkles,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { PostChristmasCalendarConfig, PostChristmasDayItem } from '../../types';
import {
  DEFAULT_POST_CHRISTMAS_CONFIG,
  getPostChristmasDayDateInfo,
  normalizePostChristmasConfig,
} from '../../data/defaultPostChristmasDays';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { triggerAdventSnowBurst } from '../../utils/confetti';
import { useSiteTheme } from '../../utils/siteTheme';
import { CandyCaneRibbonTrim, HollySprigCorner } from '../common/ChristmasThemeDecor';

const OPENED_STORAGE_KEY = 'sk_post_xmas_15_opened';

export interface PostChristmasCalendarSectionProps {
  config?: PostChristmasCalendarConfig | null;
  isAdmin?: boolean;
  compact?: boolean;
  nowMs?: number;
  onSaveConfig?: (next: PostChristmasCalendarConfig) => Promise<void> | void;
  onNavigateInternal?: (path: string) => void;
}

const STAMP_EMOJI_PICKS = [
  '✨',
  '☕',
  '🎨',
  '🎲',
  '📔',
  '💌',
  '🥂',
  '🌟',
  '📮',
  '🎀',
  '🕯️',
  '🧩',
  '🌸',
  '🧣',
  '🎁',
  '❄️',
];

export const PostChristmasCalendarSection: React.FC<PostChristmasCalendarSectionProps> = ({
  config,
  isAdmin = false,
  compact = false,
  nowMs = Date.now(),
  onSaveConfig,
  onNavigateInternal,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const isHiver = siteTheme === 'hiver';
  const resolvedConfig = useMemo(() => normalizePostChristmasConfig(config), [config]);

  const [openedDays, setOpenedDays] = useState<number[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(OPENED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((n) => Number.isInteger(n) && n >= 1 && n <= 15);
        }
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  // Admin can toggle between real date locking ("Aperçu visiteur") and unlocked testing ("Mode admin")
  const [adminUnlockAll, setAdminUnlockAll] = useState<boolean>(isAdmin);
  const [activeDayModal, setActiveDayModal] = useState<PostChristmasDayItem | null>(null);
  const [shakingDay, setShakingDay] = useState<number | null>(null);
  const [patienceNote, setPatienceNote] = useState<string | null>(null);
  const [copiedPromo, setCopiedPromo] = useState(false);

  // Admin inline editing states
  const [editingDay, setEditingDay] = useState<PostChristmasDayItem | null>(null);
  const [editingHeader, setEditingHeader] = useState(false);
  const [headerDraft, setHeaderDraft] = useState({
    kicker: resolvedConfig.kicker || '',
    title: resolvedConfig.title || '',
    subtitle: resolvedConfig.subtitle || '',
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [brokenModalImage, setBrokenModalImage] = useState(false);

  // Admin JSON Import / Export modal states
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonDraftText, setJsonDraftText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonSuccess, setJsonSuccess] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  useEffect(() => {
    setHeaderDraft({
      kicker: resolvedConfig.kicker || '',
      title: resolvedConfig.title || '',
      subtitle: resolvedConfig.subtitle || '',
    });
  }, [resolvedConfig.kicker, resolvedConfig.title, resolvedConfig.subtitle]);

  useEffect(() => {
    setBrokenModalImage(false);
    setCopiedPromo(false);
  }, [activeDayModal?.day, activeDayModal?.imageUrl]);

  const persistOpened = (next: number[]) => {
    setOpenedDays(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(OPENED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
    }
  };

  const openedCount = openedDays.length;
  const progressPct = Math.round((openedCount / 15) * 100);

  const handleEnvelopeClick = (item: PostChristmasDayItem) => {
    const dateInfo = getPostChristmasDayDateInfo(item.day, nowMs);
    const canOpen = dateInfo.isUnlocked || (isAdmin && adminUnlockAll);

    if (!canOpen) {
      setShakingDay(item.day);
      setPatienceNote(
        `Patience ! L’enveloppe n° ${item.day} s’ouvrira le ${dateInfo.fullDateLabel} à minuit.`
      );
      window.setTimeout(() => setShakingDay(null), 520);
      return;
    }

    setPatienceNote(null);
    if (!openedDays.includes(item.day)) {
      persistOpened([...openedDays, item.day]);
      try {
        triggerAdventSnowBurst();
      } catch {
        // ignore animation errors
      }
    }
    setActiveDayModal(item);
  };

  const handleCtaClick = (e: React.MouseEvent, rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('/') && onNavigateInternal) {
      e.preventDefault();
      setActiveDayModal(null);
      onNavigateInternal(trimmed);
    }
  };

  const handleCopyPromo = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPromo(true);
      window.setTimeout(() => setCopiedPromo(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveDayEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDay || !onSaveConfig) return;
    setSavingEdit(true);
    try {
      const nextDays = resolvedConfig.days.map((d) =>
        d.day === editingDay.day
          ? {
              ...editingDay,
              title: editingDay.title.trim() || `Surprise du jour ${editingDay.day}`,
              categoryLabel: editingDay.categoryLabel?.trim() || undefined,
              promoCode: editingDay.promoCode?.trim() || undefined,
              ctaLabel: editingDay.ctaLabel?.trim() || undefined,
              ctaUrl: editingDay.ctaUrl?.trim() || undefined,
              imageUrl: editingDay.imageUrl?.trim() || undefined,
              stampEmoji: editingDay.stampEmoji?.trim() || '✨',
            }
          : d
      );
      const nextConfig: PostChristmasCalendarConfig = {
        ...resolvedConfig,
        days: nextDays,
        updatedAt: Date.now(),
      };
      await onSaveConfig(nextConfig);
      if (activeDayModal?.day === editingDay.day) {
        const updatedItem = nextDays.find((d) => d.day === editingDay.day) || null;
        setActiveDayModal(updatedItem);
      }
      setEditingDay(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveHeaderEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveConfig) return;
    setSavingEdit(true);
    try {
      const nextConfig: PostChristmasCalendarConfig = {
        ...resolvedConfig,
        kicker: headerDraft.kicker.trim() || DEFAULT_POST_CHRISTMAS_CONFIG.kicker,
        title: headerDraft.title.trim() || DEFAULT_POST_CHRISTMAS_CONFIG.title,
        subtitle: headerDraft.subtitle.trim(),
        updatedAt: Date.now(),
      };
      await onSaveConfig(nextConfig);
      setEditingHeader(false);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleImageFileUpload = async (file: File | null) => {
    if (!file || !editingDay) return;
    setUploadingImg(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 900, 0.82);
      setEditingDay((prev) => (prev ? { ...prev, imageUrl: dataUrl } : prev));
    } finally {
      setUploadingImg(false);
    }
  };

  const buildExportJsonPayload = () => ({
    kicker: resolvedConfig.kicker || DEFAULT_POST_CHRISTMAS_CONFIG.kicker,
    title: resolvedConfig.title || DEFAULT_POST_CHRISTMAS_CONFIG.title,
    subtitle: resolvedConfig.subtitle || '',
    days: resolvedConfig.days.map((d) => ({
      day: d.day,
      date: getPostChristmasDayDateInfo(d.day, nowMs).fullDateLabel,
      title: d.title,
      categoryLabel: d.categoryLabel || '',
      stampEmoji: d.stampEmoji || '✨',
      message: d.message,
      promoCode: d.promoCode || '',
      ctaLabel: d.ctaLabel || '',
      ctaUrl: d.ctaUrl || '',
      imageUrl: d.imageUrl || '',
    })),
  });

  const openJsonModal = () => {
    setJsonDraftText(JSON.stringify(buildExportJsonPayload(), null, 2));
    setJsonError(null);
    setJsonSuccess(null);
    setCopiedJson(false);
    setJsonModalOpen(true);
  };

  const handleDownloadJson = () => {
    const content = JSON.stringify(buildExportJsonPayload(), null, 2);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '15-surprises-post-noel.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setJsonSuccess('Fichier 15-surprises-post-noel.json téléchargé.');
    setJsonError(null);
  };

  const handleCopyJson = async () => {
    try {
      const content = JSON.stringify(buildExportJsonPayload(), null, 2);
      await navigator.clipboard.writeText(content);
      setCopiedJson(true);
      setJsonSuccess('JSON copié dans le presse-papiers.');
      setJsonError(null);
      window.setTimeout(() => setCopiedJson(false), 2200);
    } catch {
      setJsonError('Impossible de copier automatiquement. Utilisez le bouton Télécharger.');
    }
  };

  const handleUploadJsonFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      setJsonDraftText(text);
      setJsonError(null);
      setJsonSuccess(`Fichier « ${file.name} » chargé. Cliquez sur « Importer et enregistrer » pour appliquer.`);
    } catch {
      setJsonError('Impossible de lire ce fichier JSON.');
    }
  };

  const parseAndValidateImportedJson = (
    rawText: string
  ): { config?: PostChristmasCalendarConfig; error?: string } => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      return {
        error: `JSON invalide : ${err instanceof Error ? err.message : 'vérifiez les virgules et guillemets.'}`,
      };
    }

    const rawDaysSource = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).days)
      ? ((parsed as Record<string, unknown>).days as unknown[])
      : null;

    if (!rawDaysSource || rawDaysSource.length === 0) {
      return {
        error: 'Le JSON doit contenir un tableau "days" (ou être directement une liste de surprises).',
      };
    }

    const sanitizedDays: PostChristmasDayItem[] = [];
    rawDaysSource.forEach((entry, index) => {
      if (!entry || typeof entry !== 'object') return;
      const obj = entry as Record<string, unknown>;
      const rawDay = obj.day !== undefined ? Number(obj.day) : index + 1;
      if (!Number.isInteger(rawDay) || rawDay < 1 || rawDay > 15) return;

      const cleanStr = (val: unknown) => (typeof val === 'string' ? val.trim() : '');
      const title = cleanStr(obj.title);
      const message = typeof obj.message === 'string' ? obj.message.trim() : '';

      sanitizedDays.push({
        day: rawDay,
        title: title || `Surprise du jour ${rawDay}`,
        message,
        categoryLabel: cleanStr(obj.categoryLabel) || undefined,
        stampEmoji: cleanStr(obj.stampEmoji) || undefined,
        promoCode: cleanStr(obj.promoCode) || undefined,
        ctaLabel: cleanStr(obj.ctaLabel) || undefined,
        ctaUrl: cleanStr(obj.ctaUrl) || undefined,
        imageUrl: cleanStr(obj.imageUrl) || undefined,
      });
    });

    if (sanitizedDays.length === 0) {
      return {
        error: 'Aucune surprise valide trouvée (chaque élément doit avoir un champ "day" entre 1 et 15).',
      };
    }

    const objRoot = !Array.isArray(parsed) && parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : {};

    const normalized = normalizePostChristmasConfig({
      kicker:
        typeof objRoot.kicker === 'string' && objRoot.kicker.trim()
          ? objRoot.kicker.trim()
          : resolvedConfig.kicker,
      title:
        typeof objRoot.title === 'string' && objRoot.title.trim()
          ? objRoot.title.trim()
          : resolvedConfig.title,
      subtitle:
        typeof objRoot.subtitle === 'string'
          ? objRoot.subtitle.trim()
          : resolvedConfig.subtitle,
      days: sanitizedDays,
      updatedAt: Date.now(),
    });

    return { config: normalized };
  };

  const handleApplyImportedJson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveConfig) return;
    const { config: nextConfig, error } = parseAndValidateImportedJson(jsonDraftText);
    if (error || !nextConfig) {
      setJsonError(error || 'JSON invalide.');
      setJsonSuccess(null);
      return;
    }

    setSavingEdit(true);
    setJsonError(null);
    try {
      await onSaveConfig(nextConfig);
      setJsonSuccess('Les 15 surprises ont bien été importées et enregistrées !');
      setJsonModalOpen(false);
    } catch {
      setJsonError('Erreur lors de l’enregistrement. Réessayez.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <section
      aria-label="Calendrier des 15 surprises d’après-Noël"
      className={`relative h-full rounded-[26px] shadow-sm overflow-hidden flex flex-col ${
        isNoel
          ? 'bg-gradient-to-b from-[#FFFDF9] via-[#FDF5E7] to-[#F8ECE1] border-2 border-[#C99A3B]/60'
          : isHiver
            ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F2F9FD] to-[#E9F3FA] border border-[#BFD6E8]'
            : 'bg-gradient-to-b from-[#FFFFFF] via-[#FAF6FE] to-[#F2E9FB] border border-[#DACAEF]'
      }`}
    >
      {/* Matching top ribbon trim (identical to La Boussole d'Hiver & Le Blog) */}
      <CandyCaneRibbonTrim className="shrink-0" />
      {isNoel && <HollySprigCorner className="top-3 right-2.5 opacity-85" />}

      <div
        className={`flex-1 flex flex-col justify-between ${
          compact ? 'p-4 sm:p-5 lg:p-6 space-y-4' : 'p-5 sm:p-8 lg:p-9 space-y-6'
        }`}
      >
        {/* Editorial Header */}
        <div
          className={`flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#D4E0DC]/70 ${
            compact ? 'pb-3.5' : 'pb-5'
          }`}
        >
          <div className="space-y-1 max-w-2xl min-w-0">
            <p className="text-[11px] sm:text-xs font-semibold tracking-wide text-[#B82E3D]">
              {resolvedConfig.kicker || DEFAULT_POST_CHRISTMAS_CONFIG.kicker}
            </p>
            <h2
              className={`font-editorial font-bold text-[#21463A] leading-tight text-balance ${
                compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              {resolvedConfig.title || DEFAULT_POST_CHRISTMAS_CONFIG.title}
            </h2>
            {resolvedConfig.subtitle && (
              <p
                className={`text-[#5C534A] leading-relaxed ${
                  compact ? 'text-xs sm:text-[13px]' : 'text-sm'
                }`}
              >
                {resolvedConfig.subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            {/* Clean Tabular Progress Meter */}
            <div className={compact ? 'w-full sm:w-44 space-y-1' : 'w-full sm:w-52 space-y-1.5'}>
              <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-[#37322D] tabular-nums">
                <span>Ouvertes</span>
                <span>
                  <strong className="text-[#21463A]">{openedCount}</strong> / 15
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#EEF6F3] overflow-hidden">
                <div
                  className="h-full bg-[#21463A] rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Admin Controls (Segmented Preview Switch + Edit Header + Reset) */}
            {isAdmin && (
              <div className="flex flex-wrap items-center sm:justify-end gap-1.5">
                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EEF6F3] border border-[#D4E0DC]">
                  <button
                    type="button"
                    onClick={() => setAdminUnlockAll(true)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                      adminUnlockAll
                        ? 'bg-[#21463A] text-white shadow-2xs'
                        : 'text-[#4E463E] hover:text-[#1E1B18]'
                    }`}
                    title="Déverrouiller les 15 enveloppes pour tester et éditer"
                  >
                    <Unlock className="w-3 h-3" />
                    <span>Test</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminUnlockAll(false)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                      !adminUnlockAll
                        ? 'bg-[#21463A] text-white shadow-2xs'
                        : 'text-[#4E463E] hover:text-[#1E1B18]'
                    }`}
                    title="Voir le verrouillage par date tel que le voient vos visiteurs"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Visiteur</span>
                  </button>
                </div>

                {onSaveConfig && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingHeader(true)}
                      className="px-2 py-1 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                      title="Modifier le titre et le sous-titre"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>En-tête</span>
                    </button>

                    <button
                      type="button"
                      onClick={openJsonModal}
                      className="px-2 py-1 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                      title="Exporter ou importer les 15 surprises au format JSON"
                    >
                      <FileJson className="w-3 h-3" />
                      <span>JSON</span>
                    </button>
                  </>
                )}

                {openedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => persistOpened([])}
                    className="px-2 py-1 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#FAF7F2] text-[#5C534A] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                    title="Refermer toutes mes enveloppes (local)"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Gentle Patience Message when clicking a locked envelope */}
        {patienceNote && (
          <div className="px-3.5 py-2 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-medium text-[#21463A] flex items-center justify-between gap-3">
            <span>{patienceNote}</span>
            <button
              type="button"
              onClick={() => setPatienceNote(null)}
              className="text-[#5C534A] hover:text-[#1E1B18] cursor-pointer p-0.5"
              aria-label="Fermer le message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 15 Crafted Postal Envelopes Grid (3 rows x 5 columns on desktop, compact 3-col on mobile) */}
        <div
          className={`grid my-auto ${
            compact
              ? 'grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2.5'
              : 'grid-cols-3 lg:grid-cols-5 gap-1.5 sm:gap-4'
          }`}
        >
          {resolvedConfig.days.map((item) => {
            const dateInfo = getPostChristmasDayDateInfo(item.day, nowMs);
            const isOpened = openedDays.includes(item.day);
            const isUnlocked = dateInfo.isUnlocked || (isAdmin && adminUnlockAll);
            const isShaking = shakingDay === item.day;
            const dayLabel = String(item.day).padStart(2, '0');

            return (
              <div
                key={item.day}
                className={`group relative rounded-xl sm:rounded-2xl border transition-all duration-150 ${
                  isOpened
                    ? 'bg-[#EEF6F3]/65 border-[#D4E0DC]'
                    : dateInfo.isToday
                    ? 'bg-white border-[#21463A] shadow-sm'
                    : isUnlocked
                    ? 'bg-[#FAF6EE]/65 border-[#D4E0DC] hover:border-[#21463A]/60 hover:bg-white'
                    : 'bg-[#FAF8F5] border-[#E5DDD0] opacity-90'
                } ${isShaking ? 'animate-advent-shake' : ''} ${
                  isUnlocked ? 'hover:-translate-y-0.5' : ''
                }`}
              >
                {/* Admin Quick Edit Pencil on Each Envelope */}
                {isAdmin && onSaveConfig && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingDay({ ...item });
                    }}
                    className={`absolute top-1 right-1 sm:top-1.5 sm:right-1.5 z-20 rounded-md sm:rounded-lg bg-white/95 hover:bg-[#21463A] text-[#5C534A] hover:text-white border border-[#D4E0DC] flex items-center justify-center transition-colors cursor-pointer shadow-2xs w-5 h-5 ${
                      compact ? 'sm:w-6 sm:h-6' : 'sm:w-7 sm:h-7'
                    }`}
                    title={`Modifier la surprise du ${dateInfo.fullDateLabel} (Jour ${item.day})`}
                    aria-label={`Modifier le jour ${item.day}`}
                  >
                    <Edit3 className={`w-2.5 h-2.5 ${compact ? 'sm:w-3 sm:h-3' : 'sm:w-3.5 sm:h-3.5'}`} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleEnvelopeClick(item)}
                  className={`w-full h-full text-left flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#21463A] rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer min-h-[78px] ${
                    compact ? 'sm:min-h-[112px]' : 'sm:min-h-[146px]'
                  }`}
                >
                  {/* Envelope Triangular Flap SVG Header (no overflow-hidden so wax seal stays a true circle) */}
                  <div
                    className={`relative w-full shrink-0 h-8 ${
                      compact ? 'sm:h-10' : 'sm:h-12'
                    }`}
                  >
                    <svg
                      viewBox="0 0 200 48"
                      preserveAspectRatio="none"
                      className="w-full h-full block"
                      aria-hidden="true"
                    >
                      <path
                        d={isOpened ? 'M0 0 L200 0 L100 18 Z' : 'M0 0 L200 0 L100 38 Z'}
                        fill={isOpened ? '#FFFFFF' : '#EEF6F3'}
                        opacity={isOpened ? 0.85 : 0.9}
                      />
                      <path
                        d={isOpened ? 'M0 0 L100 18 L200 0' : 'M0 0 L100 38 L200 0'}
                        fill="none"
                        stroke="#D4E0DC"
                        strokeWidth="1.5"
                      />
                    </svg>

                    {/* Centered Wax Seal Medallion — guaranteed crisp true circle */}
                    <span
                      className={`absolute left-1/2 -translate-x-1/2 z-10 aspect-square shrink-0 rounded-full flex items-center justify-center font-editorial font-bold leading-none tabular-nums shadow-[0_1px_2px_rgba(33,70,58,0.18)] transition-transform duration-150 group-hover:scale-105 top-1.5 w-6 h-6 min-w-[24px] min-h-[24px] text-[10px] ${
                        compact
                          ? 'sm:top-2.5 sm:w-7 sm:h-7 sm:min-w-[28px] sm:min-h-[28px] sm:text-[11px]'
                          : 'sm:top-3 sm:w-8 sm:h-8 sm:min-w-[32px] sm:min-h-[32px] sm:text-xs'
                      } ${
                        isOpened
                          ? 'bg-[#B82E3D] text-white'
                          : dateInfo.isToday || isUnlocked
                          ? 'bg-[#21463A] text-white'
                          : 'bg-white text-[#6E655B] border border-[#D4E0DC]'
                      }`}
                    >
                      {isOpened ? (
                        <>
                          <span className="sm:hidden">{dayLabel}</span>
                          <Check className={`hidden sm:block ${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
                        </>
                      ) : (
                        <span>{dayLabel}</span>
                      )}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div
                    className={`flex-1 flex flex-col justify-between text-center px-1.5 pt-1 pb-1.5 gap-1 ${
                      compact
                        ? 'sm:px-2 sm:pt-2 sm:pb-2 sm:gap-1.5'
                        : 'sm:px-3.5 sm:pt-2.5 sm:pb-3.5 sm:gap-2'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <p
                        className={`font-semibold text-[#6E655B] tabular-nums leading-tight text-[10px] ${
                          compact ? 'sm:text-[10px]' : 'sm:text-[11px]'
                        }`}
                      >
                        <span>{dateInfo.shortDateLabel}</span>
                        {!compact && dateInfo.specialLabel && (
                          <span className="hidden sm:inline">
                            <span className="mx-1" aria-hidden="true">·</span>
                            <span className="text-[#B82E3D]">{dateInfo.specialLabel}</span>
                          </span>
                        )}
                      </p>

                      {isOpened ? (
                        <p
                          className={`hidden sm:block font-editorial font-bold text-[#21463A] leading-snug line-clamp-2 ${
                            compact ? 'text-[11px]' : 'text-xs sm:text-[13px]'
                          }`}
                        >
                          {item.stampEmoji ? `${item.stampEmoji} ` : ''}
                          {item.title}
                        </p>
                      ) : (
                        <p
                          className={`hidden sm:block font-editorial font-bold text-[#1E1B18] leading-snug ${
                            compact ? 'text-xs' : 'text-sm'
                          }`}
                        >
                          {compact && dateInfo.specialLabel
                            ? dateInfo.specialLabel
                            : `Surprise ${item.day}`}
                        </p>
                      )}
                    </div>

                    {/* Clear Non-Color State Footer */}
                    <div
                      className={`border-t border-[#D4E0DC]/60 flex items-center justify-center gap-1 font-semibold pt-1 text-[10px] ${
                        compact ? 'sm:pt-1 sm:text-[10px]' : 'sm:pt-1.5 sm:text-[11px]'
                      }`}
                    >
                      {isOpened ? (
                        <span className="text-[#B82E3D] inline-flex items-center gap-1">
                          <MailOpen className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span>Rouvrir</span>
                        </span>
                      ) : dateInfo.isToday ? (
                        <span className="text-[#21463A] inline-flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span className="sm:hidden">Ouvrir</span>
                          <span className="hidden sm:inline">
                            {compact ? 'Ouvrir' : 'Ouvrir aujourd’hui'}
                          </span>
                        </span>
                      ) : isUnlocked ? (
                        <span className="text-[#21463A] inline-flex items-center gap-1">
                          <Gift className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span>Ouvrir</span>
                        </span>
                      ) : (
                        <span className="text-[#7B7268] inline-flex items-center gap-1 tabular-nums">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>{dateInfo.shortDateLabel}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* SURPRISE REVEAL MODAL (UNFOLDED STATIONERY LETTER) */}
      {activeDayModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setActiveDayModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#D4E0DC] rounded-3xl shadow-2xl overflow-hidden my-auto"
          >
            <div className="h-1.5 w-full bg-[#21463A]" aria-hidden="true" />
            <div className="p-6 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#B82E3D] tabular-nums">
                    Jour {String(activeDayModal.day).padStart(2, '0')} / 15
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{getPostChristmasDayDateInfo(activeDayModal.day, nowMs).fullDateLabel}</span>
                    {activeDayModal.categoryLabel && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="text-[#21463A]">{activeDayModal.categoryLabel}</span>
                      </>
                    )}
                  </p>
                  <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#21463A] leading-snug">
                    {activeDayModal.stampEmoji ? `${activeDayModal.stampEmoji} ` : ''}
                    {activeDayModal.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDayModal(null)}
                  className="p-1.5 rounded-lg text-[#6E655B] hover:text-[#1E1B18] hover:bg-[#FAF7F2] cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {activeDayModal.imageUrl && !brokenModalImage && (
                <div className="rounded-2xl overflow-hidden border border-[#D4E0DC] bg-[#FAF7F2]">
                  <img
                    src={activeDayModal.imageUrl}
                    alt={activeDayModal.title}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenModalImage(true)}
                    className="w-full max-h-60 object-cover"
                  />
                </div>
              )}

              <p className="text-sm sm:text-[15px] text-[#37322D] leading-relaxed whitespace-pre-line">
                {activeDayModal.message}
              </p>

              {activeDayModal.promoCode && (
                <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold text-[#5C534A]">
                      Code surprise du jour
                    </p>
                    <p className="font-mono text-base font-bold tracking-wider text-[#21463A]">
                      {activeDayModal.promoCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyPromo(activeDayModal.promoCode!)}
                    className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    {copiedPromo ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copié !</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copier le code</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-[#EFEAE1] flex flex-wrap items-center justify-between gap-2.5">
                {isAdmin && onSaveConfig ? (
                  <button
                    type="button"
                    onClick={() => setEditingDay({ ...activeDayModal })}
                    className="px-3 py-2 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Modifier cette surprise</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2 ml-auto">
                  {activeDayModal.ctaUrl && (
                    <a
                      href={activeDayModal.ctaUrl}
                      target={activeDayModal.ctaUrl.startsWith('http') ? '_blank' : undefined}
                      rel={
                        activeDayModal.ctaUrl.startsWith('http')
                          ? 'noopener noreferrer'
                          : undefined
                      }
                      onClick={(e) => handleCtaClick(e, activeDayModal.ctaUrl!)}
                      className="px-4 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <span>{activeDayModal.ctaLabel || 'Découvrir'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveDayModal(null)}
                    className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN INLINE EDITOR MODAL: SINGLE DAY */}
      {isAdmin && editingDay && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => {
            if (!savingEdit) setEditingDay(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white border border-[#D4E0DC] rounded-2xl shadow-2xl overflow-hidden my-auto"
          >
            <div className="px-5 py-4 border-b border-[#EFEAE1] bg-[#FAF7F2] flex items-center justify-between gap-3">
              <div>
                <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                  Modifier la surprise n° {editingDay.day} ·{' '}
                  {getPostChristmasDayDateInfo(editingDay.day, nowMs).fullDateLabel}
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Enregistré uniquement sur votre accueil brouillon privé.
                </p>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingDay(null)}
                className="p-1.5 text-[#6E655B] hover:text-[#1E1B18] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveDayEdit}
              className="p-5 space-y-4 max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Titre de la surprise
                  </label>
                  <input
                    type="text"
                    value={editingDay.title}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, title: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Catégorie
                  </label>
                  <input
                    type="text"
                    value={editingDay.categoryLabel || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, categoryLabel: e.target.value } : p))
                    }
                    placeholder="Mot doux, Code..."
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Tampon / icône de l’enveloppe
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {STAMP_EMOJI_PICKS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() =>
                        setEditingDay((p) => (p ? { ...p, stampEmoji: em } : p))
                      }
                      className={`w-8 h-8 rounded-lg border text-sm flex items-center justify-center cursor-pointer ${
                        editingDay.stampEmoji === em
                          ? 'border-[#21463A] bg-[#EEF6F3]'
                          : 'border-[#E5DDD0] bg-white hover:bg-[#FAF7F2]'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Message de la surprise
                </label>
                <textarea
                  rows={4}
                  value={editingDay.message}
                  onChange={(e) =>
                    setEditingDay((p) => (p ? { ...p, message: e.target.value } : p))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Code promo (facultatif)
                  </label>
                  <input
                    type="text"
                    value={editingDay.promoCode || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, promoCode: e.target.value } : p))
                    }
                    placeholder="HIVER10"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Texte du bouton (facultatif)
                  </label>
                  <input
                    type="text"
                    value={editingDay.ctaLabel || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, ctaLabel: e.target.value } : p))
                    }
                    placeholder="Voir la boutique"
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Lien (facultatif)
                  </label>
                  <input
                    type="text"
                    value={editingDay.ctaUrl || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, ctaUrl: e.target.value } : p))
                    }
                    placeholder="/boutique ou https://..."
                    className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1E1B18]">
                  Photo / illustration (facultatif)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={editingDay.imageUrl || ''}
                    onChange={(e) =>
                      setEditingDay((p) => (p ? { ...p, imageUrl: e.target.value } : p))
                    }
                    placeholder="https://... ou importer une image"
                    className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#D6CEC2] rounded-xl bg-white"
                  />
                  <label className="px-3 py-2 rounded-xl border border-[#D4E0DC] bg-[#EEF6F3] hover:bg-white text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{uploadingImg ? 'Import...' : 'Importer'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageFileUpload(e.target.files?.[0] || null)}
                    />
                  </label>
                  {editingDay.imageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingDay((p) => (p ? { ...p, imageUrl: '' } : p))
                      }
                      className="px-2.5 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                    >
                      Retirer
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EFEAE1] flex justify-end gap-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingDay(null)}
                  className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#37322D] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingEdit ? 'Enregistrement...' : 'Enregistrer ce jour'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN INLINE EDITOR MODAL: CALENDAR HEADER */}
      {isAdmin && editingHeader && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!savingEdit) setEditingHeader(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#D4E0DC] rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFEAE1] bg-[#FAF7F2] flex items-center justify-between">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                En-tête des 15 surprises
              </h3>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingHeader(false)}
                className="p-1 text-[#6E655B] hover:text-[#1E1B18] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveHeaderEdit} className="p-5 space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">Sur-titre</label>
                <input
                  type="text"
                  value={headerDraft.kicker}
                  onChange={(e) => setHeaderDraft((p) => ({ ...p, kicker: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">Titre principal</label>
                <input
                  type="text"
                  value={headerDraft.title}
                  onChange={(e) => setHeaderDraft((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1E1B18]">Sous-titre</label>
                <textarea
                  rows={2}
                  value={headerDraft.subtitle}
                  onChange={(e) => setHeaderDraft((p) => ({ ...p, subtitle: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#D6CEC2] rounded-xl"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingHeader(false)}
                  className="px-4 py-2 rounded-xl border border-[#D6CEC2] text-xs font-semibold text-[#37322D] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingEdit ? 'Enregistrement...' : 'Enregistrer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ADMIN MODAL: JSON EXPORT & IMPORT */}
      {isAdmin && jsonModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => {
            if (!savingEdit) setJsonModalOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white border border-[#D4E0DC] rounded-2xl shadow-2xl overflow-hidden my-auto"
          >
            <div className="px-5 py-4 border-b border-[#EFEAE1] bg-[#FAF7F2] flex items-center justify-between gap-3">
              <div>
                <h3 className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-[#21463A]" />
                  <span>Import / Export JSON — 15 surprises</span>
                </h3>
                <p className="text-xs text-[#5C534A]">
                  Jour 1 = 26 décembre → Jour 15 = 9 janvier. Modifiez hors-ligne puis réimportez en un clic.
                </p>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setJsonModalOpen(false)}
                className="p-1.5 text-[#6E655B] hover:text-[#1E1B18] cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleApplyImportedJson}
              className="p-5 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              {/* Export / Upload Quick Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#EEF6F3]/75 border border-[#D4E0DC]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="px-3 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exporter (.json)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="px-3 py-1.5 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#FAF7F2] text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copié !</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copier le JSON</span>
                      </>
                    )}
                  </button>
                </div>

                <label className="px-3 py-1.5 rounded-lg border border-[#21463A]/35 bg-white hover:bg-[#FAF7F2] text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Charger un fichier .json</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadJsonFile(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {jsonError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
                  {jsonError}
                </div>
              )}

              {jsonSuccess && !jsonError && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
                  {jsonSuccess}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    Contenu JSON (modifiable directement ou collé ici)
                  </label>
                  <span className="text-[11px] text-[#6E655B]">
                    Champs par jour : day, title, message, categoryLabel, stampEmoji, promoCode, ctaLabel, ctaUrl, imageUrl
                  </span>
                </div>
                <textarea
                  rows={14}
                  spellCheck={false}
                  value={jsonDraftText}
                  onChange={(e) => {
                    setJsonDraftText(e.target.value);
                    if (jsonError) setJsonError(null);
                  }}
                  className="w-full px-3 py-2.5 text-xs font-mono leading-relaxed border border-[#D6CEC2] rounded-xl bg-[#FAF8F5] text-[#1E1B18] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#21463A]/30"
                />
              </div>

              <div className="pt-2 border-t border-[#EFEAE1] flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setJsonModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#37322D] cursor-pointer"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingEdit ? 'Import en cours...' : 'Importer et enregistrer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
