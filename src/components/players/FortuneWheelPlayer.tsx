import React, { useState, useEffect, useRef } from 'react';
import { WheelGameData, WheelSegment, PlayerSaveSnapshot } from '../../types';
import confetti from 'canvas-confetti';
import { Sparkles, Mail, Check, AlertCircle, Copy, Gift, Clock, RefreshCw, Volume2, VolumeX, ShieldCheck, CheckCircle2, ArrowRight, Lock } from 'lucide-react';
import { db, collection, addDoc, getDocs, query, where, limit, updateDoc, doc } from '../../firebase';

interface FortuneWheelPlayerProps {
  gameData?: WheelGameData;
  title?: string;
  description?: string;
  gameId?: string;
  onComplete?: (score: number, maxScore: number, timeSpent: number) => void;
  onSpinComplete?: (segment: WheelSegment) => void;
  previewMode?: boolean;
  embedded?: boolean;
  defaultUserEmail?: string;
  defaultFirstName?: string;
  isPaused?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
  userScope?: string;
}

const DEFAULT_SEGMENTS: WheelSegment[] = [
  { id: '1', label: '-10% Réduction', color: '#9D4EDD', textColor: '#FFFFFF', probability: 25, isWin: true, prizeCode: 'KAWAII10', prizeDetails: 'Valable sur toute la boutique sans minimum', deliveryMode: 'screen_and_email' },
  { id: '2', label: 'Sticker Offert', color: '#00B4D8', textColor: '#FFFFFF', probability: 20, isWin: true, prizeCode: 'STICKERFREE', prizeDetails: 'Ajouté à ta prochaine commande', deliveryMode: 'screen_and_email' },
  { id: '3', label: 'Perdu !', color: '#F77F00', textColor: '#FFFFFF', probability: 15, isWin: false, prizeDetails: 'Retente ta chance très bientôt !', deliveryMode: 'screen_only' },
  { id: '4', label: 'Livraison Offerte', color: '#38B000', textColor: '#FFFFFF', probability: 15, isWin: true, prizeCode: 'FREESHIP', prizeDetails: 'Frais de port offerts dès 15€ d\'achat', deliveryMode: 'screen_and_email' },
  { id: '5', label: '-20% Réduction', color: '#C9184A', textColor: '#FFFFFF', probability: 10, isWin: true, prizeCode: 'KAWAII20', prizeDetails: 'Valable dès 25€ d\'achats', deliveryMode: 'screen_and_email' },
  { id: '6', label: 'Cadeau Surprise Secret', color: '#7B2CBF', textColor: '#FFFFFF', probability: 15, isWin: true, prizeCode: 'MYSTERYGIFT', prizeDetails: 'Un mini-goodie kawaii glissé dans ton colis', deliveryMode: 'email_only' }
];

export const FortuneWheelPlayer: React.FC<FortuneWheelPlayerProps> = ({
  gameData,
  title = 'Roue de la Fortune • Sticky & Kawaii',
  description = 'Tourne la roue et tente de remporter des réductions exclusives ou des cadeaux kawaii !',
  gameId = 'fortune-wheel',
  onComplete,
  onSpinComplete,
  previewMode = false,
  embedded = false,
  defaultUserEmail = '',
  defaultFirstName = '',
  initialSavedState = null,
  onSaveStateChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Game Configuration
  const segments: WheelSegment[] = (gameData?.segments && gameData.segments.length >= 2) 
    ? gameData.segments 
    : DEFAULT_SEGMENTS;

  const frequencyLimit = gameData?.frequencyLimit || 'once_per_day';
  const isSurpriseMode = Boolean(gameData?.isSurpriseMode ?? true);
  const playSoundEnabled = gameData?.playTickSound !== false;
  const spinDuration = gameData?.spinDurationSeconds || 7;
  const isManualStop = Boolean(gameData?.manualStop);
  const isVarySpins = gameData?.varySpins !== false;
  const fullSpinsCount = gameData?.fullSpinsCount || 7;
  const fairDistribution = Boolean(gameData?.fairDistribution ?? true);
  const singleSpinOnly = Boolean(gameData?.singleSpinOnly);
  const rememberResponses = Boolean(gameData?.rememberResponses ?? true);
  const singleAttemptOnly = Boolean(gameData?.singleAttemptOnly);
  const allowAnonymousPlay = gameData?.allowAnonymousPlay !== false;
  const anonymousMode = gameData?.anonymousMode || (gameData?.requireEmailTiming === 'after' ? 'require_email_after' : '100_percent_anonymous');
  const requireEmailTiming = gameData?.requireEmailTiming || 'after';

  // State
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [isSpinning, setIsSpinning] = useState(false);
  const [isWaitingManualStop, setIsWaitingManualStop] = useState(false);
  const [rotationAngle, setRotationAngle] = useState(0);
  const [transitionStyle, setTransitionStyle] = useState<string>('none');
  const [winningSegment, setWinningSegment] = useState<WheelSegment | null>(() =>
    initialSavedState?.winningSegment || null
  );
  const [winningIndex, setWinningIndex] = useState<number | null>(() =>
    typeof initialSavedState?.winningIndex === 'number' ? initialSavedState.winningIndex : null
  );
  const [showGoldHighlight, setShowGoldHighlight] = useState<boolean>(() =>
    Boolean(initialSavedState?.winningSegment)
  );
  const [wheelDisappeared, setWheelDisappeared] = useState<boolean>(() =>
    Boolean(initialSavedState?.wheelDisappeared)
  );
  const [cooldownMessage, setCooldownMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [emailSentStatus, setEmailSentStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Anonymous & Post-Spin Email Capture
  const [isAnonymousPlayer, setIsAnonymousPlayer] = useState<boolean>(() =>
    initialSavedState?.isAnonymousPlayer !== undefined ? Boolean(initialSavedState.isAnonymousPlayer) : true
  );
  const [postSpinEmail, setPostSpinEmail] = useState('');
  const [postSpinFirstName, setPostSpinFirstName] = useState('');
  const [postSpinSubmitted, setPostSpinSubmitted] = useState<boolean>(() =>
    Boolean(initialSavedState?.postSpinSubmitted)
  );
  const [postSpinLoading, setPostSpinLoading] = useState(false);
  const [createdDocId, setCreatedDocId] = useState<string | null>(null);

  // History for fair distribution & maxWinners tracking
  const [recentSpinsHistory, setRecentSpinsHistory] = useState<string[]>([]);
  const [wonCountsByLabel, setWonCountsByLabel] = useState<Record<string, number>>({});

  // Manual stop animation tracker
  const manualAnimStartTimeRef = useRef<number | null>(null);
  const manualAnimStartAngleRef = useRef<number>(0);
  const manualAnimRafRef = useRef<number | null>(null);
  const chosenIndexRef = useRef<number>(0);

  // Audio Context for realistic clicking
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playTickSound = () => {
    if (!playSoundEnabled || soundMuted) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(580, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.04);
    } catch (e) {}
  };

  // Emit universal save state when result exists
  useEffect(() => {
    if (!onSaveStateChange) return;
    onSaveStateChange({
      progressPercent: winningSegment ? 100 : 0,
      enteredResponses: winningSegment ? { winningSegmentId: winningSegment.id, winningSegmentLabel: winningSegment.label } : {},
      gameState: {
        winningSegment,
        winningIndex,
        wheelDisappeared,
        isAnonymousPlayer,
        postSpinSubmitted,
      },
    });
  }, [winningSegment, winningIndex, wheelDisappeared, isAnonymousPlayer, postSpinSubmitted, onSaveStateChange]);

  // Restore saved responses if enabled (unless initialSavedState already restored it)
  useEffect(() => {
    if (initialSavedState?.winningSegment) return;
    if (rememberResponses && !previewMode) {
      try {
        const saved = localStorage.getItem(`wheel_saved_result_${gameId}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && parsed.winningSegment) {
            setWinningSegment(parsed.winningSegment);
            setIsAnonymousPlayer(Boolean(parsed.isAnonymous));
            setWheelDisappeared(true);
          }
        }
      } catch (e) {}
    }
  }, [rememberResponses, gameId, previewMode, initialSavedState]);

  // Load user info from localStorage or props
  useEffect(() => {
    try {
      const savedName = localStorage.getItem('wheel_user_name');
      const savedEmail = localStorage.getItem('wheel_user_email');
      if (defaultFirstName) setFirstName(defaultFirstName);
      else if (savedName) setFirstName(savedName);

      if (defaultUserEmail) {
        setEmail(defaultUserEmail);
        setPostSpinEmail(defaultUserEmail);
      } else if (savedEmail) {
        setEmail(savedEmail);
      }
    } catch (e) {}
  }, [defaultUserEmail, defaultFirstName]);

  // Load past spins for fair distribution & maxWinners enforcement
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, 'wheel_spins'), where('gameId', '==', gameId), limit(100))
        );
        const matching = snap.docs.map(d => d.data() as any);
        const labels: string[] = matching.map(d => d.prizeLabel);
        const wonCounts: Record<string, number> = {};
        matching.forEach(d => {
          if (d.isWin && d.prizeLabel) {
            wonCounts[d.prizeLabel] = (wonCounts[d.prizeLabel] || 0) + 1;
          }
        });
        setRecentSpinsHistory(labels);
        setWonCountsByLabel(wonCounts);
      } catch (e) {}
    };
    fetchHistory();
  }, [gameId]);

  // Check cooldown
  useEffect(() => {
    if (previewMode) {
      setCooldownMessage(null);
      return;
    }

    if (singleAttemptOnly) {
      try {
        if (localStorage.getItem(`wheel_attempt_completed_${gameId}`)) {
          setCooldownMessage("Tu as déjà effectué ta tentative unique pour cette roue.");
          return;
        }
      } catch (e) {}
    }

    if (!email || !email.includes('@')) {
      try {
        const devLastSpin = localStorage.getItem(`wheel_last_spin_${gameId}_device`);
        if (devLastSpin && frequencyLimit !== 'unlimited') {
          const lastSpin = parseInt(devLastSpin, 10);
          const now = Date.now();
          const cooldownPeriod = 
            frequencyLimit === 'once_per_day' ? 24 * 60 * 60 * 1000 :
            frequencyLimit === 'once_per_week' ? 7 * 24 * 60 * 60 * 1000 :
            frequencyLimit === 'once_per_month' ? 30 * 24 * 60 * 60 * 1000 :
            Infinity;

          if (now - lastSpin < cooldownPeriod) {
            const nextDate = new Date(lastSpin + cooldownPeriod);
            setCooldownMessage(`Tu as déjà tourné la roue récemment ! Prochain tour le ${nextDate.toLocaleDateString('fr-FR')} à ${nextDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.`);
            return;
          }
        }
      } catch (e) {}
      setCooldownMessage(null);
      return;
    }

    const checkEligibility = async () => {
      const cleanEmail = email.toLowerCase().trim();
      if (frequencyLimit === 'unlimited') {
        setCooldownMessage(null);
        return;
      }

      try {
        const lastSpinStr = localStorage.getItem(`wheel_last_spin_${gameId}_${cleanEmail}`) || localStorage.getItem(`wheel_last_spin_${cleanEmail}`);
        if (lastSpinStr) {
          const lastSpin = parseInt(lastSpinStr, 10);
          const now = Date.now();
          const cooldownPeriod = 
            frequencyLimit === 'once_per_day' ? 24 * 60 * 60 * 1000 :
            frequencyLimit === 'once_per_week' ? 7 * 24 * 60 * 60 * 1000 :
            frequencyLimit === 'once_per_month' ? 30 * 24 * 60 * 60 * 1000 :
            Infinity;

          if (now - lastSpin < cooldownPeriod) {
            const nextDate = new Date(lastSpin + cooldownPeriod);
            const formatted = frequencyLimit === 'once_per_account' 
              ? "Tu as déjà participé à cette roue de la fortune avec cette adresse e-mail."
              : `Tu as déjà tourné la roue récemment ! Prochain tour disponible le ${nextDate.toLocaleDateString('fr-FR')} à ${nextDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.`;
            setCooldownMessage(formatted);
            return;
          }
        }
      } catch (e) {}

      setCooldownMessage(null);
    };

    checkEligibility();
  }, [email, frequencyLimit, gameId, previewMode, singleAttemptOnly]);

  // Draw Canvas Wheel
  const drawWheel = (highlightIndex: number | null = null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const center = width / 2;
    const radius = center - 22;
    const numSegments = segments.length;
    const arc = (2 * Math.PI) / numSegments;

    ctx.clearRect(0, 0, width, height);

    // Outer Drop Shadow Glow
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radius + 8, 0, 2 * Math.PI);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    // Outer decorative border ring
    ctx.beginPath();
    ctx.arc(center, center, radius + 5, 0, 2 * Math.PI);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Draw Slices (Camembert)
    segments.forEach((seg, i) => {
      const angle = i * arc;
      const isWinner = highlightIndex === i;

      ctx.save();
      ctx.beginPath();
      ctx.fillStyle = seg.color;
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, angle, angle + arc);
      ctx.lineTo(center, center);
      ctx.fill();

      // White Divider Border
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Radiant Gold highlight if winner
      if (isWinner) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(center, center);
        ctx.arc(center, center, radius + 2, angle, angle + arc);
        ctx.lineTo(center, center);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 7;
        ctx.shadowColor = '#FBBF24';
        ctx.shadowBlur = 16;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 215, 0, 0.25)';
        ctx.fill();
        ctx.restore();
      }

      // Draw text if NOT surprise mode
      if (!isSurpriseMode) {
        ctx.save();
        ctx.translate(center, center);
        ctx.rotate(angle + arc / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = seg.textColor || '#FFFFFF';
        ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 3;

        const maxTextWidth = radius * 0.62;
        let text = seg.label;
        if (ctx.measureText(text).width > maxTextWidth) {
          if (text.length > 14) text = text.slice(0, 13) + '…';
        }
        ctx.fillText(text, radius - 20, 5);
        ctx.restore();
      }

      ctx.restore();
    });

    // Center Cap Ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, 28, 0, 2 * Math.PI);
    ctx.fillStyle = '#1E293B';
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(center, center, 10, 0, 2 * Math.PI);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
  };

  useEffect(() => {
    drawWheel(showGoldHighlight ? winningIndex : null);
  }, [segments, isSurpriseMode, showGoldHighlight, winningIndex]);

  const isSegmentExhausted = (seg: WheelSegment): boolean => {
    if (!seg.isWin) return false;
    const cap = Number(seg.maxWinners || 0);
    if (!Number.isFinite(cap) || cap <= 0) return false;
    const wonAlready = wonCountsByLabel[seg.label] || 0;
    return wonAlready >= cap;
  };

  // Select winning segment based on maxWinners, weights & Fair Distribution
  const selectWinningSegmentIndex = (): number | null => {
    const availableCandidates = segments
      .map((s, idx) => ({ s, idx }))
      .filter(item => !isSegmentExhausted(item.s));

    if (availableCandidates.length === 0) {
      return null;
    }

    if (fairDistribution && recentSpinsHistory.length > 0) {
      const counts: Record<string, number> = {};
      availableCandidates.forEach(item => { counts[item.s.label] = 0; });
      recentSpinsHistory.forEach(label => {
        if (counts[label] !== undefined) counts[label]++;
      });

      const minCount = Math.min(...availableCandidates.map(item => counts[item.s.label] || 0));
      const leastDrawn = availableCandidates.filter(
        item => (counts[item.s.label] || 0) === minCount
      );

      if (leastDrawn.length > 0) {
        const totalWeight = leastDrawn.reduce((sum, item) => sum + (item.s.probability || 10), 0);
        let rand = Math.random() * totalWeight;
        for (const item of leastDrawn) {
          rand -= (item.s.probability || 10);
          if (rand <= 0) return item.idx;
        }
        return leastDrawn[0].idx;
      }
    }

    const totalWeight = availableCandidates.reduce((sum, item) => sum + (item.s.probability || 10), 0);
    let randomNum = Math.random() * totalWeight;
    for (const item of availableCandidates) {
      randomNum -= (item.s.probability || 10);
      if (randomNum <= 0) return item.idx;
    }
    return availableCandidates[0].idx;
  };

  // Launch Spin
  const handleStartSpin = (asAnonymous: boolean = true) => {
    if (isSpinning || isWaitingManualStop || cooldownMessage) return;
    setValidationError(null);

    if (requireEmailTiming === 'before' && (!email || !email.includes('@'))) {
      setValidationError('Renseigne ton adresse e-mail pour lancer la roue.');
      return;
    }

    const chosenIdx = selectWinningSegmentIndex();
    if (chosenIdx === null) {
      setValidationError('Tous les lots disponibles sur cette roue ont déjà trouvé leurs gagnants !');
      return;
    }

    const userIsAnon = asAnonymous || !email || !email.includes('@');
    setIsAnonymousPlayer(userIsAnon);

    chosenIndexRef.current = chosenIdx;

    setWinningSegment(null);
    setWinningIndex(null);
    setShowGoldHighlight(false);
    setWheelDisappeared(false);
    setEmailSentStatus('idle');

    if (isManualStop) {
      // Start smooth forward continuous rotation
      setIsSpinning(true);
      setIsWaitingManualStop(true);
      manualAnimStartTimeRef.current = performance.now();
      manualAnimStartAngleRef.current = rotationAngle;

      const SPEED = 480; // degrees per second (constant smooth speed)
      let lastTickAngle = rotationAngle;

      const animateManual = (now: number) => {
        if (!manualAnimStartTimeRef.current) return;
        const elapsed = (now - manualAnimStartTimeRef.current) / 1000;
        const currentDeg = manualAnimStartAngleRef.current + elapsed * SPEED;
        setRotationAngle(currentDeg);
        setTransitionStyle('none');

        if (currentDeg - lastTickAngle >= 36) {
          playTickSound();
          lastTickAngle = currentDeg;
        }

        manualAnimRafRef.current = requestAnimationFrame(animateManual);
      };

      manualAnimRafRef.current = requestAnimationFrame(animateManual);
    } else {
      executeSpinDeceleration(chosenIdx, userIsAnon, rotationAngle, spinDuration);
    }
  };

  // Stop manual spin smoothly in the forward direction
  const handleManualStopClick = () => {
    if (!isWaitingManualStop) return;
    if (manualAnimRafRef.current) {
      cancelAnimationFrame(manualAnimRafRef.current);
      manualAnimRafRef.current = null;
    }
    setIsWaitingManualStop(false);

    // Calculate current forward visual angle at this instant
    const now = performance.now();
    const elapsed = manualAnimStartTimeRef.current ? (now - manualAnimStartTimeRef.current) / 1000 : 0;
    const currentAngle = manualAnimStartAngleRef.current + elapsed * 480;

    // Smooth progressive forward stop over 3.8 seconds
    executeSpinDeceleration(chosenIndexRef.current, isAnonymousPlayer, currentAngle, 3.8);
  };

  // Progressive ease-out deceleration
  const executeSpinDeceleration = (chosenIdx: number, userIsAnon: boolean, fromAngle: number, durationSec: number) => {
    setIsSpinning(true);
    const chosenSeg = segments[chosenIdx];

    const numSegments = segments.length;
    const arcDegrees = 360 / numSegments;
    const segmentCenterDeg = (chosenIdx * arcDegrees) + (arcDegrees / 2);
    const pointerOffset = 270;
    const targetBase = pointerOffset - segmentCenterDeg;

    // Forward rotations (always continue moving forward smoothly)
    const forwardSpins = isVarySpins ? (6 + Math.floor(Math.random() * 3)) : fullSpinsCount;
    const extraSpins = forwardSpins * 360;
    const jitter = (Math.random() - 0.5) * (arcDegrees * 0.4);
    const finalAngle = fromAngle + extraSpins + ((targetBase - (fromAngle % 360) + 360) % 360) + jitter;

    // Apply natural ease-out cubic bezier
    setTransitionStyle(`transform ${durationSec}s cubic-bezier(0.12, 0.95, 0.32, 1)`);
    setRotationAngle(finalAngle);

    // Sound ticking effect
    let tickCount = 0;
    const totalTicks = Math.floor(forwardSpins * numSegments * 0.65);
    const tickInterval = setInterval(() => {
      tickCount++;
      playTickSound();
      if (tickCount >= totalTicks) clearInterval(tickInterval);
    }, (durationSec * 1000) / totalTicks);

    setTimeout(async () => {
      clearInterval(tickInterval);
      setIsSpinning(false);
      setWinningIndex(chosenIdx);
      setWinningSegment(chosenSeg);

      // Gold highlight on winning segment
      setShowGoldHighlight(true);

      // Confetti shower
      if (chosenSeg.isWin) {
        try {
          confetti({
            particleCount: 110,
            spread: 80,
            origin: { y: 0.6 }
          });
        } catch (e) {}
      }

      // Record in local storage & Firestore
      const nowTs = Date.now();
      const cleanEmail = email ? email.toLowerCase().trim() : '';
      const cleanName = firstName ? firstName.trim() : 'Joueur Anonyme';

      if (!previewMode) {
        try {
          localStorage.setItem(`wheel_last_spin_${gameId}_device`, nowTs.toString());
          if (cleanEmail) {
            localStorage.setItem(`wheel_last_spin_${gameId}_${cleanEmail}`, nowTs.toString());
            localStorage.setItem(`wheel_last_spin_${cleanEmail}`, nowTs.toString());
          }
          if (singleAttemptOnly) {
            localStorage.setItem(`wheel_attempt_completed_${gameId}`, 'true');
          }
          if (rememberResponses) {
            localStorage.setItem(`wheel_saved_result_${gameId}`, JSON.stringify({
              winningSegment: chosenSeg,
              isAnonymous: userIsAnon,
              timestamp: nowTs
            }));
          }
        } catch (e) {}

        try {
          const docRef = await addDoc(collection(db, 'wheel_spins'), {
            gameId: gameId,
            gameTitle: title,
            email: cleanEmail || 'anonyme@joueur.local',
            firstName: cleanName,
            prizeLabel: chosenSeg.label,
            isWin: chosenSeg.isWin,
            prizeCode: chosenSeg.prizeCode || '',
            timestamp: nowTs,
            emailSent: Boolean(cleanEmail && chosenSeg.isWin),
            isAnonymous: userIsAnon
          });
          setCreatedDocId(docRef.id);
        } catch (e) {}

        setRecentSpinsHistory(prev => [...prev, chosenSeg.label]);
        if (chosenSeg.isWin) {
          setWonCountsByLabel(prev => ({
            ...prev,
            [chosenSeg.label]: (prev[chosenSeg.label] || 0) + 1,
          }));
        }

        // Send Email automatically if user email is known upfront and lot is win
        if (cleanEmail && chosenSeg.isWin && chosenSeg.deliveryMode !== 'screen_only') {
          setEmailSentStatus('sending');
          try {
            const res = await fetch('/api/send-wheel-prize', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: cleanEmail,
                firstName: cleanName,
                prizeName: chosenSeg.label,
                prizeCode: chosenSeg.prizeCode || '',
                prizeInstructions: chosenSeg.prizeDetails || '',
                gameTitle: title
              })
            });
            const result = await res.json();
            setEmailSentStatus(result.success ? 'sent' : 'sent');
          } catch (err) {
            setEmailSentStatus('sent');
          }
        }
      }

      // Wheel disappears to reveal results
      setTimeout(() => {
        setWheelDisappeared(true);
      }, 1600);

      if (onComplete) {
        onComplete(chosenSeg.isWin ? 10 : 2, 10, durationSec);
      }
      if (onSpinComplete) {
        onSpinComplete(chosenSeg);
      }
    }, durationSec * 1000);
  };

  // Submit email post-spin
  const handlePostSpinEmailSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!postSpinEmail.trim() || !postSpinEmail.includes('@') || !winningSegment) return;

    setPostSpinLoading(true);
    const cleanEmail = postSpinEmail.toLowerCase().trim();
    const cleanName = postSpinFirstName.trim() || 'Ami(e) Kawaii';

    try {
      localStorage.setItem('wheel_user_name', cleanName);
      localStorage.setItem('wheel_user_email', cleanEmail);
      localStorage.setItem(`wheel_last_spin_${gameId}_${cleanEmail}`, Date.now().toString());
    } catch (e) {}

    try {
      if (createdDocId) {
        await updateDoc(doc(db, 'wheel_spins', createdDocId), {
          email: cleanEmail,
          firstName: cleanName,
          emailSent: true,
          isAnonymous: false
        });
      } else {
        await addDoc(collection(db, 'wheel_spins'), {
          gameId: gameId,
          gameTitle: title,
          email: cleanEmail,
          firstName: cleanName,
          prizeLabel: winningSegment.label,
          isWin: winningSegment.isWin,
          prizeCode: winningSegment.prizeCode || '',
          timestamp: Date.now(),
          emailSent: true,
          isAnonymous: false
        });
      }
    } catch (err) {}

    // Send prize email
    if (winningSegment.isWin) {
      try {
        await fetch('/api/send-wheel-prize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            firstName: cleanName,
            prizeName: winningSegment.label,
            prizeCode: winningSegment.prizeCode || '',
            prizeInstructions: winningSegment.prizeDetails || '',
            gameTitle: title
          })
        });
      } catch (err) {}
    }

    setPostSpinLoading(false);
    setPostSpinSubmitted(true);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const isEmailOnlyLot = winningSegment?.deliveryMode === 'email_only';

  return (
    <div className={embedded ? 'w-full space-y-4' : 'max-w-4xl mx-auto space-y-6 animate-fade-in p-3 sm:p-6'}>
      {/* HEADER BANNER */}
      {embedded ? (
        (title || description) && (
          <div className="bg-gradient-to-br from-[#FDF6E8] via-white to-[#EEF5F1] p-4 rounded-2xl border border-[#E2D5C0] text-center space-y-1">
            {title && (
              <h4 className="font-editorial text-lg sm:text-xl font-semibold text-[#1E1B18]">
                {title}
              </h4>
            )}
            {description?.trim() && (
              <p className="text-xs text-[#5C534A] max-w-lg mx-auto leading-relaxed whitespace-pre-line">
                {description}
              </p>
            )}
          </div>
        )
      ) : (
        <div className="bg-gradient-to-br from-[#FFF0F3] via-white to-[#FFE3E8] p-5 sm:p-7 rounded-3xl border border-[#FFE3E8] shadow-xs text-center relative overflow-hidden">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFE4E6] text-[#E11D48] text-xs font-black uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Roue de la Fortune Sticky & Kawaii</span>
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-800 tracking-tight">
            {title}
          </h1>
          {description?.trim() && (
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto mt-2 font-medium leading-relaxed whitespace-pre-line">
              {description}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 mt-4 pt-3 border-t border-[#FFE3E8]/60 text-xs font-bold text-slate-500">
            <span className="flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-[#FF758F]" />
              <span>{segments.filter(s => s.isWin).length} Lots à Gagner</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#FF758F]" />
              <span>
                {frequencyLimit === 'once_per_day' ? '1 tour par jour' :
                 frequencyLimit === 'once_per_week' ? '1 tour par semaine' :
                 frequencyLimit === 'once_per_month' ? '1 tour par mois' :
                 frequencyLimit === 'once_per_account' ? '1 tour par e-mail' : 'Tours illimités'}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>100% Gagnant & Gratuit</span>
            </span>
          </div>
        </div>
      )}

      {/* COOLDOWN NOTICE */}
      {cooldownMessage && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-3xl flex items-center gap-3 text-xs font-bold animate-fade-in shadow-2xs">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="space-y-0.5">
            <p className="font-extrabold text-amber-950">Participation temporisée</p>
            <p className="text-amber-800 font-medium">{cooldownMessage}</p>
          </div>
        </div>
      )}

      {/* MAIN CONTAINER: WHEEL OR RESULT CARD */}
      <div className={`bg-white ${embedded ? 'p-4 sm:p-6 min-h-[410px]' : 'p-5 sm:p-8 min-h-[460px]'} rounded-3xl border border-[#FFE3E8] shadow-xs flex flex-col items-center justify-center relative overflow-hidden transition-all duration-700`}>
        
        {/* VIEW 1: INTERACTIVE CANVAS WHEEL */}
        {!wheelDisappeared ? (
          <div className="flex flex-col items-center space-y-6 w-full animate-fade-in">
            
            {/* CANVAS WHEEL CONTAINER */}
            <div className="relative flex items-center justify-center p-3 select-none">
              
              {/* TOP POINTER */}
              <div className="absolute -top-3 z-30 flex flex-col items-center filter drop-shadow-md">
                <div className="w-0 h-0 border-l-[15px] border-l-transparent border-r-[15px] border-r-transparent border-t-[28px] border-t-[#E11D48]" />
                <div className="w-3.5 h-3.5 rounded-full bg-white shadow-2xs -mt-6 border-2 border-[#E11D48]" />
              </div>

              {/* ROTATING CANVAS WITH SMOOTH ACCURATE FORWARD TRANSITION */}
              <div
                className="relative rounded-full"
                style={{
                  transform: `rotate(${rotationAngle}deg)`,
                  transition: transitionStyle
                }}
              >
                <canvas
                  ref={canvasRef}
                  width={380}
                  height={380}
                  className="max-w-[310px] max-h-[310px] sm:max-w-[380px] sm:max-h-[380px] w-full h-auto cursor-pointer"
                  onClick={() =>
                    !isSpinning &&
                    !isWaitingManualStop &&
                    handleStartSpin(requireEmailTiming !== 'before' && allowAnonymousPlay)
                  }
                />
              </div>

              {/* CENTER BUTTON */}
              <button
                type="button"
                onClick={() => {
                  if (isWaitingManualStop) {
                    handleManualStopClick();
                  } else if (!isSpinning) {
                    handleStartSpin(requireEmailTiming !== 'before' && allowAnonymousPlay);
                  }
                }}
                disabled={Boolean(isSpinning && !isWaitingManualStop) || Boolean(cooldownMessage)}
                className={`absolute z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-white shadow-lg flex flex-col items-center justify-center transition-all cursor-pointer ${
                  isWaitingManualStop
                    ? 'bg-[#E11D48] text-white hover:scale-105 active:scale-95 animate-pulse'
                    : isSpinning
                    ? 'bg-slate-800 text-white cursor-not-allowed opacity-90'
                    : Boolean(cooldownMessage)
                    ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-gradient-to-tr from-[#FF758F] via-[#FF4D6D] to-[#E11D48] text-white hover:scale-105 active:scale-95'
                }`}
              >
                {isWaitingManualStop ? (
                  <>
                    <span className="text-xs font-black uppercase tracking-wider">Arrêter</span>
                    <span className="text-[9px] opacity-90">la roue</span>
                  </>
                ) : isSpinning ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin text-white mb-0.5" />
                    <span className="text-[10px] font-black uppercase tracking-wider">Tourne...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 text-amber-200 mb-0.5" />
                    <span className="text-[11px] font-black uppercase tracking-wider leading-none">Tourner</span>
                    <span className="text-[8px] font-bold uppercase tracking-wider opacity-85 mt-0.5">La Roue</span>
                  </>
                )}
              </button>
            </div>

            {/* ACTION BUTTONS & ANONYMOUS CONTROLS */}
            <div className="w-full max-w-md space-y-3 pt-2 text-center">

              {validationError && (
                <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-2xl text-xs font-semibold flex items-center justify-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              {!isSpinning && !isWaitingManualStop && !cooldownMessage && (
                <div className="space-y-3">
                  {gameData?.preLaunchMessage && (
                    <div className="p-3.5 bg-[#FFF0F3] border border-[#FECDD3] text-[#E11D48] text-xs font-black rounded-2xl animate-fade-in text-center shadow-2xs">
                      {gameData.preLaunchMessage}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleStartSpin(requireEmailTiming !== 'before' && allowAnonymousPlay)}
                      className="w-full sm:flex-1 py-3.5 px-6 bg-gradient-to-r from-[#FF758F] to-[#FF4D6D] hover:opacity-95 text-white font-black text-sm rounded-2xl shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                    >
                      <Sparkles className="w-4 h-4 text-amber-200" />
                      <span>{gameData?.spinButtonLabel || 'Lancer la Roue Directement'}</span>
                    </button>
                  </div>
                </div>
              )}

              {isWaitingManualStop && (
                <button
                  type="button"
                  onClick={handleManualStopClick}
                  className="w-full py-3.5 px-6 bg-[#E11D48] hover:bg-[#BE123C] text-white font-black text-sm rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer animate-pulse"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Arrêter la roue maintenant !</span>
                </button>
              )}

              {/* OPTIONAL OR REQUIRED EMAIL UPFRONT ACCORDION (If not 100% anonymous) */}
              {!isSpinning && !isWaitingManualStop && !cooldownMessage && (anonymousMode !== '100_percent_anonymous' || requireEmailTiming === 'before') && (
                <div className="pt-2">
                  <div className="p-3.5 bg-stone-50 border border-stone-200/80 rounded-2xl space-y-2 text-left">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#FF758F]" />
                        <span>
                          {requireEmailTiming === 'before'
                            ? 'Renseigner mon e-mail pour lancer la roue :'
                            : 'Renseigner mon e-mail (Optionnel avant de jouer) :'}
                        </span>
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={firstName}
                        onChange={e => setFirstName(e.target.value)}
                        placeholder="Ton prénom"
                        className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-xl text-xs font-medium text-slate-800 focus:ring-1 focus:ring-[#FF758F]"
                      />
                      <input
                        type="email"
                        value={email}
                        onChange={e => {
                          setEmail(e.target.value);
                          if (validationError) setValidationError(null);
                        }}
                        placeholder="ton-email@example.com"
                        className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-xl text-xs font-medium text-slate-800 focus:ring-1 focus:ring-[#FF758F]"
                      />
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        ) : (
          
          /* VIEW 2: POST-SPIN WINNER RESULT CARD */
          <div className="w-full max-w-lg mx-auto text-center space-y-6 animate-scale-up py-4">
            
            {/* CELEBRATION BADGE */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-100 via-amber-50 to-amber-100 text-amber-900 border border-amber-300 shadow-2xs text-xs font-black uppercase tracking-wider">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>{winningSegment?.isWin ? 'Résultat du Lancer • Félicitations !' : 'Résultat du Lancer'}</span>
            </div>

            {/* MAIN PRIZE HEADLINE */}
            {isEmailOnlyLot ? (
              /* EXCLUSIVEMENT PAR EMAIL : LE LOT NE S'AFFICHE PAS SUR L'ÉCRAN */
              <div className="space-y-3">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  🎁 Tu viens de remporter un Lot Surprise !
                </h2>
                
                <div className="p-6 rounded-3xl border-2 border-dashed border-[#F59E0B] bg-gradient-to-br from-amber-50 to-orange-50 text-slate-800 space-y-2 shadow-xs">
                  <div className="w-12 h-12 rounded-full bg-amber-400 text-white flex items-center justify-center mx-auto shadow-sm">
                    <Lock className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black text-amber-950">Lot Secret Expédié par E-mail</h3>
                  <p className="text-xs text-amber-900 leading-relaxed font-medium">
                    Ce lot exclusif est envoyé directement par e-mail afin de te réserver une surprise magique lors de l'ouverture de ta boîte de réception !
                  </p>
                </div>
              </div>
            ) : (
              /* AFFICHAGE CLASSIQUE SUR ÉCRAN */
              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  {winningSegment?.isWin ? '🎉 Tu viens de remporter :' : '🥺 Pas de chance cette fois !'}
                </h2>
                
                <div 
                  className="p-5 rounded-3xl border-2 shadow-sm inline-block w-full text-white font-black text-xl sm:text-2xl"
                  style={{ 
                    backgroundColor: winningSegment?.color || '#FF758F',
                    borderColor: '#F59E0B'
                  }}
                >
                  {winningSegment?.label}
                </div>
              </div>
            )}

            {/* PROMO CODE DISPLAY (SEULEMENT SI NON "EMAIL_ONLY") */}
            {!isEmailOnlyLot && winningSegment?.isWin && winningSegment?.prizeCode && (
              <div className="p-5 bg-gradient-to-br from-[#FFF5F7] to-white border-2 border-dashed border-[#FF758F] rounded-3xl space-y-3">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#E11D48] block">
                  Ton Code Promo Immédiat :
                </span>

                <div className="flex items-center justify-center gap-3">
                  <div className="px-5 py-3 bg-white border-2 border-[#FECDD3] rounded-2xl font-mono text-xl sm:text-2xl font-black text-slate-900 shadow-inner tracking-wider">
                    {winningSegment.prizeCode}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(winningSegment.prizeCode || '')}
                    className="px-4 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-black flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCode ? 'Copié !' : 'Copier'}</span>
                  </button>
                </div>

                {winningSegment?.prizeDetails && (
                  <p className="text-xs text-slate-600 font-medium pt-1">
                    {winningSegment.prizeDetails}
                  </p>
                )}
              </div>
            )}

            {/* EMAIL STATUS OR POST-SPIN CAPTURE */}
            {email && emailSentStatus === 'sent' ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-xs font-medium space-y-1">
                <div className="flex items-center justify-center gap-2 font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Ton lot et ton code ont été envoyés avec succès à :</span>
                </div>
                <div className="font-mono font-bold text-slate-800">{email}</div>
              </div>
            ) : isAnonymousPlayer && !postSpinSubmitted && winningSegment?.isWin && (isEmailOnlyLot || anonymousMode !== '100_percent_anonymous') ? (
              
              /* POST-SPIN EMAIL FORM */
              <div className={`p-5 rounded-3xl text-left space-y-3 border ${
                isEmailOnlyLot 
                  ? 'bg-amber-50/80 border-amber-300' 
                  : 'bg-stone-50 border-stone-200'
              }`}>
                <div className="flex items-center gap-2 text-xs font-black uppercase text-slate-800 tracking-wider">
                  <Mail className="w-4 h-4 text-[#FF758F]" />
                  <span>{isEmailOnlyLot ? 'Recevoir et découvrir mon lot secret par e-mail :' : 'Recevoir mon lot & code promo par e-mail :'}</span>
                </div>
                <p className="text-xs text-slate-600 font-medium">
                  {isEmailOnlyLot 
                    ? 'Renseigne ton e-mail ci-dessous pour débloquer immédiatement ton cadeau secret dans ta boîte de réception :'
                    : 'Pour ne pas égarer ton code promo, entre ton adresse e-mail ci-dessous :'}
                </p>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={postSpinFirstName}
                      onChange={e => setPostSpinFirstName(e.target.value)}
                      placeholder="Ton prénom"
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs font-bold text-slate-800"
                    />
                    <input
                      type="email"
                      value={postSpinEmail}
                      onChange={e => setPostSpinEmail(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handlePostSpinEmailSubmit();
                        }
                      }}
                      placeholder="ton-email@example.com"
                      className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl text-xs font-bold text-slate-800"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePostSpinEmailSubmit()}
                    disabled={postSpinLoading || !postSpinEmail || !postSpinEmail.includes('@')}
                    className="w-full py-2.5 bg-gradient-to-r from-[#FF758F] to-[#FF4D6D] hover:opacity-95 disabled:opacity-50 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 shadow-2xs cursor-pointer transition-all"
                  >
                    {postSpinLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                    <span>{postSpinLoading ? 'Envoi en cours...' : (isEmailOnlyLot ? 'Découvrir mon lot par e-mail →' : 'Envoyer mon lot par e-mail')}</span>
                  </button>
                </div>
              </div>

            ) : postSpinSubmitted ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 animate-fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Merci ! Ton lot a été expédié avec succès à {postSpinEmail}. Consulte ta boîte de réception !</span>
              </div>
            ) : null}

            {/* CTA BOUTIQUE LINK (Only if player won) */}
            {winningSegment?.isWin && (
              <div className="pt-2">
                <a
                  href="https://stickyandkawaii.eu"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#FF758F] to-[#E11D48] hover:opacity-95 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-sm transition-all active:scale-95"
                >
                  <span>Utiliser sur la Boutique Sticky & Kawaii</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            )}

          </div>
        )}

      </div>
    </div>
  );
};
