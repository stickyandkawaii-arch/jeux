import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Compass,
  HardDrive,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AdventureItem,
  AdventureProgressEntry,
  GuestMergeCandidateSummary,
  SaveStorageStatus,
} from '../types';
import {
  formatPlayDurationFrench,
  formatSavedDateTimeFrench,
  loadAllLocalSavesForOwner,
  normalizeOwnerKey,
} from '../utils/universalSaveEngine';
import { useSiteTheme } from '../utils/siteTheme';

// ---------------------------------------------------------------------------
// 1. Discreet Save Notice + Error Warning Banner
// ---------------------------------------------------------------------------

export const SaveStatusBadgeAndWarning: React.FC<{
  isLoggedIn: boolean;
  status?: SaveStorageStatus;
  onRetrySync?: () => void;
}> = ({ isLoggedIn, status, onRetrySync }) => {
  const hasError = Boolean(status?.localError || status?.cloudError);

  return (
    <div className="space-y-2 w-full">
      <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2 px-3.5 py-2 rounded-2xl bg-[#FAF6EE]/90 border border-[#C99A3B]/35 text-[11px] sm:text-xs font-semibold text-[#5C534A]">
        <div className="flex items-center gap-2">
          {isLoggedIn ? (
            <>
              <Cloud className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
              <span>
                Ta progression est enregistrée automatiquement sur ton compte et sur cet appareil.
              </span>
            </>
          ) : (
            <>
              <HardDrive className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
              <span>Ta progression est enregistrée sur cet appareil.</span>
            </>
          )}
        </div>
        {status?.lastSavedAt && (
          <span className="text-[10px] font-bold text-[#21463A] tabular-nums">
            Dernière sauvegarde : {formatSavedDateTimeFrench(status.lastSavedAt)}
          </span>
        )}
      </div>

      {hasError && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold shadow-2xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{status?.localError || status?.cloudError}</span>
          </div>
          {onRetrySync && status?.cloudError && (
            <button
              type="button"
              onClick={onRetrySync}
              className="px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-black cursor-pointer inline-flex items-center gap-1 shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Réessayer</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Resume Prompt Card (« Heureux de te retrouver à Valbrume ! »)
// ---------------------------------------------------------------------------

interface ResumeGamePromptCardProps {
  adventureTitle: string;
  currentStepName?: string;
  completedStepsCount?: number;
  totalStepsCount?: number;
  progressPercent: number;
  savedAt?: number;
  effectivePlaySeconds: number;
  isGuest?: boolean;
  onResume: () => void;
  onRestartConfirmed: () => void | Promise<void>;
  restartButtonLabel?: string;
  confirmModalTitle?: string;
  confirmModalBody?: string;
}

export const ResumeGamePromptCard: React.FC<ResumeGamePromptCardProps> = ({
  adventureTitle,
  currentStepName,
  completedStepsCount,
  totalStepsCount,
  progressPercent,
  savedAt,
  effectivePlaySeconds,
  isGuest = false,
  onResume,
  onRestartConfirmed,
  restartButtonLabel = 'Recommencer depuis le début',
  confirmModalTitle = 'Recommencer depuis le début ?',
  confirmModalBody = 'Attention : ta sauvegarde actuelle, tes réponses et ton avancement sur cette partie seront définitivement effacés.',
}) => {
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const siteTheme = useSiteTheme();
  const cardGrad =
    siteTheme === 'hiver'
      ? 'from-[#F0F7FC] via-white to-[#E6F1F9]'
      : siteTheme === 'classique'
      ? 'from-[#F7F2FC] via-white to-[#EFE7F8]'
      : 'from-[#FAF6EE] via-white to-[#F7F1E5]';
  const progressGrad =
    siteTheme === 'hiver'
      ? 'from-[#2B5B7A] to-[#4E82A6]'
      : siteTheme === 'classique'
      ? 'from-[#5D3B82] to-[#8A5EB0]'
      : 'from-[#21463A] to-[#B82E3D]';

  const clampedPercent = Math.max(0, Math.min(100, Math.round(progressPercent || 0)));

  const handleConfirmReset = async () => {
    setIsResetting(true);
    try {
      await onRestartConfirmed();
    } finally {
      setIsResetting(false);
      setShowConfirmModal(false);
    }
  };

  return (
    <>
      <div className={`w-full max-w-2xl mx-auto bg-gradient-to-b ${cardGrad} border-2 border-[#C99A3B]/70 rounded-[28px] p-6 sm:p-8 shadow-[0_16px_38px_rgba(29,59,49,0.12)] space-y-5 text-left animate-fade-in`}>
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[11px] font-black uppercase tracking-widest text-[#B82E3D]">
              Partie sauvegardée retrouvée
            </p>
            <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#1D3B31] leading-snug">
              Heureux de te retrouver à Valbrume !
            </h2>
            <p className="text-sm font-bold text-[#2C241E]">
              {adventureTitle}
            </p>
          </div>
        </div>

        <div className="bg-white/90 border border-[#E5DDD0] rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-2xs">
          {currentStepName && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="text-[#5C534A] font-semibold">Étape en cours :</span>
              <span className="font-black text-[#1D3B31]">{currentStepName}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-black text-[#1D3B31]">
              <span>Avancement</span>
              <span className="tabular-nums">
                {typeof completedStepsCount === 'number' && typeof totalStepsCount === 'number' && totalStepsCount > 0
                  ? `${completedStepsCount} / ${totalStepsCount} étapes terminées (${clampedPercent}%)`
                  : `${clampedPercent}% complété`}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-[#E8DFD0] overflow-hidden border border-[#C99A3B]/35">
              <div
                className={`h-full bg-gradient-to-r ${progressGrad} rounded-full transition-all duration-500`}
                style={{ width: `${clampedPercent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5DDD0]/70 text-xs text-[#5C534A] font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#21463A]" />
              <span>Temps de jeu effectif : {formatPlayDurationFrench(effectivePlaySeconds)}</span>
            </span>
            <span>Sauvegardé le {formatSavedDateTimeFrench(savedAt)}</span>
          </div>
        </div>

        {isGuest && (
          <p className="text-[11px] font-semibold text-[#5C534A] flex items-center gap-1.5 px-1">
            <HardDrive className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
            <span>Ta progression est enregistrée sur cet appareil.</span>
          </p>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onResume}
            className="flex-1 py-3.5 px-5 rounded-2xl bg-[#B82E3D] hover:bg-[#9C2331] text-white font-black text-sm shadow-md cursor-pointer transition-all active:scale-95 inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Reprendre mon aventure</span>
          </button>

          <button
            type="button"
            onClick={() => setShowConfirmModal(true)}
            className="py-3.5 px-5 rounded-2xl bg-white hover:bg-rose-50 border-2 border-[#E5DDD0] hover:border-rose-300 text-[#5C534A] hover:text-[#B82E3D] font-bold text-xs sm:text-sm cursor-pointer transition-all inline-flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{restartButtonLabel}</span>
          </button>
        </div>
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 z-[120] bg-[#1D3B31]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF6EE] border-2 border-[#C99A3B] rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl text-left">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-[#B82E3D] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-black text-[#1D3B31]">{confirmModalTitle}</h3>
            </div>
            <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
              {confirmModalBody}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isResetting}
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2.5 rounded-xl bg-white border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={handleConfirmReset}
                className="px-4 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-black cursor-pointer disabled:opacity-60"
              >
                {isResetting ? 'Suppression...' : 'Oui, tout effacer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// ---------------------------------------------------------------------------
// 3. Guest -> Account Login Merge Modal
// ---------------------------------------------------------------------------

interface GuestMergeRecoveryModalProps {
  summary: GuestMergeCandidateSummary;
  userEmail: string;
  onSelectMode: (mode: 'keep_best' | 'import_only_new' | 'discard_guest') => Promise<void>;
  onClose: () => void;
}

export const GuestMergeRecoveryModal: React.FC<GuestMergeRecoveryModalProps> = ({
  summary,
  userEmail,
  onSelectMode,
  onClose,
}) => {
  const [busyMode, setBusyMode] = useState<string | null>(null);

  const handleChoose = async (mode: 'keep_best' | 'import_only_new' | 'discard_guest') => {
    setBusyMode(mode);
    try {
      await onSelectMode(mode);
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] bg-[#1D3B31]/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FAF6EE] border-2 border-[#C99A3B] rounded-[28px] p-6 sm:p-7 max-w-lg w-full space-y-5 shadow-2xl text-left relative">
        <button
          type="button"
          onClick={onClose}
          disabled={Boolean(busyMode)}
          className="absolute top-4 right-4 p-2 rounded-full bg-white border border-[#E5DDD0] text-[#5C534A] hover:text-[#1D3B31] cursor-pointer"
          aria-label="Fermer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3 pr-8">
          <div className="w-11 h-11 rounded-2xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-black uppercase tracking-wider text-[#B82E3D]">
              Synchronisation de ton compte
            </p>
            <h3 className="font-editorial text-xl font-bold text-[#1D3B31]">
              Progression locale détectée sur cet appareil
            </h3>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
          Avant de te connecter en tant que <strong className="text-[#1D3B31]">{userEmail}</strong>, tu as commencé{' '}
          {summary.guestAdventures.length > 0 && (
            <strong>
              {summary.guestAdventures.length} aventure{summary.guestAdventures.length > 1 ? 's' : ''}
            </strong>
          )}
          {summary.guestAdventures.length > 0 && summary.guestSaves.length > 0 && ' et '}
          {summary.guestSaves.length > 0 && (
            <strong>
              {summary.guestSaves.length} partie{summary.guestSaves.length > 1 ? 's' : ''} de jeu
            </strong>
          )}{' '}
          sur cet appareil. Veux-tu les récupérer sur ton compte ?
        </p>

        {summary.cloudAheadCount > 0 && (
          <div className="p-3.5 rounded-2xl bg-[#EEF6F3] border border-[#21463A]/25 text-xs font-semibold text-[#1D3B31] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
            <span>
              Protection active : {summary.cloudAheadCount} partie
              {summary.cloudAheadCount > 1 ? 's' : ''} sur ton compte en ligne{' '}
              {summary.cloudAheadCount > 1 ? 'sont déjà plus avancées' : 'est déjà plus avancée'} et ne{' '}
              {summary.cloudAheadCount > 1 ? 'seront' : 'sera'} jamais écrasée{summary.cloudAheadCount > 1 ? 's' : ''}.
            </span>
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={Boolean(busyMode)}
            onClick={() => handleChoose('keep_best')}
            className="w-full py-3 px-4 rounded-2xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs sm:text-sm font-black cursor-pointer transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {busyMode === 'keep_best' ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>Récupérer et fusionner les progressions les plus avancées</span>
          </button>

          {summary.cloudSavesCount > 0 && (
            <button
              type="button"
              disabled={Boolean(busyMode)}
              onClick={() => handleChoose('import_only_new')}
              className="w-full py-2.5 px-4 rounded-2xl bg-white hover:bg-[#EEF6F3] border border-[#C99A3B]/55 text-[#1D3B31] text-xs font-bold cursor-pointer transition-all disabled:opacity-60"
            >
              {busyMode === 'import_only_new'
                ? 'Importation...'
                : 'Importer uniquement les nouvelles parties absentes du cloud'}
            </button>
          )}

          <button
            type="button"
            disabled={Boolean(busyMode)}
            onClick={() => handleChoose('discard_guest')}
            className="w-full py-2.5 px-4 rounded-2xl bg-transparent hover:bg-rose-50 text-[#5C534A] hover:text-[#B82E3D] text-xs font-bold cursor-pointer transition-all disabled:opacity-60"
          >
            Ignorer les parties locales et charger uniquement mon compte
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. « Mes aventures en cours » Showcase Section
// ---------------------------------------------------------------------------

interface InProgressAdventuresSectionProps {
  adventures: AdventureItem[];
  progressMap: Record<string, AdventureProgressEntry>;
  ownerKey?: string | null;
  onOpenAdventure: (adventure: AdventureItem) => void;
}

export const InProgressAdventuresSection: React.FC<InProgressAdventuresSectionProps> = ({
  adventures,
  progressMap,
  ownerKey,
  onOpenAdventure,
}) => {
  const cleanOwner = normalizeOwnerKey(ownerKey);
  const localGameSaves = loadAllLocalSavesForOwner(cleanOwner);
  const siteTheme = useSiteTheme();
  const cardGrad =
    siteTheme === 'hiver'
      ? 'from-[#F0F7FC] to-white'
      : siteTheme === 'classique'
      ? 'from-[#F7F2FC] to-white'
      : 'from-[#FAF6EE] to-white';
  const progressGrad =
    siteTheme === 'hiver'
      ? 'from-[#2B5B7A] to-[#4E82A6]'
      : siteTheme === 'classique'
      ? 'from-[#5D3B82] to-[#8A5EB0]'
      : 'from-[#21463A] to-[#B82E3D]';

  const inProgressItems = adventures
    .filter((adv) => adv && !adv.isDraft)
    .map((adv) => {
      const progress = progressMap[adv.id];
      const stepSaves = localGameSaves.filter(
        (s) => s.adventureId === adv.id && !s.completed && (s.progressPercent > 0 || s.effectivePlaySeconds > 0)
      );
      const isFinished = Boolean(progress?.completedAt);
      const hasAnyProgress = Boolean(
        !isFinished &&
          ((progress &&
            (progress.completedStepIds.length > 0 ||
              progress.collectedItems.length > 0 ||
              Boolean(progress.currentStepId) ||
              (progress.effectivePlaySeconds || 0) > 0)) ||
            stepSaves.length > 0)
      );
      if (!hasAnyProgress) return null;

      const totalSteps = adv.steps.length;
      const completedCount = adv.steps.filter((s) =>
        (progress?.completedStepIds || []).includes(s.id)
      ).length;

      const currentStepId = progress?.currentStepId || stepSaves[0]?.stepId || adv.steps[0]?.id;
      const currentStep = adv.steps.find((s) => s.id === currentStepId) || adv.steps[0];
      const percent =
        totalSteps > 0
          ? Math.min(99, Math.round((completedCount / totalSteps) * 100))
          : 0;

      const effectiveSeconds = Math.max(
        progress?.effectivePlaySeconds || 0,
        stepSaves.reduce((acc, s) => acc + (s.effectivePlaySeconds || 0), 0)
      );
      const lastSavedAt = Math.max(
        progress?.lastSavedAt || progress?.updatedAt || 0,
        ...stepSaves.map((s) => s.savedAt || 0)
      );

      return {
        adventure: adv,
        completedCount,
        totalSteps,
        currentStepName: currentStep?.titleOverride || `Étape ${Math.max(1, adv.steps.findIndex((s) => s.id === currentStep?.id) + 1)}`,
        percent,
        effectiveSeconds,
        lastSavedAt,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => (b.lastSavedAt || 0) - (a.lastSavedAt || 0));

  if (inProgressItems.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shadow-2xs">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1D3B31]">
              Mes aventures en cours
            </h2>
            <p className="text-xs text-[#5C534A]">
              {cleanOwner === 'guest'
                ? 'Ta progression est enregistrée sur cet appareil.'
                : 'Retrouve toutes tes enquêtes exactement là où tu les as laissées.'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {inProgressItems.map((item) => (
          <div
            key={item.adventure.id}
            className={`bg-gradient-to-b ${cardGrad} border-2 border-[#C99A3B]/55 rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between`}
          >
            <div>
              {item.adventure.coverImageUrl && (
                <div className="aspect-[16/8] w-full overflow-hidden border-b border-[#E5DDD0] bg-[#EFEAE1]">
                  <img
                    src={item.adventure.coverImageUrl}
                    alt={item.adventure.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-5 space-y-3">
                <div className="space-y-1">
                  <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EEF6F3] text-[#21463A]">
                    En cours · {item.completedCount} / {item.totalSteps} étapes
                  </span>
                  <h3 className="font-editorial text-lg font-bold text-[#1D3B31] leading-snug">
                    {item.adventure.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#5C534A] truncate">
                    Étape actuelle : <span className="text-[#1D3B31]">{item.currentStepName}</span>
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-black text-[#1D3B31]">
                    <span>Progression</span>
                    <span className="tabular-nums">{item.percent}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#E8DFD0] overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${progressGrad} rounded-full`}
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C534A] font-medium pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#21463A]" />
                    <span>{formatPlayDurationFrench(item.effectiveSeconds)}</span>
                  </span>
                  <span>Sauvegardé : {formatSavedDateTimeFrench(item.lastSavedAt)}</span>
                </div>
              </div>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => onOpenAdventure(item.adventure)}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs sm:text-sm font-black shadow-xs cursor-pointer transition-all active:scale-95 inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Reprendre</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
