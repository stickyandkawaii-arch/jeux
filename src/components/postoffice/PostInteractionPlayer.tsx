import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Lock,
  Unlock,
  MailOpen,
  Stamp,
  KeyRound,
  Delete,
  Check,
  Copy,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  Loader2,
  Play,
  Square,
  Pause,
  ZoomIn,
  ZoomOut,
  X,
} from 'lucide-react';
import { PostInteraction, PostResultPage } from '../../types';
import vaultIllustration from '../../assets/images/post_vault_brass_1795943877224.jpg';
import { resolveRewardFile, triggerBlobDownload } from '../../utils/rewardFiles';
import { RewardPreviewModal } from './RewardPreviewModal';

interface PostInteractionPlayerProps {
  interaction: PostInteraction;
  onUnlockSuccess?: (enteredCode: string) => void;
  onBack?: () => void;
  backLabel?: string;
  isPreview?: boolean;
  initialUnlocked?: boolean;
  onEditInteraction?: () => void;
}

export const PostalSignatureBlock: React.FC<{
  signatureName: string;
  signatureTitle?: string;
  compact?: boolean;
  align?: 'right' | 'center';
}> = ({ signatureName, signatureTitle, compact = false, align = 'right' }) => {
  if (!signatureName.trim()) return null;
  return (
    <div
      className={`flex w-full ${
        align === 'center' ? 'justify-center' : 'justify-end sm:pr-4'
      } ${compact ? 'py-1.5' : 'pt-2 pb-1'}`}
    >
      <div
        className={`inline-flex flex-col items-center text-center max-w-full ${
          align === 'center' ? '' : 'ml-auto'
        }`}
      >
        <span
          className={`font-postal-signature text-[#122645] leading-[0.98] whitespace-nowrap px-1 sm:px-3 -rotate-[1.5deg] select-text ${
            compact ? 'text-[28px] sm:text-[38px]' : 'text-[31px] sm:text-[50px]'
          }`}
        >
          {signatureName}
        </span>
        <svg
          viewBox="0 0 260 22"
          className={`${
            compact
              ? 'w-[88%] max-w-[165px] sm:max-w-[210px] h-3 -mt-1'
              : 'w-[90%] max-w-[175px] sm:max-w-[255px] h-3 sm:h-4.5 -mt-1 sm:-mt-2'
          } text-[#122645]`}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M 6 19 C 72 6.5, 170 2, 254 9.5 C 170 5.6, 72 10.2, 6 19 Z"
            fill="currentColor"
          />
        </svg>
        {signatureTitle?.trim() && (
          <span
            className={`font-postal-signature-title text-[#122645] leading-snug whitespace-nowrap ${
              compact ? 'text-[12px] sm:text-sm -mt-0.5' : 'text-[13px] sm:text-[17px] -mt-0.5 sm:-mt-1'
            }`}
          >
            {signatureTitle}
          </span>
        )}
      </div>
    </div>
  );
};

// Synthesize subtle mechanical Web Audio feedback without external audio files
function playPostalSound(type: 'click' | 'error' | 'unlock') {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === 'click') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'error') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.setValueAtTime(135, now + 0.1);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === 'unlock') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const start = now + i * 0.075;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.09, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.34);
      });
    }
  } catch (e) {}
}

export const PostInteractionPlayer: React.FC<PostInteractionPlayerProps> = ({
  interaction,
  onUnlockSuccess,
  onBack,
  backLabel = 'Retour au Bureau de Poste',
  isPreview = false,
  initialUnlocked = false,
  onEditInteraction,
}) => {
  const codeLength = Math.max(3, Math.min(8, interaction.config?.codeLength || 4));
  const [digits, setDigits] = useState<string[]>([]);
  const [textInput, setTextInput] = useState<string>('');
  const [attempts, setAttempts] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(interaction.config?.soundEnabled !== false);
  const [unlockedResult, setUnlockedResult] = useState<PostResultPage | null>(
    initialUnlocked ? interaction.resultPage : null
  );
  const [copiedReward, setCopiedReward] = useState<boolean>(false);
  const [sealOpening, setSealOpening] = useState<boolean>(false);
  const [vaultUnlockPhase, setVaultUnlockPhase] = useState<'idle' | 'tumblers' | 'door'>('idle');
  const [showRewardPopup, setShowRewardPopup] = useState<boolean>(false);
  const [isDownloadingReward, setIsDownloadingReward] = useState<boolean>(false);
  const [rewardDownloadError, setRewardDownloadError] = useState<string | null>(null);
  const [showImageLightbox, setShowImageLightbox] = useState<boolean>(false);
  const [lightboxZoomed, setLightboxZoomed] = useState<boolean>(false);

  const maxAttempts = interaction.config?.maxAttempts || 0;
  const isLockedOut = maxAttempts > 0 && attempts >= maxAttempts && !unlockedResult;
  const loggedUnlockRef = useRef(false);
  const unlockTimersRef = useRef<number[]>([]);

  const clearUnlockTimers = useCallback(() => {
    unlockTimersRef.current.forEach((id) => window.clearTimeout(id));
    unlockTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearUnlockTimers();
  }, [clearUnlockTimers]);

  // Reset local state when interaction changes
  useEffect(() => {
    clearUnlockTimers();
    setDigits([]);
    setTextInput('');
    setAttempts(0);
    setErrorMessage(null);
    setIsShaking(false);
    setUnlockedResult(initialUnlocked ? interaction.resultPage : null);
    setCopiedReward(false);
    setSealOpening(false);
    setVaultUnlockPhase('idle');
    setShowRewardPopup(false);
    setRewardDownloadError(null);
    setShowImageLightbox(false);
    setLightboxZoomed(false);
    loggedUnlockRef.current = false;
  }, [interaction.id, initialUnlocked, clearUnlockTimers]);

  useEffect(() => {
    if (!showImageLightbox) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowImageLightbox(false);
        setLightboxZoomed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showImageLightbox]);

  const normalizeCode = (raw: string) => {
    const trimmed = raw.trim();
    return interaction.config?.caseSensitive ? trimmed : trimmed.toUpperCase();
  };

  const resolveCodeMatch = useCallback(
    (entered: string): PostResultPage | null => {
      const normalizedEntered = normalizeCode(entered);
      const expected = normalizeCode(interaction.config?.secretCode || '');

      if (expected && normalizedEntered === expected) {
        return interaction.resultPage;
      }
      if (Array.isArray(interaction.alternateResults)) {
        for (const alt of interaction.alternateResults) {
          if (alt.code && normalizeCode(alt.code) === normalizedEntered) {
            return alt.resultPage;
          }
        }
      }
      return null;
    },
    [interaction]
  );

  const triggerUnlock = useCallback(
    (result: PostResultPage, enteredCode: string, skipSound: boolean = false) => {
      if (!skipSound && soundOn) playPostalSound('unlock');
      setErrorMessage(null);
      setVaultUnlockPhase('idle');
      setUnlockedResult(result);
      if (!isPreview && typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
          document.documentElement.scrollTop = 0;
          document.body.scrollTop = 0;
        });
      }
      if (!loggedUnlockRef.current && onUnlockSuccess) {
        loggedUnlockRef.current = true;
        onUnlockSuccess(enteredCode);
      }
    },
    [soundOn, onUnlockSuccess, isPreview]
  );

  const triggerFailure = useCallback(
    (msg?: string) => {
      if (soundOn) playPostalSound('error');
      setAttempts((prev) => prev + 1);
      setIsShaking(true);
      setErrorMessage(
        msg ||
          interaction.config?.wrongCodeMessage ||
          'Code incorrect. Vérifie ton courrier et essaie à nouveau.'
      );
      setTimeout(() => setIsShaking(false), 380);
    },
    [soundOn, interaction.config?.wrongCodeMessage]
  );

  // Vault digit press
  const handleDigitPress = useCallback(
    (digit: string) => {
      if (unlockedResult || isLockedOut || vaultUnlockPhase !== 'idle') return;
      if (digits.length >= codeLength) return;
      if (soundOn) playPostalSound('click');
      setErrorMessage(null);
      setDigits((prev) => [...prev, digit]);
    },
    [digits.length, codeLength, unlockedResult, isLockedOut, vaultUnlockPhase, soundOn]
  );

  const handleBackspace = useCallback(() => {
    if (unlockedResult || isLockedOut || vaultUnlockPhase !== 'idle') return;
    if (digits.length === 0) return;
    if (soundOn) playPostalSound('click');
    setErrorMessage(null);
    setDigits((prev) => prev.slice(0, -1));
  }, [digits.length, unlockedResult, isLockedOut, vaultUnlockPhase, soundOn]);

  const handleClearDigits = useCallback(() => {
    if (unlockedResult || isLockedOut || vaultUnlockPhase !== 'idle') return;
    if (soundOn) playPostalSound('click');
    setErrorMessage(null);
    setDigits([]);
  }, [unlockedResult, isLockedOut, vaultUnlockPhase, soundOn]);

  const handleSubmitVault = useCallback(() => {
    if (unlockedResult || isLockedOut || vaultUnlockPhase !== 'idle') return;
    if (digits.length !== codeLength) {
      setErrorMessage(`Saisis les ${codeLength} chiffres du code.`);
      return;
    }
    const entered = digits.join('');
    const matched = resolveCodeMatch(entered);
    if (matched) {
      clearUnlockTimers();
      setErrorMessage(null);
      setVaultUnlockPhase('tumblers');
      if (soundOn) playPostalSound('click');

      const t1 = window.setTimeout(() => {
        setVaultUnlockPhase('door');
        if (soundOn) playPostalSound('unlock');
      }, 420);

      const t2 = window.setTimeout(() => {
        triggerUnlock(matched, entered, true);
      }, 1700);

      unlockTimersRef.current = [t1, t2];
    } else {
      triggerFailure();
      setDigits([]);
    }
  }, [
    digits,
    codeLength,
    unlockedResult,
    isLockedOut,
    vaultUnlockPhase,
    resolveCodeMatch,
    clearUnlockTimers,
    soundOn,
    triggerUnlock,
    triggerFailure,
  ]);

  // Physical keyboard support for Vault
  useEffect(() => {
    if (interaction.interactionType !== 'vault_code' || unlockedResult || vaultUnlockPhase !== 'idle') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmitVault();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [interaction.interactionType, unlockedResult, vaultUnlockPhase, handleDigitPress, handleBackspace, handleSubmitVault]);

  const handleTextFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockedResult || isLockedOut) return;
    const clean = textInput.trim();
    if (!clean) {
      setErrorMessage('Saisis ta réponse.');
      return;
    }
    const matched = resolveCodeMatch(clean);
    if (matched) {
      triggerUnlock(matched, clean);
    } else {
      triggerFailure();
    }
  };

  const handleEnvelopeOrStampTrigger = () => {
    if (unlockedResult || sealOpening) return;
    if (interaction.config?.requireCodeForEnvelope && interaction.config?.secretCode) {
      const matched = resolveCodeMatch(textInput);
      if (!matched) {
        triggerFailure();
        return;
      }
      setSealOpening(true);
      setTimeout(() => {
        triggerUnlock(matched, textInput.trim());
      }, 260);
      return;
    }
    setSealOpening(true);
    setTimeout(() => {
      triggerUnlock(interaction.resultPage, 'OUVERT');
    }, 260);
  };

  const handleCopyRewardCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedReward(true);
      setTimeout(() => setCopiedReward(false), 2500);
    } catch (e) {}
  };

  const handleReplay = () => {
    clearUnlockTimers();
    setDigits([]);
    setTextInput('');
    setAttempts(0);
    setErrorMessage(null);
    setUnlockedResult(null);
    setSealOpening(false);
    setVaultUnlockPhase('idle');
    setShowRewardPopup(false);
    setRewardDownloadError(null);
  };

  const handleDownloadReward = useCallback(async () => {
    if (!unlockedResult || isDownloadingReward) return;
    setRewardDownloadError(null);
    setIsDownloadingReward(true);
    try {
      const resolved = await resolveRewardFile(unlockedResult);
      if (resolved.blob) {
        triggerBlobDownload(resolved.blob, resolved.fileName);
      } else if (resolved.externalUrl) {
        const link = document.createElement('a');
        link.href = resolved.externalUrl;
        link.download = resolved.fileName;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err: any) {
      setRewardDownloadError(
        err?.message || 'Impossible de télécharger ce fichier pour le moment.'
      );
    } finally {
      setIsDownloadingReward(false);
    }
  }, [unlockedResult, isDownloadingReward]);

  const sealStyles: Record<string, { bg: string; ring: string; label: string }> = {
    crimson: { bg: 'bg-[#B91C1C]', ring: 'ring-[#FCA5A5]/60', label: 'Cire Carmin' },
    gold: { bg: 'bg-[#B45309]', ring: 'ring-[#FDE68A]/70', label: 'Cire Dorée' },
    navy: { bg: 'bg-[#1E3A8A]', ring: 'ring-[#93C5FD]/60', label: 'Cire Nuit' },
    emerald: { bg: 'bg-[#047857]', ring: 'ring-[#6EE7B7]/60', label: 'Cire Émeraude' },
  };
  const currentSeal = sealStyles[interaction.config?.sealColor || 'crimson'] || sealStyles.crimson;

  // ==========================================================
  // VIEW: RESULT PAGE REVEAL (ONCE UNLOCKED)
  // ==========================================================
  if (unlockedResult) {
    return (
      <div className={`w-full max-w-3xl mx-auto font-postal-sans ${initialUnlocked ? '' : 'animate-vault-result'}`}>
        <div className="bg-white border border-[#E5DDD0] rounded-2xl shadow-sm overflow-hidden">
          {/* Airmail top border stripe */}
          <div
            className="h-2 w-full"
            style={{
              backgroundImage:
                'repeating-linear-gradient(135deg, #C83E4D 0px, #C83E4D 16px, #FAF7F2 16px, #FAF7F2 26px, #2B4570 26px, #2B4570 42px, #FAF7F2 42px, #FAF7F2 52px)',
            }}
          />

          <div className="p-4 sm:p-10 space-y-5 sm:space-y-6">
            {/* Top meta bar (compact on mobile, single row on desktop) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 border-b border-[#EFEAE1] pb-3 sm:pb-4">
              <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[#6E655B] font-medium min-w-0">
                  <Unlock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#047857] shrink-0" />
                  <span className="whitespace-nowrap font-semibold text-[#37322D]">
                    Pli déverrouillé
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{interaction.monthLabel}</span>
                  {unlockedResult.stampTitle && (
                    <span className="hidden sm:inline text-[#78716C] truncate">
                      <span aria-hidden="true" className="mr-1.5">·</span>
                      {unlockedResult.stampTitle}
                    </span>
                  )}
                </div>

                <div className="sm:hidden font-postal-mono text-[10px] text-[#78716C] border border-[#E5DDD0] px-2 py-0.5 rounded-md bg-[#FAF7F2] whitespace-nowrap shrink-0">
                  CACHET · {new Date().toLocaleDateString('fr-FR')}
                </div>
              </div>

              {unlockedResult.stampTitle && (
                <p className="sm:hidden text-[11px] text-[#78716C] leading-snug truncate">
                  {unlockedResult.stampTitle}
                </p>
              )}

              <div className="hidden sm:block font-postal-mono text-xs text-[#78716C] border border-[#E5DDD0] px-3 py-1 rounded-md bg-[#FAF7F2] whitespace-nowrap shrink-0">
                CACHET · {new Date().toLocaleDateString('fr-FR')}
              </div>
            </div>

            {/* Optional Illustration / Image (clickable to enlarge / zoom on smartphone) */}
            {unlockedResult.imageUrl && (
              <div className="rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2]">
                <button
                  type="button"
                  onClick={() => {
                    setLightboxZoomed(false);
                    setShowImageLightbox(true);
                  }}
                  aria-label="Agrandir l’image pour mieux lire"
                  className="group relative block w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C83E4D]"
                >
                  <img
                    src={unlockedResult.imageUrl}
                    alt={unlockedResult.headline}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[420px] object-contain mx-auto transition-transform duration-200 group-hover:scale-[1.01]"
                  />
                  <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1E1B18]/80 text-white text-[11px] font-semibold shadow-sm backdrop-blur-xs pointer-events-none">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Agrandir</span>
                  </span>
                </button>
              </div>
            )}

            {/* Rich Message Body & Handwritten Signature */}
            {(unlockedResult.body || unlockedResult.signatureName?.trim()) && (() => {
              const effectiveBodyFont =
                unlockedResult.bodyFontStyle ||
                (unlockedResult.signatureName?.trim() ? 'handwritten' : 'standard');
              const bodyFontClass =
                effectiveBodyFont === 'handwritten'
                  ? 'font-postal-handwritten text-[22px] sm:text-[25px] text-[#222B3D] leading-[1.45]'
                  : effectiveBodyFont === 'cursive'
                    ? 'font-postal-cursive text-[21px] sm:text-[24px] text-[#1C2A42] leading-[1.55]'
                    : 'text-[15px] sm:text-base text-[#37322D] leading-relaxed';
              return (
                <div className="bg-[#FAF7F2] border border-[#EFEAE1] rounded-xl p-4 sm:p-8 space-y-4 sm:space-y-6">
                  {unlockedResult.body && (
                    <div className={`${bodyFontClass} whitespace-pre-line select-text`}>
                      {unlockedResult.body}
                    </div>
                  )}
                  {unlockedResult.signatureName?.trim() && (
                    <PostalSignatureBlock
                      signatureName={unlockedResult.signatureName}
                      signatureTitle={unlockedResult.signatureTitle}
                      align="right"
                    />
                  )}
                </div>
              );
            })()}

            {/* Optional Downloadable / Previewable Reward File */}
            {(unlockedResult.rewardFileUrl || unlockedResult.rewardFileId) && (
              <div className="border border-[#DFC9AE] bg-[#FAF4EA] rounded-xl p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white border border-[#E5DDD0] flex items-center justify-center text-[#C83E4D] shrink-0">
                      <Download className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] sm:text-xs font-semibold text-[#8F2432]">
                        Récompense du Mail Club
                      </p>
                      <p className="text-xs sm:text-sm font-bold text-[#1E1B18] truncate">
                        {unlockedResult.rewardFileName || 'Fichier surprise du Mail Club'}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRewardDownloadError(null);
                        setShowRewardPopup(true);
                      }}
                      className="px-3 sm:px-4 py-2 sm:py-2.5 bg-white hover:bg-[#FAF7F2] text-[#1E1B18] border border-[#D6CEC2] text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#2B4570] shrink-0" />
                      <span>Consulter</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadReward}
                      disabled={isDownloadingReward}
                      className="min-w-0 px-3 sm:px-5 py-2 sm:py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      {isDownloadingReward ? (
                        <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin shrink-0" />
                      ) : (
                        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                      )}
                      <span className="truncate">
                        {isDownloadingReward
                          ? 'Préparation…'
                          : unlockedResult.rewardFileLabel || 'Télécharger ma récompense'}
                      </span>
                    </button>
                  </div>
                </div>
                {rewardDownloadError && (
                  <p className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
                    {rewardDownloadError}
                  </p>
                )}
              </div>
            )}

            {/* Optional Copyable Reward Code */}
            {unlockedResult.rewardCode && (
              <div className="border border-[#E5DDD0] bg-white rounded-xl p-4 sm:p-5 flex items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11px] sm:text-xs font-semibold text-[#6E655B]">
                    {unlockedResult.rewardLabel || 'Ton code secret'}
                  </p>
                  <p className="font-postal-mono text-lg sm:text-2xl font-bold text-[#1E1B18] tracking-wider truncate">
                    {unlockedResult.rewardCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyRewardCode(unlockedResult.rewardCode!)}
                  className="px-3.5 sm:px-4 py-2 sm:py-2.5 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {copiedReward ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedReward ? 'Copié' : 'Copier'}</span>
                </button>
              </div>
            )}

            {/* Replay / Edit / Back Footer */}
            <div className="pt-3 flex items-center justify-between gap-2 border-t border-[#EFEAE1]">
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#37322D] border border-[#E5DDD0] text-[11px] sm:text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span className="sm:hidden">{isPreview ? 'Retester' : 'Revenir'}</span>
                    <span className="hidden sm:inline">
                      {isPreview ? 'Tester à nouveau' : 'Revenir à l’interaction'}
                    </span>
                  </button>

                  {onEditInteraction && (
                    <button
                      type="button"
                      onClick={onEditInteraction}
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2.5 bg-white hover:bg-[#FAF7F2] text-[#1E1B18] border border-[#D6CEC2] text-[11px] sm:text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#C83E4D] shrink-0" />
                      <span className="sm:hidden">Modifier</span>
                      <span className="hidden sm:inline">Modifier cette page de résultat</span>
                    </button>
                  )}
                </div>

                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-[#6E655B] hover:text-[#1E1B18] transition-colors cursor-pointer py-1.5 sm:py-2 whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                    <span>{backLabel}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {showRewardPopup && (unlockedResult.rewardFileUrl || unlockedResult.rewardFileId) && (
          <RewardPreviewModal
            resultPage={unlockedResult}
            onClose={() => setShowRewardPopup(false)}
            onDownload={handleDownloadReward}
            isDownloading={isDownloadingReward}
          />
        )}

        {showImageLightbox &&
          unlockedResult.imageUrl &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-[120] bg-[#1E1B18]/92 backdrop-blur-xs flex flex-col"
              role="dialog"
              aria-modal="true"
              aria-label="Lecture agrandie de l’image"
              onClick={() => {
                setShowImageLightbox(false);
                setLightboxZoomed(false);
              }}
            >
              <div
                className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/15 bg-[#1E1B18]/80 text-white shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <p className="text-xs sm:text-sm font-semibold truncate">
                  {unlockedResult.headline || 'Aperçu du document'}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLightboxZoomed((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    {lightboxZoomed ? (
                      <>
                        <ZoomOut className="w-4 h-4" />
                        <span>Ajuster</span>
                      </>
                    ) : (
                      <>
                        <ZoomIn className="w-4 h-4" />
                        <span>Zoomer</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowImageLightbox(false);
                      setLightboxZoomed(false);
                    }}
                    aria-label="Fermer l’aperçu agrandi"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                    <span>Fermer</span>
                  </button>
                </div>
              </div>

              <div
                className={`flex-1 overflow-auto p-3 sm:p-6 touch-pan-x touch-pan-y ${
                  lightboxZoomed ? 'block' : 'flex items-center justify-center'
                }`}
              >
                <img
                  src={unlockedResult.imageUrl}
                  alt={unlockedResult.headline}
                  referrerPolicy="no-referrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxZoomed((prev) => !prev);
                  }}
                  className={
                    lightboxZoomed
                      ? 'min-w-[165vw] sm:min-w-0 sm:w-[92vw] max-w-none h-auto rounded-lg shadow-2xl cursor-zoom-out select-none mx-auto block'
                      : 'max-w-full max-h-[84vh] w-auto h-auto object-contain rounded-lg shadow-2xl cursor-zoom-in select-none'
                  }
                />
              </div>

              <p className="text-center text-[11px] text-white/75 pb-3 px-4 shrink-0 pointer-events-none">
                {lightboxZoomed
                  ? 'Fais glisser pour lire ou touche l’image pour ajuster à l’écran.'
                  : 'Touche l’image pour zoomer encore plus près.'}
              </p>
            </div>,
            document.body
          )}
      </div>
    );
  }

  // ==========================================================
  // VIEW: INTERACTION STAGE (LOCKED / PENDING)
  // ==========================================================
  return (
    <div className="w-full max-w-4xl mx-auto font-postal-sans">
      <div className="bg-white border border-[#E5DDD0] rounded-2xl shadow-sm overflow-hidden">
        {/* Airmail top border */}
        <div
          className="h-1.5 w-full"
          style={{
            backgroundImage:
              'repeating-linear-gradient(135deg, #C83E4D 0px, #C83E4D 14px, #FAF7F2 14px, #FAF7F2 22px, #2B4570 22px, #2B4570 36px, #FAF7F2 36px, #FAF7F2 44px)',
          }}
        />

        <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
          {/* Header Row */}
          <div className="space-y-2.5 border-b border-[#EFEAE1] pb-4 sm:pb-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-[#6E655B] font-medium min-w-0 truncate">
                <span className="truncate">Bureau de Poste Virtuel</span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="shrink-0">{interaction.monthLabel || 'Mail Club'}</span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSoundOn(!soundOn)}
                  className="p-2 sm:p-2.5 rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#5C534A] transition-colors cursor-pointer"
                  title={soundOn ? 'Couper les sons' : 'Activer les sons'}
                  aria-label={soundOn ? 'Couper les sons' : 'Activer les sons'}
                >
                  {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#37322D] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{backLabel}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5 w-full">
              <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E1B18] leading-tight">
                {interaction.title}
              </h1>
              {interaction.description && (
                <p className="text-sm text-[#5C534A] leading-relaxed">
                  {interaction.description}
                </p>
              )}
            </div>
          </div>

          {/* 1. COFFRE À CODE (VAULT CODE) */}
          {interaction.interactionType === 'vault_code' && (
            <div className="relative">
              {vaultUnlockPhase === 'door' && (
                <div
                  className="absolute inset-0 z-20 rounded-2xl bg-[#1E1B18]/95 border border-[#B45309]/50 flex flex-col items-center justify-center p-6 overflow-hidden"
                  aria-live="polite"
                >
                  {/* Golden warm inner glow */}
                  <div
                    className="absolute w-72 h-72 rounded-full animate-vault-glow pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(253,230,138,0.55) 0%, rgba(217,119,6,0.25) 45%, rgba(30,27,24,0) 75%)',
                    }}
                  />

                  {/* Celebratory sparkles */}
                  {[
                    { tx: '-110px', ty: '-85px', rot: '-45deg', color: '#FDE68A', delay: '0.2s' },
                    { tx: '105px', ty: '-90px', rot: '60deg', color: '#C83E4D', delay: '0.25s' },
                    { tx: '-130px', ty: '20px', rot: '-90deg', color: '#FBBF24', delay: '0.32s' },
                    { tx: '130px', ty: '15px', rot: '110deg', color: '#6EE7B7', delay: '0.35s' },
                    { tx: '-75px', ty: '85px', rot: '140deg', color: '#FDE68A', delay: '0.4s' },
                    { tx: '80px', ty: '80px', rot: '-120deg', color: '#F87171', delay: '0.38s' },
                  ].map((sp, i) => (
                    <span
                      key={i}
                      className="absolute w-3 h-3 rounded-xs animate-vault-sparkle pointer-events-none"
                      style={
                        {
                          backgroundColor: sp.color,
                          animationDelay: sp.delay,
                          '--tx': sp.tx,
                          '--ty': sp.ty,
                          '--rot': sp.rot,
                        } as React.CSSProperties
                      }
                    />
                  ))}

                  {/* 3D Vault frame + swinging brass door */}
                  <div className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-2xl bg-[#0F0D0B] border-4 border-[#78552B] shadow-2xl flex items-center justify-center">
                    {/* Revealed interior icon */}
                    <div className="flex flex-col items-center gap-2 text-[#FDE68A]">
                      <Unlock className="w-12 h-12" />
                      <span className="font-postal-mono text-[11px] tracking-widest uppercase">
                        Ouvert
                      </span>
                    </div>

                    {/* Swinging front door */}
                    <div className="animate-vault-door absolute inset-0 rounded-xl bg-gradient-to-br from-[#3A322B] via-[#26211D] to-[#171412] border-2 border-[#B45309] flex items-center justify-center shadow-xl">
                      {/* Door hinges */}
                      <div className="absolute left-1.5 top-6 w-2 h-6 rounded-full bg-[#D97706]" />
                      <div className="absolute left-1.5 bottom-6 w-2 h-6 rounded-full bg-[#D97706]" />

                      {/* Brass spinning wheel */}
                      <svg
                        viewBox="0 0 100 100"
                        className="w-24 h-24 text-[#FBBF24] animate-vault-wheel drop-shadow"
                        aria-hidden="true"
                      >
                        <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" strokeWidth="7" />
                        <circle cx="50" cy="50" r="11" fill="currentColor" />
                        <line x1="50" y1="12" x2="50" y2="88" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
                        <line x1="12" y1="50" x2="88" y2="50" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
                        <line x1="23" y1="23" x2="77" y2="77" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                        <line x1="77" y1="23" x2="23" y2="77" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                      </svg>
                    </div>
                  </div>

                  <p className="relative mt-6 font-editorial text-lg sm:text-xl font-semibold text-[#FAF7F2]">
                    Combinaison validée · Ouverture du coffre…
                  </p>
                </div>
              )}

              {(() => {
                const hideVaultLeftBlock = Boolean(interaction.config?.hideVaultImage);
                return (
                  <div
                    className={
                      hideVaultLeftBlock
                        ? 'max-w-md mx-auto w-full'
                        : 'grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-stretch'
                    }
                  >
                    {/* Left visual column: Vault illustration + status */}
                    {!hideVaultLeftBlock && (
                      <div className="md:col-span-5 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-5 flex flex-col justify-between space-y-4">
                        <div className="aspect-square w-full max-w-[240px] mx-auto rounded-xl overflow-hidden border border-[#E5DDD0] bg-white">
                          <img
                            src={interaction.config?.vaultImageUrl || vaultIllustration}
                            alt={interaction.title || 'Coffre postal'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="space-y-2 text-center">
                          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#37322D]">
                            {vaultUnlockPhase !== 'idle' ? (
                              <Unlock className="w-3.5 h-3.5 text-[#047857]" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-[#C83E4D]" />
                            )}
                            <span>
                              {vaultUnlockPhase !== 'idle'
                                ? 'Serrure déverrouillée !'
                                : interaction.config?.lockLabel || `Combinaison à ${codeLength} chiffres`}
                            </span>
                          </div>

                          {maxAttempts > 0 && (
                            <p className="text-xs text-[#6E655B] font-postal-mono">
                              Essais : {attempts} / {maxAttempts}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Right interaction column: Illuminated tumblers + tactile keypad */}
                    <div
                      className={`${
                        hideVaultLeftBlock ? 'w-full' : 'md:col-span-7'
                      } flex flex-col justify-center space-y-5`}
                    >
                      {/* Digit Display Tumblers */}
                      <div
                        className={`rounded-xl p-5 sm:p-6 border transition-all ${
                          vaultUnlockPhase !== 'idle'
                            ? 'bg-[#064E3B] border-[#10B981]'
                            : 'bg-[#1E1B18] border-[#37322D]'
                        } ${isShaking ? 'translate-x-1.5' : ''}`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-[#A8A29E] font-postal-mono mb-3">
                          <span className={vaultUnlockPhase !== 'idle' ? 'text-[#A7F3D0]' : ''}>
                            {vaultUnlockPhase !== 'idle' ? 'SERRURE POSTALE · DÉVERROUILLÉE' : 'SERRURE POSTALE'}
                          </span>
                          <span className={vaultUnlockPhase !== 'idle' ? 'text-[#A7F3D0]' : ''}>
                            {digits.length} / {codeLength}
                            {hideVaultLeftBlock && maxAttempts > 0 ? ` · ${attempts}/${maxAttempts}` : ''}
                          </span>
                        </div>

                    <div className="flex items-center justify-center gap-2.5 sm:gap-3">
                      {Array.from({ length: codeLength }).map((_, idx) => {
                        const val = digits[idx];
                        const isActive = idx === digits.length && !isLockedOut && vaultUnlockPhase === 'idle';
                        const isUnlocking = vaultUnlockPhase !== 'idle';
                        return (
                          <div
                            key={idx}
                            style={isUnlocking ? { animationDelay: `${idx * 65}ms` } : undefined}
                            className={`w-12 h-14 sm:w-14 sm:h-16 rounded-lg flex items-center justify-center font-postal-mono text-2xl sm:text-3xl font-bold transition-all border ${
                              isUnlocking
                                ? 'bg-[#047857] text-[#FDE68A] border-[#FBBF24] animate-vault-tumbler'
                                : val !== undefined
                                  ? 'bg-[#292524] text-[#FDE68A] border-[#B45309]'
                                  : isActive
                                    ? 'bg-[#292524]/70 text-[#78716C] border-[#C83E4D]'
                                    : 'bg-[#171412] text-[#57534E] border-[#292524]'
                            }`}
                          >
                            {val !== undefined ? val : '·'}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Feedback error or lockout message */}
                  {errorMessage && (
                    <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold">
                      {errorMessage}
                    </div>
                  )}

                  {isLockedOut ? (
                    <div className="p-5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-center space-y-3">
                      <p className="text-sm font-semibold text-[#1E1B18]">
                        Nombre maximal de tentatives atteint ({maxAttempts}).
                      </p>
                      <button
                        type="button"
                        onClick={handleReplay}
                        className="px-4 py-2.5 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-2"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Réinitialiser le coffre</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Tactile 0-9 Keypad */}
                      <div className="grid grid-cols-3 gap-2.5">
                        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => handleDigitPress(num)}
                            disabled={digits.length >= codeLength || vaultUnlockPhase !== 'idle'}
                            className="min-h-[48px] py-3 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] active:scale-95 border border-[#E5DDD0] font-postal-mono text-lg font-bold text-[#1E1B18] transition-all cursor-pointer disabled:opacity-40"
                          >
                            {num}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={handleClearDigits}
                          disabled={digits.length === 0 || vaultUnlockPhase !== 'idle'}
                          className="min-h-[48px] py-3 rounded-xl bg-white hover:bg-[#FAF7F2] active:scale-95 border border-[#E5DDD0] text-xs font-semibold text-[#6E655B] transition-all cursor-pointer disabled:opacity-40"
                        >
                          Effacer
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDigitPress('0')}
                          disabled={digits.length >= codeLength || vaultUnlockPhase !== 'idle'}
                          className="min-h-[48px] py-3 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] active:scale-95 border border-[#E5DDD0] font-postal-mono text-lg font-bold text-[#1E1B18] transition-all cursor-pointer disabled:opacity-40"
                        >
                          0
                        </button>
                        <button
                          type="button"
                          onClick={handleBackspace}
                          disabled={digits.length === 0 || vaultUnlockPhase !== 'idle'}
                          aria-label="Retirer le dernier chiffre"
                          className="min-h-[48px] py-3 rounded-xl bg-white hover:bg-[#FAF7F2] active:scale-95 border border-[#E5DDD0] text-[#5C534A] flex items-center justify-center transition-all cursor-pointer disabled:opacity-40"
                        >
                          <Delete className="w-5 h-5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleSubmitVault}
                        disabled={digits.length !== codeLength || vaultUnlockPhase !== 'idle'}
                        className="w-full min-h-[48px] py-3 px-6 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Unlock className="w-4 h-4" />
                        <span>
                          {vaultUnlockPhase !== 'idle'
                            ? 'Ouverture du coffre…'
                            : interaction.config?.submitLabel || 'Ouvrir le coffre'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
                );
              })()}
            </div>
          )}

          {/* 2. ENVELOPPE CACHETÉE (ENVELOPE REVEAL) */}
          {interaction.interactionType === 'envelope_reveal' && (
            <div className="max-w-xl mx-auto py-4 space-y-6 text-center">
              <div className="relative bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-8 sm:p-10 space-y-5">
                <div
                  className={`mx-auto w-24 h-24 rounded-full ${currentSeal.bg} ring-8 ${currentSeal.ring} flex items-center justify-center text-white shadow-md transition-transform duration-200 ${
                    sealOpening ? 'scale-110 opacity-0' : 'hover:scale-105 cursor-pointer'
                  }`}
                  onClick={!interaction.config?.requireCodeForEnvelope ? handleEnvelopeOrStampTrigger : undefined}
                >
                  <MailOpen className="w-10 h-10" />
                </div>

                <div className="space-y-2">
                  <h2 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                    Pli scellé · {interaction.monthLabel}
                  </h2>
                  <p className="text-sm text-[#5C534A]">
                    {interaction.config?.envelopePrompt ||
                      'Brise le sceau de cire pour ouvrir cette enveloppe et découvrir ton résultat.'}
                  </p>
                </div>

                {interaction.config?.requireCodeForEnvelope && (
                  <div className="max-w-xs mx-auto space-y-2">
                    <input
                      type="text"
                      value={textInput}
                      onChange={(e) => {
                        setTextInput(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder="Saisis le code du pli..."
                      className="w-full px-4 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-sm font-postal-mono text-center text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                    />
                  </div>
                )}

                {errorMessage && (
                  <p className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
                    {errorMessage}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleEnvelopeOrStampTrigger}
                  className="px-6 py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-semibold rounded-xl transition-all cursor-pointer inline-flex items-center gap-2"
                >
                  <MailOpen className="w-4 h-4" />
                  <span>Décacheter l’enveloppe</span>
                </button>
              </div>
            </div>
          )}

          {/* 3. LETTRE SECRÈTE / MOT DE PASSE */}
          {interaction.interactionType === 'secret_letter' && (
            <form onSubmit={handleTextFormSubmit} className="max-w-lg mx-auto py-4 space-y-5">
              <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-6 sm:p-8 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#E5DDD0] flex items-center justify-center text-[#C83E4D]">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-editorial text-lg font-semibold text-[#1E1B18]">
                      Mot secret du courrier
                    </h2>
                    <p className="text-xs text-[#6E655B]">
                      {interaction.config?.envelopePrompt || 'Écris le mot ou code secret découvert dans ta lettre.'}
                    </p>
                  </div>
                </div>

                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => {
                    setTextInput(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="Entre le mot secret..."
                  className="w-full px-4 py-3 bg-white border border-[#D6CEC2] rounded-xl text-base font-medium text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                />

                {errorMessage && (
                  <p className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
                    {errorMessage}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 px-6 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Valider et ouvrir la réponse</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* 4. TAMPON POSTAL (POSTAL STAMP) */}
          {interaction.interactionType === 'postal_stamp' && (
            <div className="max-w-lg mx-auto py-4 space-y-5 text-center">
              <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl p-8 space-y-5">
                <div className="w-20 h-20 mx-auto rounded-full border-2 border-dashed border-[#2B4570] bg-white flex items-center justify-center text-[#2B4570]">
                  <Stamp className="w-9 h-9" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-editorial text-xl font-semibold text-[#1E1B18]">
                    Tampon du Guichet · {interaction.monthLabel}
                  </h2>
                  <p className="text-sm text-[#5C534A]">
                    {interaction.config?.envelopePrompt || 'Appose le tampon postal pour enregistrer ton passage et révéler ta carte.'}
                  </p>
                </div>

                {interaction.config?.requireCodeForEnvelope && (
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => {
                      setTextInput(e.target.value);
                      setErrorMessage(null);
                    }}
                    placeholder="Code du timbre..."
                    className="w-full max-w-xs mx-auto block px-4 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-sm font-postal-mono text-center text-[#1E1B18] focus:outline-none focus:border-[#C83E4D]"
                  />
                )}

                {errorMessage && (
                  <p className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
                    {errorMessage}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleEnvelopeOrStampTrigger}
                  className="px-6 py-3 bg-[#2B4570] hover:bg-[#1E3150] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  <Stamp className="w-4 h-4" />
                  <span>Apposer le tampon</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
