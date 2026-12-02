import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Calendar,
  Gift,
  Lock,
  Check,
  Gamepad2,
  Mail,
  Settings,
  BarChart3,
  Edit3,
  User,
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
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import {
  buildAdventExportPayload,
  downloadAdventJsonFile,
} from '../../utils/adventJson';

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
    outerBg: 'bg-[#FFF0F6] hover:bg-[#FFE4EF]',
    outerBorder: 'border-[#F9A8D4]',
    stitch: 'border-[#F472B6]/45',
    tape: 'bg-[#FBCFE8]',
    num: 'text-[#9D174D]',
    accent: 'text-[#BE185D]',
  },
  crimson: {
    outerBg: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]',
    outerBorder: 'border-[#FDA4AF]',
    stitch: 'border-[#FB7185]/45',
    tape: 'bg-[#FECDD3]',
    num: 'text-[#9F1239]',
    accent: 'text-[#BE123C]',
  },
  forest: {
    outerBg: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]',
    outerBorder: 'border-[#86EFAC]',
    stitch: 'border-[#34D399]/50',
    tape: 'bg-[#A7F3D0]',
    num: 'text-[#065F46]',
    accent: 'text-[#047857]',
  },
  gold: {
    outerBg: 'bg-[#FFFBEB] hover:bg-[#FEF3C7]',
    outerBorder: 'border-[#FCD34D]',
    stitch: 'border-[#F59E0B]/45',
    tape: 'bg-[#FDE68A]',
    num: 'text-[#92400E]',
    accent: 'text-[#B45309]',
  },
  navy: {
    outerBg: 'bg-[#EFF6FF] hover:bg-[#DBEAFE]',
    outerBorder: 'border-[#93C5FD]',
    stitch: 'border-[#60A5FA]/50',
    tape: 'bg-[#BFDBFE]',
    num: 'text-[#1E40AF]',
    accent: 'text-[#1D4ED8]',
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
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Admin global settings modal
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [draftSettings, setDraftSettings] =
    useState<AdventCalendarSettings>(settings);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedDayNum(initialSelectedDay ?? null);
  }, [initialSelectedDay]);

  useEffect(() => {
    if (!showSettingsModal) {
      setDraftSettings(settings);
    }
  }, [settings, showSettingsModal]);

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
    const isOpened = openedDays.includes(dayItem.day);

    let isDateOpenable = false;
    if (settings.unlockMode === 'preview_all') {
      isDateOpenable = true;
    } else if (settings.unlockMode === 'strict_date') {
      isDateOpenable = isToday || isOpened;
    } else {
      isDateOpenable = isToday || isPast;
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

  const todayDoor = useMemo(() => {
    return (
      sortedDays.find((d) => {
        const doorKey =
          targetYear * 10000 + (targetMonthIndex + 1) * 100 + d.day;
        return todayKey === doorKey;
      }) || null
    );
  }, [sortedDays, targetYear, targetMonthIndex, todayKey]);

  const handleDoorClick = (dayItem: AdventDay) => {
    const avail = getDayAvailability(dayItem);
    if (!avail.canClick) {
      setShakingDay(dayItem.day);
      setTimeout(() => setShakingDay(null), 420);
      if (dayItem.isDraft) {
        setStatusNotice(
          `La case du ${dayItem.day === 1 ? '1er' : dayItem.day} ${monthLabel} est en cours de préparation.`
        );
      } else {
        setStatusNotice(
          `Patience ! La case n° ${dayItem.day} s’ouvrira le ${dayItem.day === 1 ? '1er' : dayItem.day} ${monthLabel}.`
        );
      }
      setTimeout(() => setStatusNotice(null), 3500);
      return;
    }

    setStatusNotice(null);
    const firstTimeForVisitor = !avail.isOpened && avail.canVisitorOpen;

    if (firstTimeForVisitor) {
      if (settings.soundEnabled !== false) {
        playFestiveChime();
      }
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        try {
          confetti({
            particleCount: 52,
            spread: 68,
            origin: { y: 0.6 },
            colors: ['#F472B6', '#FB7185', '#FDE047', '#86EFAC', '#FFF1F2'],
          });
        } catch {}
      }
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
      sortedDays.filter(
        (d) =>
          Boolean(d.rewardCode) ||
          Boolean(d.rewardFileUrl) ||
          Boolean(d.rewardFileId) ||
          Boolean(d.linkedGameId) ||
          Boolean(d.wheelEnabled || d.rewardType === 'fortune_wheel') ||
          Boolean(d.imageUrl)
      ).length,
    [sortedDays]
  );

  return (
    <div className="min-h-screen bg-[#FFF9FB] font-postal-sans text-[#4A2E35] flex flex-col">
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
      />

      {/* 3-Zone Top Navigation Bar */}
      <div className="bg-white border-b border-[#F5D0DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-7 h-7 rounded-xl bg-[#FFF0F6] border border-[#F9A8D4] flex items-center justify-center text-[#DB2777]">
              <Heart className="w-3.5 h-3.5 fill-[#F472B6] text-[#DB2777]" />
            </span>
            <span className="font-editorial text-lg font-semibold text-[#4A2E35] whitespace-nowrap">
              Calendrier de l’Avent
            </span>
          </div>

          <nav className="flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar text-sm font-medium text-[#7D5A63]">
            <button
              type="button"
              onClick={() => setAdminView('calendar')}
              className={`whitespace-nowrap shrink-0 cursor-pointer pb-0.5 transition-colors ${
                adminView === 'calendar'
                  ? 'text-[#BE185D] font-semibold border-b-2 border-[#DB2777]'
                  : 'hover:text-[#4A2E35]'
              }`}
            >
              Calendrier (1–24)
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminView('configure')}
                className={`whitespace-nowrap shrink-0 cursor-pointer pb-0.5 transition-colors flex items-center gap-1.5 ${
                  adminView === 'configure'
                    ? 'text-[#BE185D] font-semibold border-b-2 border-[#DB2777]'
                    : 'hover:text-[#4A2E35]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Configurer (1–24)</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSwitchToGames}
              className="whitespace-nowrap shrink-0 cursor-pointer hover:text-[#4A2E35] flex items-center gap-1.5"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Salon des Jeux</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToPostOffice}
              className="whitespace-nowrap shrink-0 cursor-pointer hover:text-[#4A2E35] flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Bureau de Poste</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setAdminView('stats')}
                className={`whitespace-nowrap shrink-0 cursor-pointer pb-0.5 transition-colors flex items-center gap-1.5 ${
                  adminView === 'stats'
                    ? 'text-[#BE185D] font-semibold border-b-2 border-[#DB2777]'
                    : 'hover:text-[#4A2E35]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Ouvertures ({logs.length})</span>
              </button>
            )}
          </nav>

          <div className="shrink-0">
            {isAdmin ? (
              <button
                type="button"
                onClick={openSettingsEditor}
                className="px-4 py-2 bg-[#1B4332] hover:bg-[#143325] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Paramètres</span>
              </button>
            ) : currentUserEmail ? (
              <span className="text-xs font-medium text-[#7D5A63] flex items-center gap-1.5 whitespace-nowrap">
                <User className="w-3.5 h-3.5 text-[#DB2777]" />
                <span className="max-w-[140px] truncate">{currentUserEmail}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={onOpenLoginModal}
                className="px-4 py-2 bg-[#4A2E35] hover:bg-[#372026] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Mon Compte
              </button>
            )}
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {statusNotice && (
          <div
            role="status"
            className="bg-white border-2 border-[#F9A8D4] rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold text-[#9D174D] flex items-center justify-between gap-3 shadow-xs"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#DB2777] shrink-0" />
              <span>{statusNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-[#7D5A63] hover:text-[#4A2E35] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {isAdmin && adminView === 'configure' ? (
          /* ADMIN 1–24 CONFIGURATOR VIEW */
          <section className="space-y-6">
            <div className="bg-white border-2 border-[#F5D0DC] rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1">
                <h1 className="font-editorial text-2xl font-semibold text-[#4A2E35]">
                  Configuration des 24 cases (01 à 24)
                </h1>
                <p className="text-xs sm:text-sm text-[#7D5A63]">
                  Cliquez sur « Configurer » pour personnaliser le texte, l’image, le code promo, le cadeau à télécharger ou la couleur de chaque journée.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold text-[#6B4A53]">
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
                  onClick={() =>
                    downloadAdventJsonFile(
                      `calendrier-avent-${targetYear}.json`,
                      buildAdventExportPayload(sortedDays, settings)
                    )
                  }
                  className="px-4 py-2.5 rounded-xl border border-[#B6D0C0] bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#065F46] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowJsonImportModal(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importer JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleShuffleGridOrder}
                  className="px-4 py-2.5 rounded-xl border border-[#F9A8D4] bg-[#FFF0F6] hover:bg-[#FFE4EF] text-[#9D174D] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Mélanger l’ordre</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdminView('calendar')}
                  className="px-4 py-2.5 rounded-xl bg-[#4A2E35] hover:bg-[#372026] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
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

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F5D0DC]/70">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDayNum(dayItem.day);
                            onSelectDayHash?.(dayItem.day);
                          }}
                          className="px-3 py-2 rounded-xl border border-[#E5BAC8] bg-white hover:bg-[#FFF5F8] text-xs font-semibold text-[#4A2E35] flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#7D5A63]" />
                          <span>Aperçu</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDay(dayItem)}
                          className="flex-1 px-4 py-2 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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
            <div className="bg-white border-2 border-[#F5D0DC] rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F5D0DC] pb-4">
                <div>
                  <h2 className="font-editorial text-xl font-semibold text-[#4A2E35]">
                    Statistiques par case (1 à 24)
                  </h2>
                  <p className="text-xs text-[#7D5A63] mt-0.5">
                    Nombre d’ouvertures enregistrées pour chaque jour du calendrier. Cliquez sur un jour pour l’éditer.
                  </p>
                </div>
                <span className="font-postal-mono text-sm font-semibold text-[#065F46]">
                  {logs.length} ouverture{logs.length > 1 ? 's' : ''} au total
                </span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2.5">
                {sortedDays.map((d) => {
                  const c = perDayLogCounts.get(d.day) || 0;
                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => setEditingDay(d)}
                      className="p-3 rounded-2xl border border-[#F5D0DC] bg-[#FFF5F8] hover:bg-white text-center transition-colors cursor-pointer"
                      title={`Configurer la case ${d.day}`}
                    >
                      <div className="font-postal-mono text-xs font-bold text-[#BE185D]">
                        #{String(d.day).padStart(2, '0')}
                      </div>
                      <div className="font-postal-mono text-base font-bold text-[#4A2E35] mt-0.5">
                        {c}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border-2 border-[#F5D0DC] rounded-3xl overflow-hidden">
              <div className="p-6 border-b border-[#F5D0DC]">
                <h3 className="font-editorial text-lg font-semibold text-[#4A2E35]">
                  Journal récent des ouvertures
                </h3>
              </div>

              {logs.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <Calendar className="w-8 h-8 text-[#D8B4C0] mx-auto" />
                  <p className="text-sm font-semibold text-[#6B4A53]">
                    Aucune ouverture enregistrée pour le moment
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FFF5F8] text-[#7D5A63] border-b border-[#F5D0DC]">
                      <tr>
                        <th className="py-3 px-5 font-semibold">Date & heure</th>
                        <th className="py-3 px-5 font-semibold">Case</th>
                        <th className="py-3 px-5 font-semibold">Surprise</th>
                        <th className="py-3 px-5 font-semibold">Visiteur / Membre</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#FCE7F3]">
                      {logs.slice(0, 150).map((log) => (
                        <tr key={log.id} className="hover:bg-[#FFF9FB]">
                          <td className="py-3 px-5 font-postal-mono text-[#7D5A63]">
                            {new Date(log.openedAt).toLocaleString('fr-FR', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3 px-5 font-postal-mono font-bold text-[#BE185D]">
                            Jour {String(log.day).padStart(2, '0')}
                          </td>
                          <td className="py-3 px-5 font-semibold text-[#4A2E35]">
                            {log.dayTitle || `Case ${log.day}`}
                          </td>
                          <td className="py-3 px-5 text-[#6B4A53]">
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
          /* PUBLIC + ADMIN KAWAII CALENDAR GRID */
          <>
            {/* HERO BANNER */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border-2 border-[#F5D0DC] rounded-3xl overflow-hidden shadow-xs">
              <div
                className={`${
                  settings.heroImageUrl ? 'lg:col-span-7' : 'lg:col-span-12'
                } p-6 sm:p-9 flex flex-col justify-between space-y-6`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="space-y-3 max-w-2xl">
                    <p className="text-xs font-semibold text-[#DB2777] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{settings.eyebrow || 'Édition d’Hiver · Sticky & Kawaii'}</span>
                    </p>
                    <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#4A2E35] leading-tight text-balance">
                      {settings.heroTitle ||
                        'Le Calendrier de l’Avent de l’Atelier'}
                    </h1>
                    <p className="text-sm sm:text-base text-[#6B4A53] leading-relaxed">
                      {settings.heroSubtitle}
                    </p>
                  </div>

                  {isAdmin && !settings.heroImageUrl && (
                    <button
                      type="button"
                      onClick={openSettingsEditor}
                      className="self-start px-3.5 py-2 bg-[#FFF5F8] hover:bg-[#FFE4EF] border border-[#F9A8D4] text-[#9D174D] text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Ajouter une image</span>
                    </button>
                  )}
                </div>

                {/* Today Quick Action + Progress */}
                <div className="bg-[#FFF5F8] border-2 border-dashed border-[#F9A8D4] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#7D5A63]">
                      <span className="font-semibold text-[#065F46]">
                        {now.toLocaleDateString('fr-FR', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-postal-mono font-semibold text-[#BE185D]">
                        {openedDays.length}/24 ouvertes
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#4A2E35]">
                      {todayDoor
                        ? openedDays.includes(todayDoor.day)
                          ? `Votre surprise du ${todayDoor.day === 1 ? '1er' : todayDoor.day} ${monthLabel} est décachetée`
                          : `Cherchez la case n° ${todayDoor.day} ou ouvrez-la directement`
                        : 'Cherchez une case disponible dans la grille ci-dessous'}
                    </p>
                  </div>

                  {todayDoor && (
                    <button
                      type="button"
                      onClick={() => handleDoorClick(todayDoor)}
                      className="px-5 py-2.5 bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-xs"
                    >
                      <Gift className="w-4 h-4" />
                      <span>
                        {openedDays.includes(todayDoor.day)
                          ? `Revoir la case ${todayDoor.day}`
                          : `Ouvrir la case ${todayDoor.day}`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {settings.heroImageUrl && (
                <div className="relative lg:col-span-5 min-h-[230px] lg:min-h-full bg-[#FFF5F8] border-t lg:border-t-0 lg:border-l border-[#F5D0DC]">
                  <img
                    src={settings.heroImageUrl}
                    alt="Couverture du Calendrier de l'Avent Sticky & Kawaii"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openSettingsEditor}
                      className="absolute bottom-3 right-3 px-3.5 py-2 bg-[#4A2E35]/90 hover:bg-[#DB2777] text-white text-xs font-semibold rounded-xl shadow-md transition-colors cursor-pointer flex items-center gap-1.5 backdrop-blur-xs"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Personnaliser</span>
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* 24-DAY SCRAMBLED KAWAII CALENDAR GRID */}
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F5D0DC] pb-4">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-[#4A2E35]">
                    Les 24 pochettes de {monthLabel} {targetYear}
                  </h2>
                  <p className="text-xs text-[#7D5A63] mt-0.5">
                    {isAdmin
                      ? 'Les cases sont mélangées pour les visiteurs. Utilisez « Configurer » sur chaque pochette ou l’onglet Configurer (1–24).'
                      : 'Les numéros sont mélangés comme sur un vrai calendrier de l’Avent : repérez la date du jour pour ouvrir votre surprise !'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={handleShuffleGridOrder}
                        className="px-3.5 py-2 rounded-xl border border-[#F9A8D4] bg-white hover:bg-[#FFF0F6] text-xs font-semibold text-[#9D174D] flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        <span>Mélanger l’ordre</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminView('configure')}
                        className="px-3.5 py-2 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Configurer les 24 cases</span>
                      </button>
                    </>
                  )}
                  {!isAdmin && (
                    <span className="text-xs text-[#7D5A63]">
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
                          ? 'bg-white border-[#DB2777] ring-4 ring-[#FBCFE8]/60 shadow-lg -translate-y-0.5'
                          : isLockedForVisitor
                            ? 'bg-[#FDF4F7]/90 border-[#EBD5DF] text-[#9D7B84]'
                            : avail.isOpened
                              ? 'bg-white border-[#F9A8D4] hover:border-[#DB2777] shadow-xs'
                              : `${theme.outerBg} ${theme.outerBorder} hover:-translate-y-0.5 shadow-2xs`
                      }`}
                    >
                      {/* Cute Pastel Washi Tape on Top Edge */}
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-3.5 rounded-sm opacity-90 -rotate-2 shadow-2xs ${
                          avail.isToday
                            ? 'bg-[#F472B6]'
                            : isLockedForVisitor
                              ? 'bg-[#EADCE2]'
                              : theme.tape
                        }`}
                      />

                      {/* Clickable Pocket Body */}
                      <button
                        type="button"
                        onClick={() => handleDoorClick(dayItem)}
                        className={`flex-1 w-full min-h-[144px] rounded-[18px] border-2 border-dashed p-3.5 flex flex-col justify-between text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#DB2777] transition-colors ${
                          avail.isToday
                            ? 'border-[#F472B6] bg-[#FFF5F8]/60'
                            : isLockedForVisitor
                              ? 'border-[#E5CFD8] bg-white/40'
                              : `${theme.stitch} bg-white/45`
                        }`}
                      >
                        {/* Top row: Tiny Status Icon */}
                        <div className="flex items-center justify-end pt-0.5">
                          {avail.isToday ? (
                            <Sparkles className="w-4 h-4 text-[#DB2777] shrink-0" />
                          ) : avail.isOpened ? (
                            <span className="w-5 h-5 rounded-full bg-[#D1FAE5] text-[#047857] flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3" />
                            </span>
                          ) : isLockedForVisitor ? (
                            <Lock className="w-3.5 h-3.5 text-[#B497A0] shrink-0" />
                          ) : (
                            <Gift className={`w-4 h-4 shrink-0 ${theme.accent}`} />
                          )}
                        </div>

                        {/* Center Kawaii Day Number */}
                        <div className="my-1.5 flex items-center justify-center">
                          <span
                            className={`font-postal-mono text-3xl sm:text-4xl font-bold leading-none transition-transform duration-200 group-hover:scale-105 ${
                              avail.isToday
                                ? 'text-[#DB2777]'
                                : isLockedForVisitor
                                  ? 'text-[#A68992]'
                                  : avail.isOpened
                                    ? 'text-[#4A2E35]'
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
                              <p className="text-[11px] font-bold text-[#BE185D]">
                                Aujourd’hui !
                              </p>
                              <p className="text-[11px] font-semibold text-[#4A2E35] line-clamp-1">
                                {avail.isOpened
                                  ? dayItem.title
                                  : 'Ouvrir ma surprise'}
                              </p>
                            </>
                          ) : avail.isOpened ? (
                            <>
                              <p className="text-[11px] font-semibold text-[#047857]">
                                Découverte
                              </p>
                              <p className="text-[11px] font-medium text-[#4A2E35] line-clamp-1">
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
                              <p className="text-[11px] font-medium text-[#6B4A53] line-clamp-1">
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
                              <p className="text-[11px] text-[#6B4A53] line-clamp-1">
                                {dayItem.title}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-[11px] font-semibold text-[#9D7B84]">
                                Le {dayItem.day === 1 ? '1er' : dayItem.day}{' '}
                                {monthLabel}
                              </p>
                              <p className="text-[10px] text-[#B497A0]">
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
                          className="mt-1.5 w-full py-1.5 px-2.5 rounded-xl bg-white hover:bg-[#DB2777] text-[#4A2E35] hover:text-white border border-[#F5D0DC] hover:border-[#DB2777] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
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
            className="bg-[#FFF9FB] border-2 border-[#F5D0DC] rounded-3xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
          >
            <div className="bg-white border-b border-[#F5D0DC] px-6 py-4 flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold text-[#4A2E35]">
                Paramètres du Calendrier de l’Avent
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1.5 rounded-lg border border-[#F5D0DC] bg-white text-[#4A2E35] cursor-pointer"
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
                <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
                  Surtitre
                </label>
                <input
                  type="text"
                  value={draftSettings.eyebrow || ''}
                  onChange={(e) =>
                    setDraftSettings((p) => ({ ...p, eyebrow: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 bg-white border border-[#E5BAC8] rounded-xl text-sm text-[#4A2E35]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
                  Titre principal
                </label>
                <input
                  type="text"
                  value={draftSettings.heroTitle}
                  onChange={(e) =>
                    setDraftSettings((p) => ({ ...p, heroTitle: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 bg-white border border-[#E5BAC8] rounded-xl text-sm text-[#4A2E35]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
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
                  className="w-full px-3.5 py-2 bg-white border border-[#E5BAC8] rounded-xl text-sm text-[#4A2E35]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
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
                    className="w-full px-3.5 py-2 bg-white border border-[#E5BAC8] rounded-xl text-sm font-postal-mono text-[#4A2E35]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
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
                    className="w-full px-3 py-2 bg-white border border-[#E5BAC8] rounded-xl text-xs font-semibold text-[#4A2E35]"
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
              <div className="bg-white border border-[#F5D0DC] rounded-2xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4A2E35]">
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
                      className="px-3 py-1.5 bg-[#FFF0F6] hover:bg-[#FFE4EF] border border-[#F9A8D4] rounded-lg text-xs font-semibold text-[#9D174D] inline-flex items-center gap-1.5 cursor-pointer"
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
                      className="px-2.5 py-1.5 border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#7D5A63] hover:text-[#4A2E35] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Défaut</span>
                    </button>
                  </div>
                </div>
                <p className="font-postal-mono text-[11px] text-[#7D5A63] leading-relaxed">
                  {normalizeDoorOrder(draftSettings.doorOrder).join(' · ')}
                </p>
              </div>

              <div className="bg-white border border-[#F5D0DC] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4A2E35]">
                    Illustration de couverture
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-1.5 bg-[#FFF5F8] hover:bg-[#FFE4EF] border border-[#F9A8D4] rounded-lg text-xs font-semibold text-[#4A2E35] cursor-pointer inline-flex items-center gap-1.5">
                      <ImagePlus className="w-3.5 h-3.5 text-[#DB2777]" />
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
                        className="px-2.5 py-1.5 border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#7D5A63] hover:text-[#4A2E35] inline-flex items-center gap-1 cursor-pointer"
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
                    className="w-full max-h-40 object-cover rounded-xl border border-[#F5D0DC]"
                  />
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#4A2E35] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.soundEnabled !== false}
                  onChange={(e) =>
                    setDraftSettings((p) => ({
                      ...p,
                      soundEnabled: e.target.checked,
                    }))
                  }
                  className="rounded border-[#E5BAC8]"
                />
                <span>Activer le petit carillon à l’ouverture d’une case</span>
              </label>
            </div>

            <div className="bg-white border-t border-[#F5D0DC] px-6 py-4 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="px-4 py-2 rounded-xl border border-[#E5BAC8] text-xs font-semibold text-[#4A2E35] cursor-pointer"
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
                className="px-5 py-2 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-semibold cursor-pointer"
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
