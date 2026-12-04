import React, { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Download,
  Eye,
  ExternalLink,
  Gamepad2,
  Lock,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Gift,
  Loader2,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { AdventDay, GameItem, PostResultPage } from '../../types';
import { RewardPreviewModal } from '../postoffice/RewardPreviewModal';
import { FortuneWheelPlayer } from '../players/FortuneWheelPlayer';
import { AdventSurpriseRenderer } from './AdventSurpriseRenderer';
import {
  isSafeHttpOrRelativeUrl,
  resolveRewardFile,
  triggerBlobDownload,
} from '../../utils/rewardFiles';
import { getEffectiveAdventSurpriseType } from '../../utils/adventSurpriseHelpers';

interface AdventDayModalProps {
  dayItem: AdventDay;
  monthLabel: string;
  isAdmin: boolean;
  isSubscriber: boolean;
  currentUserEmail?: string;
  isEarlyAdminPreview?: boolean;
  games: GameItem[];
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onEditDay?: (dayItem: AdventDay) => void;
  onPlayGame?: (game: GameItem) => void;
  onOpenLoginModal: () => void;
}

export const AdventDayModal: React.FC<AdventDayModalProps> = ({
  dayItem,
  monthLabel,
  isAdmin,
  isSubscriber,
  currentUserEmail = '',
  isEarlyAdminPreview = false,
  games,
  canGoPrev,
  canGoNext,
  onPrev,
  onNext,
  onClose,
  onEditDay,
  onPlayGame,
  onOpenLoginModal,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [showRewardPreview, setShowRewardPreview] = useState(false);
  const [wheelResetKey, setWheelResetKey] = useState(0);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (showRewardPreview) return;
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, showRewardPreview]);

  useEffect(() => {
    setCopiedCode(false);
    setDownloadError(null);
    setShowRewardPreview(false);
  }, [dayItem.day]);

  const wheelGameId = `advent-${dayItem.day}`;
  const hasWheelReward = Boolean(
    (dayItem.wheelEnabled || dayItem.rewardType === 'fortune_wheel') &&
      dayItem.wheelData?.segments &&
      dayItem.wheelData.segments.length >= 2
  );

  const handleResetAdminWheelTest = () => {
    try {
      localStorage.removeItem(`wheel_saved_result_${wheelGameId}`);
      localStorage.removeItem(`wheel_attempt_completed_${wheelGameId}`);
      localStorage.removeItem(`wheel_last_spin_${wheelGameId}_device`);
      if (currentUserEmail) {
        const cleanEmail = currentUserEmail.toLowerCase().trim();
        localStorage.removeItem(`wheel_last_spin_${wheelGameId}_${cleanEmail}`);
      }
    } catch {}
    setWheelResetKey((k) => k + 1);
  };

  const requiresSubscription = dayItem.accessType === 'subscribers';
  const canAccessContent = !requiresSubscription || isSubscriber || isAdmin;

  const linkedGame = dayItem.linkedGameId
    ? games.find(
        (g) =>
          g.id === dayItem.linkedGameId ||
          g.shortCode === dayItem.linkedGameId
      ) || null
    : null;

  const hasDownloadableReward = Boolean(
    dayItem.rewardFileUrl || dayItem.rewardFileId
  );

  const rewardAsResultPage: PostResultPage = {
    headline: dayItem.title,
    subtitle: dayItem.subtitle,
    body: dayItem.message,
    rewardFileUrl: dayItem.rewardFileUrl,
    rewardFileName: dayItem.rewardFileName,
    rewardFileLabel: dayItem.rewardFileLabel,
    rewardFileId: dayItem.rewardFileId,
    rewardFileMimeType: dayItem.rewardFileMimeType,
    rewardVoiceGender: dayItem.rewardVoiceGender,
  };

  const handleCopyCode = async () => {
    if (!dayItem.rewardCode) return;
    try {
      await navigator.clipboard.writeText(dayItem.rewardCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {}
  };

  const handleDownloadReward = async () => {
    if (!hasDownloadableReward) return;
    setDownloadError(null);
    setIsDownloading(true);
    try {
      const resolved = await resolveRewardFile(rewardAsResultPage);
      if (resolved.blob) {
        triggerBlobDownload(resolved.blob, resolved.fileName);
      } else if (resolved.externalUrl) {
        const link = document.createElement('a');
        link.href = resolved.externalUrl;
        link.download = resolved.fileName;
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err: any) {
      setDownloadError(
        err?.message || 'Impossible de télécharger ce fichier pour le moment.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 font-postal-sans"
      role="dialog"
      aria-modal="true"
      aria-labelledby="advent-day-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-[#FFF9FB] border-2 border-[#F5D0DC] rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-advent-unwrap"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="bg-white border-b border-[#F5D0DC] px-4 sm:px-7 py-3.5 sm:py-4 flex items-start sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#FFF0F6] border-2 border-dashed border-[#F9A8D4] flex items-center justify-center font-postal-mono text-sm sm:text-base font-bold text-[#BE185D] shrink-0">
              {String(dayItem.day).padStart(2, '0')}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#7D5A63]">
                <span className="font-postal-mono font-bold text-[#BE185D]">
                  Case {String(dayItem.day).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#9D174D]">
                  {dayItem.day === 1 ? '1er' : dayItem.day} {monthLabel}
                </span>
                {isEarlyAdminPreview && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#92400E]">
                      Aperçu admin
                    </span>
                  </>
                )}
                {dayItem.isDraft && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#991B1B]">Brouillon</span>
                  </>
                )}
              </div>
              <h3
                id="advent-day-modal-title"
                className="font-editorial text-base sm:text-xl font-semibold text-[#4A2E35] leading-snug break-words mt-0.5"
              >
                {dayItem.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAdmin && onEditDay && (
              <button
                type="button"
                onClick={() => onEditDay(dayItem)}
                className="p-2 sm:px-3 sm:py-1.5 rounded-xl border border-[#E5BAC8] bg-[#FFF9FB] hover:bg-[#FFF0F6] text-xs font-semibold text-[#4A2E35] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                aria-label="Modifier cette case"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#DB2777]" />
                <span className="hidden sm:inline">Modifier</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-[#F5D0DC] bg-white hover:bg-[#FFF5F8] text-[#4A2E35] cursor-pointer"
              aria-label="Fermer la surprise"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
          {!canAccessContent ? (
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-7 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-center justify-center text-[#B91C1C]">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#B91C1C]">
                  Surprise réservée aux abonnés du Club
                </p>
                <h4 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                  {dayItem.title}
                </h4>
                <p className="text-sm text-[#5C534A] leading-relaxed max-w-md mx-auto">
                  Cette case du calendrier est réservée aux membres du Club des Mousquetaires. Connectez-vous pour découvrir la surprise du jour.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
                <button
                  type="button"
                  onClick={onOpenLoginModal}
                  className="px-5 py-2.5 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Me connecter
                </button>
                <a
                  href="https://www.patreon.com/c/Stickyandkawaii62"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5"
                >
                  <span>Rejoindre le Club</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <>
              {/* Illustration if provided */}
              {dayItem.imageUrl && (
                <div className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden">
                  <img
                    src={dayItem.imageUrl}
                    alt={dayItem.title}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-72 object-cover"
                  />
                </div>
              )}

               {/* Story / Message Card (Only for standard or promo code surprises without structured views) */}
              {getEffectiveAdventSurpriseType(dayItem) === 'standard' && (dayItem.subtitle || dayItem.message) && (
                <div className="bg-white border border-[#E5DDD0] rounded-2xl p-6 space-y-3">
                  {dayItem.subtitle && (
                    <p className="text-xs font-semibold text-[#1B4332] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                      <span>{dayItem.subtitle}</span>
                    </p>
                  )}
                  {dayItem.message && (
                    <p className="text-sm sm:text-base text-[#2D2620] leading-relaxed whitespace-pre-line">
                      {dayItem.message}
                    </p>
                  )}
                </div>
              )}

              {/* Dedicated Interactive Surprise View (Article, Recipe, Quiz, Personality Test, Emoji Game, Order Gift) */}
              <AdventSurpriseRenderer key={`surprise-${dayItem.day}`} dayItem={dayItem} />

              {/* Immediate Fortune Wheel Draw (Shared FortuneWheelPlayer) */}
              {hasWheelReward && dayItem.wheelData && (
                <div className="space-y-2.5">
                  <FortuneWheelPlayer
                    key={`${wheelGameId}-${wheelResetKey}`}
                    embedded
                    gameId={wheelGameId}
                    gameData={dayItem.wheelData}
                    title={dayItem.wheelTitle || ''}
                    description={dayItem.wheelDescription || ''}
                    defaultUserEmail={currentUserEmail}
                    previewMode={false}
                  />
                  {isAdmin && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleResetAdminWheelTest}
                        className="px-3 py-1.5 rounded-lg border border-[#E5BAC8] bg-white hover:bg-[#FFF0F6] text-[11px] font-semibold text-[#7D5A63] hover:text-[#4A2E35] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Réinitialiser mon essai (test admin)</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Optional Promo / Gift Code */}
              {dayItem.rewardCode && (
                <div className="bg-[#FDFBF7] border border-[#D97706]/35 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#B45309] flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5" />
                      <span>{dayItem.rewardLabel || 'Code surprise du jour'}</span>
                    </p>
                    <p className="font-postal-mono text-lg font-bold tracking-wider text-[#1E1B18]">
                      {dayItem.rewardCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-4 py-2 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copié</span>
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

              {/* Optional Downloadable File (Popup Preview + Download) */}
              {hasDownloadableReward && (
                <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1B4332]">
                        {dayItem.rewardFileLabel || 'Cadeau numérique à découvrir'}
                      </p>
                      <p className="text-xs text-[#6E655B] font-postal-mono truncate mt-0.5">
                        {dayItem.rewardFileName || 'surprise-avent'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowRewardPreview(true)}
                        className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#B91C1C]" />
                        <span>Consulter</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadReward}
                        disabled={isDownloading}
                        className="px-4 py-2 bg-[#1B4332] hover:bg-[#143325] disabled:opacity-60 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {isDownloading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>Télécharger</span>
                      </button>
                    </div>
                  </div>
                  {downloadError && (
                    <p className="text-xs font-semibold text-[#991B1B]">{downloadError}</p>
                  )}
                </div>
              )}

              {/* Optional Linked Game or External Link */}
              {(linkedGame || (dayItem.ctaUrl && isSafeHttpOrRelativeUrl(dayItem.ctaUrl))) && (
                <div className="flex flex-wrap items-center gap-3">
                  {linkedGame && onPlayGame && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onPlayGame(linkedGame);
                      }}
                      className="px-5 py-2.5 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-2"
                    >
                      <Gamepad2 className="w-4 h-4" />
                      <span>Jouer : {linkedGame.title}</span>
                    </button>
                  )}

                  {dayItem.ctaUrl && isSafeHttpOrRelativeUrl(dayItem.ctaUrl) && (
                    <a
                      href={dayItem.ctaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-2.5 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-2"
                    >
                      <span>{dayItem.ctaLabel || 'Découvrir la surprise'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer Navigation */}
        <div className="bg-white border-t border-[#F5D0DC] px-3.5 sm:px-7 py-3 sm:py-3.5 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canGoPrev}
            className="px-3 sm:px-3.5 py-2 rounded-xl border border-[#E5BAC8] bg-[#FFF9FB] hover:bg-[#FFF0F6] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-[#4A2E35] flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Précédente</span>
            <span className="hidden sm:inline">Case précédente</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 sm:px-4 py-2 rounded-xl text-xs font-semibold text-[#7D5A63] hover:text-[#4A2E35] cursor-pointer whitespace-nowrap shrink-0"
          >
            Fermer
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!canGoNext}
            className="px-3 sm:px-3.5 py-2 rounded-xl border border-[#E5BAC8] bg-[#FFF9FB] hover:bg-[#FFF0F6] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-[#4A2E35] flex items-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="sm:hidden">Suivante</span>
            <span className="hidden sm:inline">Case suivante</span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>

      {showRewardPreview && hasDownloadableReward && (
        <RewardPreviewModal
          resultPage={rewardAsResultPage}
          onClose={() => setShowRewardPreview(false)}
          onDownload={handleDownloadReward}
          isDownloading={isDownloading}
        />
      )}
    </div>
  );
};
