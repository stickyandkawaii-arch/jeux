import React, { useEffect, useMemo, useState } from 'react';
import { triggerAdventSnowBurst } from '../../utils/confetti';
import { navigateToPath } from '../../utils/appRouter';
import {
  Calendar,
  Gift,
  Lock,
  Check,
  Gamepad2,
  Settings,
  BarChart3,
  Edit3,
  ImagePlus,
  RotateCcw,
  X,
  Sparkles,
  Shuffle,
  SlidersHorizontal,
  Eye,
  FileText,
  Tag,
  Heart,
  Download,
  Upload,
  ShieldCheck,
} from 'lucide-react';
import {
  AdventCalendarSettings,
  AdventDay,
  AdventDoorTheme,
  AdventOpenLog,
  AdventUnlockMode,
  GameItem,
} from '../../types';
import {
  DEFAULT_ADVENT_ORDER,
  shuffleAdventOrder,
} from '../../data/defaultAdventDays';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import { AdventDayModal } from './AdventDayModal';
import { AdventDayEditor } from './AdventDayEditor';
import { AdventJsonImportModal } from './AdventJsonImportModal';
import { AdventPatienceModal } from './AdventPatienceModal';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import {
  buildAdventExportPayload,
  downloadAdventJsonFile,
} from '../../utils/adventJson';
import {
  getEffectiveAdventSurpriseType,
  getSurpriseTypeAdminLabel,
  NEW_SURPRISE_TYPES,
} from '../../utils/adventSurpriseHelpers';
import {
  AdminBvButton,
  DirectEditToggleButton,
  DirectImageControls,
  DirectPageToolbar,
  DirectText,
} from '../common/DirectEditPrimitives';

interface AdventCalendarPortalProps {
  days: AdventDay[];
  settings: AdventCalendarSettings;
  logs: AdventOpenLog[];
  openedDays: number[];
  games: GameItem[];
  currentUserEmail: string;
  isSubscriber: boolean;
  initialSelectedDay?: number | null;
  onSelectDayHash?: (day: number | null) => void;
  onOpenDay: (dayItem: AdventDay) => void;
  onSaveDay: (dayItem: AdventDay) => Promise<void> | void;
  onImportDays?: (
    days: AdventDay[],
    settingsPatch?: Partial<AdventCalendarSettings>
  ) => Promise<void> | void;
  onSaveSettings: (settings: AdventCalendarSettings) => Promise<void> | void;
  onSwitchToGames: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToMailClub?: () => void;
  onOpenLoginModal: () => void;
  onPlayGame?: (game: GameItem) => void;
}

const MONTH_NAMES_FR = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

const DOOR_STYLE_MAP: Record<
  AdventDoorTheme,
  {
    outerBg: string;
    outerBorder: string;
    stitch: string;
    tape: string;
    num: string;
    accent: string;
  }
> = {
  rose: {
    outerBg: 'bg-[#FDF2F4] hover:bg-[#FCE7EB]',
    outerBorder: 'border-[#E8B4BE]',
    stitch: 'border-[#C5384B]/35',
    tape: 'bg-[#F2CBD2]',
    num: 'text-[#9E2436]',
    accent: 'text-[#B5354B]',
  },
  crimson: {
    outerBg: 'bg-[#FCEBED] hover:bg-[#F9D8DE]',
    outerBorder: 'border-[#DE8B97]',
    stitch: 'border-[#B5354B]/40',
    tape: 'bg-[#EBB6BF]',
    num: 'text-[#8F1D2C]',
    accent: 'text-[#B5354B]',
  },
  forest: {
    outerBg: 'bg-[#EBF4EF] hover:bg-[#DCECE3]',
    outerBorder: 'border-[#9CC3B0]',
    stitch: 'border-[#2E6450]/40',
    tape: 'bg-[#B8D7C7]',
    num: 'text-[#1B4332]',
    accent: 'text-[#215847]',
  },
  gold: {
    outerBg: 'bg-[#FDF6E7] hover:bg-[#FBECC9]',
    outerBorder: 'border-[#E5BD60]',
    stitch: 'border-[#C8962E]/45',
    tape: 'bg-[#F4D98D]',
    num: 'text-[#854D0E]',
    accent: 'text-[#B45309]',
  },
  navy: {
    outerBg: 'bg-[#EEF4F8] hover:bg-[#DFECF4]',
    outerBorder: 'border-[#9EBBD0]',
    stitch: 'border-[#477394]/40',
    tape: 'bg-[#BDD3E3]',
    num: 'text-[#1E3A5F]',
    accent: 'text-[#284B78]',
  },
};

function normalizeDoorOrder(order?: number[]): number[] {
  const seen = new Set<number>();
  const result: number[] = [];

  if (Array.isArray(order)) {
    order.forEach((n) => {
      const num = Number(n);
      if (Number.isInteger(num) && num >= 1 && num <= 24 && !seen.has(num)) {
        seen.add(num);
        result.push(num);
      }
    });
  }

  DEFAULT_ADVENT_ORDER.forEach((num) => {
    if (!seen.has(num)) {
      seen.add(num);
      result.push(num);
    }
  });

  return result;
}

function playFestiveChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.08;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {}
}

export const AdventCalendarPortal: React.FC<AdventCalendarPortalProps> = ({
  days,
  settings,
  logs,
  openedDays,
  games,
  currentUserEmail,
  isSubscriber,
  initialSelectedDay = null,
  onSelectDayHash,
  onOpenDay,
  onSaveDay,
  onImportDays,
  onSaveSettings,
  onSwitchToGames,
  onSwitchToPostOffice,
  onSwitchToMailClub,
  onOpenLoginModal,
  onPlayGame,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);

  const [adminView, setAdminView] = useState<'calendar' | 'configure' | 'stats'>(
    'calendar'
  );
  const [selectedDayNum, setSelectedDayNum] = useState<number | null>(
    initialSelectedDay
  );
  const [editingDay, setEditingDay] = useState<AdventDay | null>(null);
  const [showJsonImportModal, setShowJsonImportModal] = useState(false);
  const [shakingDay, setShakingDay] = useState<number | null>(null);
  const [patienceDay, setPatienceDay] = useState<AdventDay | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Direct inline & Admin global settings modal
  const [directEditMode, setDirectEditMode] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [draftSettings, setDraftSettings] =
    useState<AdventCalendarSettings>(settings);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const startDirectEdit = () => {
    setDraftSettings({
      ...settings,
      doorOrder: normalizeDoorOrder(settings.doorOrder),
    });
    setSettingsError(null);
    setAdminView('calendar');
    setDirectEditMode(true);
  };

  useEffect(() => {
    setSelectedDayNum(initialSelectedDay ?? null);
  }, [initialSelectedDay]);

  useEffect(() => {
    if (!showSettingsModal && !directEditMode) {
      setDraftSettings(settings);
    }
  }, [settings, showSettingsModal, directEditMode]);

  const now = new Date();
  const targetYear = settings.year || 2026;
  const targetMonthIndex = (settings.month || 12) - 1;
  const monthLabel = MONTH_NAMES_FR[targetMonthIndex] || 'décembre';
  const todayKey =
    now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();

  // Chronological 1..24 list (used for Configurer, Stats, and Editor Next/Prev)
  const sortedDays = useMemo(() => {
    const byNum = new Map<number, AdventDay>();
    days.forEach((d) => {
      if (d && d.day >= 1 && d.day <= 24) byNum.set(d.day, d);
    });
    return Array.from({ length: 24 }, (_, idx) => {
      const n = idx + 1;
      return (
        byNum.get(n) || {
          id: `day-${n}`,
          day: n,
          title: `Surprise du ${n === 1 ? '1er' : n} ${monthLabel}`,
          message: 'Une surprise arrive bientôt pour cette case.',
          accessType: 'public' as const,
          isDraft: false,
          doorTheme: 'rose' as AdventDoorTheme,
        }
      );
    });
  }, [days, monthLabel]);

  // Scrambled order for the public Advent calendar grid (like a real Advent calendar!)
  const activeDoorOrder = useMemo(
    () => normalizeDoorOrder(settings.doorOrder),
    [settings.doorOrder]
  );

  const scrambledDays = useMemo(() => {
    const byNum = new Map<number, AdventDay>();
    sortedDays.forEach((d) => byNum.set(d.day, d));
    return activeDoorOrder
      .map((num) => byNum.get(num))
      .filter((d): d is AdventDay => Boolean(d));
  }, [sortedDays, activeDoorOrder]);

  const getDayAvailability = (dayItem: AdventDay) => {
    const doorKey =
      targetYear * 10000 + (targetMonthIndex + 1) * 100 + dayItem.day;
    const isToday = todayKey === doorKey;
    const isPast = todayKey > doorKey;
    const isFuture = todayKey < doorKey;
    const rawIsOpened = openedDays.includes(dayItem.day);
    const isOpened =
      rawIsOpened && (!isFuture || settings.unlockMode === 'preview_all');

    let isDateOpenable = false;
    if (settings.unlockMode === 'preview_all') {
      isDateOpenable = true;
    } else if (settings.unlockMode === 'strict_date') {
      isDateOpenable = !isFuture && (isToday || isOpened);
    } else {
      isDateOpenable = !isFuture && (isToday || isPast);
    }

    const canVisitorOpen = isDateOpenable && !dayItem.isDraft;
    const canClick = canVisitorOpen || isAdmin;

    return {
      isToday,
      isPast,
      isFuture,
      isOpened,
      isDateOpenable,
      canVisitorOpen,
      canClick,
    };
  };

  const handleDoorClick = (dayItem: AdventDay) => {
    const avail = getDayAvailability(dayItem);
    if (!avail.canClick) {
      setShakingDay(dayItem.day);
      setTimeout(() => setShakingDay(null), 420);
      setPatienceDay(dayItem);
      return;
    }

    setStatusNotice(null);
    const firstTimeForVisitor = !avail.isOpened && avail.canVisitorOpen;

    if (firstTimeForVisitor) {
      if (settings.soundEnabled !== false) {
        playFestiveChime();
      }
      triggerAdventSnowBurst();
    }

    if (avail.canVisitorOpen) {
      onOpenDay(dayItem);
    }

    setSelectedDayNum(dayItem.day);
    onSelectDayHash?.(dayItem.day);
  };

  const handleShuffleGridOrder = async () => {
    const newOrder = shuffleAdventOrder();
    await onSaveSettings({
      ...settings,
      doorOrder: newOrder,
      updatedAt: Date.now(),
    });
    setStatusNotice('L’ordre des 24 cases a été mélangé et enregistré !');
    setTimeout(() => setStatusNotice(null), 3200);
  };

  const selectedDayItem = useMemo(
    () => sortedDays.find((d) => d.day === selectedDayNum) || null,
    [sortedDays, selectedDayNum]
  );

  const openableDaysForNav = useMemo(
    () =>
      sortedDays.filter((d) => getDayAvailability(d).canClick).map((d) => d.day),
    [sortedDays, openedDays, settings, isAdmin]
  );

  const selectedNavIndex = selectedDayNum
    ? openableDaysForNav.indexOf(selectedDayNum)
    : -1;

  const openSettingsEditor = () => {
    setDraftSettings({
      ...settings,
      doorOrder: normalizeDoorOrder(settings.doorOrder),
    });
    setSettingsError(null);
    setShowSettingsModal(true);
  };

  const handleSettingsHeroImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSettingsError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1400, 0.86);
      setDraftSettings((p) => ({ ...p, heroImageUrl: dataUrl }));
    } catch (err: any) {
      setSettingsError(err?.message || 'Impossible de charger cette image.');
    }
  };

  const perDayLogCounts = useMemo(() => {
    const counts = new Map<number, number>();
    logs.forEach((l) => {
      counts.set(l.day, (counts.get(l.day) || 0) + 1);
    });
    return counts;
  }, [logs]);

  const publishedCount = useMemo(
    () => sortedDays.filter((d) => !d.isDraft).length,
    [sortedDays]
  );
  const giftedCount = useMemo(
    () =>
      sortedDays.filter((d) => {
        const t = getEffectiveAdventSurpriseType(d);
        return (
          Boolean(d.rewardCode) ||
          Boolean(d.rewardFileUrl) ||
          Boolean(d.rewardFileId) ||
          Boolean(d.linkedGameId) ||
          t === 'fortune_wheel' ||
          NEW_SURPRISE_TYPES.includes(t) ||
          Boolean(d.imageUrl)
        );
      }).length,
    [sortedDays]
  );

  return (
    <div className="min-h-screen bg-[#F4F8F6] font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip">
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenMailClub={onSwitchToMailClub}
        onOpenGames={onSwitchToGames}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenAdvent={() => setAdminView('calendar')}
      />

      {/* SOUS-MENU ÉDITORIAL UNIFIÉ (CALENDRIER DE L'AVENT & BV) */}
      <div className="w-full bg-white/95 border-b border-[#D4E0DC] font-postal-sans z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
          <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate min-w-0 flex-1 lg:flex-initial lg:shrink-0">
            Calendrier de l&apos;Avent
          </span>

          <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2">
            {isAdmin && (
              <>
                <DirectEditToggleButton
                  editing={directEditMode}
                  onClick={() => {
                    if (directEditMode) {
                      setDirectEditMode(false);
                      setSettingsError(null);
                    } else {
                      startDirectEdit();
                    }
                  }}
                />
                <AdminBvButton />
              </>
            )}
          </div>
        </div>
      </div>

      {isAdmin && directEditMode && adminView === 'calendar' && (
        <DirectPageToolbar
          pageLabel="Calendrier de l’Avent"
          saveLabel="Enregistrer"
          onSave={async () => {
            await onSaveSettings({
              ...draftSettings,
              doorOrder: normalizeDoorOrder(draftSettings.doorOrder),
              updatedAt: Date.now(),
            });
            setDirectEditMode(false);
          }}
          onCancel={() => {
            setDirectEditMode(false);
            setSettingsError(null);
          }}
          extraActions={
            <>
              <select
                value={draftSettings.unlockMode}
                onChange={(e) =>
                  setDraftSettings((p) => ({
                    ...p,
                    unlockMode: e.target.value as AdventUnlockMode,
                  }))
                }
                aria-label="Règle d’ouverture des cases"
                className="px-2.5 py-1.5 bg-white/10 text-[#FAF6EE] border border-white/25 rounded-lg text-xs font-semibold cursor-pointer"
              >
                <option value="allow_past_days" className="text-[#1E1B18]">
                  Jour J + rattrapage
                </option>
                <option value="strict_date" className="text-[#1E1B18]">
                  Jour J uniquement
                </option>
                <option value="preview_all" className="text-[#1E1B18]">
                  Tout déverrouiller
                </option>
              </select>
              <button
                type="button"
                onClick={handleShuffleGridOrder}
                className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-[#FAF6EE] border border-white/20 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#F3D27A]" />
                <span>Mélanger</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDirectEditMode(false);
                  setAdminView('configure');
                }}
                className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-[#FAF6EE] border border-white/20 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#F3D27A]" />
                <span>Cases (1–24)</span>
              </button>
            </>
          }
        />
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {statusNotice && (
          <div
            role="status"
            className="bg-white border-2 border-[#DFB342] rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold text-[#215847] flex items-center justify-between gap-3 shadow-xs"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B5354B] shrink-0" />
              <span>{statusNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-[#6E655B] hover:text-[#1E1B18] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {isAdmin && adminView === 'configure' ? (
          /* ADMIN 1–24 CONFIGURATOR VIEW */
          <section className="space-y-6">
            <div className="bg-white border-2 border-[#DFD5C5] rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1">
                <h1 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                  Configuration des 24 cases (01 à 24)
                </h1>
                <p className="text-xs sm:text-sm text-[#5C534A]">
                  Clique sur « Configurer » pour personnaliser le texte, l’image, le code promo, le cadeau à télécharger ou la couleur de chaque journée.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold text-[#5C534A]">
                  <span>{publishedCount}/24 publiées</span>
                  <span aria-hidden="true">·</span>
                  <span>{24 - publishedCount} brouillon{24 - publishedCount > 1 ? 's' : ''}</span>
                  <span aria-hidden="true">·</span>
                  <span>{giftedCount} avec cadeau / bonus</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={openSettingsEditor}
                  className="px-4 py-2.5 rounded-xl border border-[#DFD5C5] bg-[#FAF7F2] hover:bg-[#FDF3DF] text-[#1E1B18] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#B5354B]" />
                  <span>Modifier le texte & la bannière</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadAdventJsonFile(
                      `calendrier-avent-${targetYear}.json`,
                      buildAdventExportPayload(sortedDays, settings)
                    );
                    setStatusNotice(
                      `Fichier JSON v2 exporté (${sortedDays.length} cases).`
                    );
                    setTimeout(() => setStatusNotice(null), 4000);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-[#B8D2C5] bg-[#EEF5F1] hover:bg-[#DFEDE5] text-[#215847] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowJsonImportModal(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#B5354B] hover:bg-[#992330] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importer JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleShuffleGridOrder}
                  className="px-4 py-2.5 rounded-xl border border-[#DFB342] bg-[#FDF6E8] hover:bg-[#FBECC9] text-[#854D0E] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Mélanger l’ordre</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminView('calendar')}
                  className="px-4 py-2.5 rounded-xl bg-[#215847] hover:bg-[#184336] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Voir le calendrier</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedDays.map((dayItem) => {
                const theme =
                  DOOR_STYLE_MAP[dayItem.doorTheme || 'rose'] ||
                  DOOR_STYLE_MAP.rose;
                const hasImage = Boolean(dayItem.imageUrl);
                const hasCode = Boolean(dayItem.rewardCode);
                const hasFile = Boolean(
                  dayItem.rewardFileUrl || dayItem.rewardFileId
                );
                const hasGame = Boolean(dayItem.linkedGameId);
                const hasWheel = Boolean(
                  dayItem.wheelEnabled || dayItem.rewardType === 'fortune_wheel'
                );

                return (
                  <div
                    key={dayItem.day}
                    className={`rounded-3xl border-2 p-2 transition-colors ${theme.outerBg} ${theme.outerBorder}`}
                  >
                    <div
                      className={`h-full rounded-[18px] border-2 border-dashed bg-white/85 p-4 flex flex-col justify-between gap-4 ${theme.stitch}`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-12 h-12 rounded-2xl border-2 border-dashed flex items-center justify-center shrink-0 font-postal-mono text-base font-bold ${theme.outerBg} ${theme.outerBorder} ${theme.num}`}
                            >
                              {String(dayItem.day).padStart(2, '0')}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs">
                                <span
                                  className={`font-postal-mono font-bold ${theme.num}`}
                                >
                                  Case {String(dayItem.day).padStart(2, '0')}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#7D5A63]">
                                  {dayItem.day === 1 ? '1er' : dayItem.day}{' '}
                                  {monthLabel}
                                </span>
                              </div>
                              <h3 className="font-editorial text-base font-semibold text-[#4A2E35] truncate mt-0.5">
                                {dayItem.title}
                              </h3>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-[#6B4A53] line-clamp-2 leading-relaxed">
                          {dayItem.message}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[#7D5A63]">
                          <span
                            className={
                              dayItem.isDraft
                                ? 'text-[#991B1B]'
                                : 'text-[#047857]'
                            }
                          >
                            {dayItem.isDraft ? 'Brouillon' : 'Publiée'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {dayItem.accessType === 'subscribers'
                              ? 'Club abonnés'
                              : 'Public'}
                          </span>
                          {hasImage && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#BE185D]">
                                <ImagePlus className="w-3 h-3" />
                                Image
                              </span>
                            </>
                          )}
                          {hasCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#B45309]">
                                <Tag className="w-3 h-3" />
                                Code
                              </span>
                            </>
                          )}
                          {hasFile && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#047857]">
                                <FileText className="w-3 h-3" />
                                Fichier
                              </span>
                            </>
                          )}
                          {hasGame && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#1D4ED8]">
                                <Gamepad2 className="w-3 h-3" />
                                Jeu
                              </span>
                            </>
                          )}
                          {NEW_SURPRISE_TYPES.includes(getEffectiveAdventSurpriseType(dayItem)) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#BE185D]">
                                <Sparkles className="w-3 h-3" />
                                {getSurpriseTypeAdminLabel(getEffectiveAdventSurpriseType(dayItem))}
                              </span>
                            </>
                          )}
                          {hasWheel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#DB2777]">
                                <Sparkles className="w-3 h-3" />
                                Roue
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5DDD0]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDayNum(dayItem.day);
                            onSelectDayHash?.(dayItem.day);
                          }}
                          className="px-3 py-2 rounded-xl border border-[#DFD5C5] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#1E1B18] flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#215847]" />
                          <span>Aperçu</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDay(dayItem)}
                          className="flex-1 px-4 py-2 rounded-xl bg-[#B5354B] hover:bg-[#992330] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Configurer la case {dayItem.day}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : isAdmin && adminView === 'stats' ? (
          /* ADMIN STATS VIEW */
          <section className="space-y-6">
            <div className="bg-white border-2 border-[#DFD5C5] rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5DDD0] pb-4">
                <div>
                  <h2 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                    Statistiques par case (1 à 24)
                  </h2>
                  <p className="text-xs text-[#6E655B] mt-0.5">
                    Nombre d’ouvertures enregistrées pour chaque jour du calendrier. Clique sur un jour pour l’éditer.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-postal-mono text-sm font-semibold text-[#215847] mr-1">
                    {logs.length} ouverture{logs.length > 1 ? 's' : ''} au total
                  </span>
                  <button
                    type="button"
                    onClick={() => setAdminView('configure')}
                    className="px-3.5 py-2 rounded-xl border border-[#DFD5C5] bg-[#FAF7F2] hover:bg-[#FDF3DF] text-[#1E1B18] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#B5354B]" />
                    <span>Configurer (1–24)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminView('calendar')}
                    className="px-3.5 py-2 rounded-xl bg-[#215847] hover:bg-[#184336] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Voir le calendrier</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2.5">
                {sortedDays.map((d) => {
                  const c = perDayLogCounts.get(d.day) || 0;
                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => setEditingDay(d)}
                      className="p-3 rounded-2xl border border-[#DFD5C5] bg-[#FAF7F2] hover:bg-white text-center transition-colors cursor-pointer"
                      title={`Configurer la case ${d.day}`}
                    >
                      <div className="font-postal-mono text-xs font-bold text-[#B5354B]">
                        #{String(d.day).padStart(2, '0')}
                      </div>
                      <div className="font-postal-mono text-base font-bold text-[#1E1B18] mt-0.5">
                        {c}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border-2 border-[#DFD5C5] rounded-3xl overflow-hidden">
              <div className="p-6 border-b border-[#E5DDD0]">
                <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                  Journal récent des ouvertures
                </h3>
              </div>

              {logs.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <Calendar className="w-8 h-8 text-[#C9B99F] mx-auto" />
                  <p className="text-sm font-semibold text-[#5C534A]">
                    Aucune ouverture enregistrée pour le moment
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF7F2] text-[#6E655B] border-b border-[#E5DDD0]">
                      <tr>
                        <th className="py-3 px-5 font-semibold">Date & heure</th>
                        <th className="py-3 px-5 font-semibold">Case</th>
                        <th className="py-3 px-5 font-semibold">Surprise</th>
                        <th className="py-3 px-5 font-semibold">Visiteur / Membre</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE1]">
                      {logs.slice(0, 150).map((log) => (
                        <tr key={log.id} className="hover:bg-[#FFFDF9]">
                          <td className="py-3 px-5 font-postal-mono text-[#6E655B]">
                            {new Date(log.openedAt).toLocaleString('fr-FR', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3 px-5 font-postal-mono font-bold text-[#B5354B]">
                            Jour {String(log.day).padStart(2, '0')}
                          </td>
                          <td className="py-3 px-5 font-semibold text-[#1E1B18]">
                            {log.dayTitle || `Case ${log.day}`}
                          </td>
                          <td className="py-3 px-5 text-[#5C534A]">
                            {log.visitorEmail}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        ) : (
          /* PUBLIC + ADMIN CHRISTMAS CALENDAR GRID */
          <>
            {/* HERO BANNER */}
            {(() => {
              const isEditingHero = isAdmin && directEditMode;
              const activeHero = isEditingHero ? draftSettings : settings;
              const showHeroImageBlock = Boolean(activeHero.heroImageUrl) || isEditingHero;

              const handleDirectAdventHeroFile = async (file: File) => {
                setSettingsError(null);
                try {
                  const dataUrl = await compressImageFileToDataUrl(file, 1400, 0.86);
                  setDraftSettings((p) => ({ ...p, heroImageUrl: dataUrl }));
                } catch (err: any) {
                  setSettingsError(err?.message || 'Impossible de charger cette image.');
                }
              };

              return (
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border-2 border-[#DFD5C5] rounded-3xl overflow-hidden shadow-xs">
                  <div
                    className={`${
                      showHeroImageBlock ? 'lg:col-span-7' : 'lg:col-span-12'
                    } p-6 sm:p-9 flex flex-col justify-center`}
                  >
                    {settingsError && isEditingHero && (
                      <div className="mb-3 p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold rounded-xl">
                        {settingsError}
                      </div>
                    )}
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="space-y-3 max-w-2xl flex-1">
                        {(activeHero.eyebrow || isEditingHero) && (
                          <DirectText
                            editing={isEditingHero}
                            value={activeHero.eyebrow || ''}
                            onChange={(v) => setDraftSettings((p) => ({ ...p, eyebrow: v }))}
                            as="p"
                            placeholder="Sur-titre (ex : Atelier Sticky & Kawaii)"
                            className="text-xs font-semibold text-[#215847]"
                          />
                        )}
                        <DirectText
                          editing={isEditingHero}
                          value={
                            activeHero.heroTitle ||
                            'Le Calendrier de l’Avent de l’Atelier'
                          }
                          onChange={(v) => setDraftSettings((p) => ({ ...p, heroTitle: v }))}
                          as="h1"
                          multiline
                          placeholder="Titre principal"
                          className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#1E1B18] leading-tight ${
                            isEditingHero ? '' : 'text-balance'
                          }`}
                        />
                        <DirectText
                          editing={isEditingHero}
                          value={activeHero.heroSubtitle}
                          onChange={(v) => setDraftSettings((p) => ({ ...p, heroSubtitle: v }))}
                          as="p"
                          multiline
                          placeholder="Description d’accueil..."
                          className="text-sm sm:text-base text-[#5C534A] leading-relaxed"
                        />
                      </div>

                      {isAdmin && !isEditingHero && (
                        <DirectEditToggleButton
                          editing={false}
                          onClick={startDirectEdit}
                          label="Modifier la page"
                        />
                      )}
                    </div>
                  </div>

                  {showHeroImageBlock && (
                    <div className="relative lg:col-span-5 min-h-[230px] lg:min-h-full bg-[#FAF7F2] border-t lg:border-t-0 lg:border-l border-[#DFD5C5]">
                      {activeHero.heroImageUrl ? (
                        <img
                          src={activeHero.heroImageUrl}
                          alt="Couverture du Calendrier de l'Avent Sticky & Kawaii"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full min-h-[230px] flex flex-col items-center justify-center p-6 text-center text-xs text-[#6E655B]">
                          <ImagePlus className="w-8 h-8 text-[#B5354B]/70 mb-2" />
                          <span>Ajoute une illustration de couverture ci-dessous</span>
                        </div>
                      )}
                      {isEditingHero ? (
                        <div className="absolute inset-x-3 bottom-3 z-20">
                          <DirectImageControls
                            imageUrl={draftSettings.heroImageUrl || ''}
                            hideImage={!draftSettings.heroImageUrl}
                            onUploadFile={handleDirectAdventHeroFile}
                            onChangeUrl={(val) =>
                              setDraftSettings((p) => ({ ...p, heroImageUrl: val }))
                            }
                            onToggleHide={(hide) =>
                              setDraftSettings((p) => ({
                                ...p,
                                heroImageUrl: hide ? '' : p.heroImageUrl,
                              }))
                            }
                          />
                        </div>
                      ) : isAdmin && activeHero.heroImageUrl ? (
                        <button
                          type="button"
                          onClick={startDirectEdit}
                          className="absolute bottom-3 right-3 px-3.5 py-2 bg-[#1E1B18]/90 hover:bg-[#215847] text-white text-xs font-semibold rounded-xl shadow-md transition-colors cursor-pointer flex items-center gap-1.5 backdrop-blur-xs"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Modifier en direct</span>
                        </button>
                      ) : null}
                    </div>
                  )}
                </section>
              );
            })()}

            {/* 24-DAY SCRAMBLED CHRISTMAS CALENDAR GRID */}
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4E0DC] pb-4">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-[#1E1B18]">
                    Les 24 pochettes de {monthLabel} {targetYear}
                  </h2>
                  <p className="text-xs text-[#5C534A] mt-0.5">
                    {isAdmin
                      ? 'Les cases sont mélangées pour les visiteurs. Utilise « Configurer » sur chaque pochette ou l’onglet Configurer (1–24).'
                      : 'Les numéros sont mélangés comme sur un vrai calendrier de l’Avent : repère la date du jour pour ouvrir ta surprise !'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={openSettingsEditor}
                        className="px-3.5 py-2 rounded-xl bg-[#215847] hover:bg-[#184336] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Settings className="w-3.5 h-3.5" />
                        <span>Paramètres</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminView('stats')}
                        className="px-3.5 py-2 rounded-xl border border-[#DFD5C5] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#1E1B18] flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <BarChart3 className="w-3.5 h-3.5 text-[#215847]" />
                        <span>Ouvertures ({logs.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleShuffleGridOrder}
                        className="px-3.5 py-2 rounded-xl border border-[#DFB342] bg-white hover:bg-[#FDF6E8] text-xs font-semibold text-[#854D0E] flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        <span>Mélanger l’ordre</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminView('configure')}
                        className="px-3.5 py-2 rounded-xl bg-[#B5354B] hover:bg-[#992330] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Configurer les 24 cases</span>
                      </button>
                    </>
                  )}
                  {!isAdmin && (
                    <span className="text-xs text-[#5C534A]">
                      {settings.unlockMode === 'strict_date'
                        ? 'Ouverture le jour même'
                        : settings.unlockMode === 'preview_all'
                          ? 'Accès libre'
                          : 'Rattrapage des jours passés ouvert'}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-6 pt-2">
                {scrambledDays.map((dayItem) => {
                  const avail = getDayAvailability(dayItem);
                  const theme =
                    DOOR_STYLE_MAP[dayItem.doorTheme || 'rose'] ||
                    DOOR_STYLE_MAP.rose;
                  const isShaking = shakingDay === dayItem.day;
                  const isLockedForVisitor = !avail.canClick;

                  return (
                    <div
                      key={dayItem.day}
                      className={`relative group rounded-[24px] p-1.5 border-2 transition-all duration-200 flex flex-col ${
                        isShaking ? 'animate-advent-shake' : ''
                      } ${
                        avail.isToday
                          ? 'bg-white border-[#B5354B] ring-4 ring-[#FBE192]/75 shadow-lg -translate-y-0.5'
                          : `${theme.outerBg} ${theme.outerBorder} hover:-translate-y-0.5 shadow-2xs`
                      }`}
                    >
                      {/* Festive Washi Tape on Top Edge */}
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-3.5 rounded-sm opacity-90 -rotate-2 shadow-2xs ${
                          avail.isToday
                            ? 'bg-[#DFB342]'
                            : theme.tape
                        }`}
                      />

                      {/* Clickable Pocket Body */}
                      <button
                        type="button"
                        onClick={() => handleDoorClick(dayItem)}
                        className={`flex-1 w-full min-h-[144px] rounded-[18px] border-2 border-dashed p-3.5 flex flex-col justify-between text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B5354B] transition-colors ${
                          avail.isToday
                            ? 'border-[#DFB342] bg-[#FDF6E8]/70'
                            : `${theme.stitch} bg-white/55`
                        }`}
                      >
                        {/* Top row: Tiny Status Icon */}
                        <div className="flex items-center justify-end pt-0.5">
                          {avail.isToday ? (
                            <Sparkles className="w-4 h-4 text-[#DFB342] shrink-0" />
                          ) : avail.isOpened ? (
                            <span className="w-5 h-5 rounded-full bg-[#DCECE3] text-[#215847] flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" />
                            </span>
                          ) : isLockedForVisitor ? (
                            <Lock className="w-3.5 h-3.5 text-[#8B8175] shrink-0" />
                          ) : (
                            <Gift className={`w-4 h-4 shrink-0 ${theme.accent}`} />
                          )}
                        </div>

                        {/* Center Festive Day Number */}
                        <div className="my-1.5 flex items-center justify-center">
                          <span
                            className={`font-postal-mono text-3xl sm:text-4xl font-bold leading-none transition-transform duration-200 group-hover:scale-105 ${
                              avail.isToday
                                ? 'text-[#B5354B]'
                                : isLockedForVisitor
                                  ? 'text-[#7A7167]'
                                  : avail.isOpened
                                    ? 'text-[#1E1B18]'
                                    : theme.num
                            }`}
                          >
                            {String(dayItem.day).padStart(2, '0')}
                          </span>
                        </div>

                        {/* Bottom Caption */}
                        <div className="space-y-0.5 text-center">
                          {avail.isToday ? (
                            <>
                              <p className="text-[11px] font-bold text-[#B5354B]">
                                Aujourd’hui !
                              </p>
                              <p className="text-[11px] font-semibold text-[#1E1B18] line-clamp-1">
                                {avail.isOpened
                                  ? dayItem.title
                                  : 'Ouvrir ma surprise'}
                              </p>
                            </>
                          ) : avail.isOpened ? (
                            <>
                              <p className="text-[11px] font-semibold text-[#215847]">
                                Découverte
                              </p>
                              <p className="text-[11px] font-medium text-[#1E1B18] line-clamp-1">
                                {dayItem.title}
                              </p>
                            </>
                          ) : avail.canVisitorOpen ? (
                            <>
                              <p
                                className={`text-[11px] font-bold ${theme.accent}`}
                              >
                                À décacheter
                              </p>
                              <p className="text-[11px] font-medium text-[#5C534A] line-clamp-1">
                                {dayItem.accessType === 'subscribers'
                                  ? 'Surprise Club'
                                  : 'Cliquer pour ouvrir'}
                              </p>
                            </>
                          ) : isAdmin ? (
                            <>
                              <p className="text-[11px] font-semibold text-[#92400E]">
                                {dayItem.isDraft
                                  ? 'Brouillon'
                                  : `Le ${dayItem.day} ${monthLabel}`}
                              </p>
                              <p className="text-[11px] text-[#5C534A] line-clamp-1">
                                {dayItem.title}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-[11px] font-semibold text-[#6E655B]">
                                Le {dayItem.day === 1 ? '1er' : dayItem.day}{' '}
                                {monthLabel}
                              </p>
                              <p className="text-[10px] text-[#8B8175]">
                                Patience...
                              </p>
                            </>
                          )}
                        </div>
                      </button>

                      {/* Explicit Admin Configurer Button at bottom of card */}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setEditingDay(dayItem)}
                          className="mt-1.5 w-full py-1.5 px-2.5 rounded-xl bg-white hover:bg-[#B5354B] text-[#1E1B18] hover:text-white border border-[#DFD5C5] hover:border-[#B5354B] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Configurer</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>

      <Footer />
      <ScrollToTopButton />

      {/* SURPRISE MODAL */}
      {selectedDayItem && (
        <AdventDayModal
          dayItem={selectedDayItem}
          monthLabel={monthLabel}
          isAdmin={isAdmin}
          isSubscriber={isSubscriber}
          currentUserEmail={currentUserEmail}
          isEarlyAdminPreview={
            isAdmin && !getDayAvailability(selectedDayItem).canVisitorOpen
          }
          games={games}
          canGoPrev={selectedNavIndex > 0}
          canGoNext={
            selectedNavIndex >= 0 &&
            selectedNavIndex < openableDaysForNav.length - 1
          }
          onPrev={() => {
            if (selectedNavIndex > 0) {
              const prevDay = openableDaysForNav[selectedNavIndex - 1];
              setSelectedDayNum(prevDay);
              onSelectDayHash?.(prevDay);
            }
          }}
          onNext={() => {
            if (
              selectedNavIndex >= 0 &&
              selectedNavIndex < openableDaysForNav.length - 1
            ) {
              const nextDay = openableDaysForNav[selectedNavIndex + 1];
              setSelectedDayNum(nextDay);
              onSelectDayHash?.(nextDay);
            }
          }}
          onClose={() => {
            setSelectedDayNum(null);
            onSelectDayHash?.(null);
          }}
          onEditDay={
            isAdmin
              ? (item) => {
                  setSelectedDayNum(null);
                  setEditingDay(item);
                }
              : undefined
          }
          onPlayGame={onPlayGame}
          onOpenLoginModal={onOpenLoginModal}
        />
      )}

      {/* ADMIN DAY EDITOR */}
      {isAdmin && editingDay && (
        <AdventDayEditor
          dayItem={editingDay}
          allDays={sortedDays}
          games={games}
          onSelectDayToEdit={(dayNum) => {
            const found = sortedDays.find((d) => d.day === dayNum);
            if (found) setEditingDay(found);
          }}
          onSave={async (updated, opts) => {
            await onSaveDay(updated);
            if (opts?.keepOpenAndGoToDay) {
              const nextFound = sortedDays.find(
                (d) => d.day === opts.keepOpenAndGoToDay
              );
              setEditingDay(nextFound || null);
            } else {
              setEditingDay(null);
            }
          }}
          onCancel={() => setEditingDay(null)}
        />
      )}

      {patienceDay && (
        <AdventPatienceModal
          dayNum={patienceDay.day}
          monthLabel={monthLabel}
          targetYear={targetYear}
          targetMonthIndex={targetMonthIndex}
          isDraft={Boolean(patienceDay.isDraft)}
          itemNoun="case"
          onClose={() => setPatienceDay(null)}
        />
      )}

      {/* ADMIN BULK JSON IMPORT MODAL */}
      {isAdmin && showJsonImportModal && (
        <AdventJsonImportModal
          days={sortedDays}
          settings={settings}
          onImport={async (importedDays, settingsPatch) => {
            if (onImportDays) {
              await onImportDays(importedDays, settingsPatch);
            } else {
              for (const d of importedDays) {
                await onSaveDay(d);
              }
              if (settingsPatch && Object.keys(settingsPatch).length > 0) {
                await onSaveSettings({
                  ...settings,
                  ...settingsPatch,
                  updatedAt: Date.now(),
                });
              }
            }
            setStatusNotice(
              `${importedDays.length} case${importedDays.length > 1 ? 's' : ''} importée${importedDays.length > 1 ? 's' : ''} et enregistrée${importedDays.length > 1 ? 's' : ''} avec succès !`
            );
            setTimeout(() => setStatusNotice(null), 5000);
          }}
          onClose={() => setShowJsonImportModal(false)}
        />
      )}

      {/* ADMIN CALENDAR SETTINGS MODAL */}
      {isAdmin && showSettingsModal && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1B18]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowSettingsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FFFDF9] border-2 border-[#DFB342] rounded-3xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
          >
            <div className="bg-white border-b border-[#E5DDD0] px-6 py-4 flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                Paramètres du Calendrier de l’Avent
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1.5 rounded-lg border border-[#E5DDD0] bg-white text-[#1E1B18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {settingsError && (
                <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold rounded-xl">
                  {settingsError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#1E1B18] mb-1">
                  Surtitre
                </label>
                <input
                  type="text"
                  value={draftSettings.eyebrow || ''}
                  onChange={(e) =>
                    setDraftSettings((p) => ({ ...p, eyebrow: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E1B18] mb-1">
                  Titre principal
                </label>
                <input
                  type="text"
                  value={draftSettings.heroTitle}
                  onChange={(e) =>
                    setDraftSettings((p) => ({ ...p, heroTitle: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E1B18] mb-1">
                  Description d’accueil
                </label>
                <textarea
                  rows={3}
                  value={draftSettings.heroSubtitle}
                  onChange={(e) =>
                    setDraftSettings((p) => ({
                      ...p,
                      heroSubtitle: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E1B18] mb-1">
                    Année
                  </label>
                  <input
                    type="number"
                    min={2024}
                    max={2100}
                    value={draftSettings.year}
                    onChange={(e) =>
                      setDraftSettings((p) => ({
                        ...p,
                        year: Number(e.target.value) || 2026,
                      }))
                    }
                    className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] rounded-xl text-sm font-postal-mono text-[#1E1B18]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E1B18] mb-1">
                    Règle d’ouverture des cases
                  </label>
                  <select
                    value={draftSettings.unlockMode}
                    onChange={(e) =>
                      setDraftSettings((p) => ({
                        ...p,
                        unlockMode: e.target.value as AdventUnlockMode,
                      }))
                    }
                    className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
                  >
                    <option value="allow_past_days">
                      Jour J + rattrapage des jours passés
                    </option>
                    <option value="strict_date">Jour J uniquement</option>
                    <option value="preview_all">
                      Tout déverrouiller (aperçu libre)
                    </option>
                  </select>
                </div>
              </div>

              {/* Door Order Shuffle Control */}
              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1E1B18]">
                    Ordre des 24 cases sur le calendrier
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((p) => ({
                          ...p,
                          doorOrder: shuffleAdventOrder(),
                        }))
                      }
                      className="px-3 py-1.5 bg-[#FDF6E8] hover:bg-[#FBECC9] border border-[#DFB342] rounded-lg text-xs font-semibold text-[#854D0E] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>Mélanger l’ordre</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSettings((p) => ({
                          ...p,
                          doorOrder: DEFAULT_ADVENT_ORDER,
                        }))
                      }
                      className="px-2.5 py-1.5 border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#6E655B] hover:text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Défaut</span>
                    </button>
                  </div>
                </div>
                <p className="font-postal-mono text-[11px] text-[#6E655B] leading-relaxed">
                  {normalizeDoorOrder(draftSettings.doorOrder).join(' · ')}
                </p>
              </div>

              <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1E1B18]">
                    Illustration de couverture
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#FDF6E8] border border-[#DFD5C5] rounded-lg text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5">
                      <ImagePlus className="w-3.5 h-3.5 text-[#B5354B]" />
                      <span>Importer</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleSettingsHeroImage}
                        className="hidden"
                      />
                    </label>
                    {draftSettings.heroImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSettings((p) => ({ ...p, heroImageUrl: '' }))
                        }
                        className="px-2.5 py-1.5 border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#6E655B] hover:text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Retirer</span>
                      </button>
                    )}
                  </div>
                </div>
                {draftSettings.heroImageUrl && (
                  <img
                    src={draftSettings.heroImageUrl}
                    alt="Aperçu couverture"
                    className="w-full max-h-40 object-cover rounded-xl border border-[#E5DDD0]"
                  />
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.soundEnabled !== false}
                  onChange={(e) =>
                    setDraftSettings((p) => ({
                      ...p,
                      soundEnabled: e.target.checked,
                    }))
                  }
                  className="rounded border-[#D6CEC2]"
                />
                <span>Activer le petit carillon à l’ouverture d’une case</span>
              </label>
            </div>

            <div className="bg-white border-t border-[#E5DDD0] px-6 py-4 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="px-4 py-2 rounded-xl border border-[#D6CEC2] text-xs font-semibold text-[#1E1B18] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveSettings({
                    ...draftSettings,
                    doorOrder: normalizeDoorOrder(draftSettings.doorOrder),
                    updatedAt: Date.now(),
                  });
                  setShowSettingsModal(false);
                }}
                className="px-5 py-2 rounded-xl bg-[#215847] hover:bg-[#184336] text-white text-xs font-semibold cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
