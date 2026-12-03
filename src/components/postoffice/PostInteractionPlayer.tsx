import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Lock,
  Unlock,
  MailOpen,
  Stamp,
  KeyRound,
  Delete,
  Check,
  Copy,
  ExternalLink,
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
    loggedUnlockRef.current = false;
  }, [interaction.id, initialUnlocked, clearUnlockTimers]);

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
      if (!loggedUnlockRef.current && onUnlockSuccess) {
        loggedUnlockRef.current = true;
        onUnlockSuccess(enteredCode);
      }
    },
    [soundOn, onUnlockSuccess]
  );

  const triggerFailure = useCallback(
    (msg?: string) => {
      if (soundOn) playPostalSound('error');
      setAttempts((prev) => prev + 1);
      setIsShaking(true);
      setErrorMessage(
        msg ||
          interaction.config?.wrongCodeMessage ||
          'Code incorrect. Vérifiez votre courrier et essayez à nouveau.'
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
      setErrorMessage(`Veuillez saisir les ${codeLength} chiffres du code.`);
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
      setErrorMessage('Veuillez saisir votre réponse.');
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

          <div className="p-6 sm:p-10 space-y-6">
            {/* Top meta bar (zero pills) */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFEAE1] pb-4">
              <div className="flex items-center gap-2 text-xs text-[#6E655B] font-medium">
                <Unlock className="w-4 h-4 text-[#047857]" />
                <span>Pli déverrouillé</span>
                <span aria-hidden="true">·</span>
                <span>{interaction.monthLabel}</span>
                {unlockedResult.stampTitle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{unlockedResult.stampTitle}</span>
                  </>
                )}
              </div>

              <div className="font-postal-mono text-xs text-[#78716C] border border-[#E5DDD0] px-3 py-1 rounded-md bg-[#FAF7F2]">
                CACHET · {new Date().toLocaleDateString('fr-FR')}
              </div>
            </div>

            {/* Editorial headline */}
            <div className="space-y-2 max-w-2xl">
              {unlockedResult.subtitle && (
                <p className="text-xs font-semibold text-[#C83E4D] tracking-wide">
                  {unlockedResult.subtitle}
                </p>
              )}
              <h2 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#1E1B18] leading-tight text-balance">
                {unlockedResult.headline || 'Résultat déverrouillé'}
              </h2>
            </div>

            {/* Optional Illustration / Image */}
            {unlockedResult.imageUrl && (
              <div className="rounded-xl overflow-hidden border border-[#E5DDD0] bg-[#FAF7F2]">
                <img
                  src={unlockedResult.imageUrl}
                  alt={unlockedResult.headline}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[420px] object-contain mx-auto"
                />
              </div>
            )}

            {/* Rich Message Body */}
            {unlockedResult.body && (
              <div className="text-[15px] sm:text-base text-[#37322D] leading-relaxed whitespace-pre-line bg-[#FAF7F2] border border-[#EFEAE1] rounded-xl p-5 sm:p-6">
                {unlockedResult.body}
              </div>
            )}

            {/* Optional Downloadable / Previewable Reward File */}
            {(unlockedResult.rewardFileUrl || unlockedResult.rewardFileId) && (
              <div className="border border-[#DFC9AE] bg-[#FAF4EA] rounded-xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-white border border-[#E5DDD0] flex items-center justify-center text-[#C83E4D] shrink-0">
                      <Download className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-[#8F2432]">
                        Récompense du Mail Club
                      </p>
                      <p className="text-sm font-bold text-[#1E1B18] truncate">
                        {unlockedResult.rewardFileName || 'Fichier surprise du Mail Club'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRewardDownloadError(null);
                        setShowRewardPopup(true);
                      }}
                      className="px-4 py-2.5 bg-white hover:bg-[#FAF7F2] text-[#1E1B18] border border-[#D6CEC2] text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <Eye className="w-4 h-4 text-[#2B4570]" />
                      <span>Consulter</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadReward}
                      disabled={isDownloadingReward}
                      className="px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      {isDownloadingReward ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>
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
              <div className="border border-[#E5DDD0] bg-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#6E655B]">
                    {unlockedResult.rewardLabel || 'Votre code secret'}
                  </p>
                  <p className="font-postal-mono text-xl sm:text-2xl font-bold text-[#1E1B18] tracking-wider">
                    {unlockedResult.rewardCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyRewardCode(unlockedResult.rewardCode!)}
                  className="px-4 py-2.5 bg-[#1E1B18] hover:bg-[#37322D] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  {copiedReward ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedReward ? 'Copié' : 'Copier le code'}</span>
                </button>
              </div>
            )}

            {/* Optional External CTA + Replay/Back Footer */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEAE1]">
              <div className="flex flex-wrap items-center gap-3">
                {unlockedResult.ctaUrl && (
                  <a
                    href={unlockedResult.ctaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C83E4D] hover:bg-[#A9313F] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                  >
                    <span>{unlockedResult.ctaLabel || 'Ouvrir le lien'}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleReplay}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#37322D] border border-[#E5DDD0] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isPreview ? 'Tester à nouveau' : 'Revenir à l’interaction'}</span>
                </button>

                {onEditInteraction && (
                  <button
                    type="button"
                    onClick={onEditInteraction}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-[#FAF7F2] text-[#1E1B18] border border-[#D6CEC2] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#C83E4D]" />
                    <span>Modifier cette page de résultat</span>
                  </button>
                )}
              </div>

              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E655B] hover:text-[#1E1B18] transition-colors cursor-pointer py-2"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{backLabel}</span>
                </button>
              )}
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

        <div className="p-5 sm:p-8 space-y-6">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-4 border-b border-[#EFEAE1] pb-5">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E655B] font-medium">
                <span>Bureau de Poste Virtuel</span>
                <span aria-hidden="true">·</span>
                <span>{interaction.monthLabel || 'Mail Club'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-postal-mono">{interaction.shortCode}</span>
              </div>
              <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E1B18] leading-tight text-balance">
                {interaction.title}
              </h1>
              {interaction.description && (
                <p className="text-sm text-[#5C534A] leading-relaxed max-w-2xl">
                  {interaction.description}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSoundOn(!soundOn)}
                className="p-2.5 rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#5C534A] transition-colors cursor-pointer"
                title={soundOn ? 'Couper les sons' : 'Activer les sons'}
                aria-label={soundOn ? 'Couper les sons' : 'Activer les sons'}
              >
                {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="px-3.5 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#37322D] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{backLabel}</span>
                </button>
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

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-stretch">
                {/* Left visual column: Vault illustration + status */}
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

                {/* Right interaction column: Illuminated tumblers + tactile keypad */}
                <div className="md:col-span-7 flex flex-col justify-center space-y-5">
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
                      'Brisez le sceau de cire pour ouvrir cette enveloppe et découvrir votre résultat.'}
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
                      placeholder="Saisissez le code du pli..."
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
                      {interaction.config?.envelopePrompt || 'Écrivez le mot ou code secret découvert dans votre lettre.'}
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
                  placeholder="Entrez le mot secret..."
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
                    {interaction.config?.envelopePrompt || 'Apposez le tampon postal pour enregistrer votre passage et révéler votre carte.'}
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
