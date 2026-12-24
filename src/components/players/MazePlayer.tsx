import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  RotateCcw,
  Clock,
  Footprints,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  LocateFixed,
  Eye,
  EyeOff,
  KeyRound,
  Flag,
  Sparkles,
  Compass,
  Trophy,
  AlertTriangle,
  Play,
  SlidersHorizontal,
  Move,
  Hand,
  Volume2,
  VolumeX,
  CheckCircle2,
  ArrowLeft as BackArrow,
  Star,
} from 'lucide-react';
import {
  MazeDifficulty,
  MAZE_DIFFICULTIES,
  MAZE_DIFFICULTY_META,
  MazePos,
  GeneratedMazeLayout,
  KEY_DOOR_PALETTE,
  TELEPORTER_PALETTE,
  parseAndValidateMazeData,
  generateVerifiedMaze,
  buildCustomGridLayout,
  getEffectiveTimeLimit,
  posKey,
  samePos,
  randomSeed,
} from '../../utils/mazeEngine';
import {
  MazeAssetBadge,
  getCanvasSpriteImage,
  getCanvasTextureImage,
} from '../../utils/mazeAssets';
import {
  drawScaledAsset,
  drawBackgroundLayer,
  drawBoardFrame,
  drawWallCell,
  drawPathCell,
  drawTrailCell,
  drawFogCell,
  drawAmbientEffectsOverlay,
} from '../../utils/mazeRenderer';

import { PlayerSaveSnapshot } from '../../types';

interface MazePlayerProps {
  gameId?: string;
  gameData: any;
  onComplete: (
    score: number,
    maxScore: number,
    timeSpent: number,
    extraStats?: { moves?: number; optimalMoves?: number; difficulty?: string }
  ) => void;
  onBackToPortal?: () => void;
  title: string;
  description: string;
  isPaused?: boolean;
  isFullScreen?: boolean;
  previewDifficulty?: MazeDifficulty;
  autoStart?: boolean;
  hideVictoryOverlay?: boolean;
  initialSavedState?: Record<string, any> | null;
  onSaveStateChange?: (snapshot: PlayerSaveSnapshot) => void;
  userScope?: string;
}

interface SavedMazeProgress {
  version: 2;
  difficulty: MazeDifficulty;
  seed: number;
  layout: GeneratedMazeLayout;
  playerPos: MazePos;
  visited: string[];
  revealed: string[];
  collectedIds: string[];
  keysOwned: string[];
  unlockedDoorIds: string[];
  discoveredSecrets: string[];
  activatedCheckpointIds: string[];
  lastCheckpoint: MazePos | null;
  moves: number;
  elapsedSeconds: number;
  savedAt: number;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function computeMazeZoomMetrics(
  viewW: number,
  viewH: number,
  rows: number,
  cols: number
) {
  const safeW = Math.max(240, viewW);
  const safeH = Math.max(240, viewH);
  const safeRows = Math.max(5, rows);
  const safeCols = Math.max(5, cols);
  const pad = safeW < 520 ? 12 : 24;
  const fitCell = Math.min((safeW - pad) / safeCols, (safeH - pad) / safeRows);
  const isCompactViewport = safeW < 520;
  const minReadableCell = isCompactViewport
    ? safeRows >= 31
      ? 20
      : safeRows >= 21
        ? 19
        : 18
    : safeRows >= 31
      ? 26
      : safeRows >= 21
        ? 24
        : 22;
  const baseCell = Math.max(fitCell, Math.min(34, minReadableCell));
  const fitZoom = Number(Math.min(1, Math.max(0.18, fitCell / baseCell)).toFixed(2));
  const minZoom = Number(Math.max(0.18, Math.min(0.55, fitZoom * 0.96)).toFixed(2));
  const minCellPx = Math.max(4, Math.min(10, fitCell * 0.95));
  return { fitCell, baseCell, fitZoom, minZoom, minCellPx };
}

function storageKey(gameId: string, diff: MazeDifficulty, userScope = 'guest'): string {
  const cleanScope = (userScope || 'guest').trim().toLowerCase() || 'guest';
  return `sk_maze_v2_${cleanScope}_${gameId}_${diff}`;
}

function loadSavedProgress(
  gameId: string,
  diff: MazeDifficulty,
  userScope = 'guest'
): SavedMazeProgress | null {
  try {
    const raw =
      localStorage.getItem(storageKey(gameId, diff, userScope)) ||
      (userScope === 'guest' ? localStorage.getItem(`sk_maze_v2_${gameId}_${diff}`) : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedMazeProgress;
    if (
      parsed &&
      parsed.version === 2 &&
      parsed.layout &&
      Array.isArray(parsed.layout.grid) &&
      parsed.playerPos
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveProgressToStorage(gameId: string, data: SavedMazeProgress, userScope = 'guest'): void {
  try {
    localStorage.setItem(storageKey(gameId, data.difficulty, userScope), JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

function clearSavedProgress(gameId: string, diff: MazeDifficulty, userScope = 'guest'): void {
  try {
    localStorage.removeItem(storageKey(gameId, diff, userScope));
    if (userScope === 'guest') {
      localStorage.removeItem(`sk_maze_v2_${gameId}_${diff}`);
    }
  } catch {
    // ignore
  }
}

// Gentle Web Audio synthesized cues (no external audio files needed)
function playTone(
  type: 'step' | 'collect' | 'key' | 'door' | 'portal' | 'secret' | 'checkpoint' | 'victory' | 'blocked',
  muted: boolean
) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const note = (freq: number, start: number, dur: number, vol = 0.06, oscType: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = oscType;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(vol, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    if (type === 'collect') {
      note(587.33, now, 0.11, 0.06, 'triangle');
      note(880, now + 0.07, 0.16, 0.07, 'triangle');
    } else if (type === 'key') {
      note(659.25, now, 0.09, 0.06, 'sine');
      note(987.77, now + 0.06, 0.14, 0.06, 'sine');
    } else if (type === 'door') {
      note(440, now, 0.08, 0.07, 'triangle');
      note(554.37, now + 0.06, 0.12, 0.07, 'triangle');
    } else if (type === 'portal') {
      note(523.25, now, 0.1, 0.05, 'sine');
      note(783.99, now + 0.06, 0.12, 0.05, 'sine');
      note(1046.5, now + 0.12, 0.18, 0.05, 'sine');
    } else if (type === 'secret') {
      note(392, now, 0.1, 0.05, 'triangle');
      note(659.25, now + 0.08, 0.16, 0.06, 'triangle');
    } else if (type === 'checkpoint') {
      note(523.25, now, 0.12, 0.05, 'sine');
      note(659.25, now + 0.09, 0.16, 0.05, 'sine');
    } else if (type === 'blocked') {
      note(165, now, 0.08, 0.04, 'triangle');
    } else if (type === 'victory') {
      note(523.25, now, 0.14, 0.07, 'triangle');
      note(659.25, now + 0.11, 0.14, 0.07, 'triangle');
      note(783.99, now + 0.22, 0.16, 0.07, 'triangle');
      note(1046.5, now + 0.34, 0.36, 0.08, 'triangle');
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // ignore audio restrictions
  }
}

export const MazePlayer: React.FC<MazePlayerProps> = ({
  gameId = 'maze_local',
  gameData,
  onComplete,
  onBackToPortal,
  title,
  description,
  isPaused = false,
  isFullScreen: parentFullScreen = false,
  previewDifficulty,
  autoStart = false,
  hideVictoryOverlay = false,
  initialSavedState = null,
  onSaveStateChange,
  userScope = 'guest',
}) => {
  const validation = useMemo(
    () => parseAndValidateMazeData(gameData, { title, description }),
    [gameData, title, description]
  );
  const config = validation.normalizedData;
  const theme = config.theme;
  const mechanics = config.mechanics;

  const effectiveDescription = useMemo(() => {
    return (description !== undefined ? description : config.introText || '').trim();
  }, [description, config.introText]);

  const hasValidInitialSave = Boolean(
    !autoStart &&
      initialSavedState &&
      initialSavedState.layout &&
      Array.isArray(initialSavedState.layout.grid) &&
      initialSavedState.playerPos
  );

  const [overrideInvalid, setOverrideInvalid] = useState(false);
  const [phase, setPhase] = useState<'SELECT' | 'PLAYING' | 'VICTORY' | 'TIMEOUT'>(() => {
    if (hasValidInitialSave && initialSavedState?.phase === 'PLAYING') return 'PLAYING';
    return autoStart ? 'PLAYING' : 'SELECT';
  });
  const [selectedDifficulty, setSelectedDifficulty] = useState<MazeDifficulty>(() => {
    if (
      hasValidInitialSave &&
      initialSavedState?.difficulty &&
      MAZE_DIFFICULTIES.includes(initialSavedState.difficulty)
    ) {
      return initialSavedState.difficulty;
    }
    return previewDifficulty || config.defaultDifficulty;
  });
  const [layout, setLayout] = useState<GeneratedMazeLayout | null>(() =>
    hasValidInitialSave ? (initialSavedState!.layout as GeneratedMazeLayout) : null
  );
  const [playerPos, setPlayerPos] = useState<MazePos>(() =>
    hasValidInitialSave ? initialSavedState!.playerPos : { r: 1, c: 1 }
  );
  const [visitedSet, setVisitedSet] = useState<Set<string>>(
    () => new Set(hasValidInitialSave && Array.isArray(initialSavedState?.visited) ? initialSavedState!.visited : [])
  );
  const [revealedSet, setRevealedSet] = useState<Set<string>>(
    () => new Set(hasValidInitialSave && Array.isArray(initialSavedState?.revealed) ? initialSavedState!.revealed : [])
  );
  const [collectedIds, setCollectedIds] = useState<Set<string>>(
    () => new Set(hasValidInitialSave && Array.isArray(initialSavedState?.collectedIds) ? initialSavedState!.collectedIds : [])
  );
  const [keysOwned, setKeysOwned] = useState<Set<string>>(
    () => new Set(hasValidInitialSave && Array.isArray(initialSavedState?.keysOwned) ? initialSavedState!.keysOwned : [])
  );
  const [unlockedDoorIds, setUnlockedDoorIds] = useState<Set<string>>(
    () => new Set(hasValidInitialSave && Array.isArray(initialSavedState?.unlockedDoorIds) ? initialSavedState!.unlockedDoorIds : [])
  );
  const [discoveredSecrets, setDiscoveredSecrets] = useState<Set<string>>(
    () => new Set(hasValidInitialSave && Array.isArray(initialSavedState?.discoveredSecrets) ? initialSavedState!.discoveredSecrets : [])
  );
  const [activatedCheckpoints, setActivatedCheckpoints] = useState<Set<string>>(
    () => new Set(hasValidInitialSave && Array.isArray(initialSavedState?.activatedCheckpointIds) ? initialSavedState!.activatedCheckpointIds : [])
  );
  const [lastCheckpoint, setLastCheckpoint] = useState<MazePos | null>(
    hasValidInitialSave ? initialSavedState?.lastCheckpoint || null : null
  );

  const [moves, setMoves] = useState(() =>
    hasValidInitialSave && typeof initialSavedState?.moves === 'number' ? initialSavedState.moves : 0
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    hasValidInitialSave && typeof initialSavedState?.elapsedSeconds === 'number'
      ? initialSavedState.elapsedSeconds
      : 0
  );
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [showTrail, setShowTrail] = useState(true);
  const [autoFollow, setAutoFollow] = useState(true);
  const [touchMode, setTouchMode] = useState<'swipe' | 'pan'>('swipe');
  const [showDpad, setShowDpad] = useState(true);
  const [muted, setMuted] = useState(false);
  const [localFullScreen, setLocalFullScreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [cameraOffset, setCameraOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [spriteVersion, setSpriteVersion] = useState(0);
  const [bgImageEl, setBgImageEl] = useState<HTMLImageElement | null>(null);
  const [showDiffSwitchConfirm, setShowDiffSwitchConfirm] = useState(false);
  const [savedRefreshTick, setSavedRefreshTick] = useState(0);

  const isEffectiveFullScreen = parentFullScreen || localFullScreen;

  // Refs for smooth 60fps canvas animation, hold-to-move, swipe, and pinch zoom
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);
  const activeDirRef = useRef<{ dr: number; dc: number } | null>(null);
  const animCameraRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const animPlayerRef = useRef<{ r: number; c: number }>({ r: 1, c: 1 });
  const touchStateRef = useRef<{
    mode: 'none' | 'swipe' | 'pan' | 'pinch';
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    pinchStartDist: number;
    pinchStartZoom: number;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
  });

  // Reset override if gameData changes
  useEffect(() => {
    setOverrideInvalid(false);
  }, [gameData]);

  // Load optional background image
  useEffect(() => {
    if (!theme.backgroundImageUrl) {
      setBgImageEl(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => setBgImageEl(img);
    img.onerror = () => setBgImageEl(null);
    img.src = theme.backgroundImageUrl;
  }, [theme.backgroundImageUrl]);

  // Preload visual sprites & textures for Canvas
  useEffect(() => {
    const bump = () => setSpriteVersion((v) => v + 1);
    getCanvasSpriteImage(theme.playerAsset, bump);
    getCanvasSpriteImage(theme.goalAsset, bump);
    if (mechanics.collectibles.asset) {
      getCanvasSpriteImage(mechanics.collectibles.asset, bump);
    }
    if (theme.decorAsset?.value) getCanvasSpriteImage(theme.decorAsset, bump);
    if (theme.keyAsset?.value) getCanvasSpriteImage(theme.keyAsset, bump);
    if (theme.doorAsset?.value) getCanvasSpriteImage(theme.doorAsset, bump);
    if (theme.obstacleAsset?.value) getCanvasSpriteImage(theme.obstacleAsset, bump);
    if (mechanics.keysAndDoors.keyAsset?.value) getCanvasSpriteImage(mechanics.keysAndDoors.keyAsset, bump);
    if (mechanics.keysAndDoors.doorAsset?.value) getCanvasSpriteImage(mechanics.keysAndDoors.doorAsset, bump);
    if (mechanics.obstacles.asset?.value) getCanvasSpriteImage(mechanics.obstacles.asset, bump);
    if (theme.wallTexture?.imageUrl) getCanvasTextureImage(theme.wallTexture.imageUrl, bump);
    if (theme.pathTexture?.imageUrl) getCanvasTextureImage(theme.pathTexture.imageUrl, bump);
  }, [
    theme.playerAsset,
    theme.goalAsset,
    theme.decorAsset,
    theme.keyAsset,
    theme.doorAsset,
    theme.obstacleAsset,
    theme.wallTexture?.imageUrl,
    theme.pathTexture?.imageUrl,
    mechanics.collectibles.asset,
    mechanics.keysAndDoors.keyAsset,
    mechanics.keysAndDoors.doorAsset,
    mechanics.obstacles.asset,
  ]);

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setStatusToast(null), 2600);
  }, []);

  // Compute revealed fog cells around a position
  const addFogReveal = useCallback(
    (center: MazePos, rows: number, cols: number, existing: Set<string>): Set<string> => {
      const rad = mechanics.fogOfWar.visionRadius || 3;
      const next = new Set(existing);
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (dr * dr + dc * dc <= rad * rad + 1) {
            const nr = center.r + dr;
            const nc = center.c + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
              next.add(posKey(nr, nc));
            }
          }
        }
      }
      return next;
    },
    [mechanics.fogOfWar.visionRadius]
  );

  // Start a new run or resume a saved one
  const startGameForDifficulty = useCallback(
    (diff: MazeDifficulty, options?: { resume?: boolean; useCustomGrid?: boolean }) => {
      setSelectedDifficulty(diff);
      setShowDiffSwitchConfirm(false);

      if (options?.resume) {
        const saved = loadSavedProgress(gameId, diff, userScope);
        if (saved) {
          setLayout(saved.layout);
          setPlayerPos(saved.playerPos);
          animPlayerRef.current = { ...saved.playerPos };
          setVisitedSet(new Set(saved.visited));
          setRevealedSet(new Set(saved.revealed));
          setCollectedIds(new Set(saved.collectedIds));
          setKeysOwned(new Set(saved.keysOwned));
          setUnlockedDoorIds(new Set(saved.unlockedDoorIds));
          setDiscoveredSecrets(new Set(saved.discoveredSecrets));
          setActivatedCheckpoints(new Set(saved.activatedCheckpointIds));
          setLastCheckpoint(saved.lastCheckpoint);
          setMoves(saved.moves);
          setElapsedSeconds(saved.elapsedSeconds);
          setAutoFollow(saved.layout.rows >= 21);
          setZoom(saved.layout.rows >= 31 ? 1.15 : 1);
          setCameraOffset({ x: 0, y: 0 });
          setPhase('PLAYING');
          return;
        }
      }

      clearSavedProgress(gameId, diff, userScope);

      let nextLayout: GeneratedMazeLayout;
      if (
        options?.useCustomGrid &&
        validation.mode === 'custom_grid' &&
        config.mazeGrid &&
        config.startPos &&
        config.goalPos
      ) {
        nextLayout = buildCustomGridLayout(
          config.mazeGrid,
          config.startPos,
          config.goalPos,
          mechanics,
          config.fixedSeed
        );
      } else {
        const seed =
          config.generationMode === 'fixed'
            ? (config.fixedSeed + MAZE_DIFFICULTIES.indexOf(diff) * 104729) >>> 0
            : randomSeed();
        const explicitSize =
          validation.status === 'adapted' &&
          typeof config.size === 'number' &&
          config.size >= 7 &&
          config.size <= 61 &&
          diff === config.defaultDifficulty
            ? config.size
            : undefined;
        nextLayout = generateVerifiedMaze(diff, mechanics, seed, explicitSize);
      }

      const initVisited = new Set<string>([posKey(nextLayout.startPos.r, nextLayout.startPos.c)]);
      const initRevealed = addFogReveal(
        nextLayout.startPos,
        nextLayout.rows,
        nextLayout.cols,
        new Set()
      );

      setLayout(nextLayout);
      setPlayerPos(nextLayout.startPos);
      animPlayerRef.current = { ...nextLayout.startPos };
      setVisitedSet(initVisited);
      setRevealedSet(initRevealed);
      setCollectedIds(new Set());
      setKeysOwned(new Set());
      setUnlockedDoorIds(new Set());
      setDiscoveredSecrets(new Set());
      setActivatedCheckpoints(new Set());
      setLastCheckpoint(null);
      setMoves(0);
      setElapsedSeconds(0);
      setStatusToast(null);
      setAutoFollow(nextLayout.rows >= 21);
      const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 640;
      const initialZoom = isMobileViewport
        ? nextLayout.rows >= 31
          ? 0.75
          : nextLayout.rows >= 21
            ? 0.9
            : 1
        : nextLayout.rows >= 31
          ? 1
          : 1;
      setZoom(initialZoom);
      setCameraOffset({ x: 0, y: 0 });
      setPhase('PLAYING');
    },
    [
      gameId,
      validation.mode,
      validation.status,
      config.mazeGrid,
      config.startPos,
      config.goalPos,
      config.generationMode,
      config.fixedSeed,
      config.size,
      config.defaultDifficulty,
      mechanics,
      addFogReveal,
      userScope,
    ]
  );

  // Auto-start in editor live preview mode
  useEffect(() => {
    if (autoStart && (validation.status !== 'invalid' || overrideInvalid)) {
      startGameForDifficulty(previewDifficulty || config.defaultDifficulty, {
        useCustomGrid: validation.mode === 'custom_grid',
      });
    }
  }, [autoStart, previewDifficulty, gameData]); // eslint-disable-line react-hooks/exhaustive-deps

  // Timer & Timed mode countdown
  const effectiveTimeLimit = useMemo(
    () => getEffectiveTimeLimit(mechanics, selectedDifficulty),
    [mechanics, selectedDifficulty]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (effectiveTimeLimit > 0 && next >= effectiveTimeLimit) {
          setPhase('TIMEOUT');
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, isPaused, effectiveTimeLimit]);

  // Auto-save progress to localStorage + Universal Save Engine
  useEffect(() => {
    if (phase !== 'PLAYING' || !layout || autoStart) return;
    const payload: SavedMazeProgress = {
      version: 2,
      difficulty: selectedDifficulty,
      seed: layout.seed,
      layout,
      playerPos,
      visited: Array.from(visitedSet),
      revealed: Array.from(revealedSet),
      collectedIds: Array.from(collectedIds),
      keysOwned: Array.from(keysOwned),
      unlockedDoorIds: Array.from(unlockedDoorIds),
      discoveredSecrets: Array.from(discoveredSecrets),
      activatedCheckpointIds: Array.from(activatedCheckpoints),
      lastCheckpoint,
      moves,
      elapsedSeconds,
      savedAt: Date.now(),
    };
    if (moves > 0 || elapsedSeconds >= 1) {
      saveProgressToStorage(gameId, payload, userScope);
    }

    if (onSaveStateChange && (moves > 0 || elapsedSeconds >= 1)) {
      const totalCols = layout.collectibles.length;
      const visitRatio = Math.min(1, visitedSet.size / Math.max(8, layout.optimalMoves || 12));
      const pct =
        totalCols > 0
          ? Math.min(95, Math.max(moves > 0 ? 5 : 2, Math.round((collectedIds.size / totalCols) * 50 + visitRatio * 45)))
          : Math.min(95, Math.max(moves > 0 ? 5 : 2, Math.round(visitRatio * 90)));

      onSaveStateChange({
        progressPercent: pct,
        selectedDifficulty,
        collectedItems: Array.from(collectedIds),
        gameState: {
          phase: 'PLAYING',
          ...payload,
        },
      });
    }
  }, [
    phase,
    layout,
    autoStart,
    selectedDifficulty,
    playerPos,
    visitedSet,
    revealedSet,
    collectedIds,
    keysOwned,
    unlockedDoorIds,
    discoveredSecrets,
    activatedCheckpoints,
    lastCheckpoint,
    moves,
    elapsedSeconds,
    gameId,
    userScope,
    onSaveStateChange,
  ]);

  // Fast lookups for current layout
  const layoutMaps = useMemo(() => {
    const secretMap = new Set<string>();
    const obstacleMap = new Set<string>();
    const collectibleAt = new Map<string, string>();
    const keyAt = new Map<string, { id: string; colorId: 'gold' | 'ruby' | 'sapphire' }>();
    const doorAt = new Map<string, { id: string; colorId: 'gold' | 'ruby' | 'sapphire' }>();
    const portalAt = new Map<
      string,
      { id: string; colorId: 'amethyst' | 'teal' | 'coral'; dest: MazePos }
    >();
    const checkpointAt = new Map<string, string>();

    if (!layout) {
      return {
        secretMap,
        obstacleMap,
        collectibleAt,
        keyAt,
        doorAt,
        portalAt,
        checkpointAt,
      };
    }

    layout.secretPassages.forEach((p) => secretMap.add(posKey(p.r, p.c)));
    layout.obstacles.forEach((p) => obstacleMap.add(posKey(p.r, p.c)));
    layout.collectibles.forEach((c) => collectibleAt.set(posKey(c.pos.r, c.pos.c), c.id));
    layout.keyDoorPairs.forEach((kd) => {
      keyAt.set(posKey(kd.keyPos.r, kd.keyPos.c), { id: kd.id, colorId: kd.colorId });
      doorAt.set(posKey(kd.doorPos.r, kd.doorPos.c), { id: kd.id, colorId: kd.colorId });
    });
    layout.teleporters.forEach((tp) => {
      portalAt.set(posKey(tp.a.r, tp.a.c), { id: tp.id, colorId: tp.colorId, dest: tp.b });
      portalAt.set(posKey(tp.b.r, tp.b.c), { id: tp.id, colorId: tp.colorId, dest: tp.a });
    });
    layout.checkpoints.forEach((cp) => checkpointAt.set(posKey(cp.pos.r, cp.pos.c), cp.id));

    return {
      secretMap,
      obstacleMap,
      collectibleAt,
      keyAt,
      doorAt,
      portalAt,
      checkpointAt,
    };
  }, [layout]);

  // Ref to latest state so hold-to-move interval never sees stale closures
  const moveStateRef = useRef({
    phase,
    isPaused,
    layout,
    playerPos,
    collectedIds,
    keysOwned,
    unlockedDoorIds,
    discoveredSecrets,
    activatedCheckpoints,
    moves,
    elapsedSeconds,
    muted,
  });
  moveStateRef.current = {
    phase,
    isPaused,
    layout,
    playerPos,
    collectedIds,
    keysOwned,
    unlockedDoorIds,
    discoveredSecrets,
    activatedCheckpoints,
    moves,
    elapsedSeconds,
    muted,
  };

  // Core movement step
  const tryMove = useCallback(
    (dr: number, dc: number) => {
      const st = moveStateRef.current;
      if (st.phase !== 'PLAYING' || st.isPaused || !st.layout) return false;

      const cur = st.playerPos;
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      if (nr < 0 || nr >= st.layout.rows || nc < 0 || nc >= st.layout.cols) return false;

      const nk = posKey(nr, nc);

      // Obstacles require a detour
      if (layoutMaps.obstacleMap.has(nk)) {
        playTone('blocked', st.muted);
        showToast('Obstacle sur le chemin ! Cherche un détour.');
        return false;
      }

      // Wall check (unless it is a secret passage!)
      const isSecret = layoutMaps.secretMap.has(nk);
      if (st.layout.grid[nr][nc] === 1 && !isSecret) {
        return false;
      }

      // Door check
      const door = layoutMaps.doorAt.get(nk);
      let nextUnlocked = st.unlockedDoorIds;
      if (door && !st.unlockedDoorIds.has(door.id)) {
        if (st.keysOwned.has(door.id)) {
          nextUnlocked = new Set(st.unlockedDoorIds);
          nextUnlocked.add(door.id);
          setUnlockedDoorIds(nextUnlocked);
          playTone('door', st.muted);
          showToast(`Porte ${KEY_DOOR_PALETTE[door.colorId].label} déverrouillée !`);
        } else {
          playTone('blocked', st.muted);
          showToast(
            `Porte verrouillée : trouve d’abord la clé ${KEY_DOOR_PALETTE[door.colorId].label}.`
          );
          return false;
        }
      }

      // Secret passage discovery
      if (isSecret && !st.discoveredSecrets.has(nk)) {
        const nextSec = new Set(st.discoveredSecrets);
        nextSec.add(nk);
        setDiscoveredSecrets(nextSec);
        playTone('secret', st.muted);
        showToast('Passage secret découvert !');
      }

      let finalPos: MazePos = { r: nr, c: nc };
      let finalKey = nk;

      // Teleporter warp
      const portal = layoutMaps.portalAt.get(nk);
      if (portal) {
        finalPos = { ...portal.dest };
        finalKey = posKey(finalPos.r, finalPos.c);
        playTone('portal', st.muted);
        showToast(`Téléportation ${TELEPORTER_PALETTE[portal.colorId].label} !`);
      }

      // Collectible pickup
      let nextCollected = st.collectedIds;
      const colId = layoutMaps.collectibleAt.get(finalKey);
      if (colId && !st.collectedIds.has(colId)) {
        nextCollected = new Set(st.collectedIds);
        nextCollected.add(colId);
        setCollectedIds(nextCollected);
        playTone('collect', st.muted);
        const total = st.layout.collectibles.length;
        if (nextCollected.size === total) {
          showToast('Tous les objets sont récupérés ! La sortie est ouverte.');
        } else {
          showToast(
            `${mechanics.collectibles.label || 'Objets'} : ${nextCollected.size} / ${total}`
          );
        }
      }

      // Key pickup
      const keyObj = layoutMaps.keyAt.get(finalKey);
      if (keyObj && !st.keysOwned.has(keyObj.id)) {
        const nextKeys = new Set(st.keysOwned);
        nextKeys.add(keyObj.id);
        setKeysOwned(nextKeys);
        playTone('key', st.muted);
        showToast(`Clé ${KEY_DOOR_PALETTE[keyObj.colorId].label} récupérée !`);
      }

      // Checkpoint activation
      const cpId = layoutMaps.checkpointAt.get(finalKey);
      if (cpId) {
        setLastCheckpoint(finalPos);
        if (!st.activatedCheckpoints.has(cpId)) {
          const nextCp = new Set(st.activatedCheckpoints);
          nextCp.add(cpId);
          setActivatedCheckpoints(nextCp);
          playTone('checkpoint', st.muted);
          showToast('Point de sauvegarde activé !');
        }
      }

      const nextMoves = st.moves + 1;
      setPlayerPos(finalPos);
      setMoves(nextMoves);
      setVisitedSet((prev) => {
        const next = new Set(prev);
        next.add(nk);
        next.add(finalKey);
        return next;
      });
      setRevealedSet((prev) => addFogReveal(finalPos, st.layout!.rows, st.layout!.cols, prev));

      // Check goal reached!
      if (samePos(finalPos, st.layout.goalPos)) {
        const totalCols = st.layout.collectibles.length;
        if (totalCols > 0 && nextCollected.size < totalCols) {
          const rem = totalCols - nextCollected.size;
          playTone('blocked', st.muted);
          showToast(
            `Il reste ${rem} ${mechanics.collectibles.label?.toLowerCase() || 'objet(s)'} à récupérer avant d’ouvrir la sortie !`
          );
        } else {
          playTone('victory', st.muted);
          clearSavedProgress(gameId, selectedDifficulty, userScope);
          setSavedRefreshTick((t) => t + 1);
          setPhase('VICTORY');
          onComplete(100, 100, st.elapsedSeconds, {
            moves: nextMoves,
            optimalMoves: st.layout.optimalMoves,
            difficulty: MAZE_DIFFICULTY_META[selectedDifficulty].label,
          });
        }
      }

      return true;
    },
    [
      layoutMaps,
      addFogReveal,
      showToast,
      mechanics.collectibles.label,
      gameId,
      selectedDifficulty,
      userScope,
      onComplete,
    ]
  );

  // Hold-to-move helpers (shared by keyboard & touch D-pad)
  const stopHoldMove = useCallback(() => {
    activeDirRef.current = null;
    if (holdIntervalRef.current) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  const startHoldMove = useCallback(
    (dr: number, dc: number) => {
      stopHoldMove();
      activeDirRef.current = { dr, dc };
      tryMove(dr, dc);
      holdIntervalRef.current = window.setInterval(() => {
        if (activeDirRef.current) {
          tryMove(activeDirRef.current.dr, activeDirRef.current.dc);
        }
      }, 115);
    },
    [stopHoldMove, tryMove]
  );

  useEffect(() => {
    return () => stopHoldMove();
  }, [stopHoldMove]);

  // Keyboard controls: Arrows + ZQSD (AZERTY) + WASD with smooth continuous hold!
  useEffect(() => {
    if (phase !== 'PLAYING' || isPaused) {
      stopHoldMove();
      return;
    }

    const keyToDir = (e: KeyboardEvent): { dr: number; dc: number } | null => {
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowUp' || k === 'z' || k === 'w') return { dr: -1, dc: 0 };
      if (e.key === 'ArrowDown' || k === 's') return { dr: 1, dc: 0 };
      if (e.key === 'ArrowLeft' || k === 'q' || k === 'a') return { dr: 0, dc: -1 };
      if (e.key === 'ArrowRight' || k === 'd') return { dr: 0, dc: 1 };
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape' && localFullScreen) {
        setLocalFullScreen(false);
        return;
      }
      const dir = keyToDir(e);
      if (!dir) return;
      e.preventDefault();
      if (
        e.repeat &&
        activeDirRef.current &&
        activeDirRef.current.dr === dir.dr &&
        activeDirRef.current.dc === dir.dc
      ) {
        return;
      }
      startHoldMove(dir.dr, dir.dc);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const dir = keyToDir(e);
      if (
        dir &&
        activeDirRef.current &&
        activeDirRef.current.dr === dir.dr &&
        activeDirRef.current.dc === dir.dc
      ) {
        stopHoldMove();
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', stopHoldMove);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', stopHoldMove);
    };
  }, [phase, isPaused, localFullScreen, startHoldMove, stopHoldMove]);

  // Return to last activated checkpoint
  const handleReturnToCheckpoint = () => {
    if (!lastCheckpoint || !layout) return;
    setPlayerPos({ ...lastCheckpoint });
    animPlayerRef.current = { ...lastCheckpoint };
    playTone('checkpoint', muted);
    showToast('Retour au dernier point de sauvegarde.');
  };

  // ============================================================================
  // HiDPI 60FPS CANVAS RENDERER (Smooth camera follow, fog, textures & sprites)
  // ============================================================================

  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'VICTORY' && phase !== 'TIMEOUT') return;
    if (!layout) return;

    let rafId = 0;

    const draw = (timeMs: number) => {
      const canvas = canvasRef.current;
      const container = viewportRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewW = Math.max(280, container.clientWidth);
      const viewH = Math.max(300, container.clientHeight);

      if (canvas.width !== Math.round(viewW * dpr) || canvas.height !== Math.round(viewH * dpr)) {
        canvas.width = Math.round(viewW * dpr);
        canvas.height = Math.round(viewH * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Compute comfortable cell size while ALWAYS allowing zooming all the way out to fit the entire maze
      const { baseCell, minCellPx } = computeMazeZoomMetrics(viewW, viewH, layout.rows, layout.cols);
      const cellSize = Math.max(minCellPx, Math.min(54, baseCell * zoom));

      const boardW = layout.cols * cellSize;
      const boardH = layout.rows * cellSize;

      // Smoothly interpolate player visual coordinates
      animPlayerRef.current.r += (playerPos.r - animPlayerRef.current.r) * 0.34;
      animPlayerRef.current.c += (playerPos.c - animPlayerRef.current.c) * 0.34;

      // Target camera center: when board fits entirely, always center cleanly
      const fitsHorizontally = boardW <= viewW - 12;
      const fitsVertically = boardH <= viewH - 12;
      let targetCamX = fitsHorizontally ? (viewW - boardW) / 2 : (viewW - boardW) / 2 + cameraOffset.x;
      let targetCamY = fitsVertically ? (viewH - boardH) / 2 : (viewH - boardH) / 2 + cameraOffset.y;

      if (!fitsHorizontally) {
        const minX = viewW - boardW - 16;
        const maxX = 16;
        targetCamX = Math.max(minX, Math.min(maxX, targetCamX));
      }
      if (!fitsVertically) {
        const minY = viewH - boardH - 16;
        const maxY = 16;
        targetCamY = Math.max(minY, Math.min(maxY, targetCamY));
      }

      if (autoFollow && (!fitsHorizontally || !fitsVertically)) {
        const px = (animPlayerRef.current.c + 0.5) * cellSize;
        const py = (animPlayerRef.current.r + 0.5) * cellSize;
        let desiredX = viewW / 2 - px;
        let desiredY = viewH / 2 - py;

        if (fitsHorizontally) {
          desiredX = (viewW - boardW) / 2;
        } else {
          const minX = viewW - boardW - 16;
          const maxX = 16;
          desiredX = Math.max(minX, Math.min(maxX, desiredX));
        }

        if (fitsVertically) {
          desiredY = (viewH - boardH) / 2;
        } else {
          const minY = viewH - boardH - 16;
          const maxY = 16;
          desiredY = Math.max(minY, Math.min(maxY, desiredY));
        }

        targetCamX = desiredX;
        targetCamY = desiredY;
      }

      animCameraRef.current.x += (targetCamX - animCameraRef.current.x) * 0.22;
      animCameraRef.current.y += (targetCamY - animCameraRef.current.y) * 0.22;

      const ox = animCameraRef.current.x;
      const oy = animCameraRef.current.y;

      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const bumpSprite = () => setSpriteVersion((v) => v + 1);

      // 1. Background fill + optional custom background image (cover / contain / tile)
      drawBackgroundLayer(ctx, theme, bgImageEl, viewW, viewH);

      // Board frame, shadow & custom border (none / solid / double / ornate)
      drawBoardFrame(ctx, theme, ox, oy, boardW, boardH);

      // Clip interior board to boardRadius
      ctx.save();
      const bRadius = Math.max(0, (theme.boardRadius ?? 14) - 1);
      if (bRadius > 0) {
        ctx.beginPath();
        ctx.roundRect(ox, oy, boardW, boardH, bRadius);
        ctx.clip();
      }

      // Determine visible cell bounds for culling (huge perf win on 41×41!)
      const startC = Math.max(0, Math.floor(-ox / cellSize) - 1);
      const endC = Math.min(layout.cols - 1, Math.ceil((viewW - ox) / cellSize) + 1);
      const startR = Math.max(0, Math.floor(-oy / cellSize) - 1);
      const endR = Math.min(layout.rows - 1, Math.ceil((viewH - oy) / cellSize) + 1);

      const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(timeMs / 280);
      const fogEnabled = mechanics.fogOfWar.enabled;
      const fogRad = mechanics.fogOfWar.visionRadius || 3;
      const customKeyAsset = mechanics.keysAndDoors.keyAsset?.value
        ? mechanics.keysAndDoors.keyAsset
        : theme.keyAsset;
      const customDoorAsset = mechanics.keysAndDoors.doorAsset?.value
        ? mechanics.keysAndDoors.doorAsset
        : theme.doorAsset;
      const customObstacleAsset = mechanics.obstacles.asset?.value
        ? mechanics.obstacles.asset
        : theme.obstacleAsset;

      // 2. Render visible cells (paths, walls, textures, trail, mechanics)
      for (let r = startR; r <= endR; r++) {
        for (let c = startC; c <= endC; c++) {
          const x = ox + c * cellSize;
          const y = oy + r * cellSize;
          const key = posKey(r, c);

          // Fog check
          const distSqToPlayer =
            (r - playerPos.r) * (r - playerPos.r) + (c - playerPos.c) * (c - playerPos.c);
          const inActiveVision = distSqToPlayer <= fogRad * fogRad + 1;
          const isRevealed = !fogEnabled || revealedSet.has(key);

          if (fogEnabled && !isRevealed) {
            drawFogCell(ctx, theme, r, c, x, y, cellSize, 'hidden', timeMs);
            continue;
          }

          const isWall = layout.grid[r][c] === 1;
          const isSecret = layoutMaps.secretMap.has(key);
          const secretFound = discoveredSecrets.has(key);
          const secretNear =
            isSecret && Math.abs(r - playerPos.r) + Math.abs(c - playerPos.c) <= 1;

          if (isWall && !secretFound) {
            const isTopOpen = r > 0 && layout.grid[r - 1][c] === 0;
            const isBottomOpen = r < layout.rows - 1 && layout.grid[r + 1][c] === 0;
            drawWallCell(
              ctx,
              theme,
              r,
              c,
              x,
              y,
              cellSize,
              isTopOpen,
              isBottomOpen,
              timeMs,
              bumpSprite
            );

            // Subtle shimmer crack hint on secret passages when adjacent (or faint clue)
            if (isSecret) {
              ctx.save();
              ctx.strokeStyle = secretNear
                ? `rgba(243, 210, 122, ${0.65 + pulse * 0.35})`
                : 'rgba(243, 210, 122, 0.24)';
              ctx.lineWidth = secretNear ? 2 : 1.2;
              ctx.beginPath();
              ctx.moveTo(x + cellSize * 0.25, y + cellSize * 0.22);
              ctx.lineTo(x + cellSize * 0.55, y + cellSize * 0.5);
              ctx.lineTo(x + cellSize * 0.35, y + cellSize * 0.78);
              ctx.stroke();
              ctx.restore();
            }
          } else {
            // OPEN PATH RENDERING BY STYLE OR CUSTOM TEXTURE
            drawPathCell(ctx, theme, r, c, x, y, cellSize, secretFound, bumpSprite);

            // Discovered secret passage arch indicator
            if (secretFound) {
              ctx.strokeStyle = '#D97706';
              ctx.setLineDash([3, 2]);
              ctx.lineWidth = 1.5;
              ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
              ctx.setLineDash([]);
            }

            // Trail (visited cells)
            if (showTrail && visitedSet.has(key) && !samePos({ r, c }, playerPos)) {
              drawTrailCell(ctx, theme, x, y, cellSize);
            }

            // Obstacle tile (detour barrier)
            if (layoutMaps.obstacleMap.has(key)) {
              if (customObstacleAsset?.value) {
                drawScaledAsset(
                  ctx,
                  customObstacleAsset,
                  x + cellSize / 2,
                  y + cellSize / 2,
                  cellSize * 0.82,
                  bumpSprite
                );
              } else {
                ctx.save();
                ctx.fillStyle = '#78350F';
                ctx.beginPath();
                ctx.roundRect(
                  x + cellSize * 0.12,
                  y + cellSize * 0.18,
                  cellSize * 0.76,
                  cellSize * 0.64,
                  cellSize * 0.22
                );
                ctx.fill();
                ctx.strokeStyle = '#FDE68A';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(x + cellSize * 0.28, y + cellSize * 0.34);
                ctx.lineTo(x + cellSize * 0.72, y + cellSize * 0.66);
                ctx.moveTo(x + cellSize * 0.72, y + cellSize * 0.34);
                ctx.lineTo(x + cellSize * 0.28, y + cellSize * 0.66);
                ctx.stroke();
                ctx.restore();
              }
            }

            // Teleporter
            const tp = layoutMaps.portalAt.get(key);
            if (tp) {
              const pal = TELEPORTER_PALETTE[tp.colorId];
              const cx = x + cellSize / 2;
              const cy = y + cellSize / 2;
              ctx.save();
              ctx.fillStyle = pal.ring;
              ctx.beginPath();
              ctx.arc(cx, cy, cellSize * (0.36 + pulse * 0.05), 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = pal.core;
              ctx.lineWidth = Math.max(1.8, cellSize * 0.09);
              ctx.beginPath();
              ctx.arc(cx, cy, cellSize * 0.26, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = pal.core;
              ctx.beginPath();
              ctx.arc(cx, cy, cellSize * 0.1, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            // Checkpoint
            const cpId = layoutMaps.checkpointAt.get(key);
            if (cpId) {
              const active = activatedCheckpoints.has(cpId);
              const cx = x + cellSize / 2;
              const cy = y + cellSize / 2;
              ctx.save();
              ctx.fillStyle = active ? 'rgba(16, 185, 129, 0.22)' : 'rgba(201, 154, 59, 0.16)';
              ctx.beginPath();
              ctx.arc(cx, cy, cellSize * 0.38, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = active ? '#059669' : '#B45309';
              ctx.lineWidth = Math.max(1.8, cellSize * 0.08);
              ctx.beginPath();
              ctx.moveTo(cx - cellSize * 0.14, cy + cellSize * 0.24);
              ctx.lineTo(cx - cellSize * 0.14, cy - cellSize * 0.24);
              ctx.stroke();
              ctx.fillStyle = active ? '#10B981' : '#F59E0B';
              ctx.beginPath();
              ctx.moveTo(cx - cellSize * 0.14, cy - cellSize * 0.24);
              ctx.lineTo(cx + cellSize * 0.22, cy - cellSize * 0.11);
              ctx.lineTo(cx - cellSize * 0.14, cy + cellSize * 0.02);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }

            // Locked Door
            const door = layoutMaps.doorAt.get(key);
            if (door && !unlockedDoorIds.has(door.id)) {
              const pal = KEY_DOOR_PALETTE[door.colorId];
              if (customDoorAsset?.value) {
                ctx.save();
                ctx.fillStyle = pal.badgeBg;
                ctx.beginPath();
                ctx.roundRect(x + cellSize * 0.08, y + cellSize * 0.08, cellSize * 0.84, cellSize * 0.84, cellSize * 0.16);
                ctx.fill();
                ctx.strokeStyle = pal.stroke;
                ctx.lineWidth = 1.6;
                ctx.stroke();
                ctx.restore();
                drawScaledAsset(
                  ctx,
                  customDoorAsset,
                  x + cellSize / 2,
                  y + cellSize / 2,
                  cellSize * 0.76,
                  bumpSprite
                );
              } else {
                ctx.save();
                ctx.fillStyle = pal.fill;
                ctx.beginPath();
                ctx.roundRect(
                  x + cellSize * 0.12,
                  y + cellSize * 0.1,
                  cellSize * 0.76,
                  cellSize * 0.8,
                  cellSize * 0.18
                );
                ctx.fill();
                ctx.strokeStyle = pal.stroke;
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(x + cellSize * 0.5, y + cellSize * 0.44, cellSize * 0.11, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillRect(x + cellSize * 0.45, y + cellSize * 0.48, cellSize * 0.1, cellSize * 0.2);
                ctx.restore();
              }
            }

            // Key
            const keyObj = layoutMaps.keyAt.get(key);
            if (keyObj && !keysOwned.has(keyObj.id)) {
              const pal = KEY_DOOR_PALETTE[keyObj.colorId];
              const cx = x + cellSize / 2;
              const cy = y + cellSize / 2 - pulse * 1.5;
              if (customKeyAsset?.value) {
                ctx.save();
                ctx.fillStyle = pal.badgeBg;
                ctx.beginPath();
                ctx.arc(cx, cy, cellSize * 0.38, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                drawScaledAsset(ctx, customKeyAsset, cx, cy, cellSize * 0.7, bumpSprite);
              } else {
                ctx.save();
                ctx.fillStyle = pal.badgeBg;
                ctx.beginPath();
                ctx.arc(cx, cy, cellSize * 0.34, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = pal.stroke;
                ctx.fillStyle = pal.fill;
                ctx.lineWidth = Math.max(1.5, cellSize * 0.07);
                ctx.beginPath();
                ctx.arc(cx - cellSize * 0.11, cy, cellSize * 0.12, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(cx + cellSize * 0.01, cy);
                ctx.lineTo(cx + cellSize * 0.24, cy);
                ctx.lineTo(cx + cellSize * 0.24, cy + cellSize * 0.1);
                ctx.moveTo(cx + cellSize * 0.14, cy);
                ctx.lineTo(cx + cellSize * 0.14, cy + cellSize * 0.08);
                ctx.stroke();
                ctx.restore();
              }
            }

            // Collectible item
            const colId = layoutMaps.collectibleAt.get(key);
            if (colId && !collectedIds.has(colId)) {
              const cx = x + cellSize / 2;
              const cy = y + cellSize / 2 - pulse * 2;
              if (theme.glowEnabled !== false) {
                ctx.save();
                ctx.fillStyle = theme.glowColor || '#F3D27A';
                ctx.globalAlpha = ((theme.glowIntensity ?? 55) / 100) * (0.2 + pulse * 0.16);
                ctx.beginPath();
                ctx.arc(cx, cy, cellSize * 0.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
              drawScaledAsset(
                ctx,
                mechanics.collectibles.asset || { kind: 'svg', value: 'star' },
                cx,
                cy,
                cellSize * 0.74,
                bumpSprite
              );
            }

            // Goal tile
            if (samePos({ r, c }, layout.goalPos)) {
              const cx = x + cellSize / 2;
              const cy = y + cellSize / 2;
              const lockedByCollectibles =
                layout.collectibles.length > 0 &&
                collectedIds.size < layout.collectibles.length;
              if (theme.glowEnabled !== false) {
                ctx.save();
                ctx.fillStyle = lockedByCollectibles
                  ? '#94A3B8'
                  : theme.glowColor || '#F3D27A';
                ctx.globalAlpha = lockedByCollectibles
                  ? 0.26
                  : ((theme.glowIntensity ?? 55) / 100) * (0.34 + pulse * 0.22);
                ctx.beginPath();
                ctx.arc(cx, cy, cellSize * (0.44 + pulse * 0.06), 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
              drawScaledAsset(ctx, theme.goalAsset, cx, cy, cellSize * 0.88, bumpSprite);
              if (lockedByCollectibles) {
                ctx.save();
                ctx.fillStyle = 'rgba(30, 41, 59, 0.8)';
                ctx.beginPath();
                ctx.arc(x + cellSize * 0.78, y + cellSize * 0.24, cellSize * 0.17, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#FDE68A';
                ctx.font = `bold ${Math.max(8, Math.round(cellSize * 0.22))}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(
                  String(layout.collectibles.length - collectedIds.size),
                  x + cellSize * 0.78,
                  y + cellSize * 0.25
                );
                ctx.restore();
              }
            }
          }

          // Fog memory dimming on previously visited cells outside current vision radius
          if (fogEnabled && isRevealed && !inActiveVision) {
            drawFogCell(ctx, theme, r, c, x, y, cellSize, 'dimmed', timeMs);
          }
        }
      }

      // 3. Draw Player smoothly interpolated on top
      const pCx = ox + (animPlayerRef.current.c + 0.5) * cellSize;
      const pCy = oy + (animPlayerRef.current.r + 0.5) * cellSize;

      ctx.save();
      if (theme.glowEnabled !== false) {
        ctx.shadowColor = theme.glowColor || 'rgba(29, 59, 49, 0.35)';
        ctx.shadowBlur = Math.max(4, ((theme.glowIntensity ?? 55) / 100) * 14);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      ctx.arc(pCx, pCy, cellSize * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.borderColor || '#B82E3D';
      ctx.lineWidth = Math.max(1.8, cellSize * 0.08);
      ctx.stroke();
      ctx.restore();

      drawScaledAsset(ctx, theme.playerAsset, pCx, pCy, cellSize * 0.84, bumpSprite);

      // End board clip
      ctx.restore();

      // 4. Lightweight ambient effects overlay (snow, petals, fireflies, stars, rain, lanterns, mist)
      drawAmbientEffectsOverlay(ctx, theme, viewW, viewH, timeMs, reducedMotion);

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [
    phase,
    layout,
    playerPos,
    visitedSet,
    revealedSet,
    collectedIds,
    keysOwned,
    unlockedDoorIds,
    discoveredSecrets,
    activatedCheckpoints,
    layoutMaps,
    theme,
    mechanics,
    showTrail,
    autoFollow,
    zoom,
    cameraOffset,
    spriteVersion,
    bgImageEl,
  ]);

  // ============================================================================
  // TOUCH SWIPE / DRAG-TO-PAN / PINCH-TO-ZOOM / WHEEL ZOOM HANDLERS
  // ============================================================================

  const getDynamicZoomBounds = useCallback(() => {
    const viewW = viewportRef.current?.clientWidth || (typeof window !== 'undefined' ? Math.min(window.innerWidth - 32, 960) : 360);
    const viewH = viewportRef.current?.clientHeight || 420;
    const rows = layout?.rows || MAZE_DIFFICULTY_META[selectedDifficulty].size;
    const cols = layout?.cols || MAZE_DIFFICULTY_META[selectedDifficulty].size;
    return computeMazeZoomMetrics(viewW, viewH, rows, cols);
  }, [layout, selectedDifficulty]);

  const handleZoomOut = useCallback(() => {
    const { minZoom, fitZoom } = getDynamicZoomBounds();
    setZoom((z) => {
      const step = z <= 0.65 ? 0.1 : 0.15;
      const candidate = Number((z - step).toFixed(2));
      if (z > fitZoom && candidate <= fitZoom + 0.04) {
        setCameraOffset({ x: 0, y: 0 });
        return fitZoom;
      }
      const next = Math.max(minZoom, candidate);
      if (next <= fitZoom + 0.02) {
        setCameraOffset({ x: 0, y: 0 });
      }
      return next;
    });
  }, [getDynamicZoomBounds]);

  const handleZoomIn = useCallback(() => {
    setZoom((z) => {
      const step = z < 0.65 ? 0.1 : 0.15;
      return Number(Math.min(2.2, z + step).toFixed(2));
    });
  }, []);

  const handleToggleFitOverview = useCallback(() => {
    const { fitZoom } = getDynamicZoomBounds();
    setCameraOffset({ x: 0, y: 0 });
    setZoom((z) => {
      const isAlreadyFit = z <= fitZoom + 0.04;
      if (isAlreadyFit) {
        setAutoFollow(true);
        return 1;
      }
      return fitZoom;
    });
  }, [getDynamicZoomBounds]);

  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      stopHoldMove();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchStateRef.current = {
        mode: 'pinch',
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        pinchStartDist: Math.hypot(dx, dy) || 1,
        pinchStartZoom: zoom,
      };
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      touchStateRef.current = {
        mode: touchMode === 'pan' || !autoFollow ? 'pan' : 'swipe',
        startX: t.clientX,
        startY: t.clientY,
        lastX: t.clientX,
        lastY: t.clientY,
        pinchStartDist: 0,
        pinchStartZoom: zoom,
      };
    }
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const ts = touchStateRef.current;
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy) || 1;
      if (ts.mode !== 'pinch') {
        stopHoldMove();
        ts.mode = 'pinch';
        ts.pinchStartDist = dist;
        ts.pinchStartZoom = zoom;
        return;
      }
      const { minZoom, fitZoom } = getDynamicZoomBounds();
      const nextZoom = Math.min(2.2, Math.max(minZoom, ts.pinchStartZoom * (dist / ts.pinchStartDist)));
      setZoom(Number(nextZoom.toFixed(2)));
      if (nextZoom <= fitZoom + 0.03) {
        setCameraOffset({ x: 0, y: 0 });
      }
      return;
    }

    if (e.touches.length !== 1) return;
    const t = e.touches[0];

    if (ts.mode === 'pan') {
      const dx = t.clientX - ts.lastX;
      const dy = t.clientY - ts.lastY;
      ts.lastX = t.clientX;
      ts.lastY = t.clientY;
      setAutoFollow(false);
      setCameraOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      return;
    }

    if (ts.mode === 'swipe') {
      const dx = t.clientX - ts.lastX;
      const dy = t.clientY - ts.lastY;
      const threshold = 22;
      if (Math.abs(dx) >= threshold || Math.abs(dy) >= threshold) {
        if (Math.abs(dx) > Math.abs(dy)) {
          tryMove(0, dx > 0 ? 1 : -1);
        } else {
          tryMove(dy > 0 ? 1 : -1, 0);
        }
        ts.lastX = t.clientX;
        ts.lastY = t.clientY;
      }
    }
  };

  const handleCanvasTouchEnd = () => {
    touchStateRef.current.mode = 'none';
  };

  // Mouse drag-to-pan on desktop + wheel zoom
  const mousePanRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    mousePanRef.current = { active: true, x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!mousePanRef.current.active) return;
    const dx = e.clientX - mousePanRef.current.x;
    const dy = e.clientY - mousePanRef.current.y;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      mousePanRef.current.x = e.clientX;
      mousePanRef.current.y = e.clientY;
      setAutoFollow(false);
      setCameraOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
    }
  };

  const handleMouseUp = () => {
    mousePanRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!e.ctrlKey && !e.metaKey && !isEffectiveFullScreen) return;
    e.preventDefault();
    const { minZoom } = getDynamicZoomBounds();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    setZoom((z) => Number(Math.min(2.2, Math.max(minZoom, z + delta)).toFixed(2)));
  };

  // Active mechanics summary list (clean text labels)
  const activeMechanicsLabels = useMemo(() => {
    const list: string[] = [];
    if (mechanics.collectibles.enabled) {
      list.push(`${mechanics.collectibles.count} ${mechanics.collectibles.label || 'objets'} à récupérer`);
    }
    if (mechanics.keysAndDoors.enabled) {
      list.push(`${mechanics.keysAndDoors.pairs} clé(s) & porte(s)`);
    }
    if (mechanics.secretPassages.enabled) {
      list.push(`${mechanics.secretPassages.count} passage(s) secret(s)`);
    }
    if (mechanics.teleporters.enabled) {
      list.push(`${mechanics.teleporters.pairs} paire(s) de téléporteurs`);
    }
    if (mechanics.fogOfWar.enabled) {
      list.push('Brouillard de découverte');
    }
    if (mechanics.checkpoints.enabled) {
      list.push(`${mechanics.checkpoints.count} point(s) de sauvegarde`);
    }
    if (mechanics.obstacles.enabled) {
      list.push('Obstacles & détours');
    }
    if (mechanics.timedMode.enabled) {
      list.push('Mode chronométré');
    }
    return list;
  }, [mechanics]);

  // Saved runs snapshot per difficulty
  const savedByDifficulty = useMemo(() => {
    const out: Partial<Record<MazeDifficulty, SavedMazeProgress | null>> = {};
    MAZE_DIFFICULTIES.forEach((d) => {
      out[d] = loadSavedProgress(gameId, d, userScope);
    });
    return out;
  }, [gameId, userScope, savedRefreshTick, phase]);

  // ============================================================================
  // RENDER: INVALID IMPORT DIAGNOSTIC (NEVER SILENTLY LOADS A DEMO MAZE!)
  // ============================================================================

  if (validation.status === 'invalid' && !overrideInvalid) {
    return (
      <div className="w-full max-w-2xl mx-auto bg-[#FAF6EE] border-2 border-[#C99A3B]/50 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5 text-left">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#B82E3D]/10 border border-[#B82E3D]/25 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-[#B82E3D]" />
          </div>
          <div className="space-y-1">
            <h2 className="font-editorial text-xl font-bold text-[#1D3B31]">
              Données du labyrinthe incomplètes ou invalides
            </h2>
            <p className="text-xs sm:text-sm text-[#4A5A54] leading-relaxed">
              Ce jeu n’a pas chargé de labyrinthe de démonstration par défaut afin de ne pas masquer les paramètres manquants dans le fichier importé.
            </p>
          </div>
        </div>

        {validation.errors.length > 0 && (
          <div className="bg-white border border-[#B82E3D]/30 rounded-2xl p-4 space-y-1.5">
            <p className="text-xs font-extrabold text-[#B82E3D]">Anomalies détectées :</p>
            <ul className="list-disc pl-5 text-xs text-[#374151] space-y-1">
              {validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {validation.missingFields.length > 0 && (
          <div className="bg-white border border-[#C99A3B]/40 rounded-2xl p-4 space-y-1.5">
            <p className="text-xs font-extrabold text-[#854D0E]">Champs attendus :</p>
            <ul className="list-disc pl-5 text-xs text-[#374151] space-y-1">
              {validation.missingFields.map((mf, i) => (
                <li key={i}>{mf}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setOverrideInvalid(true)}
            className="px-4 py-2.5 bg-[#21463A] hover:bg-[#1D3B31] text-[#FAF6EE] rounded-full text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F3D27A]" />
            Générer un labyrinthe adapté (4 difficultés)
          </button>
          {onBackToPortal && (
            <button
              type="button"
              onClick={onBackToPortal}
              className="px-4 py-2.5 bg-white hover:bg-[#F2EAD8] text-[#21463A] border border-[#21463A]/25 rounded-full text-xs font-bold cursor-pointer transition-colors"
            >
              Retour au Salon de jeux
            </button>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER: DIFFICULTY SELECTION SCREEN
  // ============================================================================

  if (phase === 'SELECT') {
    const story = effectiveDescription;

    return (
      <div className="w-full max-w-4xl mx-auto bg-white border-2 border-[#C99A3B]/45 rounded-[28px] overflow-hidden shadow-[0_12px_30px_rgba(29,59,49,0.08)]">
        {/* TOP HEADER */}
        <div className="bg-gradient-to-b from-[#FAF6EE] via-[#FDFBF6] to-[#F5EFE2] px-5 py-6 sm:px-8 sm:py-7 border-b border-[#C99A3B]/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 text-left">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#4A5A54]">
                <span className="text-[#21463A] font-extrabold">Labyrinthe interactif</span>
                <span aria-hidden="true" className="text-[#C99A3B]">·</span>
                <span>
                  {config.generationMode === 'fixed' ? 'Parcours fixe' : 'Parcours renouvelé à chaque partie'}
                </span>
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#1D3B31] leading-tight">
                {title}
              </h2>
              {story && (
                <p className="text-xs sm:text-sm text-[#4A5A54] leading-relaxed max-w-2xl whitespace-pre-line">
                  {story}
                </p>
              )}
            </div>

            {/* Visual Character -> Destination card */}
            <div className="flex items-center gap-3 px-4 py-3 bg-white border border-[#C99A3B]/35 rounded-2xl shrink-0 self-start sm:self-center">
              <div className="flex flex-col items-center gap-0.5">
                <MazeAssetBadge asset={theme.playerAsset} size={34} />
                <span className="text-[10px] font-bold text-[#4A5A54]">Départ</span>
              </div>
              <div className="flex items-center gap-1 text-[#C99A3B]">
                <span className="w-4 h-0.5 bg-[#C99A3B]/60 rounded-full" />
                <Compass className="w-4 h-4 text-[#21463A]" />
                <span className="w-4 h-0.5 bg-[#C99A3B]/60 rounded-full" />
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <MazeAssetBadge asset={theme.goalAsset} size={34} />
                <span className="text-[10px] font-bold text-[#4A5A54]">Arrivée</span>
              </div>
            </div>
          </div>

          {activeMechanicsLabels.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[#C99A3B]/20 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#21463A] font-semibold">
              <span className="font-extrabold text-[#8E202C]">Mécaniques actives :</span>
              {activeMechanicsLabels.map((lbl, idx) => (
                <span key={lbl} className="inline-flex items-center gap-2">
                  {idx > 0 && <span aria-hidden="true" className="text-[#C99A3B]">·</span>}
                  <span>{lbl}</span>
                </span>
              ))}
            </div>
          )}

          {validation.status === 'adapted' && validation.warnings.length > 0 && (
            <div className="mt-3 px-3.5 py-2.5 bg-amber-50 border border-amber-300/70 rounded-xl text-xs text-amber-900">
              {validation.warnings.join(' ')}
            </div>
          )}
        </div>

        {/* BODY: CUSTOM FIXED GRID OPTION (IF LEGACY/CUSTOM) + 4 DIFFICULTY CARDS */}
        <div className="p-5 sm:p-8 space-y-6">
          {validation.mode === 'custom_grid' && config.mazeGrid && (
            <div className="p-4 sm:p-5 bg-[#FAF6EE] border border-[#21463A]/25 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-left">
                <p className="text-sm font-extrabold text-[#1D3B31]">
                  Parcours sur mesure ({config.mazeGrid.length} × {config.mazeGrid[0]?.length})
                </p>
                <p className="text-xs text-[#4A5A54]">
                  Jouer exactement la grille enregistrée par le créateur du jeu.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  startGameForDifficulty(config.defaultDifficulty, { useCustomGrid: true })
                }
                className="px-4 py-2 bg-[#B82E3D] hover:bg-[#9E2431] text-[#FAF6EE] rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                <Play className="w-3.5 h-3.5" />
                Jouer cette grille
              </button>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-bold text-[#1D3B31]">
                Choisis ton niveau de difficulté
              </h3>
              <span className="text-xs text-[#5C534A] font-medium">
                Clavier (Flèches / ZQSD) ou tactile
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {config.enabledDifficulties.map((diffId) => {
                const meta = MAZE_DIFFICULTY_META[diffId];
                const saved = savedByDifficulty[diffId];
                const limitSec = getEffectiveTimeLimit(mechanics, diffId);
                return (
                  <div
                    key={diffId}
                    className="group bg-[#FDFBF7] hover:bg-[#FAF6EE] border border-[#D9CEBC] hover:border-[#21463A]/50 rounded-2xl p-4 sm:p-5 transition-all flex flex-col justify-between gap-4 text-left"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="font-editorial text-lg font-bold text-[#1D3B31]">
                          {meta.label}
                        </h4>
                        <span className="text-xs font-extrabold text-[#B82E3D] tabular-nums">
                          {meta.complexityLabel}
                        </span>
                      </div>
                      <p className="text-xs text-[#4A5A54] leading-relaxed">
                        {meta.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#5C534A] pt-1">
                        <span>Temps indicatif : {meta.timeEstimate}</span>
                        {limitSec > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B82E3D] font-bold">
                              Chrono : {formatTime(limitSec)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6DEC8]">
                      {saved ? (
                        <>
                          <button
                            type="button"
                            onClick={() => startGameForDifficulty(diffId, { resume: true })}
                            className="flex-1 px-3.5 py-2 bg-[#21463A] hover:bg-[#1D3B31] text-[#FAF6EE] rounded-full text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5 text-[#F3D27A]" />
                            Reprendre ({saved.moves} pas)
                          </button>
                          <button
                            type="button"
                            onClick={() => startGameForDifficulty(diffId, { resume: false })}
                            className="px-3 py-2 bg-white hover:bg-[#F2EAD8] text-[#21463A] border border-[#21463A]/25 rounded-full text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
                          >
                            Nouveau
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startGameForDifficulty(diffId, { resume: false })}
                          className="w-full px-4 py-2 bg-[#21463A] group-hover:bg-[#B82E3D] text-[#FAF6EE] rounded-full text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5 text-[#F3D27A]" />
                          Lancer en {meta.label}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER: ACTIVE GAMEPLAY, VICTORY & TIMEOUT VIEWS
  // ============================================================================

  const remainingTime =
    effectiveTimeLimit > 0 ? Math.max(0, effectiveTimeLimit - elapsedSeconds) : 0;
  const diffMeta = MAZE_DIFFICULTY_META[selectedDifficulty];

  const shellClasses = isEffectiveFullScreen
    ? 'fixed inset-0 z-[120] bg-[#FAF6EE] flex flex-col p-2.5 sm:p-4 overflow-y-auto'
    : 'w-full max-w-5xl mx-auto bg-white border-2 border-[#C99A3B]/45 rounded-[28px] p-3.5 sm:p-6 shadow-[0_12px_30px_rgba(29,59,49,0.08)] flex flex-col gap-3.5';

  return (
    <div className={shellClasses}>
      {/* TOP BAR: TITLE, DIFFICULTY & LIVE METRICS */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-2.5 sm:gap-3 pb-3 border-b border-[#E6DEC8]">
        <div className="flex items-start gap-2.5 min-w-0 w-full md:flex-1">
          <div className="pt-0.5 shrink-0">
            <MazeAssetBadge asset={theme.playerAsset} size={28} />
          </div>
          <div className="text-left min-w-0 flex-1">
            <h2 className="font-editorial text-base sm:text-lg font-bold text-[#1D3B31] leading-snug break-words">
              {title}
            </h2>
            {effectiveDescription ? (
              <p className="text-xs sm:text-[13px] text-[#4B6158] font-medium leading-relaxed mt-0.5 whitespace-pre-line break-words">
                {effectiveDescription}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-[#5C534A] mt-1.5">
              <span className="text-[#21463A] font-extrabold">
                {layout?.isCustomGrid
                  ? `Grille sur mesure (${layout.rows} × ${layout.cols})`
                  : `${diffMeta.label} · ${layout?.rows || diffMeta.size} × ${layout?.cols || diffMeta.size}`}
              </span>
              {layout && layout.collectibles.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#B45309] font-extrabold tabular-nums">
                    {mechanics.collectibles.label || 'Objets'} : {collectedIds.size}/
                    {layout.collectibles.length}
                  </span>
                </>
              )}
              {layout && layout.keyDoorPairs.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-extrabold text-[#1D3B31]">
                    <KeyRound className="w-3 h-3 text-[#C99A3B]" />
                    {keysOwned.size}/{layout.keyDoorPairs.length}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* LIVE METRICS & QUICK ACTIONS */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-bold text-[#1D3B31] tabular-nums shrink-0">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
              effectiveTimeLimit > 0 && remainingTime <= 30
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'bg-[#FAF6EE] border-[#DFD5C3] text-[#1D3B31]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-[#B82E3D]" />
            {effectiveTimeLimit > 0 ? formatTime(remainingTime) : formatTime(elapsedSeconds)}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#DFD5C3]">
            <Footprints className="w-3.5 h-3.5 text-[#21463A]" />
            {moves} pas
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-1.5 rounded-lg bg-[#FAF6EE] hover:bg-[#EFE7D8] border border-[#DFD5C3] text-[#21463A] cursor-pointer"
            title={muted ? 'Activer les sons doux' : 'Couper le son'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          {!parentFullScreen && (
            <button
              type="button"
              onClick={() => setLocalFullScreen((f) => !f)}
              className="px-2.5 py-1.5 rounded-lg bg-[#21463A] hover:bg-[#1D3B31] text-[#FAF6EE] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="Plein écran"
            >
              {localFullScreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Réduire</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Plein écran</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* TOOLBAR: ZOOM, CAMERA FOLLOW, TRAIL, TOUCH MODE, CHECKPOINT, RESET, SWITCH DIFFICULTY */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center bg-[#FAF6EE] border border-[#DFD5C3] rounded-lg p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              className="p-1.5 hover:bg-white rounded-md text-[#1D3B31] cursor-pointer"
              title="Dézoomer"
              aria-label="Dézoomer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleToggleFitOverview}
              className="px-1.5 py-1 hover:bg-white rounded-md text-[11px] font-bold text-[#4A5A54] tabular-nums cursor-pointer"
              title="Alterner entre vue complète et zoom normal"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              className="p-1.5 hover:bg-white rounded-md text-[#1D3B31] cursor-pointer"
              title="Zoomer"
              aria-label="Zoomer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleFitOverview}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
              zoom <= getDynamicZoomBounds().fitZoom + 0.04
                ? 'bg-[#21463A] text-[#FAF6EE] border-[#21463A]'
                : 'bg-[#FAF6EE] text-[#21463A] border-[#DFD5C3] hover:bg-[#EFE7D8]'
            }`}
            title="Voir tout le labyrinthe en entier ou revenir au zoom normal"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>{zoom <= getDynamicZoomBounds().fitZoom + 0.04 ? 'Vue zoomée' : 'Tout voir'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAutoFollow((v) => !v);
              setCameraOffset({ x: 0, y: 0 });
            }}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
              autoFollow
                ? 'bg-[#21463A] text-[#FAF6EE] border-[#21463A]'
                : 'bg-[#FAF6EE] text-[#21463A] border-[#DFD5C3] hover:bg-[#EFE7D8]'
            }`}
            title="Centrer automatiquement la caméra sur ton personnage"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>Suivi caméra</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTrail((s) => !s)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
              showTrail
                ? 'bg-[#FAF6EE] text-[#1D3B31] border-[#C99A3B]'
                : 'bg-white text-[#6B7280] border-[#E5E7EB]'
            }`}
          >
            {showTrail ? <Eye className="w-3.5 h-3.5 text-[#C99A3B]" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Chemin</span>
          </button>

          <button
            type="button"
            onClick={() => setTouchMode((m) => (m === 'swipe' ? 'pan' : 'swipe'))}
            className="sm:hidden px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#DFD5C3] text-[#1D3B31] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            {touchMode === 'swipe' ? (
              <>
                <Hand className="w-3.5 h-3.5 text-[#B82E3D]" />
                <span>Glisser : Bouger</span>
              </>
            ) : (
              <>
                <Move className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Glisser : Caméra</span>
              </>
            )}
          </button>

          {lastCheckpoint && phase === 'PLAYING' && (
            <button
              type="button"
              onClick={handleReturnToCheckpoint}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5 text-emerald-600" />
              <span>Revenir au repère</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              startGameForDifficulty(selectedDifficulty, {
                resume: false,
                useCustomGrid: layout?.isCustomGrid,
              })
            }
            className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] hover:bg-[#EFE7D8] border border-[#DFD5C3] text-[#1D3B31] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Recommencer</span>
          </button>

          {!autoStart && (
            <button
              type="button"
              onClick={() => {
                if (moves > 0 && phase === 'PLAYING') {
                  setShowDiffSwitchConfirm(true);
                } else {
                  setPhase('SELECT');
                }
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] hover:bg-[#EFE7D8] border border-[#DFD5C3] text-[#21463A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Difficulté</span>
            </button>
          )}
        </div>
      </div>

      {/* INLINE CONFIRMATION FOR SWITCHING DIFFICULTY */}
      {showDiffSwitchConfirm && (
        <div className="px-4 py-2.5 bg-amber-50 border border-amber-300 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <span className="font-semibold">
            Ta progression actuelle est sauvegardée automatiquement. Revenir au choix de difficulté ?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowDiffSwitchConfirm(false);
                setPhase('SELECT');
              }}
              className="px-3 py-1 bg-[#21463A] text-white rounded-full font-bold cursor-pointer"
            >
              Oui, changer
            </button>
            <button
              type="button"
              onClick={() => setShowDiffSwitchConfirm(false)}
              className="px-3 py-1 bg-white border border-amber-300 rounded-full font-bold cursor-pointer"
            >
              Continuer la partie
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE KEYS INVENTORY BAR (IF KEYS ENABLED) */}
      {layout && layout.keyDoorPairs.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 px-3.5 py-2 bg-[#FAF6EE] border border-[#E6DEC8] rounded-xl text-xs">
          <span className="font-extrabold text-[#1D3B31]">Trousseau :</span>
          {layout.keyDoorPairs.map((pair) => {
            const hasKey = keysOwned.has(pair.id);
            const opened = unlockedDoorIds.has(pair.id);
            const pal = KEY_DOOR_PALETTE[pair.colorId];
            return (
              <span
                key={pair.id}
                className={`inline-flex items-center gap-1.5 font-bold ${
                  hasKey ? 'text-[#1D3B31]' : 'text-[#9CA3AF]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: hasKey ? pal.fill : '#D1D5DB' }}
                />
                <span>
                  Clé {pal.label}
                  {opened ? ' (porte ouverte)' : hasKey ? ' (en poche)' : ' (à trouver)'}
                </span>
              </span>
            );
          })}
        </div>
      )}

      {/* CANVAS VIEWPORT */}
      <div
        ref={viewportRef}
        className={`relative w-full rounded-2xl overflow-hidden border-2 border-[#C99A3B]/40 select-none touch-none ${
          isEffectiveFullScreen
            ? 'flex-1 min-h-[55vh]'
            : 'h-[420px] sm:h-[520px] md:h-[560px]'
        }`}
        style={{ backgroundColor: theme.backgroundColor }}
      >
        <canvas
          ref={canvasRef}
          onTouchStart={handleCanvasTouchStart}
          onTouchMove={handleCanvasTouchMove}
          onTouchEnd={handleCanvasTouchEnd}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          className="w-full h-full block cursor-grab active:cursor-grabbing"
        />

        {/* STATUS TOAST INSIDE VIEWPORT */}
        {statusToast && phase === 'PLAYING' && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 bg-[#1D3B31]/95 text-[#FAF6EE] border border-[#F3D27A]/50 rounded-full text-xs font-bold shadow-lg whitespace-nowrap max-w-[92%] truncate">
            {statusToast}
          </div>
        )}

        {/* RECENTER BUTTON WHEN MANUALLY PANNED */}
        {!autoFollow && phase === 'PLAYING' && (
          <button
            type="button"
            onClick={() => {
              setAutoFollow(true);
              setCameraOffset({ x: 0, y: 0 });
            }}
            className="absolute bottom-3 right-3 px-3 py-1.5 bg-[#1D3B31]/90 hover:bg-[#1D3B31] text-[#FAF6EE] rounded-full text-xs font-bold shadow-md inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#F3D27A]" />
            Recentrer
          </button>
        )}

        {/* VICTORY OVERLAY (only shown when SingleGamePortal does not render UniversalVictoryScreen) */}
        {phase === 'VICTORY' && layout && !hideVictoryOverlay && (
          <div className="absolute inset-0 bg-[#1D3B31]/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="w-full max-w-md bg-[#FAF6EE] border-2 border-[#C99A3B] rounded-3xl p-6 text-center space-y-4 shadow-2xl">
              <div className="relative flex items-center justify-center gap-2 py-1">
                <Star className="w-5 h-5 text-[#C99A3B] fill-[#F3D27A] animate-bounce" />
                <div className="w-14 h-14 rounded-2xl bg-white border-2 border-[#C99A3B]/60 flex items-center justify-center shadow-sm">
                  <Trophy className="w-7 h-7 text-[#B82E3D]" />
                </div>
                <Star
                  className="w-5 h-5 text-[#C99A3B] fill-[#F3D27A] animate-bounce"
                  style={{ animationDelay: '150ms' }}
                />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-extrabold text-[#21463A]">
                  {layout.isCustomGrid
                    ? `Grille sur mesure · ${layout.rows} × ${layout.cols}`
                    : `Difficulté ${diffMeta.label} · ${layout.rows} × ${layout.cols}`}
                </p>
                <h3 className="font-editorial text-2xl font-bold text-[#1D3B31]">
                  {config.victoryTitle}
                </h3>
                <p className="text-xs sm:text-sm text-[#4A5A54] leading-relaxed whitespace-pre-line">
                  {config.victoryText}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="bg-white border border-[#E2D8C5] rounded-xl p-2.5">
                  <div className="text-[10px] font-bold text-[#6B7280]">Temps</div>
                  <div className="text-sm font-extrabold text-[#1D3B31] tabular-nums mt-0.5">
                    {formatTime(elapsedSeconds)}
                  </div>
                </div>
                <div className="bg-white border border-[#E2D8C5] rounded-xl p-2.5">
                  <div className="text-[10px] font-bold text-[#6B7280]">Tes pas</div>
                  <div className="text-sm font-extrabold text-[#B82E3D] tabular-nums mt-0.5">
                    {moves}
                  </div>
                </div>
                <div className="bg-white border border-[#E2D8C5] rounded-xl p-2.5">
                  <div className="text-[10px] font-bold text-[#6B7280]">Minimum</div>
                  <div className="text-sm font-extrabold text-[#21463A] tabular-nums mt-0.5">
                    {layout.optimalMoves > 0 ? layout.optimalMoves : '—'}
                  </div>
                </div>
              </div>

              {layout.optimalMoves > 0 && moves <= layout.optimalMoves && (
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Parcours optimal atteint !</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    startGameForDifficulty(selectedDifficulty, {
                      resume: false,
                      useCustomGrid: layout.isCustomGrid,
                    })
                  }
                  className="px-4 py-2 bg-[#B82E3D] hover:bg-[#9E2431] text-[#FAF6EE] rounded-full text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {config.generationMode === 'random' ? 'Nouveau labyrinthe' : 'Recommencer'}
                </button>
                {!autoStart && (
                  <button
                    type="button"
                    onClick={() => setPhase('SELECT')}
                    className="px-4 py-2 bg-[#21463A] hover:bg-[#1D3B31] text-[#FAF6EE] rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#F3D27A]" />
                    Changer de difficulté
                  </button>
                )}
                {onBackToPortal && (
                  <button
                    type="button"
                    onClick={onBackToPortal}
                    className="px-4 py-2 bg-white hover:bg-[#F2EAD8] text-[#21463A] border border-[#21463A]/25 rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <BackArrow className="w-3.5 h-3.5" />
                    Salon de jeux
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TIMEOUT OVERLAY */}
        {phase === 'TIMEOUT' && (
          <div className="absolute inset-0 bg-[#1D3B31]/70 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#FAF6EE] border-2 border-[#B82E3D]/60 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
              <Clock className="w-10 h-10 text-[#B82E3D] mx-auto" />
              <div className="space-y-1">
                <h3 className="font-editorial text-xl font-bold text-[#1D3B31]">
                  Temps écoulé !
                </h3>
                <p className="text-xs text-[#4A5A54]">
                  Tu as effectué {moves} déplacements en mode {diffMeta.label}.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    startGameForDifficulty(selectedDifficulty, {
                      resume: false,
                      useCustomGrid: layout?.isCustomGrid,
                    })
                  }
                  className="px-4 py-2 bg-[#B82E3D] hover:bg-[#9E2431] text-[#FAF6EE] rounded-full text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Réessayer
                </button>
                {!autoStart && (
                  <button
                    type="button"
                    onClick={() => setPhase('SELECT')}
                    className="px-4 py-2 bg-white hover:bg-[#F2EAD8] text-[#21463A] border border-[#21463A]/25 rounded-full text-xs font-bold cursor-pointer"
                  >
                    Changer de difficulté
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* FOOTER CONTROLS: TOUCH D-PAD (HOLDABLE) + KEYBOARD HINT */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
        <div className="text-xs text-[#5C534A] text-center sm:text-left">
          <span className="font-bold text-[#1D3B31]">Contrôles :</span> Flèches ou ZQSD (maintiens pour avancer en continu), glissement tactile ou pavé directionnel.
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowDpad((v) => !v)}
            className="text-xs font-bold text-[#21463A] underline underline-offset-2 cursor-pointer"
          >
            {showDpad ? 'Masquer le pavé' : 'Afficher le pavé'}
          </button>
        </div>
      </div>

      {showDpad && phase === 'PLAYING' && (
        <div className="flex flex-col items-center gap-1.5 pt-1 select-none">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              startHoldMove(-1, 0);
            }}
            onPointerUp={stopHoldMove}
            onPointerLeave={stopHoldMove}
            onPointerCancel={stopHoldMove}
            className="w-12 h-11 bg-[#FAF6EE] hover:bg-[#EFE7D8] active:bg-[#21463A] active:text-white border border-[#C99A3B]/50 rounded-xl flex items-center justify-center text-[#1D3B31] shadow-2xs cursor-pointer touch-none"
            aria-label="Haut"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                startHoldMove(0, -1);
              }}
              onPointerUp={stopHoldMove}
              onPointerLeave={stopHoldMove}
              onPointerCancel={stopHoldMove}
              className="w-12 h-11 bg-[#FAF6EE] hover:bg-[#EFE7D8] active:bg-[#21463A] active:text-white border border-[#C99A3B]/50 rounded-xl flex items-center justify-center text-[#1D3B31] shadow-2xs cursor-pointer touch-none"
              aria-label="Gauche"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                startHoldMove(1, 0);
              }}
              onPointerUp={stopHoldMove}
              onPointerLeave={stopHoldMove}
              onPointerCancel={stopHoldMove}
              className="w-12 h-11 bg-[#FAF6EE] hover:bg-[#EFE7D8] active:bg-[#21463A] active:text-white border border-[#C99A3B]/50 rounded-xl flex items-center justify-center text-[#1D3B31] shadow-2xs cursor-pointer touch-none"
              aria-label="Bas"
            >
              <ArrowDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                startHoldMove(0, 1);
              }}
              onPointerUp={stopHoldMove}
              onPointerLeave={stopHoldMove}
              onPointerCancel={stopHoldMove}
              className="w-12 h-11 bg-[#FAF6EE] hover:bg-[#EFE7D8] active:bg-[#21463A] active:text-white border border-[#C99A3B]/50 rounded-xl flex items-center justify-center text-[#1D3B31] shadow-2xs cursor-pointer touch-none"
              aria-label="Droite"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
