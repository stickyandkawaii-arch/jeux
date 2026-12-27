import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  AdventureBranchChoice,
  AdventureItem,
  AdventureProgressEntry,
  GameItem,
  PlayerSaveSnapshot,
  PlayerScore,
  GameCategory,
  SaveStorageStatus,
  UniversalGameSaveRecord,
} from '../types';
import { getGameCategory, getGameTypeLabel, isAdminEmail } from '../utils/categoriesAndUrls';
import {
  checkStandaloneGameAccess,
  getDefaultNextStepForStep,
  getResolvedCollectedItems,
} from '../utils/adventureEngine';
import {
  computeGameSchemaFingerprint,
  deleteUniversalGameSave,
  getGameSaveWithIDBFallback,
  getLocalGameSave,
  normalizeOwnerKey,
  saveUniversalGameProgress,
  subscribeSaveStorageStatus,
  syncCloudSavesForUser,
} from '../utils/universalSaveEngine';
import {
  ResumeGamePromptCard,
  SaveStatusBadgeAndWarning,
} from './SaveStatusAndResumeModals';
import { UniversalVictoryScreen } from './UniversalVictoryScreen';
import { AdventureInventoryModal } from './AdventureInventoryModal';
import {
  AdventureStepReadingCard,
  InvestigationBriefingModal,
  InvestigationInfoPanel,
  resolveAdventureGameTexts,
} from './adventure/AdventureInvestigationBriefing';
import { navigateToPath } from '../utils/appRouter';
import { GameThumbnailVignette } from './GameCard';
import { WordSearchPlayer } from './players/WordSearchPlayer';
import { QuizPlayer } from './players/QuizPlayer';
import { HangmanPlayer } from './players/HangmanPlayer';
import { MemoryPlayer } from './players/MemoryPlayer';
import { ScramblePlayer } from './players/ScramblePlayer';
import { FlashcardPlayer } from './players/FlashcardPlayer';
import { CrosswordPlayer } from './players/CrosswordPlayer';
import { SlidingPuzzlePlayer } from './players/SlidingPuzzlePlayer';
import { FortuneWheelPlayer } from './players/FortuneWheelPlayer';
import { NonogramPlayer } from './players/NonogramPlayer';
import { LogigrammePlayer } from './players/LogigrammePlayer';
import { TakuzuPlayer } from './players/TakuzuPlayer';
import { KakuroPlayer } from './players/KakuroPlayer';
import { SecretCodePlayer } from './players/SecretCodePlayer';
import { DigitalLockPlayer } from './players/DigitalLockPlayer';
import { MazePlayer } from './players/MazePlayer';
import { OddOneOutPlayer } from './players/OddOneOutPlayer';
import { HiddenObjectsPlayer } from './players/HiddenObjectsPlayer';
import { SudokuPlayer } from './players/SudokuPlayer';
import { SpotDifferencePlayer } from './players/SpotDifferencePlayer';
import { CryptogramPlayer } from './players/CryptogramPlayer';
import { CodedPhrasePlayer } from './players/CodedPhrasePlayer';
import { TextAjoureEditor } from './editors/TextAjoureEditor';
import { LogicSequencePlayer } from './players/LogicSequencePlayer';
import { TrueFalsePlayer } from './players/TrueFalsePlayer';
import { WhoAmIPlayer } from './players/WhoAmIPlayer';
import { AssociationPlayer } from './players/AssociationPlayer';
import { BattleshipPlayer } from './players/BattleshipPlayer';
import { MagicSquarePlayer } from './players/MagicSquarePlayer';
import { HitoriPlayer } from './players/HitoriPlayer';
import { FutoshikiPlayer } from './players/FutoshikiPlayer';
import { HashiPlayer } from './players/HashiPlayer';
import { SlitherlinkPlayer } from './players/SlitherlinkPlayer';
import { ShadowMatchPlayer } from './players/ShadowMatchPlayer';
import { FenetresPlayer } from './players/FenetresPlayer';
import { Play, Trophy, Sparkles, User, CheckCircle2, AlertCircle, LogOut, Lock, RotateCcw, Save, ShieldCheck, Pause, Heart, ExternalLink, Eye, Maximize2, X, Home, ArrowLeft, MoreVertical, Backpack, Compass, KeyRound, FileText } from 'lucide-react';
import { LoginScreen } from './SubscriberViews';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';
import { triggerMysteryWordConfetti } from '../utils/confetti';
import { ProtectedWatermarkOverlay } from './ProtectedWatermarkOverlay';
import { auth } from '../firebase';
import { signInWithGoogleSecure } from '../lib/googleAuth';
import { loginAdminWithPassword, setAdminToken } from '../utils/adminAuth';
import { GoogleNativeButton } from './GoogleNativeButton';
import {
  CHRISTMAS_PAGE_BG,
  FestivePineGarland,
  ChaletAwningStrip,
  HollySprigCorner,
  CandyCaneRibbonTrim,
} from './common/ChristmasThemeDecor';
import { getThemeUiTokens, useSiteTheme } from '../utils/siteTheme';


interface SingleGamePortalProps {
  game: GameItem;
  currentUserEmail: string;
  isSubscriber?: boolean;
  isUnlocked?: boolean;
  isAdmin?: boolean;
  allGames?: GameItem[];
  adventures?: AdventureItem[];
  allAdventureProgress?: Record<string, AdventureProgressEntry>;
  activeAdventure?: AdventureItem | null;
  activeAdventureStepId?: string | null;
  onLoginOrRegister: (email: string, isNewAccount: boolean, firstName?: string) => void;
  onLogout: () => void;
  onGameCompleted: (score: number, maxScore: number, timeSpent: number, moves?: number) => void;
  onUnlockGameWithCode?: (code: string) => Promise<{ success: boolean; game?: GameItem; error?: string }>;
  onOpenMemberDashboard?: () => void;
  onBackToPortal?: () => void;
  onNavigateToGame?: (targetGame: GameItem, adventureCtx?: { adventureId: string; stepId?: string }) => void;
  onOpenAdventure?: (adventureId: string) => void;
  onAdventureStepCompleted?: (
    adventureId: string,
    stepId: string,
    gameId: string,
    chosenBranchId?: string,
    reachedEndingId?: string
  ) => void;
  onUnlockAdventureStepPassword?: (
    adventureId: string,
    stepId: string,
    password: string
  ) => boolean;
  scores?: PlayerScore[];
  userFirstName?: string;
  onToggleClubAccess?: (game: GameItem) => void;
  onTouchAdventurePlay?: (adventureId: string, stepId: string | undefined, deltaSeconds: number) => void;
}

export const SingleGamePortal: React.FC<SingleGamePortalProps> = ({
  game,
  currentUserEmail,
  isSubscriber = false,
  isUnlocked = false,
  isAdmin = false,
  allGames = [],
  adventures = [],
  allAdventureProgress = {},
  activeAdventure = null,
  activeAdventureStepId = null,
  onLoginOrRegister,
  onLogout,
  onGameCompleted,
  onUnlockGameWithCode,
  onOpenMemberDashboard,
  onBackToPortal,
  onNavigateToGame,
  onOpenAdventure,
  onAdventureStepCompleted,
  onUnlockAdventureStepPassword,
  scores = [],
  userFirstName = '',
  onToggleClubAccess,
  onTouchAdventurePlay,
}) => {
  const siteTheme = useSiteTheme();
  const tokens = getThemeUiTokens(siteTheme);
  const entryCardGrad =
    siteTheme === 'hiver'
      ? 'from-[#F0F7FC] via-white to-[#E6F1F9]'
      : siteTheme === 'classique'
      ? 'from-[#F7F2FC] via-white to-[#EFE7F8]'
      : 'from-[#FAF6EE] via-white to-[#F7F1E5]';
  const stageGrad =
    siteTheme === 'hiver'
      ? 'from-[#F0F7FC]/95 via-[#FAFDFE] to-[#E6F1F9]/95'
      : siteTheme === 'classique'
      ? 'from-[#F7F2FC]/95 via-[#FDFBFE] to-[#EFE7F8]/95'
      : 'from-[#FAF6EE]/95 via-[#FFFDF8] to-[#F5EFE2]/95';
  const adventureStripGrad =
    siteTheme === 'hiver'
      ? 'from-[#2B5B7A] via-[#346A8E] to-[#2B5B7A]'
      : siteTheme === 'classique'
      ? 'from-[#5D3B82] via-[#734998] to-[#5D3B82]'
      : 'from-[#21463A] via-[#275244] to-[#21463A]';
  const guestBannerGrad =
    siteTheme === 'hiver'
      ? 'from-[#F0F7FC] via-[#FAFDFE] to-[#EBF4FA]'
      : siteTheme === 'classique'
      ? 'from-[#F7F2FC] via-[#FDFBFE] to-[#EFE7F8]'
      : 'from-[#FAF6EE] via-[#FFFDF8] to-[#EEF6F3]';
  const inviteCardGrad =
    siteTheme === 'hiver'
      ? 'from-[#F0F7FC] to-white'
      : siteTheme === 'classique'
      ? 'from-[#F7F2FC] to-white'
      : 'from-[#FAF6EE] to-white';
  const fullScreenBg =
    siteTheme === 'hiver'
      ? 'bg-[#17354A]/90'
      : siteTheme === 'classique'
      ? 'bg-[#36204E]/90'
      : 'bg-[#142820]/90';

  const isPublicGame = (g: GameItem) =>
    g.accessType === 'public' ||
    String(g.accessType || '').toLowerCase() === 'public' ||
    Boolean((g as any).isPublic);

  const [isPlaying, setIsPlaying] = useState(Boolean(currentUserEmail));
  const [playerGuestName, setPlayerGuestName] = useState('');
  
  // Direct code unlock inside gate
  const [gateCodeInput, setGateCodeInput] = useState('');
  const [gateUnlockError, setGateUnlockError] = useState<string | null>(null);
  const [isGateUnlocking, setIsGateUnlocking] = useState(false);

  React.useEffect(() => {
    if (currentUserEmail) {
      setIsPlaying(true);
    }
  }, [currentUserEmail]);

  // Auth Form State for initial selection
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Modal State for saving progress during / after guest play
  const [showSaveProgressModal, setShowSaveProgressModal] = useState(false);
  const [saveModalEmail, setSaveModalEmail] = useState('');
  const [saveModalPassword, setSaveModalPassword] = useState('');
  const [saveModalIsRegister, setSaveModalIsRegister] = useState(false);
  const [saveModalError, setSaveModalError] = useState<string | null>(null);
  const [saveSuccessToast, setSaveSuccessToast] = useState<string | null>(null);

  // Admin login modal state
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);

  // Result state
  const [gameResult, setGameResult] = useState<{
    score: number;
    maxScore: number;
    timeSpent: number;
    moves?: number;
  } | null>(null);

  // Trigger success confetti on word search victory screen when mystery word was solved/present
  React.useEffect(() => {
    if (gameResult && game.gameType === 'wordsearch') {
      const hasMysteryWord = !!game.data?.hiddenWord;
      const solvedMysteryWord = hasMysteryWord && gameResult.score === gameResult.maxScore;
      if (solvedMysteryWord || hasMysteryWord) {
        const timer = setTimeout(() => {
          triggerMysteryWordConfetti();
        }, 350);
        return () => clearTimeout(timer);
      }
    }
  }, [gameResult, game.gameType, game.data?.hiddenWord]);
  const [showFullImageModal, setShowFullImageModal] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Game Pause states
  const [isGamePaused, setIsGamePaused] = useState(false);
  const [pauseStart, setPauseStart] = useState<number | null>(null);
  const [totalPausedMs, setTotalPausedMs] = useState(0);

  // Adventure inventory, briefing & password lock states
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [inventoryFocusItemId, setInventoryFocusItemId] = useState<string | null>(null);
  const [isReadingBriefing, setIsReadingBriefing] = useState(false);
  const [showBriefingModal, setShowBriefingModal] = useState(false);
  const [lockPasswordInput, setLockPasswordInput] = useState('');
  const [lockPasswordError, setLockPasswordError] = useState<string | null>(null);

  const openInventoryModal = (itemId?: string) => {
    setInventoryFocusItemId(itemId || null);
    setShowInventoryModal(true);
  };

  const effectiveIsAdmin = isAdmin || isAdminEmail(currentUserEmail);

  const activeAdventureStep = useMemo(() => {
    if (!activeAdventure) return null;
    if (activeAdventureStepId) {
      return activeAdventure.steps.find((s) => s.id === activeAdventureStepId) || null;
    }
    const gId = String(game.id || '').trim().toLowerCase();
    const gShort = String(game.shortCode || '').trim().toLowerCase();
    const gBare = gId.replace(/^game-/, '');
    return (
      activeAdventure.steps.find((s) => {
        const sId = String(s.gameId || '').trim().toLowerCase();
        return sId === gId || sId === gShort || sId.replace(/^game-/, '') === gBare;
      }) || null
    );
  }, [activeAdventure, activeAdventureStepId, game.id, game.shortCode]);

  const effectiveGameTitle = useMemo(() => {
    if (activeAdventure && activeAdventureStep?.titleOverride?.trim()) {
      return activeAdventureStep.titleOverride.trim();
    }
    return game.title;
  }, [activeAdventure, activeAdventureStep?.titleOverride, game.title]);

  const resolvedGameTexts = useMemo(
    () => resolveAdventureGameTexts(game, activeAdventure, activeAdventureStep),
    [game, activeAdventure, activeAdventureStep]
  );

  const effectiveGameDescription = resolvedGameTexts.playerDescription;

  const hasBriefingModalContent = Boolean(
    resolvedGameTexts.narrativeIntro || resolvedGameTexts.investigationInfo
  );

  const shouldOfferReadingPhase = useMemo(
    () =>
      Boolean(activeAdventure) &&
      resolvedGameTexts.showInvestigationInfoBox &&
      !['maze', 'logigramme'].includes(game.gameType),
    [activeAdventure, resolvedGameTexts.showInvestigationInfoBox, game.gameType]
  );

  // Universal auto-save, exact state restore & effective play-time tracking
  const ownerKey = useMemo(() => normalizeOwnerKey(currentUserEmail), [currentUserEmail]);
  const schemaFingerprint = useMemo(() => computeGameSchemaFingerprint(game), [game]);

  const [saveStatus, setSaveStatus] = useState<SaveStorageStatus>({
    localError: null,
    cloudError: null,
    lastSavedAt: null,
    lastCloudSyncAt: null,
    pendingSyncCount: 0,
  });
  useEffect(() => subscribeSaveStorageStatus(setSaveStatus), []);

  const [pendingResumeRecord, setPendingResumeRecord] = useState<UniversalGameSaveRecord | null>(null);
  const [resumePromptVisible, setResumePromptVisible] = useState(false);
  const [activeInitialSavedState, setActiveInitialSavedState] = useState<Record<string, any> | null>(null);
  const [effectivePlaySeconds, setEffectivePlaySeconds] = useState(0);
  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden
  );
  const [isWindowFocused, setIsWindowFocused] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.hasFocus()
  );

  const latestSnapshotRef = useRef<PlayerSaveSnapshot | null>(null);
  const saveDebounceRef = useRef<number | null>(null);
  const effectivePlaySecondsRef = useRef(0);
  const unsyncedAdventureDeltaRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const resumePromptVisibleRef = useRef(resumePromptVisible);
  const isReadingBriefingRef = useRef(isReadingBriefing);
  const gameResultRef = useRef(gameResult);
  const directNextStepGameIdRef = useRef<string | null>(null);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);
  useEffect(() => {
    resumePromptVisibleRef.current = resumePromptVisible;
  }, [resumePromptVisible]);
  useEffect(() => {
    isReadingBriefingRef.current = isReadingBriefing;
  }, [isReadingBriefing]);
  useEffect(() => {
    gameResultRef.current = gameResult;
  }, [gameResult]);

  // Detect existing unfinished save (sync local + async IDB/cloud) whenever game/step/owner changes
  useEffect(() => {
    let active = true;
    setGameResult(null);
    setIsGamePaused(false);
    setShowBriefingModal(false);
    setPauseStart(null);
    setTotalPausedMs(0);
    setLockPasswordInput('');
    setLockPasswordError(null);
    latestSnapshotRef.current = null;
    unsyncedAdventureDeltaRef.current = 0;
    if (saveDebounceRef.current) {
      window.clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }

    const isUsableUnfinishedSave = (rec: UniversalGameSaveRecord | null): rec is UniversalGameSaveRecord => {
      if (!rec || rec.completed) return false;
      const schemaOk =
        !rec.schemaFingerprint ||
        rec.schemaFingerprint === schemaFingerprint ||
        rec.schemaFingerprint.startsWith('legacy_');
      if (!schemaOk) return false;
      const hasMeaningfulState =
        (rec.progressPercent || 0) > 0 ||
        (rec.effectivePlaySeconds || 0) > 0 ||
        Boolean(rec.gameState && Object.keys(rec.gameState).length > 0);
      return hasMeaningfulState;
    };

    // Check whether we arrived directly by continuing from a victory screen ("Poursuivre l'enquête" / branch choice)
    let skipResumePrompt = false;
    try {
      const storedTarget = sessionStorage.getItem('sticky_direct_next_step_game_id');
      if (directNextStepGameIdRef.current === game.id || storedTarget === game.id) {
        skipResumePrompt = true;
        directNextStepGameIdRef.current = null;
        sessionStorage.removeItem('sticky_direct_next_step_game_id');
      }
    } catch {
      if (directNextStepGameIdRef.current === game.id) {
        skipResumePrompt = true;
        directNextStepGameIdRef.current = null;
      }
    }

    const syncSave = getLocalGameSave(ownerKey, game.id, activeAdventure?.id, activeAdventureStep?.id);
    if (skipResumePrompt) {
      // Direct continuation from previous step: enter the next game immediately without blocking on "Partie sauvegardée"
      setPendingResumeRecord(null);
      setResumePromptVisible(false);
      if (isUsableUnfinishedSave(syncSave) && (syncSave.progressPercent || 0) > 0 && syncSave.gameState) {
        setActiveInitialSavedState({ ...syncSave.gameState });
        setEffectivePlaySeconds(syncSave.effectivePlaySeconds || 0);
        effectivePlaySecondsRef.current = syncSave.effectivePlaySeconds || 0;
        setIsReadingBriefing(false);
      } else {
        setActiveInitialSavedState(null);
        setEffectivePlaySeconds(0);
        effectivePlaySecondsRef.current = 0;
        setIsReadingBriefing(shouldOfferReadingPhase);
      }
      setIsPlaying(true);
      setResetKey((prev) => prev + 1);
    } else if (isUsableUnfinishedSave(syncSave)) {
      setPendingResumeRecord(syncSave);
      setResumePromptVisible(true);
      setIsReadingBriefing(false);
      setActiveInitialSavedState(null);
      setEffectivePlaySeconds(syncSave.effectivePlaySeconds || 0);
      effectivePlaySecondsRef.current = syncSave.effectivePlaySeconds || 0;
    } else {
      setPendingResumeRecord(null);
      setResumePromptVisible(false);
      setActiveInitialSavedState(null);
      setEffectivePlaySeconds(0);
      effectivePlaySecondsRef.current = 0;
      if (activeAdventure || currentUserEmail) {
        setIsPlaying(true);
        setIsReadingBriefing(shouldOfferReadingPhase);
      } else {
        setIsReadingBriefing(false);
      }
    }

    // Async IDB fallback + cloud sync check while player has not interacted yet
    (async () => {
      try {
        if (ownerKey !== 'guest') {
          await syncCloudSavesForUser(ownerKey);
        }
        if (skipResumePrompt) return;
        const asyncRec = await getGameSaveWithIDBFallback(
          ownerKey,
          game.id,
          activeAdventure?.id,
          activeAdventureStep?.id
        );
        if (!active) return;
        if (!latestSnapshotRef.current && !gameResultRef.current && isUsableUnfinishedSave(asyncRec)) {
          setPendingResumeRecord((prev) => {
            if (prev && prev.savedAt >= asyncRec.savedAt && prev.progressPercent >= asyncRec.progressPercent) {
              return prev;
            }
            setResumePromptVisible(true);
            setIsReadingBriefing(false);
            setActiveInitialSavedState(null);
            setEffectivePlaySeconds(asyncRec.effectivePlaySeconds || 0);
            effectivePlaySecondsRef.current = asyncRec.effectivePlaySeconds || 0;
            return asyncRec;
          });
        }
      } catch {}
    })();

    return () => {
      active = false;
    };
  }, [game.id, activeAdventure?.id, activeAdventureStep?.id, ownerKey, schemaFingerprint, currentUserEmail, shouldOfferReadingPhase]);

  const activeAdventureProgress = activeAdventure
    ? allAdventureProgress[activeAdventure.id] || null
    : null;

  const resolvedAdventureItems = useMemo(
    () => getResolvedCollectedItems(activeAdventure, activeAdventureProgress),
    [activeAdventure, activeAdventureProgress]
  );

  const playerCompletedGameIds = useMemo(() => {
    const ids = new Set<string>();
    scores.forEach((s) => {
      if (
        s.gameId &&
        (!currentUserEmail ||
          (s.playerName || '').trim().toLowerCase() === currentUserEmail.trim().toLowerCase() ||
          (s.playerName || '').trim().toLowerCase() === 'invité')
      ) {
        ids.add(s.gameId);
      }
    });
    (Object.values(allAdventureProgress || {}) as AdventureProgressEntry[]).forEach((p) => {
      (p.completedGameIds || []).forEach((id) => ids.add(id));
    });
    return Array.from(ids);
  }, [scores, currentUserEmail, allAdventureProgress]);

  const directAccessResult = useMemo(
    () =>
      checkStandaloneGameAccess(
        game,
        allGames,
        adventures,
        allAdventureProgress,
        {
          isLoggedIn: Boolean(currentUserEmail),
          isSubscriber,
          isAdmin: effectiveIsAdmin,
          completedGameIds: playerCompletedGameIds,
        },
        activeAdventure,
        activeAdventureStep?.id
      ),
    [
      game,
      allGames,
      adventures,
      allAdventureProgress,
      currentUserEmail,
      isSubscriber,
      effectiveIsAdmin,
      playerCompletedGameIds,
      activeAdventure,
      activeAdventureStep?.id,
    ]
  );

  const handleGateUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = gateCodeInput.trim().replace(/^#?g=/, '');
    if (!clean) return;
    setIsGateUnlocking(true);
    setGateUnlockError(null);
    
    if (onUnlockGameWithCode) {
      try {
        const res = await onUnlockGameWithCode(clean);
        if (res.success) {
          setIsPlaying(true);
        } else {
          setGateUnlockError(res.error || "Code non valide. Vérifie ton courrier.");
        }
      } catch (err: any) {
        setGateUnlockError(err.message || "Erreur lors du déblocage.");
      }
    } else {
      if (clean === game.shortCode || clean === game.id || clean === game.id.replace('game-', '')) {
        setIsPlaying(true);
      } else {
        setGateUnlockError("Code non valide pour ce jeu.");
      }
    }
    setIsGateUnlocking(false);
  };

  const handleTogglePause = () => {
    if (isGamePaused) {
      if (pauseStart) {
        const pausedMs = Date.now() - pauseStart;
        setTotalPausedMs(prev => prev + pausedMs);
      }
      setPauseStart(null);
      setIsGamePaused(false);
    } else {
      setPauseStart(Date.now());
      setIsGamePaused(true);
    }
  };

  const [resetKey, setResetKey] = useState(0);
  const [mobileGameMenuOpen, setMobileGameMenuOpen] = useState(false);

  const effectiveGamePaused =
    isGamePaused ||
    isReadingBriefing ||
    showBriefingModal ||
    showInventoryModal ||
    resumePromptVisible ||
    Boolean(gameResult) ||
    !isPageVisible ||
    !isWindowFocused;

  const flushCurrentSave = useCallback(
    (immediateCloudSync = false) => {
      if (saveDebounceRef.current) {
        window.clearTimeout(saveDebounceRef.current);
        saveDebounceRef.current = null;
      }
      if (
        isPlayingRef.current &&
        !resumePromptVisibleRef.current &&
        !isReadingBriefingRef.current &&
        !gameResultRef.current &&
        latestSnapshotRef.current
      ) {
        const snap = latestSnapshotRef.current;
        saveUniversalGameProgress(
          {
            ownerKey,
            gameId: game.id,
            gameType: game.gameType,
            gameTitle: game.title,
            adventureId: activeAdventure?.id,
            stepId: activeAdventureStep?.id,
            stepTitle: activeAdventureStep?.titleOverride,
            selectedDifficulty: snap.selectedDifficulty,
            effectivePlaySeconds: effectivePlaySecondsRef.current,
            progressPercent: snap.progressPercent,
            completed: false,
            enteredResponses: snap.enteredResponses,
            discoveredHints: snap.discoveredHints,
            usedHints: snap.usedHints,
            collectedItems: snap.collectedItems,
            narrativeChoices: allAdventureProgress[activeAdventure?.id || '']?.chosenBranches,
            gameState: snap.gameState,
            schemaFingerprint,
          },
          { immediateCloudSync }
        );
      }
      if (activeAdventure && onTouchAdventurePlay && unsyncedAdventureDeltaRef.current > 0) {
        const delta = unsyncedAdventureDeltaRef.current;
        unsyncedAdventureDeltaRef.current = 0;
        onTouchAdventurePlay(activeAdventure.id, activeAdventureStep?.id, delta);
      }
    },
    [
      ownerKey,
      game.id,
      game.gameType,
      game.title,
      activeAdventure,
      activeAdventureStep?.id,
      activeAdventureStep?.titleOverride,
      allAdventureProgress,
      schemaFingerprint,
      onTouchAdventurePlay,
    ]
  );

  // Page visibility, window focus/blur, pagehide, beforeunload, and unmount lifecycle flushing
  useEffect(() => {
    const handleVisibility = () => {
      const visible = !document.hidden;
      setIsPageVisible(visible);
      if (!visible) {
        flushCurrentSave(true);
      }
    };
    const handleFocus = () => setIsWindowFocused(true);
    const handleBlur = () => {
      setIsWindowFocused(false);
      flushCurrentSave(true);
    };
    const handlePageHide = () => flushCurrentSave(true);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      flushCurrentSave(true);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, [flushCurrentSave]);

  // Effective play-time counter (paused on tab switch, blur, pause menu, resume prompt, or victory screen)
  useEffect(() => {
    if (!isPlaying || effectiveGamePaused) return;
    const interval = window.setInterval(() => {
      setEffectivePlaySeconds((prev) => {
        const next = prev + 1;
        effectivePlaySecondsRef.current = next;
        return next;
      });
      if (activeAdventure && onTouchAdventurePlay) {
        unsyncedAdventureDeltaRef.current += 1;
        if (unsyncedAdventureDeltaRef.current >= 15) {
          const delta = unsyncedAdventureDeltaRef.current;
          unsyncedAdventureDeltaRef.current = 0;
          onTouchAdventurePlay(activeAdventure.id, activeAdventureStep?.id, delta);
        }
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isPlaying, effectiveGamePaused, activeAdventure, activeAdventureStep?.id, onTouchAdventurePlay]);

  const handlePlayerSaveSnapshot = useCallback(
    (snapshot: PlayerSaveSnapshot) => {
      latestSnapshotRef.current = snapshot;
      if (
        !isPlayingRef.current ||
        resumePromptVisibleRef.current ||
        isReadingBriefingRef.current ||
        gameResultRef.current
      ) {
        return;
      }
      if (saveDebounceRef.current) {
        window.clearTimeout(saveDebounceRef.current);
      }
      saveDebounceRef.current = window.setTimeout(() => {
        saveDebounceRef.current = null;
        if (
          !isPlayingRef.current ||
          resumePromptVisibleRef.current ||
          isReadingBriefingRef.current ||
          gameResultRef.current
        ) {
          return;
        }
        saveUniversalGameProgress(
          {
            ownerKey,
            gameId: game.id,
            gameType: game.gameType,
            gameTitle: game.title,
            adventureId: activeAdventure?.id,
            stepId: activeAdventureStep?.id,
            stepTitle: activeAdventureStep?.titleOverride,
            selectedDifficulty: snapshot.selectedDifficulty,
            effectivePlaySeconds: effectivePlaySecondsRef.current,
            progressPercent: snapshot.progressPercent,
            completed: false,
            enteredResponses: snapshot.enteredResponses,
            discoveredHints: snapshot.discoveredHints,
            usedHints: snapshot.usedHints,
            collectedItems: snapshot.collectedItems,
            narrativeChoices: allAdventureProgress[activeAdventure?.id || '']?.chosenBranches,
            gameState: snapshot.gameState,
            schemaFingerprint,
          },
          { immediateCloudSync: false }
        );
      }, 500);
    },
    [
      ownerKey,
      game.id,
      game.gameType,
      game.title,
      activeAdventure?.id,
      activeAdventureStep?.id,
      activeAdventureStep?.titleOverride,
      allAdventureProgress,
      schemaFingerprint,
    ]
  );

  const handleResumeSavedGame = () => {
    if (!pendingResumeRecord) {
      setResumePromptVisible(false);
      return;
    }
    const restored = pendingResumeRecord.gameState ? { ...pendingResumeRecord.gameState } : {};
    setActiveInitialSavedState(restored);
    setEffectivePlaySeconds(pendingResumeRecord.effectivePlaySeconds || 0);
    effectivePlaySecondsRef.current = pendingResumeRecord.effectivePlaySeconds || 0;
    setResumePromptVisible(false);
    setIsReadingBriefing(false);
    setIsPlaying(true);
    setGameResult(null);
    setResetKey((prev) => prev + 1);
  };

  const handleRestartFromBeginning = async () => {
    if (saveDebounceRef.current) {
      window.clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }
    latestSnapshotRef.current = null;
    unsyncedAdventureDeltaRef.current = 0;
    await deleteUniversalGameSave(ownerKey, game.id, activeAdventure?.id, activeAdventureStep?.id);
    setPendingResumeRecord(null);
    setResumePromptVisible(false);
    setIsReadingBriefing(false);
    setShowBriefingModal(false);
    setActiveInitialSavedState(null);
    setEffectivePlaySeconds(0);
    effectivePlaySecondsRef.current = 0;
    setGameResult(null);
    setShowFullImageModal(false);
    setIsPlaying(true);
    setIsGamePaused(false);
    setPauseStart(null);
    setTotalPausedMs(0);
    setResetKey((prev) => prev + 1);
  };

  const handleResetGame = () => {
    void handleRestartFromBeginning();
  };

  const handleBackToPortalWithFlush = onBackToPortal
    ? () => {
        flushCurrentSave(true);
        onBackToPortal();
      }
    : undefined;

  const handleOpenAdventureWithFlush = onOpenAdventure
    ? (adventureId: string) => {
        flushCurrentSave(true);
        onOpenAdventure(adventureId);
      }
    : undefined;

  const handleNavigateToGameWithFlush = onNavigateToGame
    ? (targetGame: GameItem, adventureCtx?: { adventureId: string; stepId?: string }) => {
        flushCurrentSave(true);
        onNavigateToGame(targetGame, adventureCtx);
      }
    : undefined;

  const handleOpenMemberDashboardWithFlush = onOpenMemberDashboard
    ? () => {
        flushCurrentSave(true);
        onOpenMemberDashboard();
      }
    : undefined;

  const category = getGameCategory(game);

  const getRegisteredAccounts = (): Record<string, string> => {
    try {
      const saved = localStorage.getItem('gazette_registered_users');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {};
  };

  const handleStartGuest = () => {
    const finalName = playerGuestName.trim() || 'Invité';
    setPlayerGuestName(finalName);
    setIsReadingBriefing(false);
    setIsPlaying(true);
    setGameResult(null);
  };

  const handleMemberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanPwd = passwordInput.trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setAuthError("Saisis une adresse e-mail valide.");
      return;
    }

    if (cleanPwd.length < 3) {
      setAuthError("Le mot de passe doit contenir au moins 3 caractères.");
      return;
    }

    // Check if admin email
    if (isAdminEmail(cleanEmail)) {
      if (isRegistering) {
        setAuthError("Cette adresse est réservée à l'administration. Connecte-toi avec le mot de passe admin.");
        return;
      }
      const adminRes = await loginAdminWithPassword(cleanEmail, cleanPwd);
      if (adminRes.success) {
        onLoginOrRegister(cleanEmail, false);
        setIsPlaying(true);
      } else {
        setAuthError(adminRes.error || "Mot de passe administrateur incorrect.");
      }
      return;
    }

    // Save/Check in localStorage accounts registry
    try {
      const accounts = getRegisteredAccounts();

      if (isRegistering) {
        if (accounts[cleanEmail]) {
          setAuthError("Ce compte existe déjà. Connecte-toi ci-dessous.");
          return;
        }
        accounts[cleanEmail] = cleanPwd;
        localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
        onLoginOrRegister(cleanEmail, true);
        setIsPlaying(true);
      } else {
        if (!accounts[cleanEmail]) {
          // If not existing yet, create it seamlessly
          accounts[cleanEmail] = cleanPwd;
          localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
        } else if (accounts[cleanEmail] === 'google-oauth') {
          setAuthError("Ce compte est associé à Google. Clique sur 'Continuer avec Google' pour te connecter avec ton mot de passe Google.");
          return;
        } else if (accounts[cleanEmail] !== cleanPwd) {
          setAuthError("Mot de passe incorrect.");
          return;
        }
        onLoginOrRegister(cleanEmail, false);
        setIsPlaying(true);
      }
    } catch (err) {
      onLoginOrRegister(cleanEmail, false);
      setIsPlaying(true);
    }
  };

  const handleSaveProgressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveModalError(null);
    const cleanEmail = saveModalEmail.trim().toLowerCase();
    const cleanPwd = saveModalPassword.trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setSaveModalError("Saisis une adresse e-mail valide.");
      return;
    }

    if (cleanPwd.length < 3) {
      setSaveModalError("Le mot de passe doit contenir au moins 3 caractères.");
      return;
    }

    // Check if admin email
    if (isAdminEmail(cleanEmail)) {
      if (saveModalIsRegister) {
        setSaveModalError("Cette adresse est réservée à l'administration.");
        return;
      }
      const adminRes = await loginAdminWithPassword(cleanEmail, cleanPwd);
      if (adminRes.success) {
        onLoginOrRegister(cleanEmail, false);
        setShowSaveProgressModal(false);
        if (gameResult) {
          onGameCompleted(gameResult.score, gameResult.maxScore, gameResult.timeSpent, gameResult.moves);
        }
        setSaveSuccessToast("👑 Session Administrateur vérifiée avec succès !");
        setTimeout(() => setSaveSuccessToast(null), 4000);
      } else {
        setSaveModalError(adminRes.error || "Mot de passe administrateur incorrect.");
      }
      return;
    }

    try {
      const accounts = getRegisteredAccounts();

      if (saveModalIsRegister) {
        if (accounts[cleanEmail]) {
          setSaveModalError("Ce compte existe déjà. Clique sur 'Se connecter' ci-dessous.");
          return;
        }
        accounts[cleanEmail] = cleanPwd;
        localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
        onLoginOrRegister(cleanEmail, true);
      } else {
        if (!accounts[cleanEmail]) {
          // Seamless auto-register if user submitted in login mode
          accounts[cleanEmail] = cleanPwd;
          localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
          onLoginOrRegister(cleanEmail, true);
        } else if (accounts[cleanEmail] === 'google-oauth') {
          setSaveModalError("Ce compte est associé à Google. Clique sur 'Continuer avec Google' pour t'identifier avec ton mot de passe Google.");
          return;
        } else if (accounts[cleanEmail] !== cleanPwd) {
          setSaveModalError("Mot de passe incorrect pour cette adresse.");
          return;
        } else {
          onLoginOrRegister(cleanEmail, false);
        }
      }

      // If game has already ended, re-record score under the newly registered user email
      if (gameResult) {
        onGameCompleted(gameResult.score, gameResult.maxScore, gameResult.timeSpent, gameResult.moves);
      }

      setShowSaveProgressModal(false);
      setSaveSuccessToast("✨ Progression et score sauvegardés avec succès !");
      setTimeout(() => {
        setSaveSuccessToast(null);
      }, 4000);
    } catch (err) {
      onLoginOrRegister(cleanEmail, false);
      setShowSaveProgressModal(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const result = await signInWithGoogleSecure();
      const user = result.user;
      if (!user || !user.email) return;

      const cleanEmail = user.email.trim().toLowerCase();
      const firstName = user.displayName ? user.displayName.split(' ')[0] : '';

      if (isAdminEmail(cleanEmail)) {
        setAdminToken(`adm_goog_${Date.now()}`);
        fetch('/api/admin/google-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail })
        })
          .then(res => (res.ok ? res.json() : null))
          .then(data => {
            if (data?.token) setAdminToken(data.token);
          })
          .catch(() => {});
      } else {
        const accounts = getRegisteredAccounts();
        const isNew = !accounts[cleanEmail];
        if (isNew) {
          accounts[cleanEmail] = 'google-oauth';
          try {
            localStorage.setItem('gazette_registered_users', JSON.stringify(accounts));
          } catch (e) {}
        }
      }

      try {
        localStorage.setItem('gazette_user_email', cleanEmail);
      } catch (e) {}

      onLoginOrRegister(cleanEmail, false, firstName);
      setIsPlaying(true);
      setShowSaveProgressModal(false);

      if (gameResult) {
        onGameCompleted(gameResult.score, gameResult.maxScore, gameResult.timeSpent, gameResult.moves);
      }

      setSaveSuccessToast("✨ Connecté avec ton compte Google vérifié ! Progression sauvegardée.");
      setTimeout(() => {
        setSaveSuccessToast(null);
      }, 4000);
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user') {
        // User closed the popup or cancelled account chooser, silent cancellation
        return;
      }

      console.warn("Google Auth notice:", err);
      if (err?.code === 'auth/unauthorized-domain') {
        const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(`Le domaine « ${currentHost} » n'est pas autorisé dans Firebase Auth. Connecte-toi sur stickyandkawaii.eu avec Google, ou utilise ton e-mail ici.`);
      } else {
        setAuthError("Connexion Google impossible. Autorise les popups ou utilise l'e-mail.");
      }
    }
  };

  const handleComplete = (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => {
    let adjustedTimeSpent = timeSpent;
    if (game.gameType !== 'wordsearch' && game.gameType !== 'memory') {
      const pausedSec = Math.floor(totalPausedMs / 1000);
      adjustedTimeSpent = Math.max(1, timeSpent - pausedSec);
    }

    if (saveDebounceRef.current) {
      window.clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }
    if (activeAdventure && onTouchAdventurePlay && unsyncedAdventureDeltaRef.current > 0) {
      const delta = unsyncedAdventureDeltaRef.current;
      unsyncedAdventureDeltaRef.current = 0;
      onTouchAdventurePlay(activeAdventure.id, activeAdventureStep?.id, delta);
    }
    const snap = latestSnapshotRef.current;
    saveUniversalGameProgress(
      {
        ownerKey,
        gameId: game.id,
        gameType: game.gameType,
        gameTitle: game.title,
        adventureId: activeAdventure?.id,
        stepId: activeAdventureStep?.id,
        stepTitle: activeAdventureStep?.titleOverride,
        selectedDifficulty: snap?.selectedDifficulty,
        effectivePlaySeconds: Math.max(effectivePlaySecondsRef.current, adjustedTimeSpent),
        progressPercent: 100,
        completed: true,
        enteredResponses: snap?.enteredResponses,
        discoveredHints: snap?.discoveredHints,
        usedHints: snap?.usedHints,
        collectedItems: snap?.collectedItems,
        narrativeChoices: activeAdventureProgress?.chosenBranches,
        gameState: snap?.gameState || {},
        schemaFingerprint,
      },
      { immediateCloudSync: true }
    );

    setGameResult({
      score,
      maxScore,
      timeSpent: adjustedTimeSpent,
      moves: extraStats?.moves
    });
    onGameCompleted(score, maxScore, adjustedTimeSpent, extraStats?.moves);
    if (activeAdventure && activeAdventureStep && onAdventureStepCompleted) {
      onAdventureStepCompleted(
        activeAdventure.id,
        activeAdventureStep.id,
        game.id,
        undefined,
        activeAdventureStep.endingId
      );
    }
  };

  const resolvedPlayerDisplay = userFirstName || (currentUserEmail
    ? currentUserEmail.split('@')[0]
    : (playerGuestName || 'Invité'));

  // Filter scores for the current game and current player (either by logged-in email or guest name)
  const playerGameScores = scores.filter(s => 
    s.gameId === game.id && 
    s.playerName && (
      (currentUserEmail && s.playerName.trim().toLowerCase() === currentUserEmail.trim().toLowerCase()) ||
      (!currentUserEmail && playerGuestName && s.playerName.trim().toLowerCase() === playerGuestName.trim().toLowerCase()) ||
      (!currentUserEmail && !playerGuestName && s.playerName.trim().toLowerCase() === 'invité')
    )
  );

  // Move-based game detection (user preference: games without score, only moves)
  const isMoveBasedGame = 
    game.gameType === 'secret_code' ||
    game.gameType === 'digital_lock' ||
    game.gameType === 'nonogram' ||
    game.gameType === 'logigramme' ||
    game.gameType === 'slidingpuzzle' ||
    game.gameType === 'maze' ||
    game.gameType === 'sudoku' ||
    (gameResult?.maxScore === 0) ||
    (gameResult?.moves !== undefined && (gameResult?.maxScore === 0 || gameResult?.score === 0));

  // Exclude current score record if it was just appended (within the last 10 seconds)
  const historicalScores = playerGameScores.filter(s => !s.completedAt || s.completedAt < (Date.now() - 10000));
  const previousBestScore = historicalScores.length > 0 
    ? Math.max(...historicalScores.map(s => s.score)) 
    : 0;

  // Best moves calculation (lower is better)
  const historicalMoves = historicalScores
    .filter(s => s.moves !== undefined && s.moves > 0)
    .map(s => s.moves as number);
  const previousBestMoves = historicalMoves.length > 0 
    ? Math.min(...historicalMoves) 
    : undefined;

  // Best score of all time including the current result
  const currentScoreVal = gameResult ? gameResult.score : 0;
  const bestScoreOfAllTime = Math.max(previousBestScore, currentScoreVal);

  const currentMovesVal = gameResult?.moves;
  const bestMovesOfAllTime = previousBestMoves !== undefined && currentMovesVal !== undefined
    ? Math.min(previousBestMoves, currentMovesVal)
    : currentMovesVal || previousBestMoves;

  const hasMultipleAttempts = isMoveBasedGame 
    ? (previousBestMoves !== undefined)
    : (historicalScores.length > 0);

  // Time-based calculations (for word search, coded phrase, and speed-based games)
  const isTimeBasedGame = game.gameType === 'wordsearch' || game.gameType === 'coded_phrase' || game.gameType === 'phrase';
  const isWordSearch = game.gameType === 'wordsearch';
  const isCodedPhrase = game.gameType === 'coded_phrase' || game.gameType === 'phrase';
  const historicalTimes = historicalScores
    .filter(s => s.timeSpent !== undefined && s.timeSpent > 0)
    .map(s => s.timeSpent as number);
  const previousBestTime = historicalTimes.length > 0 
    ? Math.min(...historicalTimes) 
    : undefined;

  const currentTimeSpent = gameResult ? gameResult.timeSpent : 0;
  const bestTimeOfAllTime = previousBestTime !== undefined && currentTimeSpent > 0
    ? Math.min(previousBestTime, currentTimeSpent)
    : (currentTimeSpent || previousBestTime);

  const isNewTimeRecord = isTimeBasedGame && previousBestTime !== undefined && currentTimeSpent < previousBestTime;
  const isTiedTimeRecord = isTimeBasedGame && previousBestTime !== undefined && currentTimeSpent === previousBestTime;
  const isSlowerThanBest = isTimeBasedGame && previousBestTime !== undefined && currentTimeSpent > previousBestTime;

  const formatGameDuration = (sec: number): string => {
    if (!sec || sec <= 0) return '0s';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (m === 0) return `${s}s`;
    if (s === 0) return `${m} min`;
    return `${m} min ${s}s`;
  };

  const isNewRecord = isMoveBasedGame
    ? (currentMovesVal !== undefined && previousBestMoves !== undefined && currentMovesVal < previousBestMoves)
    : (gameResult && hasMultipleAttempts && currentScoreVal > previousBestScore);

  const isTiedRecord = isMoveBasedGame
    ? (currentMovesVal !== undefined && previousBestMoves !== undefined && currentMovesVal === previousBestMoves)
    : (gameResult && hasMultipleAttempts && currentScoreVal === previousBestScore && currentScoreVal > 0);

  const isWorseThanBest = isMoveBasedGame
    ? (currentMovesVal !== undefined && previousBestMoves !== undefined && currentMovesVal > previousBestMoves)
    : (gameResult && hasMultipleAttempts && currentScoreVal < previousBestScore);

  return (
    <div className={`min-h-screen ${CHRISTMAS_PAGE_BG} text-[#1E1B18] flex flex-col font-sans select-none justify-between`}>
      {/* 1. OFFICIAL STICKY & KAWAII SHOP HEADER - Compact/hidden on mobile during active gameplay to maximize playable game area */}
      <div className={isPlaying ? "hidden md:block" : "block"}>
        <OfficialShopHeader currentUserEmail={currentUserEmail} isSubscriber={isSubscriber} />
      </div>

      {/* TOAST NOTIFICATION */}
      {saveSuccessToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#21463A] text-[#FAF6EE] border border-[#C99A3B]/60 px-5 py-2.5 rounded-full font-extrabold text-xs shadow-lg flex items-center gap-2 animate-fade-in">
          <ShieldCheck className="w-4 h-4 text-[#F3D27A]" />
          <span>{saveSuccessToast}</span>
        </div>
      )}

      {/* GAME HEADER WITH HOME BUTTON & MOBILE MENU — CHRISTMAS CHALET */}
      <header className="bg-[#FAF6EE]/95 backdrop-blur-md border-b-2 border-[#C99A3B]/45 px-2.5 sm:px-6 py-2.5 sm:py-3.5 shadow-[0_4px_16px_rgba(29,59,49,0.08)] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-2 sm:gap-3">
          {/* LEFT: BACK TO HOME, CHRISTMAS PINE EMBLEM & GAME TITLE */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            {handleBackToPortalWithFlush && (
              <button
                type="button"
                onClick={handleBackToPortalWithFlush}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#EEF6F3] hover:bg-[#DFECE7] border border-[#21463A]/20 text-[#1D3B31] text-xs font-black transition-all active:scale-95 cursor-pointer shadow-2xs shrink-0"
                title="Retourner à l'accueil"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#B82E3D]" />
                <span className="text-xs">Accueil</span>
              </button>
            )}
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#21463A] border border-[#C99A3B]/65 flex items-center justify-center shrink-0 shadow-xs">
              {siteTheme === 'hiver' ? (
                <svg viewBox="0 0 36 36" className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true">
                  <g stroke="#CFE6F5" strokeWidth="1.9" strokeLinecap="round">
                    <line x1="18" y1="5" x2="18" y2="31" />
                    <line x1="6.7" y1="11.5" x2="29.3" y2="24.5" />
                    <line x1="29.3" y1="11.5" x2="6.7" y2="24.5" />
                    <path d="M15.2 8.2 L18 11 L20.8 8.2 M15.2 27.8 L18 25 L20.8 27.8" fill="none" strokeWidth="1.4" />
                  </g>
                  <circle cx="18" cy="18" r="2.8" fill="#FFFFFF" stroke="#5B95BC" strokeWidth="1.2" />
                </svg>
              ) : siteTheme === 'classique' ? (
                <svg viewBox="0 0 36 36" className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true">
                  <path
                    d="M18 6 L21.2 13.8 L29.6 14.6 L23.2 20.1 L25.1 28.4 L18 24 L10.9 28.4 L12.8 20.1 L6.4 14.6 L14.8 13.8 Z"
                    fill="#E7D4FA"
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <circle cx="18" cy="18" r="2.6" fill="#C2A3E3" />
                </svg>
              ) : (
                <svg viewBox="0 0 36 36" className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true">
                  <polygon points="18,3 20.1,7.5 25,8.1 21.4,11.3 22.3,16 18,13.6 13.7,16 14.6,11.3 11,8.1 15.9,7.5" fill="#F3D27A" />
                  <path d="M18 11 L26.5 20.5 H22.5 L28.5 27.5 H7.5 L13.5 20.5 H9.5 Z" fill="#3B8765" stroke="#FAF6EE" strokeWidth="1" strokeLinejoin="round" />
                  <rect x="16" y="27.5" width="4" height="4.5" rx="1" fill="#C99A3B" />
                  <circle cx="15.5" cy="21" r="1.4" fill="#D83B4C" />
                  <circle cx="21" cy="24" r="1.4" fill="#F3D27A" />
                  <circle cx="13.5" cy="25" r="1.2" fill="#FAF6EE" />
                </svg>
              )}
            </div>
            <div className="truncate min-w-0">
              <span className="text-[9px] sm:text-[11px] font-black text-[#B82E3D] uppercase tracking-wider block leading-none mb-0.5">
                Club Sticky <span className="hidden sm:inline text-[#21463A]">· {tokens.salonShortLabel}</span>
              </span>
              <span className="text-xs sm:text-base font-black text-[#1D3B31] truncate block leading-tight">{game.title}</span>
            </div>
          </div>

          {/* RIGHT: DESKTOP ACTIONS */}
          <div className="hidden md:flex items-center gap-2 sm:gap-3 shrink-0">
            {onToggleClubAccess && (
              <button
                type="button"
                onClick={() => onToggleClubAccess(game)}
                className={`text-[11px] font-black px-3 py-1.5 rounded-full border transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                  game.accessType === 'members'
                    ? 'bg-[#B82E3D]/12 text-[#8E202C] border-[#B82E3D]/35 hover:bg-[#B82E3D]/20'
                    : game.accessType === 'subscribers'
                    ? 'bg-[#FBF2E1] text-[#7D5817] border-[#C99A3B]/55 hover:bg-[#F5E4C3]'
                    : 'bg-[#EEF6F3] text-[#1D3B31] border-[#21463A]/25 hover:bg-[#DFECE7]'
                }`}
                title="Cliquer pour changer le type d'accès"
              >
                <span>
                  {game.accessType === 'members' ? '👑 Accès : Mail Club Sticky' : game.accessType === 'subscribers' ? '✉️ Accès : Mail Club Sticky' : `${tokens.themeEmoji} Accès : Gratuit`}
                </span>
              </button>
            )}
            {currentUserEmail ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className={`inline-flex items-center text-[9px] sm:text-[10px] font-black px-2.5 py-0.5 rounded-full whitespace-nowrap shadow-2xs ${
                  isSubscriber 
                    ? 'bg-[#FBF2E1] text-[#7D5817] border border-[#C99A3B]/60' 
                    : 'bg-[#EEF6F3] text-[#1D3B31] border border-[#21463A]/25'
                }`}>
                  {isSubscriber ? '✉️ Mail Club Sticky' : `${tokens.themeEmoji} Compte gratuit`}
                </span>
                <span className="text-[11px] sm:text-sm font-black text-[#8E202C] bg-[#FDF2F2] px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full border border-[#B82E3D]/30 flex items-center gap-1.5 shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#B82E3D]" />
                  <span className="hidden sm:inline">Connecté :</span> {userFirstName || currentUserEmail.split('@')[0]}
                </span>
                {handleOpenMemberDashboardWithFlush && (
                  <button
                    onClick={handleOpenMemberDashboardWithFlush}
                    className="text-[11px] sm:text-xs font-bold text-[#FAF6EE] bg-[#21463A] hover:bg-[#19362C] border border-[#C99A3B]/45 px-3 py-1.5 rounded-full transition-colors cursor-pointer shadow-xs"
                  >
                    Mes Jeux {tokens.giftEmoji}
                  </button>
                )}
                <button
                  onClick={onLogout}
                  className="text-[#5C534A] hover:text-[#B82E3D] p-1.5 rounded-lg transition-colors cursor-pointer"
                  title="Se déconnecter"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold text-[#1D3B31] bg-[#EEF6F3] px-2.5 py-1 rounded-full border border-[#21463A]/25 flex items-center gap-1">
                  <User className="w-3 h-3 text-[#21463A]" />
                  <span>Invité</span>
                </span>
                {isPlaying && (
                  <button
                    onClick={() => setShowSaveProgressModal(true)}
                    className="text-[11px] font-black text-white bg-[#B82E3D] hover:bg-[#9C2331] border border-[#F3D27A]/40 px-3 py-1 rounded-full transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs active:scale-95"
                  >
                    <Sparkles className="w-3 h-3 text-[#F3D27A]" />
                    <span>Sauvegarder ma progression</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: MOBILE STREAMLINED ACTIONS & MENU BUTTON */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            {currentUserEmail ? (
              <span className="text-[10px] font-black text-[#8E202C] bg-[#FDF2F2] px-2 py-0.5 rounded-full border border-[#B82E3D]/30 max-w-[90px] truncate">
                {userFirstName || currentUserEmail.split('@')[0]}
              </span>
            ) : isPlaying ? (
              <button
                type="button"
                onClick={() => setShowSaveProgressModal(true)}
                className="text-[11px] font-black text-white bg-[#B82E3D] hover:bg-[#9C2331] border border-[#F3D27A]/40 px-2.5 py-1 rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-2xs active:scale-95"
              >
                <Sparkles className="w-3 h-3 text-[#F3D27A]" />
                <span>Sauver</span>
              </button>
            ) : (
              <span className="text-[10px] font-bold text-[#1D3B31] bg-[#EEF6F3] px-2 py-0.5 rounded-full border border-[#21463A]/25">
                Invité
              </span>
            )}

            <button
              type="button"
              onClick={() => setMobileGameMenuOpen(!mobileGameMenuOpen)}
              className="p-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#DFECE7] border border-[#21463A]/20 text-[#1D3B31] active:scale-95 transition-all cursor-pointer shadow-2xs flex items-center justify-center"
              aria-label="Menu mobile du jeu"
              title="Menu du jeu"
            >
              {mobileGameMenuOpen ? <X className="w-4 h-4 text-[#1D3B31]" /> : <MoreVertical className="w-4 h-4 text-[#1D3B31]" />}
            </button>
          </div>
        </div>

        {/* MOBILE DROPDOWN MENU */}
        {mobileGameMenuOpen && (
          <div className="md:hidden border border-[#C99A3B]/45 bg-[#FAF6EE]/98 backdrop-blur-md px-3.5 py-3 shadow-xl animate-fade-in space-y-2 mt-2 rounded-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5DDD0]">
              <div className="flex items-center gap-2 truncate">
                <span className="text-base">{tokens.themeEmoji}</span>
                <span className="text-xs font-black text-[#1D3B31] truncate">{game.title}</span>
              </div>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                currentUserEmail 
                  ? (isSubscriber ? 'bg-[#FBF2E1] text-[#7D5817] border border-[#C99A3B]/60' : 'bg-[#EEF6F3] text-[#1D3B31] border border-[#21463A]/25')
                  : 'bg-[#EEF6F3] text-[#1D3B31] border border-[#21463A]/25'
              }`}>
                {currentUserEmail ? (isSubscriber ? '✉️ Mail Club Sticky' : `${tokens.themeEmoji} Gratuit`) : '👤 Invité'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5 pt-0.5">
              {isPlaying && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileGameMenuOpen(false);
                    handleResetGame();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#E5DDD0] text-[#1D3B31] text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer text-left"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                  <span>Recommencer la partie</span>
                </button>
              )}

              {!currentUserEmail && isPlaying && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileGameMenuOpen(false);
                    setShowSaveProgressModal(true);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-black flex items-center gap-2 transition-colors cursor-pointer text-left"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F3D27A] shrink-0" />
                  <span>Sauvegarder ma progression</span>
                </button>
              )}

              {currentUserEmail && handleOpenMemberDashboardWithFlush && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileGameMenuOpen(false);
                    handleOpenMemberDashboardWithFlush();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#E5DDD0] text-[#1D3B31] text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer text-left"
                >
                  <span>{tokens.giftEmoji} Mes Jeux Débloqués</span>
                </button>
              )}

              {onToggleClubAccess && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileGameMenuOpen(false);
                    onToggleClubAccess(game);
                  }}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-black flex items-center gap-2 transition-colors cursor-pointer text-left ${
                    game.accessType === 'members'
                      ? 'bg-[#B82E3D]/12 text-[#8E202C] border border-[#B82E3D]/35'
                      : game.accessType === 'subscribers'
                      ? 'bg-[#FBF2E1] text-[#7D5817] border border-[#C99A3B]/55'
                      : 'bg-[#EEF6F3] text-[#1D3B31] border border-[#21463A]/25'
                  }`}
                >
                  <span>
                    {game.accessType === 'members' ? '👑 Accès : Mail Club Sticky' : game.accessType === 'subscribers' ? '✉️ Accès : Mail Club Sticky' : `${tokens.themeEmoji} Accès : Gratuit`}
                  </span>
                </button>
              )}

              {handleBackToPortalWithFlush && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileGameMenuOpen(false);
                    handleBackToPortalWithFlush();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#E5DDD0] text-[#1D3B31] text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer text-left"
                >
                  <Home className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                  <span>Retourner à l'accueil des jeux</span>
                </button>
              )}

              {currentUserEmail && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileGameMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full py-2 px-3 rounded-xl hover:bg-[#FDF2F2] text-[#B82E3D] text-xs font-bold flex items-center gap-2 transition-colors text-left cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                  <span>Se déconnecter</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* GUIRLANDE DE SAPIN DE NOËL VISIBLE SUR TOUS LES JEUX */}
      {!isFullScreen && <FestivePineGarland />}

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-1.5 py-2 sm:p-6 md:p-8 flex flex-col items-center justify-start my-auto">
        {/* DIRECT-LINK ACCESS / UNLOCK GUARD (SEQUEL & ADVENTURE PROTECTION) */}
        {!directAccessResult.allowed ? (
          <div className="relative overflow-hidden max-w-lg w-full bg-[#FAF6EE] border-2 border-[#C99A3B]/60 rounded-[28px] shadow-[0_14px_34px_rgba(29,59,49,0.12)] text-center animate-fade-in my-auto">
            <ChaletAwningStrip />
            <HollySprigCorner className="top-11 right-3 opacity-85" />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="w-16 h-16 bg-[#21463A] text-[#F3D27A] rounded-3xl flex items-center justify-center mx-auto shadow-inner border-2 border-[#C99A3B]/60">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <p className="text-[11px] font-black uppercase tracking-widest text-[#B82E3D]">
                  Étape verrouillée
                </p>
                <h2 className="text-xl sm:text-2xl font-black text-[#1D3B31]">
                  {game.title}
                </h2>
                <p className="text-sm text-[#5C534A] font-medium leading-relaxed">
                  {directAccessResult.reason || 'Tu dois d’abord remplir la condition de déblocage pour accéder à ce jeu.'}
                </p>
              </div>

              {directAccessResult.needsPassword && directAccessResult.lockedAdventure && directAccessResult.lockedStep && onUnlockAdventureStepPassword && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const ok = onUnlockAdventureStepPassword(
                      directAccessResult.lockedAdventure!.id,
                      directAccessResult.lockedStep!.id,
                      lockPasswordInput
                    );
                    if (!ok) {
                      setLockPasswordError('Ce n’est pas le bon mot de passe. Vérifie tes indices !');
                    } else {
                      setLockPasswordError(null);
                      setLockPasswordInput('');
                    }
                  }}
                  className="bg-white border border-[#C99A3B]/45 rounded-2xl p-4 space-y-3 text-left"
                >
                  <label className="block text-xs font-black text-[#1D3B31] flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#B82E3D]" />
                    <span>Entre le mot de passe secret</span>
                  </label>
                  {directAccessResult.passwordHint && (
                    <p className="text-xs text-[#8C641D] italic">
                      Indice : {directAccessResult.passwordHint}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={lockPasswordInput}
                      onChange={(e) => setLockPasswordInput(e.target.value)}
                      placeholder="Tape ton code..."
                      className="flex-1 px-3.5 py-2.5 bg-[#FAF6EE] border border-[#C99A3B]/50 rounded-xl text-sm font-bold text-[#1D3B31]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] text-xs font-black cursor-pointer"
                    >
                      Débloquer
                    </button>
                  </div>
                  {lockPasswordError && (
                    <p className="text-xs font-bold text-[#B82E3D]">{lockPasswordError}</p>
                  )}
                </form>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {directAccessResult.parentGame && onNavigateToGame && (
                  <button
                    type="button"
                    onClick={() => onNavigateToGame(directAccessResult.parentGame!)}
                    className="px-5 py-3 rounded-2xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs sm:text-sm font-black cursor-pointer transition-all active:scale-95"
                  >
                    Jouer à « {directAccessResult.parentGame.title} »
                  </button>
                )}
                {directAccessResult.lockedAdventure && onOpenAdventure && (
                  <button
                    type="button"
                    onClick={() => onOpenAdventure(directAccessResult.lockedAdventure!.id)}
                    className="px-5 py-3 rounded-2xl bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] text-xs sm:text-sm font-black cursor-pointer transition-all active:scale-95 inline-flex items-center gap-2"
                  >
                    <Compass className="w-4 h-4 text-[#F3D27A]" />
                    <span>Voir l’aventure</span>
                  </button>
                )}
                {onBackToPortal && (
                  <button
                    type="button"
                    onClick={onBackToPortal}
                    className="px-5 py-3 rounded-2xl bg-white hover:bg-[#EEF6F3] border border-[#C99A3B]/45 text-[#1D3B31] text-xs sm:text-sm font-black cursor-pointer"
                  >
                    Retour au Salon de jeux
                  </button>
                )}
              </div>
            </div>
            <CandyCaneRibbonTrim />
          </div>
        ) : game.isDraft && !isAdminEmail(currentUserEmail) && !(activeAdventure && !activeAdventure.isDraft) ? (
          <div className="relative overflow-hidden max-w-md w-full bg-[#FAF6EE] border-2 border-[#C99A3B]/50 rounded-[28px] shadow-[0_14px_34px_rgba(29,59,49,0.10)] text-center animate-fade-in my-auto">
            <ChaletAwningStrip />
            <HollySprigCorner className="top-11 right-3 opacity-85" />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="w-14 h-14 bg-[#21463A] text-[#FAF6EE] rounded-2xl flex items-center justify-center text-2xl mx-auto shadow-inner border border-[#C99A3B]/55">
                {tokens.themeEmoji}
              </div>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#EEF6F3] text-[#1D3B31] border border-[#21463A]/20 text-[10px] font-black uppercase tracking-wider">
                  <span>Brouillon en préparation</span>
                </div>
                <h2 className="text-xl font-black text-[#1D3B31]">{game.title}</h2>
                <p className="text-xs text-[#5C534A] font-medium leading-relaxed">
                  Ce jeu est actuellement en cours de préparation par l'équipe et n'est pas encore accessible au public.
                </p>
              </div>
              {onBackToPortal && (
                <button
                  type="button"
                  onClick={onBackToPortal}
                  className="w-full py-3 bg-[#B82E3D] hover:bg-[#9C2331] text-white font-black rounded-xl text-xs sm:text-sm shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Retourner à l'accueil des jeux</span>
                </button>
              )}
            </div>
          </div>
        ) : !isPublicGame(game) && !isSubscriber && !isUnlocked && !isAdminEmail(currentUserEmail) ? (
          <div className="relative overflow-hidden max-w-md w-full bg-[#FAF6EE] border-2 border-[#C99A3B]/50 rounded-[28px] shadow-[0_14px_34px_rgba(29,59,49,0.10)] text-center animate-fade-in font-postal-sans">
            <ChaletAwningStrip />
            <HollySprigCorner className="top-11 right-3 opacity-85" />
            <div className="p-6 sm:p-8 space-y-5">
            <div className="w-12 h-12 bg-[#FAF4EA] text-[#8F2432] rounded-xl flex items-center justify-center mx-auto border border-[#DFC9AE]">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#C83E4D]">
                Réservé au Mail Club Sticky
              </p>
              <h2 className="font-editorial text-xl font-semibold text-[#1E1B18]">{game.title}</h2>
              <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed">
                Ce jeu est réservé aux membres du Mail Club Sticky. Abonne-toi ou débloque-le avec le code reçu dans ton courrier.
              </p>
            </div>

            {/* Lightly blurred thumbnail preview */}
            <div className="relative overflow-hidden rounded-xl border border-[#E5DDD0] my-2">
              <div className="blur-xs opacity-70 pointer-events-none">
                <GameThumbnailVignette game={game} />
              </div>
              <div className="absolute inset-0 bg-[#1E1B18]/25 backdrop-blur-2xs flex items-center justify-center">
                <span className="bg-white text-[#1E1B18] border border-[#E5DDD0] text-xs font-semibold px-3 py-1 rounded-lg shadow-xs flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#C83E4D]" />
                  <span>Membre Mail Club Sticky</span>
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div className="bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-3.5 text-left">
                <div className="text-xs font-semibold text-[#1E1B18] mb-1">
                  Tu as reçu un code avec ton courrier ?
                </div>
                <p className="text-[11px] text-[#5C534A] mb-2.5">
                  Saisis le code secret du pli pour ouvrir ce jeu immédiatement :
                </p>
                <form onSubmit={handleGateUnlock} className="flex gap-2">
                  <input
                    type="text"
                    value={gateCodeInput}
                    onChange={e => setGateCodeInput(e.target.value)}
                    placeholder="Ex: 178868"
                    className="flex-1 px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18] focus:outline-none focus:border-[#21463A] font-postal-mono uppercase"
                  />
                  <button
                    type="submit"
                    disabled={isGateUnlocking || !gateCodeInput.trim()}
                    className="px-3.5 py-2 bg-[#1E1B18] hover:bg-[#37322D] disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    {isGateUnlocking ? "..." : "Valider"}
                  </button>
                </form>
                {gateUnlockError && (
                  <div className="mt-2 text-[11px] font-medium text-[#991B1B]">
                    {gateUnlockError}
                  </div>
                )}
              </div>

              <a
                href="https://www.patreon.com/c/Stickyandkawaii62"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 bg-[#C83E4D] hover:bg-[#A9313F] text-white font-semibold rounded-xl text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Rejoindre le Mail Club Sticky</span>
                <ExternalLink className="w-4 h-4" />
              </a>

              {currentUserEmail ? (
                <button
                  onClick={onLogout}
                  className="w-full py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#5C534A] font-semibold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  Changer de compte
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (onOpenMemberDashboard) onOpenMemberDashboard();
                    else navigateToPath('/login');
                  }}
                  className="w-full py-2.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-[#1E1B18] font-semibold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  Déjà membre du Mail Club ? Me connecter
                </button>
              )}

              {onBackToPortal && (
                <button
                  onClick={onBackToPortal}
                  className="text-xs text-[#5C534A] hover:text-[#1E1B18] font-medium underline pt-1 block mx-auto cursor-pointer"
                >
                  Retourner au Salon des Jeux
                </button>
              )}
            </div>
            </div>
          </div>
        ) : resumePromptVisible && pendingResumeRecord && !gameResult ? (
          <div className="w-full max-w-2xl mx-auto space-y-4 my-auto py-4">
            <ResumeGamePromptCard
              adventureTitle={activeAdventure?.title || game.title}
              currentStepName={activeAdventure ? (activeAdventureStep?.titleOverride || game.title) : undefined}
              completedStepsCount={activeAdventure ? (activeAdventureProgress?.completedStepIds?.length || 0) : undefined}
              totalStepsCount={activeAdventure ? activeAdventure.steps.length : undefined}
              progressPercent={pendingResumeRecord.progressPercent}
              savedAt={pendingResumeRecord.savedAt}
              effectivePlaySeconds={pendingResumeRecord.effectivePlaySeconds}
              isGuest={!currentUserEmail}
              onResume={handleResumeSavedGame}
              onRestartConfirmed={handleRestartFromBeginning}
              restartButtonLabel={activeAdventure ? 'Recommencer cette étape' : 'Recommencer depuis le début'}
              confirmModalTitle={activeAdventure ? 'Recommencer cette étape ?' : 'Recommencer depuis le début ?'}
              confirmModalBody={
                activeAdventure
                  ? 'Attention : ta progression en cours sur ce mini-jeu sera effacée. Tes autres étapes et ton inventaire d’aventure restent conservés.'
                  : 'Attention : ta sauvegarde actuelle, tes réponses et ton avancement sur cette partie seront définitivement effacés.'
              }
            />
            <SaveStatusBadgeAndWarning
              isLoggedIn={Boolean(currentUserEmail)}
              status={saveStatus}
              onRetrySync={ownerKey !== 'guest' ? () => void syncCloudSavesForUser(ownerKey) : undefined}
            />
          </div>
        ) : !isPlaying && !currentUserEmail ? (
          /* 1. INITIAL ENTRY SCREEN: 2 CLEAR CHOICES ONLY (GUEST OR REGISTER/LOGIN) */
          <div className={`relative overflow-hidden max-w-xl w-full bg-gradient-to-b ${entryCardGrad} border-2 border-[#C99A3B]/55 rounded-[28px] shadow-[0_14px_34px_rgba(29,59,49,0.10)] text-center`}>
            <ChaletAwningStrip />
            <HollySprigCorner className="top-11 right-3 opacity-85" />
            <div className="p-6 sm:p-8 space-y-6">
              {/* Header / Game Summary */}
              <div className="space-y-2 text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#21463A] text-[#FAF6EE] border border-[#C99A3B]/50 text-[11px] font-black">
                  <span>{tokens.themeEmoji}</span>
                  <span>{category}</span> • <span>{game.gameType.toUpperCase()}</span>
                </div>
                <h1 className="text-2xl font-black text-[#1D3B31] leading-tight">{effectiveGameTitle}</h1>
                {(effectiveGameDescription || !resolvedGameTexts.showInvestigationInfoBox) && (
                  <p className="text-[#5C534A] text-xs sm:text-sm font-medium leading-relaxed whitespace-pre-line bg-[#FAF6EE] p-3.5 rounded-2xl border border-[#C99A3B]/35">
                    {effectiveGameDescription || "Jeu interactif exclusif du Club Sticky. Choisis ton mode de jeu ci-dessous pour démarrer !"}
                  </p>
                )}
                {resolvedGameTexts.showInvestigationInfoBox && (
                  <InvestigationInfoPanel
                    content={resolvedGameTexts.investigationInfo}
                    compact
                    collapsible={false}
                  />
                )}

                {/* Game Thumbnail Vignette */}
                <div className="pt-1">
                  <GameThumbnailVignette game={game} />
                </div>
              </div>

              {/* 2 DISTINCT MODES : GUEST OR MEMBER */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left pt-2">
                {/* MODE 1: GUEST */}
                <div className="bg-[#EEF6F3]/80 border border-[#21463A]/20 rounded-2xl p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-xs font-black text-[#1D3B31] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                      <User className="w-4 h-4 text-[#21463A]" />
                      <span>1. Jouer en Invité</span>
                    </div>
                    <p className="text-[11px] text-[#5C534A] font-medium leading-relaxed">
                      Joue immédiatement et librement sans création de compte.
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[#21463A]/15">
                    <button
                      onClick={handleStartGuest}
                      className="w-full py-2.5 bg-[#21463A] hover:bg-[#19362C] text-[#FAF6EE] border border-[#C99A3B]/45 font-extrabold rounded-xl text-xs transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current text-[#F3D27A]" />
                      <span>Lancer la partie</span>
                    </button>
                  </div>
                </div>

                {/* MODE 2: REGISTER / MEMBER */}
                <div className="bg-[#FAF6EE] border border-[#C99A3B]/45 rounded-2xl p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-xs font-black text-[#B82E3D] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#B82E3D]" />
                      <span>2. Connexion / Inscription</span>
                    </div>
                    <p className="text-[11px] text-[#5C534A] font-medium leading-relaxed">
                      Sauvegarde ce jeu et tes records dans ton espace membre.
                    </p>
                  </div>

                  <form onSubmit={handleMemberSubmit} className="space-y-2 pt-0.5">
                    {authError && (
                      <div className="bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold p-1.5 rounded-lg text-center space-y-1">
                        <div className="flex items-center justify-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{authError}</span>
                        </div>
                        {authError.includes('Firebase Auth') && typeof window !== 'undefined' && !['stickyandkawaii.eu', 'www.stickyandkawaii.eu', 'jeux.stickyandkawaii.eu'].includes(window.location.hostname) && (
                          <a
                            href={`https://stickyandkawaii.eu${window.location.pathname}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-block text-[#21463A] underline font-extrabold"
                          >
                            Ouvrir sur stickyandkawaii.eu →
                          </a>
                        )}
                      </div>
                    )}

                    <input
                      type="email"
                      value={emailInput}
                      onChange={e => { setEmailInput(e.target.value); setAuthError(null); }}
                      placeholder="Adresse e-mail..."
                      className="w-full bg-white border border-[#D6CEC2] rounded-xl px-2.5 py-1.5 text-[#1E1B18] placeholder-[#8A8177] text-[11px] font-bold focus:outline-none focus:border-[#21463A]"
                    />
                    <input
                      type="password"
                      value={passwordInput}
                      onChange={e => { setPasswordInput(e.target.value); setAuthError(null); }}
                      placeholder="Mot de passe..."
                      className="w-full bg-white border border-[#D6CEC2] rounded-xl px-2.5 py-1.5 text-[#1E1B18] placeholder-[#8A8177] text-[11px] font-bold focus:outline-none focus:border-[#21463A]"
                    />

                    <div className="flex items-center justify-between text-[10px] text-[#5C534A] font-bold px-1">
                      <button
                        type="button"
                        onClick={() => setIsRegistering(!isRegistering)}
                        className="text-[#B82E3D] hover:underline cursor-pointer"
                      >
                        {isRegistering ? "Déjà un compte ? Se connecter" : "Nouveau ? Créer un compte"}
                      </button>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2 bg-[#B82E3D] hover:bg-[#9C2331] text-white font-black rounded-xl text-xs shadow-2xs cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-1"
                    >
                      <span>{isRegistering ? `${tokens.themeEmoji} Créer mon compte gratuit` : "🔑 Se connecter"}</span>
                    </button>
                  </form>

                  <div className="flex items-center pt-1">
                    <div className="flex-1 border-t border-[#E5DDD0]"></div>
                    <span className="px-2 text-[9px] font-extrabold text-[#8A8177] uppercase tracking-wider">ou avec Google</span>
                    <div className="flex-1 border-t border-[#E5DDD0]"></div>
                  </div>

                  {/* Google Button as secondary */}
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="w-full bg-white hover:bg-[#FAF6EE] border border-[#D6CEC2] text-[#1E1B18] font-extrabold py-2 px-3 rounded-xl text-[11px] flex items-center justify-center gap-2 shadow-2xs transition-all active:scale-95 cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    <span>Continuer avec Google</span>
                  </button>
                </div>
              </div>

              {onBackToPortal && (
                <div className="pt-2 text-center border-t border-[#E5DDD0]">
                  <button
                    type="button"
                    onClick={onBackToPortal}
                    className="inline-flex items-center gap-2 text-xs text-[#5C534A] hover:text-[#1D3B31] font-extrabold px-4 py-2 rounded-xl hover:bg-[#EEF6F3] transition-all cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-[#B82E3D]" />
                    <span>Retourner à l'accueil des jeux</span>
                  </button>
                </div>
              )}
            </div>
            <CandyCaneRibbonTrim />
          </div>
        ) : null}

        {/* 2. LOGGED IN MEMBER BUT NOT YET PLAYING */}
        {!isPlaying && currentUserEmail && !resumePromptVisible && (
          <div className={`relative overflow-hidden max-w-md w-full bg-gradient-to-b ${entryCardGrad} border-2 border-[#C99A3B]/55 rounded-[28px] shadow-[0_14px_34px_rgba(29,59,49,0.10)] text-center`}>
            <ChaletAwningStrip />
            <HollySprigCorner className="top-11 right-3 opacity-85" />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="w-14 h-14 bg-[#21463A] text-[#F3D27A] border border-[#C99A3B]/60 rounded-2xl flex items-center justify-center text-2xl mx-auto shadow-inner">
                {tokens.themeEmoji}
              </div>
              <div>
                <h2 className="text-xl font-black text-[#1D3B31]">{game.title}</h2>
                <p className="text-xs text-[#5C534A] mt-1 font-medium leading-relaxed">
                  Connecté en tant que <strong className="text-[#B82E3D]">{currentUserEmail}</strong>.
                  Ce jeu est automatiquement enregistré dans tes jeux débloqués !
                </p>
              </div>

              <div className="pt-2 space-y-2">
                <button
                  onClick={() => {
                    setIsPlaying(true);
                    setGameResult(null);
                  }}
                  className="w-full py-3 bg-[#B82E3D] hover:bg-[#9C2331] text-white font-black rounded-2xl text-xs sm:text-sm shadow-sm cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Démarrer le jeu</span>
                </button>
                {handleOpenMemberDashboardWithFlush && (
                  <button
                    onClick={handleOpenMemberDashboardWithFlush}
                    className="w-full py-2.5 bg-[#EEF6F3] hover:bg-[#DFECE7] text-[#1D3B31] border border-[#21463A]/20 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
                  >
                    Voir tous mes jeux débloqués
                  </button>
                )}
              </div>
            </div>
            <CandyCaneRibbonTrim />
          </div>
        )}

        {/* 3. ACTIVE GAME PLAYING (GUEST OR LOGGED IN) */}
        {isPlaying && !resumePromptVisible && (
          <div className="w-full max-w-7xl space-y-4">
            {/* ACTIVE ADVENTURE TOP STRIP WITH INVENTORY ACCESS */}
            {activeAdventure && !isFullScreen && (
              <div className={`bg-gradient-to-r ${adventureStripGrad} text-[#FAF6EE] border-2 border-[#C99A3B]/60 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm max-w-7xl mx-auto`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Compass className="w-5 h-5 text-[#F3D27A] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-widest text-[#F3D27A]">
                      Aventure en cours
                    </p>
                    <p className="text-xs sm:text-sm font-black truncate">
                      {activeAdventure.title}
                      {activeAdventureStep && (
                        <span className="font-semibold text-[#FAF6EE]/80">
                          {' '}· Étape {activeAdventure.steps.findIndex((s) => s.id === activeAdventureStep.id) + 1}/{activeAdventure.steps.length}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openInventoryModal()}
                    className="px-3.5 py-2 rounded-xl bg-[#FAF6EE]/15 hover:bg-[#FAF6EE]/25 border border-[#F3D27A]/40 text-[#FAF6EE] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Backpack className="w-4 h-4 text-[#F3D27A]" />
                    <span>Inventaire ({resolvedAdventureItems.length})</span>
                  </button>
                  {handleOpenAdventureWithFlush && (
                    <button
                      type="button"
                      onClick={() => handleOpenAdventureWithFlush(activeAdventure.id)}
                      className="px-3.5 py-2 rounded-xl bg-[#F3D27A] hover:bg-[#E7C261] text-[#1D3B31] text-xs font-black cursor-pointer transition-colors"
                    >
                      Carnet d’aventure
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* SAVE STATUS INDICATOR & LOCAL/CLOUD WARNING */}
            {!gameResult && !isFullScreen && (
              <div className="max-w-7xl mx-auto">
                <SaveStatusBadgeAndWarning
                  isLoggedIn={Boolean(currentUserEmail)}
                  status={saveStatus}
                  onRetrySync={ownerKey !== 'guest' ? () => void syncCloudSavesForUser(ownerKey) : undefined}
                />
              </div>
            )}

            {/* GUEST BANNER WITH DIRECT BUTTONS TO SAVE PROGRESS AND RETURN HOME */}
            {!currentUserEmail && !gameResult && (
              <div className={`bg-gradient-to-r ${guestBannerGrad} border border-[#C99A3B]/50 rounded-2xl p-3 sm:px-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs animate-fade-in max-w-7xl mx-auto`}>
                <div className="flex items-center gap-2.5 text-left w-full sm:w-auto">
                  <div className="w-8 h-8 rounded-xl bg-[#21463A] text-[#F3D27A] border border-[#C99A3B]/60 flex items-center justify-center text-sm font-black shrink-0 shadow-2xs">
                    {tokens.themeEmoji}
                  </div>
                  <div>
                    <div className="text-xs font-black text-[#1D3B31] flex items-center gap-1.5">
                      <span>Partie en cours · {tokens.salonShortLabel} (Invité)</span>
                    </div>
                    <p className="text-[11px] text-[#5C534A] font-medium">
                      Ta progression est enregistrée sur cet appareil. Connecte-toi si tu veux la retrouver sur un autre appareil !
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {handleBackToPortalWithFlush && (
                    <button
                      type="button"
                      onClick={handleBackToPortalWithFlush}
                      className="flex-1 sm:flex-initial px-3.5 py-2 bg-white hover:bg-[#EEF6F3] border border-[#D6CEC2] text-[#1D3B31] text-xs font-black rounded-xl shadow-2xs transition-all active:scale-95 cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
                    >
                      <Home className="w-3.5 h-3.5 text-[#21463A]" />
                      <span>Retourner à l'accueil</span>
                    </button>
                  )}
                  <button
                    onClick={() => setShowSaveProgressModal(true)}
                    className="flex-1 sm:flex-initial px-4 py-2 bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-black rounded-xl shadow-2xs transition-all active:scale-95 cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#F3D27A]" />
                    <span>Sauvegarder</span>
                  </button>
                </div>
              </div>
            )}

            {/* UNIVERSAL CUSTOMIZABLE VICTORY SCREEN FOR ALL GAME MODELS */}
            {gameResult ? (() => {
              // Resolve next game & transition (Adventure step priority > game.sequel > game.victory.nextGameId)
              let resolvedNextStep = activeAdventure && activeAdventureStep
                ? getDefaultNextStepForStep(activeAdventure, activeAdventureStep.id)
                : undefined;
              const nextGameId = resolvedNextStep
                ? resolvedNextStep.gameId
                : (game.sequel?.enabled && game.sequel.nextGameId)
                ? game.sequel.nextGameId
                : game.victory?.nextGameId;
              const findGameByIdFlexible = (targetId?: string): GameItem | null => {
                if (!targetId) return null;
                const clean = targetId.trim().toLowerCase();
                const bare = clean.replace(/^game-/, '');
                const embedded = activeAdventure
                  ? ((activeAdventure as any).games || (activeAdventure as any).embeddedGames || [])
                  : [];
                const pool: GameItem[] = [...allGames, ...(Array.isArray(embedded) ? embedded : [])];
                return (
                  pool.find((g) => {
                    if (!g || !g.id) return false;
                    const gId = String(g.id).trim().toLowerCase();
                    const gShort = String(g.shortCode || '').trim().toLowerCase();
                    return gId === clean || gShort === clean || gId.replace(/^game-/, '') === bare;
                  }) || null
                );
              };
              const resolvedNextGame = nextGameId ? findGameByIdFlexible(nextGameId) : null;
              const nextScheduledAt =
                !resolvedNextStep && game.sequel?.availabilityMode === 'scheduled_date'
                  ? game.sequel.availableAt
                  : resolvedNextStep?.unlockCondition?.type === 'unlock_date'
                  ? resolvedNextStep.unlockCondition.unlockDate
                  : undefined;

              const gameRevealContent = (
                <>
                  {/* 1. NONOGRAM (MONOGRAMME) FINAL RESULT SHOWCASE */}
                  {game.gameType === 'nonogram' && (() => {
                    const solution: (number | boolean)[][] =
                      (game.data?.solution && Array.isArray(game.data.solution) && game.data.solution.length > 0)
                        ? game.data.solution
                        : (game.data?.grid && Array.isArray(game.data.grid) && game.data.grid.length > 0)
                        ? game.data.grid
                        : [];
                    if (solution.length === 0) return null;
                    const numRows = solution.length;
                    const numCols = solution[0]?.length || 5;
                    const pixelColor = game.data?.appearance?.color || game.data?.color || game.themeColor || '#8B5CF6';
                    const revealTitle = game.data?.revealTitle || game.title || 'Dessin Mystère';
                    const revealEmoji = game.data?.revealEmoji || '🎨';
                    return (
                      <div className="bg-gradient-to-br from-purple-50 via-pink-50/50 to-purple-50 border-2 border-purple-200 rounded-3xl p-5 sm:p-7 max-w-md mx-auto text-center space-y-4 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-600 text-white rounded-full text-xs font-black shadow-2xs">
                            <Sparkles className="w-3.5 h-3.5" /> Résultat Dévoilé
                          </span>
                          <span className="text-[11px] font-extrabold text-purple-700 bg-purple-100/80 px-2.5 py-1 rounded-lg">
                            Grille {numRows} × {numCols}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="text-3xl">{revealEmoji}</div>
                          <h3 className="text-lg font-black text-purple-950">{revealTitle}</h3>
                        </div>
                        <div className="flex justify-center py-2">
                          <div className="inline-block p-3 bg-white rounded-2xl border-2 border-purple-200 shadow-md">
                            <div className="grid gap-1 select-none" style={{ gridTemplateColumns: `repeat(${numCols}, minmax(0, 1fr))` }}>
                              {solution.map((row, r) =>
                                row.map((val, c) => (
                                  <div
                                    key={`nonogram-result-${r}-${c}`}
                                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-md ${Boolean(val) ? 'ring-1 ring-black/10' : 'bg-slate-100/60 border border-slate-200/50'}`}
                                    style={{ backgroundColor: Boolean(val) ? pixelColor : undefined }}
                                  />
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* 2. PUZZLE COULISSANT FINAL RESULT SHOWCASE */}
                  {game.gameType === 'slidingpuzzle' && (
                    <div className="bg-gradient-to-br from-sky-50 via-indigo-50/40 to-blue-50 border-2 border-sky-200 rounded-3xl p-5 max-w-md mx-auto text-center space-y-3 shadow-sm">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-sky-600 text-white rounded-full text-xs font-black">
                        <Sparkles className="w-3.5 h-3.5" /> Image reconstituée
                      </span>
                      <div
                        className="relative rounded-2xl overflow-hidden border-4 border-white shadow-xl bg-slate-900 max-w-xs sm:max-w-sm mx-auto select-none"
                        onContextMenu={(e) => e.preventDefault()}
                      >
                        <img
                          src={game.data?.imageUrl || '/assets/logo.png'}
                          alt={game.title}
                          draggable={false}
                          className="w-full h-auto object-contain max-h-72 mx-auto rounded-xl pointer-events-none"
                        />
                        <ProtectedWatermarkOverlay label="Sticky and Kawaii" showTag={false} />
                        <button
                          type="button"
                          onClick={() => setShowFullImageModal(true)}
                          className="absolute bottom-2.5 right-2.5 z-20 bg-black/75 hover:bg-black/90 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>Agrandir</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 3. MOTS MÊLÉS FINAL RESULT SHOWCASE */}
                  {game.gameType === 'wordsearch' && (() => {
                    const wordsList: string[] = Array.isArray(game.data?.words) ? game.data.words : [];
                    return (
                      <div className="bg-gradient-to-br from-emerald-50 via-teal-50/50 to-emerald-50 border-2 border-emerald-200 rounded-3xl p-5 max-w-lg mx-auto text-center space-y-3 shadow-sm">
                        <div className="flex flex-wrap gap-2 justify-center">
                          {wordsList.map((w, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-emerald-300 text-emerald-800 rounded-xl text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{w}</span>
                            </span>
                          ))}
                        </div>
                        {game.data?.hiddenWord && (
                          <div className="p-4 bg-gradient-to-r from-purple-50 via-pink-50/60 to-purple-50 border-2 border-purple-300 rounded-2xl text-center space-y-1.5">
                            <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 block">
                              Mot mystère découvert
                            </span>
                            <div className="text-2xl font-black text-purple-900 tracking-widest uppercase">
                              {game.data.hiddenWord}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* 4. PHRASE CODÉE / CRYPTOGRAMME FINAL RESULT SHOWCASE */}
                  {(game.gameType === 'coded_phrase' || game.gameType === 'cryptogram' || game.gameType === 'phrase') && (() => {
                    const phraseText = game.data?.text || game.data?.sentence || game.data?.phrase || '';
                    const phraseAuthor = game.data?.author || '';
                    if (!phraseText) return null;
                    return (
                      <div className="bg-gradient-to-br from-amber-50 via-orange-50/60 to-amber-50 border-2 border-amber-300 rounded-3xl p-5 max-w-xl mx-auto text-center space-y-2 shadow-sm">
                        <span className="text-[11px] font-black uppercase tracking-wider text-amber-800 block">
                          Phrase mystère reconstituée
                        </span>
                        <p className="text-base sm:text-lg font-black text-slate-900 tracking-wide leading-relaxed">
                          « {phraseText} »
                        </p>
                        {phraseAuthor && (
                          <p className="text-xs font-semibold text-amber-700 italic">— {phraseAuthor}</p>
                        )}
                      </div>
                    );
                  })()}

                  {/* 5. QUI SUIS-JE ? ANSWER REVEAL */}
                  {game.gameType === 'who_am_i' && game.data?.answer && (
                    <div className="bg-[#EEF6F3] border-2 border-[#21463A]/25 rounded-3xl p-5 max-w-lg mx-auto text-center space-y-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-[#21463A] block">
                        La réponse était
                      </span>
                      <div className="text-2xl font-black text-[#1D3B31]">{game.data.answer}</div>
                      {game.data?.solutionExplanation && (
                        <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed whitespace-pre-line pt-1">
                          {game.data.solutionExplanation}
                        </p>
                      )}
                    </div>
                  )}

                  {/* 6. LOGIGRAMME SOLUTION RECAP TABLE */}
                  {game.gameType === 'logigramme' &&
                    Array.isArray(game.data?.categories) &&
                    Array.isArray(game.data?.solution) &&
                    game.data.solution.length > 0 && (
                      <div className="bg-white border-2 border-[#D4E0DC] rounded-2xl overflow-hidden shadow-2xs">
                        <div className="px-4 py-2.5 bg-[#EEF6F3] border-b border-[#D4E0DC] flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black uppercase tracking-wider text-[#21463A]">
                            Tableau récapitulatif de l’enquête
                          </span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs sm:text-sm">
                            <thead>
                              <tr className="bg-[#FAF6EE] border-b border-[#D4E0DC]">
                                {game.data.categories.map((cat: any, cIdx: number) => (
                                  <th
                                    key={cIdx}
                                    className="px-3.5 py-2.5 font-bold text-[#1D3B31] whitespace-nowrap"
                                  >
                                    {cat.name}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {game.data.solution.map((row: Record<string, string>, rIdx: number) => (
                                <tr
                                  key={rIdx}
                                  className="border-b border-[#EEF6F3] last:border-b-0 odd:bg-white even:bg-[#FAF6EE]/35"
                                >
                                  {game.data.categories.map((cat: any, cIdx: number) => (
                                    <td
                                      key={cIdx}
                                      className={`px-3.5 py-2.5 whitespace-nowrap ${
                                        cIdx === 0
                                          ? 'font-bold text-[#21463A]'
                                          : 'text-[#395248]'
                                      }`}
                                    >
                                      {row[cat.name]}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                </>
              );

              return (
                <UniversalVictoryScreen
                  game={game}
                  playerName={resolvedPlayerDisplay}
                  userFirstName={userFirstName}
                  currentUserEmail={currentUserEmail}
                  stats={{
                    score: gameResult.score,
                    maxScore: gameResult.maxScore,
                    timeSpent: gameResult.timeSpent,
                    moves: gameResult.moves,
                    isTimeBasedGame,
                    isMoveBasedGame,
                    isWordSearch,
                    isCodedPhrase,
                    gameType: game.gameType,
                    bestScoreOfAllTime,
                    bestMovesOfAllTime,
                    bestTimeOfAllTime,
                    previousBestScore,
                    previousBestMoves,
                    previousBestTime,
                    isNewRecord: Boolean(isNewRecord),
                    isTiedRecord: Boolean(isTiedRecord),
                    isWorseThanBest: Boolean(isWorseThanBest),
                    isNewTimeRecord,
                    isTiedTimeRecord,
                    isSlowerThanBest,
                  }}
                  gameRevealContent={gameRevealContent}
                  nextGame={resolvedNextGame}
                  nextGameScheduledAt={nextScheduledAt}
                  activeAdventure={activeAdventure}
                  activeAdventureStep={activeAdventureStep}
                  collectedItemsCount={resolvedAdventureItems.length}
                  onOpenInventory={activeAdventure ? openInventoryModal : undefined}
                  onSelectBranchChoice={(choice: AdventureBranchChoice) => {
                    if (!activeAdventure || !activeAdventureStep) return;
                    if (onAdventureStepCompleted) {
                      onAdventureStepCompleted(
                        activeAdventure.id,
                        activeAdventureStep.id,
                        game.id,
                        choice.id,
                        choice.targetEndingId
                      );
                    }
                    if (choice.targetStepId) {
                      const targetStep = activeAdventure.steps.find((s) => s.id === choice.targetStepId);
                      const targetGame = targetStep ? findGameByIdFlexible(targetStep.gameId) : null;
                      if (targetStep && targetGame && handleNavigateToGameWithFlush) {
                        directNextStepGameIdRef.current = targetGame.id;
                        try {
                          sessionStorage.setItem('sticky_direct_next_step_game_id', targetGame.id);
                        } catch {}
                        handleNavigateToGameWithFlush(targetGame, {
                          adventureId: activeAdventure.id,
                          stepId: targetStep.id,
                        });
                      } else if (handleOpenAdventureWithFlush) {
                        handleOpenAdventureWithFlush(activeAdventure.id);
                      }
                    } else if (choice.targetEndingId && handleOpenAdventureWithFlush) {
                      handleOpenAdventureWithFlush(activeAdventure.id);
                    }
                  }}
                  onGoToNextGame={(target) => {
                    if (handleNavigateToGameWithFlush) {
                      directNextStepGameIdRef.current = target.id;
                      try {
                        sessionStorage.setItem('sticky_direct_next_step_game_id', target.id);
                      } catch {}
                      handleNavigateToGameWithFlush(
                        target,
                        activeAdventure && resolvedNextStep
                          ? { adventureId: activeAdventure.id, stepId: resolvedNextStep.id }
                          : undefined
                      );
                    }
                  }}
                  onOpenAdventure={handleOpenAdventureWithFlush}
                  onReplay={handleResetGame}
                  onBackToPortal={handleBackToPortalWithFlush}
                  onOpenMemberDashboard={handleOpenMemberDashboardWithFlush}
                  onOpenSaveProgress={!currentUserEmail ? () => setShowSaveProgressModal(true) : undefined}
                />
              );
            })() : (
              /* DEDICATED GAME PLAYERS */
              <div className="w-full relative">
                {/* MAIN GAME AREA */}
                <div className={`w-full mx-auto space-y-4 ${isFullScreen ? `fixed inset-0 z-[100] ${fullScreenBg} backdrop-blur-md p-4 overflow-auto flex flex-col items-center justify-center max-w-none` : 'max-w-7xl'}`}>
              {isFullScreen && (
                <div className="fixed top-4 right-4 sm:top-6 sm:right-6 z-[130] flex items-center gap-2 sm:gap-2.5">
                  {hasBriefingModalContent && (
                    <button
                      type="button"
                      onClick={() => setShowBriefingModal(true)}
                      className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-3 bg-[#FAF6EE]/95 hover:bg-[#F3EBD8] backdrop-blur-xl text-[#1D3B31] rounded-full transition-all shadow-2xl active:scale-95 border-2 border-[#C99A3B] text-xs sm:text-sm font-black cursor-pointer"
                      aria-label="Afficher les informations pour ton enquête"
                    >
                      <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-[#21463A]" />
                      <span className="hidden sm:inline">Infos enquête</span>
                      <span className="sm:hidden">Infos</span>
                    </button>
                  )}
                  {activeAdventure && (
                    <button
                      type="button"
                      onClick={() => openInventoryModal()}
                      className="inline-flex items-center gap-2 px-4 py-3 bg-[#21463A]/90 hover:bg-[#17332A] backdrop-blur-xl text-[#FAF6EE] rounded-full transition-all shadow-2xl active:scale-95 border-2 border-[#C99A3B]/80 text-xs sm:text-sm font-black cursor-pointer"
                    >
                      <Backpack className="w-4 h-4 sm:w-5 sm:h-5 text-[#F3D27A]" />
                      <span>Inventaire</span>
                      <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#F3D27A] text-[#1D3B31] text-[11px] font-black tabular-nums">
                        {resolvedAdventureItems.length}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsFullScreen(false)}
                    className="p-3.5 sm:p-4 bg-[#21463A]/85 hover:bg-[#B82E3D] backdrop-blur-xl rounded-full transition-all shadow-2xl active:scale-95 group border border-[#C99A3B]/60 cursor-pointer"
                    aria-label="Quitter le plein écran"
                  >
                    <X className="w-7 h-7 sm:w-8 sm:h-8 text-[#FAF6EE] group-hover:rotate-90 transition-transform" strokeWidth={3} />
                  </button>
                </div>
              )}

              {/* BEST RECORD / OBJECTIVE BADGE INTEGRATED INTO GAME BLOCK */}
              {!gameResult && !isFullScreen && (
                <div className="flex justify-center mb-1 animate-fade-in">
                  {activeAdventure ? (
                    <div className="flex items-center gap-2 bg-[#21463A] border-2 border-[#C99A3B]/65 px-5 py-2 rounded-full shadow-sm">
                      <Compass className="w-4 h-4 text-[#F3D27A] shrink-0" />
                      <span className="text-[#FAF6EE] font-black text-xs sm:text-sm">
                        {getGameTypeLabel(game.gameType)}
                        {activeAdventureStep ? ` · Étape ${activeAdventure.steps.findIndex((s) => s.id === activeAdventureStep.id) + 1}/${activeAdventure.steps.length}` : ''}
                      </span>
                    </div>
                  ) : isTimeBasedGame ? (
                    previousBestTime !== undefined ? (
                      <div className="flex items-center gap-2.5 bg-[#21463A] border-2 border-[#C99A3B]/70 px-5 py-2 rounded-full shadow-sm">
                        <span className="text-[#FAF6EE] font-black text-xs sm:text-sm">{tokens.themeEmoji} Meilleur temps :</span>
                        <span className="bg-[#B82E3D] text-white font-black text-xs sm:text-sm px-3.5 py-0.5 rounded-full shadow-xs font-mono border border-[#F3D27A]/40">
                          {formatGameDuration(previousBestTime)}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-[#21463A] border-2 border-[#C99A3B]/65 px-5 py-2 rounded-full shadow-sm">
                        <span className="text-[#FAF6EE] font-black text-xs sm:text-sm">
                          {tokens.themeEmoji} Objectif : {isCodedPhrase ? "Décoder la phrase le plus vite possible !" : "Trouver tous les mots le plus vite possible !"}
                        </span>
                      </div>
                    )
                  ) : isMoveBasedGame ? (
                    previousBestMoves !== undefined ? (
                      <div className="flex items-center gap-2.5 bg-[#21463A] border-2 border-[#C99A3B]/70 px-5 py-2 rounded-full shadow-sm">
                        <span className="text-[#FAF6EE] font-black text-xs sm:text-sm">👑 Meilleur record :</span>
                        <span className="bg-[#B82E3D] text-white font-black text-xs sm:text-sm px-3.5 py-0.5 rounded-full shadow-xs border border-[#F3D27A]/40">
                          {previousBestMoves} {game.gameType === 'secret_code' || game.gameType === 'digital_lock' ? 'tentative(s)' : game.gameType === 'maze' ? 'pas' : 'coups'}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-[#21463A] border-2 border-[#C99A3B]/65 px-5 py-2 rounded-full shadow-sm">
                        <span className="text-[#FAF6EE] font-black text-xs sm:text-sm">
                          {game.gameType === 'maze'
                            ? '🧭 Objectif : Atteindre la sortie en un minimum de pas !'
                            : game.gameType === 'digital_lock'
                            ? '🔐 Objectif : Retrouve la combinaison pour ouvrir le cadenas !'
                            : game.gameType === 'logigramme'
                            ? '🧩 Objectif : Résoudre la grille logique sans erreur !'
                            : game.gameType === 'nonogram'
                            ? '🎨 Objectif : Révéler le dessin mystère !'
                            : game.gameType === 'sudoku'
                            ? '🔢 Objectif : Compléter toute la grille de Sudoku !'
                            : `${tokens.themeEmoji} Objectif : Réussir en un minimum de ${game.gameType === 'secret_code' ? 'tentatives' : 'coups'} !`}
                        </span>
                      </div>
                    )
                  ) : (
                    historicalScores.length > 0 ? (
                      <div className="flex items-center gap-2.5 bg-[#21463A] border-2 border-[#C99A3B]/70 px-5 py-2 rounded-full shadow-sm">
                        <span className="text-[#FAF6EE] font-black text-xs sm:text-sm">👑 Meilleur score :</span>
                        <span className="bg-[#B82E3D] text-white font-black text-xs sm:text-sm px-3.5 py-0.5 rounded-full shadow-xs border border-[#F3D27A]/40">
                          {previousBestScore} pts
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-[#21463A] border-2 border-[#C99A3B]/65 px-5 py-2 rounded-full shadow-sm">
                        <span className="text-[#F3D27A] font-black text-xs sm:text-sm">⭐ {getGameTypeLabel(game.gameType)} · Premier essai !</span>
                      </div>
                    )
                  )}
                </div>
              )}

              <div key={`${game.id}-${activeAdventureStep?.id || 'std'}-${resetKey}`} className="relative group w-full flex flex-col items-center">
                <div className={`w-full transition-all duration-300 ${isGamePaused ? 'blur-md select-none pointer-events-none' : ''} ${isFullScreen ? 'max-w-3xl sm:max-w-4xl lg:max-w-6xl bg-[#FAF6EE] border-2 border-[#C99A3B]/60 rounded-[32px] shadow-2xl p-4 sm:p-8' : `sk-christmas-game-stage relative max-w-7xl bg-gradient-to-b ${stageGrad} border-2 border-[#C99A3B]/55 rounded-[28px] shadow-[0_14px_36px_rgba(29,59,49,0.10)] overflow-hidden`}`}>
                  {!isFullScreen && (
                    <>
                      <ChaletAwningStrip />
                      <HollySprigCorner className="top-10 right-3 opacity-85 z-10" />
                      <HollySprigCorner className="top-10 left-3 -scale-x-100 opacity-75 z-10 hidden sm:block" />
                      <div className="px-4 pt-3 pb-1 flex items-center justify-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#EEF6F3] border border-[#21463A]/20 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-[#21463A]">
                          {activeAdventure ? (
                            <>
                              <Compass className="w-3 h-3 text-[#8C641D]" />
                              <span>{activeAdventure.title} · {getGameTypeLabel(game.gameType)}</span>
                            </>
                          ) : (
                            <>
                              <span>{tokens.themeEmoji}</span>
                              <span>{getGameTypeLabel(game.gameType)} · Club Sticky</span>
                              <span>{tokens.themeEmoji}</span>
                            </>
                          )}
                        </span>
                      </div>
                    </>
                  )}
                  <div className={isFullScreen ? 'w-full' : 'px-2 sm:px-6 pb-5 sm:pb-7 pt-2'}>
                  {isReadingBriefing && activeAdventure ? (
                    <AdventureStepReadingCard
                      adventureTitle={activeAdventure.title}
                      stepTitle={effectiveGameTitle}
                      gameTypeLabel={getGameTypeLabel(game.gameType)}
                      stepIndex={
                        activeAdventureStep
                          ? activeAdventure.steps.findIndex((s) => s.id === activeAdventureStep.id)
                          : undefined
                      }
                      totalSteps={activeAdventure.steps.length}
                      narrativeIntro={resolvedGameTexts.narrativeIntro}
                      investigationInfo={resolvedGameTexts.investigationInfo}
                      inventoryCount={resolvedAdventureItems.length}
                      onStartStep={() => setIsReadingBriefing(false)}
                      onOpenInventory={() => openInventoryModal()}
                    />
                  ) : (
                  <>
                  {resolvedGameTexts.showInvestigationInfoBox && (
                    <div className={isFullScreen ? 'mb-3 sm:mb-4 max-w-3xl mx-auto' : 'mb-4 max-w-4xl mx-auto'}>
                      <InvestigationInfoPanel
                        content={resolvedGameTexts.investigationInfo}
                        compact={isFullScreen}
                      />
                    </div>
                  )}
                  {game.gameType === 'wordsearch' && (
                    <WordSearchPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      allowPngDownload={game.settings?.allowPngDownload ?? true}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'quiz' && (
                    <QuizPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'hangman' && (
                    <HangmanPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'memory' && (
                    <MemoryPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      playerName={userFirstName}
                      isFullScreen={isFullScreen}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'scramble' && (
                    <ScramblePlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'flashcards' && (
                    <FlashcardPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'crossword' && (
                    <CrosswordPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'slidingpuzzle' && (
                    <SlidingPuzzlePlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'fortune_wheel' && (
                    <FortuneWheelPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      gameId={game.id}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                      userScope={ownerKey}
                    />
                  )}
                  {game.gameType === 'nonogram' && (
                    <NonogramPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      allowPngDownload={game.settings?.allowPngDownload !== false}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'logigramme' && (
                    <LogigrammePlayer
                      gameId={game.id}
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      suppressDuplicateText={
                        resolvedGameTexts.showInvestigationInfoBox
                          ? resolvedGameTexts.investigationInfo
                          : ''
                      }
                      isInAdventure={Boolean(
                        activeAdventure || game.sequel?.nextGameId || game.victory?.nextGameId
                      )}
                      onComplete={(score, maxScore, timeSpent, extraStats) => {
                        if (activeAdventure || game.sequel?.nextGameId || game.victory?.nextGameId) {
                          handleComplete(score, maxScore, timeSpent, extraStats);
                          return;
                        }
                        const pausedSec = Math.floor(totalPausedMs / 1000);
                        const adjustedTimeSpent = timeSpent > 0 ? Math.max(1, timeSpent - pausedSec) : 0;
                        if (saveDebounceRef.current) {
                          window.clearTimeout(saveDebounceRef.current);
                          saveDebounceRef.current = null;
                        }
                        const snap = latestSnapshotRef.current;
                        saveUniversalGameProgress(
                          {
                            ownerKey,
                            gameId: game.id,
                            gameType: game.gameType,
                            gameTitle: game.title,
                            selectedDifficulty: snap?.selectedDifficulty,
                            effectivePlaySeconds: Math.max(effectivePlaySecondsRef.current, adjustedTimeSpent),
                            progressPercent: 100,
                            completed: true,
                            enteredResponses: snap?.enteredResponses,
                            discoveredHints: snap?.discoveredHints,
                            usedHints: snap?.usedHints,
                            collectedItems: snap?.collectedItems,
                            gameState: snap?.gameState || {},
                            schemaFingerprint,
                          },
                          { immediateCloudSync: true }
                        );
                        onGameCompleted(score, maxScore, adjustedTimeSpent, extraStats?.moves);
                      }}
                      onBackToPortal={handleBackToPortalWithFlush}
                      isPaused={effectiveGamePaused}
                      allowPngDownload={game.settings?.allowPngDownload !== false}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                      userScope={ownerKey}
                    />
                  )}
                  {game.gameType === 'takuzu' && (
                    <TakuzuPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'kakuro' && (
                    <KakuroPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'secret_code' && (
                    <SecretCodePlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'digital_lock' && (
                    <DigitalLockPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                      onOpenInventory={activeAdventure ? () => openInventoryModal() : undefined}
                      inventoryCount={resolvedAdventureItems.length}
                    />
                  )}
                  {(game.gameType === 'maze' || game.gameType === 'maze_quiz') && (
                    <MazePlayer
                      gameId={game.id}
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      onBackToPortal={handleBackToPortalWithFlush}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      hideVictoryOverlay={true}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                      userScope={ownerKey}
                    />
                  )}
                  {game.gameType === 'odd_one_out' && (
                    <OddOneOutPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'hidden_objects' && (
                    <HiddenObjectsPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'sudoku' && (
                    <SudokuPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'spot_difference' && (
                    <SpotDifferencePlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'cryptogram' && (
                    <CryptogramPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {(game.gameType === 'coded_phrase' || game.gameType === 'phrase') && (
                    <CodedPhrasePlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      isFullScreen={isFullScreen}
                      allowPngDownload={game.settings?.allowPngDownload !== false}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'text_ajoure' && (
                    <div className="space-y-4">
                      {effectiveGameDescription?.trim() && (
                        <div className="max-w-3xl mx-auto text-center space-y-1">
                          <h2 className="text-xl sm:text-2xl font-black text-[#1D3B31]">{effectiveGameTitle}</h2>
                          <p className="text-xs sm:text-sm text-[#4A4138] leading-relaxed whitespace-pre-line">
                            {effectiveGameDescription}
                          </p>
                        </div>
                      )}
                      <TextAjoureEditor
                        data={game.data}
                        setData={() => {}}
                      />
                    </div>
                  )}
                  {game.gameType === 'fenetres' && (
                    <FenetresPlayer
                      gameData={game.data}
                      onComplete={handleComplete}
                    />
                  )}
                  {game.gameType === 'logical_sequence' && (
                    <LogicSequencePlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'true_false' && (
                    <TrueFalsePlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'who_am_i' && (
                    <WhoAmIPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      onBackToPortal={handleBackToPortalWithFlush}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'association' && (
                    <AssociationPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'battleship' && (
                    <BattleshipPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'magic_square' && (
                    <MagicSquarePlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'hitori' && (
                    <HitoriPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'futoshiki' && (
                    <FutoshikiPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'hashi' && (
                    <HashiPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'slitherlink' && (
                    <SlitherlinkPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {game.gameType === 'shadow_match' && (
                    <ShadowMatchPlayer
                      gameData={game.data}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  {['categorization', 'mathpuzzle', 'sorting', 'decomposer', 'bingo', 'typing', 'acrostic', 'phrase', 'strands', 'treasure_hunt'].includes(game.gameType) && (
                    <QuizPlayer
                      gameData={{
                        questions: [
                          {
                            question: `Valider ta participation au jeu "${game.title}" (${game.gameType})`,
                            options: ["Terminer la partie avec succès", "Enregistrer mon score", "Valider", "Terminer"],
                            correctIndex: 0,
                            explanation: "Partie complétée en ligne avec succès !"
                          }
                        ]
                      }}
                      title={effectiveGameTitle}
                      description={effectiveGameDescription}
                      onComplete={handleComplete}
                      isPaused={effectiveGamePaused}
                      initialSavedState={activeInitialSavedState}
                      onSaveStateChange={handlePlayerSaveSnapshot}
                    />
                  )}
                  </>
                  )}
                  </div>
                  {!isFullScreen && <CandyCaneRibbonTrim />}
                </div>

                {/* TOOLBAR DESSOUS DE JEU : Recommencer, Accueil, Plein écran, Sauvegarder */}
                {!gameResult && !isReadingBriefing && (
                  <div className="mt-5 w-full flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-5 bg-[#FAF6EE] border border-[#C99A3B]/45 rounded-2xl shadow-2xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetGame}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#EEF6F3] text-[#1D3B31] text-xs font-bold rounded-xl border border-[#D6CEC2] transition-colors shadow-2xs cursor-pointer active:scale-95"
                        title="Recommencer ce jeu depuis le début"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#21463A]" />
                        <span>Recommencer</span>
                      </button>

                      {handleBackToPortalWithFlush && (
                        <button
                          type="button"
                          onClick={handleBackToPortalWithFlush}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#EEF6F3] text-[#1D3B31] text-xs font-bold rounded-xl border border-[#D6CEC2] transition-colors shadow-2xs cursor-pointer active:scale-95"
                          title="Retourner à l'accueil"
                        >
                          <Home className="w-3.5 h-3.5 text-[#B82E3D]" />
                          <span>Retour à l'accueil</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!currentUserEmail && (
                        <button
                          type="button"
                          onClick={() => setShowSaveProgressModal(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-bold rounded-xl border border-[#F3D27A]/40 transition-colors shadow-2xs cursor-pointer active:scale-95"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#F3D27A]" />
                          <span className="hidden sm:inline">Sauvegarder ma progression</span>
                          <span className="sm:hidden">Sauvegarder</span>
                        </button>
                      )}

                      {!isFullScreen && (game.gameType === 'slidingpuzzle' || game.gameType === 'memory' || game.gameType === 'hidden_objects' || game.gameType === 'spot_difference') && (
                        <button
                          onClick={() => setIsFullScreen(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-[#EEF6F3] text-[#1D3B31] text-xs font-bold rounded-xl border border-[#D6CEC2] shadow-2xs cursor-pointer active:scale-95"
                        >
                          <Maximize2 className="w-3.5 h-3.5 text-[#21463A]" />
                          <span>Plein écran</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PAUSE OVERLAY */}
        {isGamePaused && (
          <div className="absolute inset-0 bg-[#FAF6EE]/85 backdrop-blur-xs rounded-3xl z-40 flex flex-col items-center justify-center p-6 text-center space-y-6 animate-fade-in shadow-inner border-2 border-[#C99A3B]/50">
            <div className="w-16 h-16 bg-[#21463A] border border-[#C99A3B]/60 rounded-2xl flex items-center justify-center text-3xl shadow-xs text-[#F3D27A] animate-pulse">
              ⏸️
            </div>
            <div className="space-y-1 max-w-xs">
              <h3 className="text-lg font-black text-[#1D3B31]">Partie en pause</h3>
              <p className="text-xs text-[#5C534A] font-medium leading-relaxed">
                Le chronomètre est suspendu. Reprends le jeu à tout moment pour continuer !
              </p>
            </div>

            {historicalScores.length > 0 && (
              <div className="bg-[#EEF6F3] border border-[#21463A]/20 px-4 py-2.5 rounded-xl text-left max-w-xs w-full flex items-center gap-3">
                <div className="w-8 h-8 bg-[#21463A] text-[#F3D27A] rounded-lg flex items-center justify-center text-sm shadow-2xs">
                  👑
                </div>
                <div>
                  <div className="text-[9px] uppercase font-black tracking-wider text-[#21463A] leading-none">Ton record actuel</div>
                  <div className="text-xs font-black text-[#1D3B31] mt-0.5">{previousBestScore} points</div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleTogglePause}
              className="px-6 py-2.5 bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-black rounded-xl shadow-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current text-white" />
              <span>Reprendre la partie</span>
            </button>
          </div>
        )}
      </div>
    )}

        {/* INVITATION À REJOINDRE LE MAIL CLUB STICKY */}
        {!isSubscriber && (
          <div className={`mt-8 w-full max-w-4xl mx-auto relative overflow-hidden bg-gradient-to-b ${inviteCardGrad} border-2 border-[#C99A3B]/45 rounded-[24px] shadow-[0_10px_28px_rgba(29,59,49,0.08)] font-postal-sans`}>
            <CandyCaneRibbonTrim />
            <HollySprigCorner className="top-3 right-3 opacity-80" />
            <div className="p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
              <div className="shrink-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-2 border-[#C99A3B]/65 bg-[#21463A] flex items-center justify-center shadow-sm">
                  <svg viewBox="0 0 64 64" className="w-14 h-14 sm:w-16 sm:h-16" aria-hidden="true">
                    <rect x="8" y="16" width="48" height="34" rx="6" fill={tokens.creamHex} stroke={tokens.borderHex} strokeWidth="2.4" />
                    <path d="M10 18 L32 35 L54 18" fill="none" stroke={tokens.borderHex} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="32" cy="34" r="7.5" fill={tokens.accentHex} stroke={tokens.creamHex} strokeWidth="1.5" />
                    <polygon points="32,29 33.4,32.2 36.8,32.5 34.2,34.7 35,38 32,36.2 29,38 29.8,34.7 27.2,32.5 30.6,32.2" fill={tokens.highlightHex} />
                    {siteTheme === 'noel' ? (
                      <>
                        <path d="M18 14 C15 9, 10 8, 7 11 C11 13, 14 15, 18 14 Z" fill="#3B8765" />
                        <path d="M46 14 C49 9, 54 8, 57 11 C53 13, 50 15, 46 14 Z" fill="#3B8765" />
                      </>
                    ) : (
                      <>
                        <circle cx="13" cy="12" r="2.2" fill={tokens.highlightHex} />
                        <circle cx="51" cy="12" r="2.2" fill={tokens.highlightHex} />
                      </>
                    )}
                  </svg>
                </div>
              </div>

              <div className="flex-1 space-y-2">
                <p className="text-xs font-semibold text-[#B82E3D]">
                  {siteTheme === 'noel'
                    ? '🎄 Le Mail Club Sticky · Courrier postal mensuel de Noël'
                    : `${tokens.themeEmoji} Le Mail Club Sticky · Courrier postal créatif mensuel`}
                </p>

                <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1D3B31]">
                  Tu as aimé ce jeu ? Rejoins le Mail Club Sticky !
                </h3>

                <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed max-w-xl">
                  Chaque mois, les membres reçoivent par la poste une enveloppe illustrée, des stickers exclusifs, la gazette imprimée et l’accès complet à tous les jeux du Club Sticky.
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                  <a
                    href="https://www.patreon.com/c/Stickyandkawaii62"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-5 bg-[#B82E3D] hover:bg-[#9C2331] text-white font-semibold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer shadow-2xs"
                  >
                    <Heart className="w-4 h-4" />
                    <span>Rejoindre le Mail Club Sticky</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>

                  {onBackToPortal && (
                    <button
                      type="button"
                      onClick={onBackToPortal}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-5 bg-[#EEF6F3] hover:bg-[#DFECE7] border border-[#21463A]/25 text-[#1D3B31] font-semibold rounded-xl text-xs sm:text-sm transition-colors cursor-pointer"
                    >
                      <Home className="w-4 h-4 text-[#21463A]" />
                      <span>Retourner au Salon</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer onAdminClick={() => setShowAdminLoginModal(true)} />

      {/* BOUTON REVENIR EN HAUT */}
      <ScrollToTopButton />

      {/* MODAL: SAUVEGARDER MA PROGRESSION (AVEC GOOGLE & EMAIL) */}
      {showSaveProgressModal && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in cursor-pointer"
          onClick={() => {
            setShowSaveProgressModal(false);
            setSaveModalError(null);
          }}
        >
          <div 
            className="max-w-md w-full bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#FFE3E8] relative space-y-4 cursor-default"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => {
                setShowSaveProgressModal(false);
                setSaveModalError(null);
              }}
              className="absolute top-4 right-4 w-8 h-8 bg-stone-100 hover:bg-stone-200 text-slate-600 rounded-full font-bold flex items-center justify-center cursor-pointer transition-colors"
            >
              ✕
            </button>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-2xl font-black shrink-0 shadow-inner">
                💾
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-800 leading-tight">
                  Sauvegarder ma progression
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  {saveModalIsRegister 
                    ? "Crée ton compte pour enregistrer tes parties et tes scores." 
                    : "Connecte-toi ou crée ton compte pour enregistrer tes scores."}
                </p>
              </div>
            </div>

             <form onSubmit={handleSaveProgressSubmit} className="space-y-3 pt-1">
              {saveModalError && (
                <div className="bg-red-50 border border-red-200 text-red-600 text-xs font-bold p-2.5 rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{saveModalError}</span>
                </div>
              )}

              <div className="space-y-1 text-left">
                <label className="text-[11px] font-black text-slate-600 uppercase tracking-wider">
                  Ton Adresse E-mail
                </label>
                <input
                  type="email"
                  required
                  value={saveModalEmail}
                  onChange={e => { setSaveModalEmail(e.target.value); setSaveModalError(null); }}
                  placeholder="exemple@email.com"
                  className="w-full bg-[#FFFBFB] border border-[#FFE3E8] rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#FF758F] shadow-2xs"
                />
              </div>

              <div className="space-y-1 text-left">
                <label className="text-[11px] font-black text-slate-600 uppercase tracking-wider">
                  Ton Mot de Passe
                </label>
                <input
                  type="password"
                  required
                  value={saveModalPassword}
                  onChange={e => { setSaveModalPassword(e.target.value); setSaveModalError(null); }}
                  placeholder="••••••••"
                  className="w-full bg-[#FFFBFB] border border-[#FFE3E8] rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#FF758F] shadow-2xs"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 font-bold px-1 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSaveModalIsRegister(!saveModalIsRegister);
                    setSaveModalError(null);
                  }}
                  className="text-[#E11D48] hover:underline cursor-pointer font-extrabold"
                >
                  {saveModalIsRegister ? "Déjà un compte ? Se connecter" : "Nouveau ? Créer un compte"}
                </button>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-md cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2 mt-2"
              >
                <Sparkles className="w-4 h-4 text-white" />
                <span>
                  {saveModalIsRegister ? "Créer mon compte & Sauvegarder" : "Connexion & Sauvegarder"}
                </span>
              </button>
            </form>

            {/* GOOGLE SIGN IN BUTTON AS SECONDARY OPTION */}
            <div className="pt-2">
              <div className="flex items-center my-3">
                <div className="flex-1 border-t border-stone-200"></div>
                <span className="px-3 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">ou avec Google</span>
                <div className="flex-1 border-t border-stone-200"></div>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full bg-white hover:bg-stone-50 border border-stone-300 text-slate-700 font-extrabold py-2.5 px-4 rounded-2xl text-xs flex items-center justify-center gap-3 shadow-2xs transition-all active:scale-95 cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                <span>Continuer avec Google</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN LOGIN MODAL */}
      {showAdminLoginModal && (
        <div 
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in cursor-pointer"
          onClick={() => setShowAdminLoginModal(false)}
        >
          <div 
            className="max-w-md w-full relative cursor-default"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setShowAdminLoginModal(false)}
              className="absolute -top-3 -right-3 w-8 h-8 bg-white text-slate-600 rounded-full font-bold shadow-md hover:bg-slate-100 flex items-center justify-center z-10 cursor-pointer"
            >
              ✕
            </button>
            <LoginScreen
              onLogin={(email) => {
                setShowAdminLoginModal(false);
                onLoginOrRegister(email, false);
              }}
              defaultRole="admin"
            />
          </div>
        </div>
      )}

      {/* FULLSCREEN IMAGE MODAL FOR PUZZLE RESULT */}
      {showFullImageModal && (
        <div 
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in select-none"
          onClick={() => setShowFullImageModal(false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div 
            className="relative max-w-3xl max-h-[90vh] bg-white rounded-3xl overflow-hidden shadow-2xl p-4 flex flex-col items-center select-none"
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="w-full flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-xl">🧩</span>
                <h3 className="font-extrabold text-slate-800 text-sm sm:text-base">{game.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFullImageModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div 
              className="mt-4 overflow-auto max-h-[75vh] flex items-center justify-center relative rounded-2xl overflow-hidden shadow-md group"
              onContextMenu={(e) => e.preventDefault()}
            >
              <img
                src={game.data?.imageUrl || '/assets/logo.png'}
                alt={game.title}
                draggable={false}
                className="max-h-[70vh] w-auto object-contain rounded-xl select-none pointer-events-none"
              />
              {/* Filigrane de protection Sticky & Kawaii */}
              <ProtectedWatermarkOverlay label="Sticky and Kawaii" showTag={true} />
            </div>
          </div>
        </div>
      )}
      {/* PERMANENT FLOATING ADVENTURE CONTROLS (ACCESSIBLE AT ALL TIMES, INCLUDING MAZE LOCAL FULLSCREEN) */}
      {activeAdventure && !showInventoryModal && !showBriefingModal && !isFullScreen && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[130] flex items-center gap-2">
          {hasBriefingModalContent && isPlaying && !isReadingBriefing && !gameResult && (
            <button
              type="button"
              onClick={() => setShowBriefingModal(true)}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-3 rounded-full bg-[#FAF6EE] hover:bg-[#F3EBD8] text-[#1D3B31] border-2 border-[#C99A3B] text-xs sm:text-sm font-black shadow-[0_10px_28px_rgba(20,40,32,0.28)] cursor-pointer transition-all active:scale-95"
              aria-label="Ouvrir les informations pour ton enquête"
              title="Informations pour ton enquête"
            >
              <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-[#21463A]" />
              <span className="hidden sm:inline">Infos enquête</span>
              <span className="sm:hidden">Infos</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openInventoryModal()}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#21463A] hover:bg-[#17332A] text-[#FAF6EE] border-2 border-[#C99A3B] text-xs sm:text-sm font-black shadow-[0_10px_28px_rgba(20,40,32,0.35)] cursor-pointer transition-all active:scale-95"
            aria-label={`Ouvrir l’inventaire (${resolvedAdventureItems.length} objets)`}
          >
            <Backpack className="w-4 h-4 sm:w-5 sm:h-5 text-[#F3D27A]" />
            <span>Inventaire</span>
            <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#F3D27A] text-[#1D3B31] text-[11px] font-black tabular-nums">
              {resolvedAdventureItems.length}
            </span>
          </button>
        </div>
      )}
      {/* ADVENTURE INVESTIGATION BRIEFING MODAL */}
      {showBriefingModal && hasBriefingModalContent && (
        <InvestigationBriefingModal
          title={effectiveGameTitle}
          narrativeIntro={resolvedGameTexts.narrativeIntro}
          investigationInfo={resolvedGameTexts.investigationInfo}
          areIdentical={resolvedGameTexts.areIdentical}
          onClose={() => setShowBriefingModal(false)}
        />
      )}
      {/* ADVENTURE INVENTORY MODAL */}
      {showInventoryModal && activeAdventure && (
        <AdventureInventoryModal
          adventureTitle={activeAdventure.title}
          items={resolvedAdventureItems}
          initialSelectedItemId={inventoryFocusItemId}
          onClose={() => {
            setShowInventoryModal(false);
            setInventoryFocusItemId(null);
          }}
        />
      )}
    </div>
  );
};
