import React, { useState } from 'react';
import { GameItem, PlayerScore, GameCategory } from '../types';
import { getGameCategory, isAdminEmail } from '../utils/categoriesAndUrls';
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
import { Play, Trophy, Sparkles, User, CheckCircle2, AlertCircle, LogOut, Lock, RotateCcw, Save, ShieldCheck, Pause, Heart, ExternalLink, Eye, Maximize2, X, Home, ArrowLeft, MoreVertical } from 'lucide-react';
import { LoginScreen } from './SubscriberViews';
import { OfficialShopHeader } from './OfficialShopHeader';
import { Footer } from './Footer';
import { ScrollToTopButton } from './ScrollToTopButton';
import { triggerMysteryWordConfetti } from '../utils/confetti';
import { ProtectedWatermarkOverlay } from './ProtectedWatermarkOverlay';
import { auth } from '../firebase';
import snailMascotImg from '../assets/images/user_snail_mascot_1789733276616.jpg';
import { signInWithGoogleSecure } from '../lib/googleAuth';
import { loginAdminWithPassword, setAdminToken } from '../utils/adminAuth';
import { GoogleNativeButton } from './GoogleNativeButton';


interface SingleGamePortalProps {
  game: GameItem;
  currentUserEmail: string;
  isSubscriber?: boolean;
  isUnlocked?: boolean;
  onLoginOrRegister: (email: string, isNewAccount: boolean, firstName?: string) => void;
  onLogout: () => void;
  onGameCompleted: (score: number, maxScore: number, timeSpent: number, moves?: number) => void;
  onUnlockGameWithCode?: (code: string) => Promise<{ success: boolean; game?: GameItem; error?: string }>;
  onOpenMemberDashboard?: () => void;
  onBackToPortal?: () => void;
  scores?: PlayerScore[];
  userFirstName?: string;
  onToggleClubAccess?: (game: GameItem) => void;
}

export const SingleGamePortal: React.FC<SingleGamePortalProps> = ({
  game,
  currentUserEmail,
  isSubscriber = false,
  isUnlocked = false,
  onLoginOrRegister,
  onLogout,
  onGameCompleted,
  onUnlockGameWithCode,
  onOpenMemberDashboard,
  onBackToPortal,
  scores = [],
  userFirstName = '',
  onToggleClubAccess
}) => {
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

  const handleResetGame = () => {
    setGameResult(null);
    setShowFullImageModal(false);
    setIsPlaying(true);
    setIsGamePaused(false);
    setPauseStart(null);
    setTotalPausedMs(0);
    setResetKey(prev => prev + 1);
  };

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
        setAuthError("Cette adresse est réservée à l'administration. Veuillez vous connecter avec le mot de passe admin.");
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
          setAuthError("Ce compte est associé à Google. Veuillez cliquer sur 'Continuer avec Google' pour vous connecter avec votre mot de passe Google.");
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
      setSaveModalError("Veuillez saisir une adresse e-mail valide.");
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
          setSaveModalError("Ce compte est associé à Google. Veuillez cliquer sur 'Continuer avec Google' pour vous identifier avec votre mot de passe Google.");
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

      setSaveSuccessToast("✨ Connecté avec votre compte Google vérifié ! Progression sauvegardée.");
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
        setAuthError(`Le domaine « ${currentHost} » n'est pas autorisé dans Firebase Auth. Connecte-toi sur jeux.stickyandkawaii.eu avec Google, ou utilise ton e-mail ici.`);
      } else {
        setAuthError("Connexion Google impossible. Veuillez autoriser les popups ou utiliser l'e-mail.");
      }
    }
  };

  const handleComplete = (score: number, maxScore: number, timeSpent: number, extraStats?: { moves?: number }) => {
    let adjustedTimeSpent = timeSpent;
    if (game.gameType !== 'wordsearch' && game.gameType !== 'memory') {
      const pausedSec = Math.floor(totalPausedMs / 1000);
      adjustedTimeSpent = Math.max(1, timeSpent - pausedSec);
    }

    setGameResult({
      score,
      maxScore,
      timeSpent: adjustedTimeSpent,
      moves: extraStats?.moves
    });
    onGameCompleted(score, maxScore, adjustedTimeSpent, extraStats?.moves);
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
    <div className="min-h-screen bg-[#F5EEFE] text-slate-800 flex flex-col font-sans select-none justify-between">
      {/* 1. OFFICIAL STICKY & KAWAII SHOP HEADER - Compact/hidden on mobile during active gameplay to maximize playable game area */}
      <div className={isPlaying ? "hidden md:block" : "block"}>
        <OfficialShopHeader currentUserEmail={currentUserEmail} isSubscriber={isSubscriber} />
      </div>

      {/* TOAST NOTIFICATION */}
      {saveSuccessToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#059669] text-white px-5 py-2.5 rounded-full font-extrabold text-xs shadow-lg flex items-center gap-2 animate-fade-in">
          <ShieldCheck className="w-4 h-4 text-white" />
          <span>{saveSuccessToast}</span>
        </div>
      )}

      {/* GAME HEADER WITH HOME BUTTON & MOBILE MENU */}
      <header className="bg-white/95 backdrop-blur-md border-b border-[#FFE3E8] px-2.5 sm:px-6 py-2.5 sm:py-3.5 shadow-2xs sticky top-0 z-30">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-2 sm:gap-3">
          {/* LEFT: BACK TO HOME, SNAIL ICON & GAME TITLE */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            {onBackToPortal && (
              <button
                type="button"
                onClick={onBackToPortal}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-slate-700 hover:text-slate-900 text-xs font-black transition-all active:scale-95 cursor-pointer shadow-2xs shrink-0"
                title="Retourner à l'accueil"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#FF758F]" />
                <span className="text-xs">Accueil</span>
              </button>
            )}
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#FFE4E6] flex items-center justify-center text-[#E11D48] text-base sm:text-xl shrink-0 font-bold shadow-xs">
              🐌
            </div>
            <div className="truncate min-w-0">
              <span className="text-[9px] sm:text-[11px] font-black text-[#FF758F] uppercase tracking-wider block leading-none mb-0.5">The Snail's Gazette</span>
              <span className="text-xs sm:text-base font-black text-slate-800 truncate block leading-tight">{game.title}</span>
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
                    ? 'bg-rose-100 text-rose-950 border-rose-300 hover:bg-rose-200'
                    : game.accessType === 'subscribers'
                    ? 'bg-amber-100 text-amber-950 border-amber-300 hover:bg-amber-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                }`}
                title="Cliquer pour changer le type d'accès"
              >
                <span>
                  {game.accessType === 'members' ? '👑 Accès : Club' : game.accessType === 'subscribers' ? '⚔️ Accès : Abonnés' : '🌸 Accès : Gratuit'}
                </span>
              </button>
            )}
            {currentUserEmail ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className={`inline-flex items-center text-[9px] sm:text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap shadow-2xs ${
                  isSubscriber 
                    ? 'bg-amber-100 text-amber-900 border border-amber-300' 
                    : 'bg-pink-50 text-[#E11D48] border border-pink-200'
                }`}>
                  {isSubscriber ? '⚔️ Abonné' : '🌸 Gratuit'}
                </span>
                <span className="text-[11px] sm:text-sm font-black text-[#E11D48] bg-[#FFF0F3] px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full border border-[#FECDD3] flex items-center gap-1.5 shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#E11D48]" />
                  <span className="hidden sm:inline">Connecté :</span> {userFirstName || currentUserEmail.split('@')[0]}
                </span>
                {onOpenMemberDashboard && (
                  <button
                    onClick={onOpenMemberDashboard}
                    className="text-[11px] sm:text-xs font-bold text-slate-600 hover:text-slate-900 bg-stone-100 hover:bg-stone-200 px-3 py-1.5 rounded-full transition-colors cursor-pointer shadow-xs"
                  >
                    Mes Jeux 📋
                  </button>
                )}
                <button
                  onClick={onLogout}
                  className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg transition-colors cursor-pointer"
                  title="Se déconnecter"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 flex items-center gap-1">
                  <User className="w-3 h-3 text-emerald-600" />
                  <span>Invité</span>
                </span>
                {isPlaying && (
                  <button
                    onClick={() => setShowSaveProgressModal(true)}
                    className="text-[11px] font-black text-[#E11D48] bg-[#FFF0F3] hover:bg-[#FFE4E6] border border-[#FECDD3] px-3 py-1 rounded-full transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs active:scale-95"
                  >
                    <Sparkles className="w-3 h-3 text-[#E11D48]" />
                    <span>Sauvegarder ma progression</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: MOBILE STREAMLINED ACTIONS & MENU BUTTON */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            {currentUserEmail ? (
              <span className="text-[10px] font-black text-[#E11D48] bg-[#FFF0F3] px-2 py-0.5 rounded-full border border-[#FECDD3] max-w-[90px] truncate">
                {userFirstName || currentUserEmail.split('@')[0]}
              </span>
            ) : isPlaying ? (
              <button
                type="button"
                onClick={() => setShowSaveProgressModal(true)}
                className="text-[11px] font-black text-[#E11D48] bg-[#FFF0F3] hover:bg-[#FFE4E6] border border-[#FECDD3] px-2.5 py-1 rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-2xs active:scale-95"
              >
                <Sparkles className="w-3 h-3 text-[#E11D48]" />
                <span>Sauver</span>
              </button>
            ) : (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Invité
              </span>
            )}

            <button
              type="button"
              onClick={() => setMobileGameMenuOpen(!mobileGameMenuOpen)}
              className="p-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-700 active:scale-95 transition-all cursor-pointer shadow-2xs flex items-center justify-center"
              aria-label="Menu mobile du jeu"
              title="Menu du jeu"
            >
              {mobileGameMenuOpen ? <X className="w-4 h-4 text-slate-700" /> : <MoreVertical className="w-4 h-4 text-slate-700" />}
            </button>
          </div>
        </div>

        {/* MOBILE DROPDOWN MENU */}
        {mobileGameMenuOpen && (
          <div className="md:hidden border-t border-[#FFE3E8] bg-white/98 backdrop-blur-md px-3.5 py-3 shadow-xl animate-fade-in space-y-2 mt-2 rounded-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 truncate">
                <span className="text-base">🐌</span>
                <span className="text-xs font-black text-slate-800 truncate">{game.title}</span>
              </div>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                currentUserEmail 
                  ? (isSubscriber ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-pink-50 text-[#E11D48] border border-pink-200')
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}>
                {currentUserEmail ? (isSubscriber ? '⚔️ Abonné' : '🌸 Gratuit') : '👤 Invité'}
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
                  className="w-full py-2 px-3 rounded-xl bg-stone-50 hover:bg-stone-100 text-slate-700 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer text-left"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-purple-600 shrink-0" />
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
                  className="w-full py-2 px-3 rounded-xl bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] text-xs font-black flex items-center gap-2 transition-colors border border-[#FECDD3] cursor-pointer text-left"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
                  <span>Sauvegarder ma progression</span>
                </button>
              )}

              {currentUserEmail && onOpenMemberDashboard && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileGameMenuOpen(false);
                    onOpenMemberDashboard();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-stone-50 hover:bg-stone-100 text-slate-700 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer text-left"
                >
                  <span>📋 Mes Jeux Débloqués</span>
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
                      ? 'bg-rose-100 text-rose-950 border border-rose-300'
                      : game.accessType === 'subscribers'
                      ? 'bg-amber-100 text-amber-950 border border-amber-300'
                      : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  }`}
                >
                  <span>
                    {game.accessType === 'members' ? '👑 Accès : Club' : game.accessType === 'subscribers' ? '⚔️ Accès : Abonnés' : '🌸 Accès : Gratuit'}
                  </span>
                </button>
              )}

              {onBackToPortal && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileGameMenuOpen(false);
                    onBackToPortal();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-stone-50 hover:bg-stone-100 text-slate-700 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer text-left"
                >
                  <Home className="w-3.5 h-3.5 text-[#FF758F] shrink-0" />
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
                  className="w-full py-2 px-3 rounded-xl hover:bg-rose-50 text-rose-600 text-xs font-bold flex items-center gap-2 transition-colors text-left cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>Se déconnecter</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-1.5 py-2 sm:p-6 md:p-8 flex flex-col items-center justify-start my-auto">
        {/* DRAFT GATE: IF GAME IS IN DRAFT AND USER IS NOT ADMIN */}
        {game.isDraft && !isAdminEmail(currentUserEmail) ? (
          <div className="max-w-md w-full bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-8 shadow-sm text-center space-y-5 animate-fade-in my-auto">
            <div className="w-14 h-14 bg-slate-100 text-slate-600 rounded-2xl flex items-center justify-center text-2xl mx-auto shadow-inner border border-slate-300">
              📝
            </div>
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-200 text-slate-800 text-[10px] font-black uppercase tracking-wider">
                <span>Brouillon en préparation</span>
              </div>
              <h2 className="text-xl font-black text-slate-800">{game.title}</h2>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Ce jeu est actuellement en cours de préparation par l'équipe et n'est pas encore accessible au public.
              </p>
            </div>
            {onBackToPortal && (
              <button
                type="button"
                onClick={onBackToPortal}
                className="w-full py-3 bg-[#FF758F] hover:bg-[#FF4D6D] text-white font-black rounded-xl text-xs sm:text-sm shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Retourner à l'accueil des jeux</span>
              </button>
            )}
          </div>
        ) : !isPublicGame(game) && !isSubscriber && !isUnlocked && !isAdminEmail(currentUserEmail) ? (
          <div className="max-w-md w-full bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-8 shadow-sm text-center space-y-5 animate-fade-in">
            <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center text-2xl mx-auto shadow-inner border border-amber-200">
              🔒
            </div>
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase tracking-wider">
                <span>⚔️ Club des Mousquetaires</span>
              </div>
              <h2 className="text-xl font-black text-slate-800">{game.title}</h2>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Ce jeu est une aventure exclusive réservée aux abonnés du Club des Mousquetaires.
              </p>
            </div>

            {/* Lightly blurred thumbnail preview */}
            <div className="relative overflow-hidden rounded-2xl border border-stone-200 my-3">
              <div className="blur-xs opacity-75 pointer-events-none scale-105">
                <GameThumbnailVignette game={game} />
              </div>
              <div className="absolute inset-0 bg-slate-900/20 backdrop-blur-2xs flex items-center justify-center">
                <span className="bg-white/95 text-slate-800 text-[11px] font-black px-3 py-1 rounded-full shadow-md flex items-center gap-1.5">
                  <Lock className="w-3 h-3 text-amber-600" />
                  <span>Contenu Réservé</span>
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 text-left">
                <div className="text-[11px] font-black text-slate-700 mb-1 flex items-center gap-1.5">
                  <span>📬</span>
                  <span>Tu as le code de ce jeu ?</span>
                </div>
                <p className="text-[10px] text-slate-500 font-medium mb-2.5">
                  Entre ton code pour le débloquer définitivement sur ton compte et jouer immédiatement :
                </p>
                <form onSubmit={handleGateUnlock} className="flex gap-1.5">
                  <input
                    type="text"
                    value={gateCodeInput}
                    onChange={e => setGateCodeInput(e.target.value)}
                    placeholder="Ex: 178868"
                    className="flex-1 px-3 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-[#FF758F] font-mono uppercase"
                  />
                  <button
                    type="submit"
                    disabled={isGateUnlocking || !gateCodeInput.trim()}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    {isGateUnlocking ? "..." : "Valider"}
                  </button>
                </form>
                {gateUnlockError && (
                  <div className="mt-2 text-[10px] font-bold text-rose-600">
                    ⚠️ {gateUnlockError}
                  </div>
                )}
              </div>

              <a
                href="https://www.patreon.com/cw/Stickyandkawaii62"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 bg-[#FF758F] hover:bg-[#FF4D6D] text-white font-black rounded-xl text-xs sm:text-sm shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Découvrir le Club des Mousquetaires</span>
                <ExternalLink className="w-4 h-4" />
              </a>

              {currentUserEmail ? (
                <button
                  onClick={onLogout}
                  className="w-full py-2 bg-stone-100 hover:bg-stone-200 text-slate-600 font-bold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  Changer de compte
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (onOpenMemberDashboard) onOpenMemberDashboard();
                    else window.location.hash = '#login';
                  }}
                  className="w-full py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  Déjà abonné ? Me connecter
                </button>
              )}

              {onBackToPortal && (
                <button
                  onClick={onBackToPortal}
                  className="text-xs text-slate-400 hover:text-slate-600 font-bold underline pt-2 block mx-auto cursor-pointer"
                >
                  Retour aux jeux publics gratuits
                </button>
              )}
            </div>
          </div>
        ) : !isPlaying && !currentUserEmail ? (
          /* 1. INITIAL ENTRY SCREEN: 2 CLEAR CHOICES ONLY (GUEST OR REGISTER/LOGIN) */
          <div className="max-w-xl w-full bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-8 shadow-sm text-center space-y-6">
            {/* Header / Game Summary */}
            <div className="space-y-2 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#FFE4E6] text-[#E11D48] text-[11px] font-black">
                <span>{category}</span> • <span>{game.gameType.toUpperCase()}</span>
              </div>
              <h1 className="text-2xl font-black text-slate-800 leading-tight">{game.title}</h1>
              <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed bg-[#FFFBFB] p-3.5 rounded-2xl border border-[#FFE3E8]/80">
                {game.description || "Jeu interactif exclusif de The Snail's Gazette. Choisis ton mode de jeu ci-dessous pour démarrer !"}
              </p>

              {/* Game Thumbnail Vignette */}
              <div className="pt-1">
                <GameThumbnailVignette game={game} />
              </div>
            </div>

            {/* 2 DISTINCT MODES : GUEST OR MEMBER */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left pt-2">
              {/* MODE 1: GUEST */}
              <div className="bg-stone-50 border border-stone-200/90 rounded-2xl p-4 flex flex-col justify-between space-y-3">
                <div>
                  <div className="text-xs font-black text-slate-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <User className="w-4 h-4 text-slate-600" />
                    <span>1. Jouer en Invité</span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Jouez immédiatement et librement sans création de compte.
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-stone-200/60">
                  <button
                    onClick={handleStartGuest}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-extrabold rounded-xl text-xs transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current text-white" />
                    <span>Lancer la partie</span>
                  </button>
                </div>
              </div>

              {/* MODE 2: REGISTER / MEMBER */}
              <div className="bg-[#FFF0F3] border border-[#FECDD3] rounded-2xl p-4 flex flex-col justify-between space-y-3">
                <div>
                  <div className="text-xs font-black text-[#E11D48] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#E11D48]" />
                    <span>2. Connexion / Inscription</span>
                  </div>
                  <p className="text-[11px] text-slate-600 font-medium leading-relaxed">
                    Sauvegarde ce jeu et tes records dans ton espace membre.
                  </p>
                </div>

                <form onSubmit={handleMemberSubmit} className="space-y-2 pt-0.5">
                  {authError && (
                    <div className="bg-red-50 border border-red-200 text-red-600 text-[10px] font-bold p-1.5 rounded-lg text-center space-y-1">
                      <div className="flex items-center justify-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{authError}</span>
                      </div>
                      {authError.includes('Firebase Auth') && typeof window !== 'undefined' && window.location.hostname !== 'jeux.stickyandkawaii.eu' && (
                        <a
                          href={`https://jeux.stickyandkawaii.eu/${window.location.hash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block text-purple-700 underline font-extrabold"
                        >
                          Ouvrir sur jeux.stickyandkawaii.eu →
                        </a>
                      )}
                    </div>
                  )}

                  <input
                    type="email"
                    value={emailInput}
                    onChange={e => { setEmailInput(e.target.value); setAuthError(null); }}
                    placeholder="Adresse e-mail..."
                    className="w-full bg-white border border-[#FECDD3] rounded-xl px-2.5 py-1.5 text-slate-800 placeholder-slate-400 text-[11px] font-bold focus:outline-none focus:border-[#FF758F]"
                  />
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={e => { setPasswordInput(e.target.value); setAuthError(null); }}
                    placeholder="Mot de passe..."
                    className="w-full bg-white border border-[#FECDD3] rounded-xl px-2.5 py-1.5 text-slate-800 placeholder-slate-400 text-[11px] font-bold focus:outline-none focus:border-[#FF758F]"
                  />

                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold px-1">
                    <button
                      type="button"
                      onClick={() => setIsRegistering(!isRegistering)}
                      className="text-[#E11D48] hover:underline cursor-pointer"
                    >
                      {isRegistering ? "Déjà un compte ? Se connecter" : "Nouveau ? Créer un compte"}
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-xl text-xs shadow-2xs cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-1"
                  >
                    <span>{isRegistering ? "🌸 Créer mon compte gratuit" : "🔑 Se connecter"}</span>
                  </button>
                </form>

                <div className="flex items-center pt-1">
                  <div className="flex-1 border-t border-[#FECDD3]/80"></div>
                  <span className="px-2 text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">ou avec Google</span>
                  <div className="flex-1 border-t border-[#FECDD3]/80"></div>
                </div>

                {/* Google Button as secondary */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full bg-white hover:bg-stone-50 border border-stone-300 text-slate-700 font-extrabold py-2 px-3 rounded-xl text-[11px] flex items-center justify-center gap-2 shadow-2xs transition-all active:scale-95 cursor-pointer"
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
              <div className="pt-2 text-center border-t border-[#FFE3E8]/80">
                <button
                  type="button"
                  onClick={onBackToPortal}
                  className="inline-flex items-center gap-2 text-xs text-slate-500 hover:text-slate-800 font-extrabold px-4 py-2 rounded-xl hover:bg-stone-50 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#FF758F]" />
                  <span>Retourner à l'accueil des jeux</span>
                </button>
              </div>
            )}
          </div>
        ) : null}

        {/* 2. LOGGED IN MEMBER BUT NOT YET PLAYING */}
        {!isPlaying && currentUserEmail && (
          <div className="max-w-md w-full bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-8 shadow-sm text-center space-y-5">
            <div className="w-14 h-14 bg-[#FFE4E6] text-[#E11D48] rounded-2xl flex items-center justify-center text-2xl mx-auto shadow-inner">
              ✨
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800">{game.title}</h2>
              <p className="text-xs text-slate-500 mt-1 font-medium leading-relaxed">
                Connecté en tant que <strong className="text-[#E11D48]">{currentUserEmail}</strong>.
                Ce jeu est automatiquement enregistré dans tes jeux débloqués !
              </p>
            </div>

            <div className="pt-2 space-y-2">
              <button
                onClick={() => {
                  setIsPlaying(true);
                  setGameResult(null);
                }}
                className="w-full py-3 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-sm cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Démarrer le jeu</span>
              </button>
              {onOpenMemberDashboard && (
                <button
                  onClick={onOpenMemberDashboard}
                  className="w-full py-2.5 bg-stone-100 hover:bg-stone-200 text-slate-700 font-bold rounded-2xl text-xs transition-colors cursor-pointer"
                >
                  Voir tous mes jeux débloqués
                </button>
              )}
            </div>
          </div>
        )}

        {/* 3. ACTIVE GAME PLAYING (GUEST OR LOGGED IN) */}
        {isPlaying && (
          <div className="w-full max-w-7xl space-y-4">
            {/* GUEST BANNER WITH DIRECT BUTTONS TO SAVE PROGRESS AND RETURN HOME */}
            {!currentUserEmail && !gameResult && (
              <div className="bg-gradient-to-r from-[#FFF0F3] via-white to-[#FFF8F8] border border-[#FECDD3] rounded-2xl p-3 sm:px-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs animate-fade-in max-w-7xl mx-auto">
                <div className="flex items-center gap-2.5 text-left w-full sm:w-auto">
                  <div className="w-8 h-8 rounded-xl bg-white text-[#E11D48] border border-[#FECDD3] flex items-center justify-center text-sm font-black shrink-0 shadow-2xs">
                    🎮
                  </div>
                  <div>
                    <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <span>Partie en cours (Invité)</span>
                    </div>
                    <p className="text-[11px] text-slate-600 font-medium">
                      Tu joues librement en tant qu'invité. Sauvegarde tes résultats pour les retrouver !
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {onBackToPortal && (
                    <button
                      type="button"
                      onClick={onBackToPortal}
                      className="flex-1 sm:flex-initial px-3.5 py-2 bg-white hover:bg-stone-50 border border-stone-200 text-slate-700 text-xs font-black rounded-xl shadow-2xs transition-all active:scale-95 cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
                    >
                      <Home className="w-3.5 h-3.5 text-slate-500" />
                      <span>Retourner à l'accueil</span>
                    </button>
                  )}
                  <button
                    onClick={() => setShowSaveProgressModal(true)}
                    className="flex-1 sm:flex-initial px-4 py-2 bg-[#FF758F] hover:bg-[#FF5277] text-white text-xs font-black rounded-xl shadow-2xs transition-all active:scale-95 cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                    <span>Sauvegarder</span>
                  </button>
                </div>
              </div>
            )}

            {/* GAME RESULTS SUMMARY IF COMPLETED */}
            {gameResult ? (
              <div className="bg-white border border-[#FFE3E8] rounded-3xl p-6 sm:p-8 shadow-sm text-center space-y-5 animate-fade-in">
                <div className="w-16 h-16 bg-[#FFE4E6] text-[#E11D48] rounded-3xl flex items-center justify-center text-3xl mx-auto shadow-inner">
                  🎉
                </div>
                <div>
                  <h2 className="text-2xl font-black text-slate-800">Partie Terminée !</h2>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Bravo <strong className="text-[#E11D48]">{resolvedPlayerDisplay}</strong>, {isMoveBasedGame ? 'tu as réussi le défi !' : 'ton score a été enregistré !'}
                  </p>
                </div>

                {/* 1. NONOGRAM (MONOGRAMME) FINAL RESULT SHOWCASE */}
                {game.gameType === 'nonogram' && (() => {
                  const solution: (number | boolean)[][] = 
                    (game.data?.solution && Array.isArray(game.data.solution) && game.data.solution.length > 0)
                      ? game.data.solution
                      : (game.data?.grid && Array.isArray(game.data.grid) && game.data.grid.length > 0)
                      ? game.data.grid
                      : [
                          [0, 1, 1, 0, 0],
                          [1, 1, 1, 1, 0],
                          [1, 0, 1, 1, 1],
                          [1, 1, 1, 1, 1],
                          [0, 1, 1, 1, 1]
                        ];
                  const numRows = solution.length;
                  const numCols = solution[0]?.length || 5;
                  const pixelColor = game.data?.appearance?.color || game.data?.color || game.themeColor || '#8B5CF6';
                  const revealTitle = game.data?.revealTitle || game.title || 'Dessin Mystère';
                  const revealEmoji = game.data?.revealEmoji || '🎨';

                  return (
                    <div className="bg-gradient-to-br from-purple-50 via-pink-50/50 to-purple-50 border-2 border-purple-200 rounded-3xl p-5 sm:p-7 max-w-md mx-auto text-center space-y-4 shadow-sm animate-fade-in">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-600 text-white rounded-full text-xs font-black shadow-2xs">
                          <Sparkles className="w-3.5 h-3.5" /> Résultat Dévoilé
                        </span>
                        <span className="text-[11px] font-extrabold text-purple-700 bg-purple-100/80 px-2.5 py-1 rounded-lg">
                          Pixel Art Révélé ✨
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="text-4xl animate-bounce">{revealEmoji}</div>
                        <h3 className="text-xl font-black text-purple-950">{revealTitle}</h3>
                        <p className="text-xs text-slate-600 font-medium">
                          Voici le résultat final obtenu en noircissant les bonnes cases !
                        </p>
                      </div>

                      {/* Clean Pixel Art Artwork Grid */}
                      <div className="flex justify-center py-2">
                        <div className="inline-block p-3 sm:p-4 bg-white rounded-2xl border-2 border-purple-200 shadow-md">
                          <div 
                            className="grid gap-1 select-none"
                            style={{
                              gridTemplateColumns: `repeat(${numCols}, minmax(0, 1fr))`
                            }}
                          >
                            {solution.map((row, r) => 
                              row.map((val, c) => {
                                const isFilled = Boolean(val);
                                return (
                                  <div 
                                    key={`nonogram-result-grid-${r}-${c}`}
                                    className={`w-6 h-6 sm:w-8 sm:h-8 rounded-md transition-all ${
                                      isFilled 
                                        ? 'shadow-xs scale-95 ring-1 ring-black/10' 
                                        : 'bg-slate-100/60 border border-slate-200/50'
                                    }`}
                                    style={{
                                      backgroundColor: isFilled ? pixelColor : undefined
                                    }}
                                  />
                                );
                              })
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-2 text-[11px] font-bold text-purple-700 bg-purple-100/60 py-1 px-3 rounded-full mx-auto w-fit">
                        <span>Grille {numRows} × {numCols} pixels</span>
                        <span>•</span>
                        <span>100% Découvert</span>
                      </div>
                    </div>
                  );
                })()}

                {/* 2. PUZZLE COULISSANT FINAL RESULT SHOWCASE */}
                {game.gameType === 'slidingpuzzle' && (
                  <div className="bg-gradient-to-br from-sky-50 via-indigo-50/40 to-blue-50 border-2 border-sky-200 rounded-3xl p-5 sm:p-7 max-w-md mx-auto text-center space-y-4 shadow-sm animate-fade-in">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-sky-600 text-white rounded-full text-xs font-black shadow-2xs">
                        <Sparkles className="w-3.5 h-3.5" /> Image Reconstituée
                      </span>
                      <span className="text-[11px] font-extrabold text-sky-800 bg-sky-100 px-2.5 py-1 rounded-lg">
                        Puzzle Résolu 🧩
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-xl font-black text-slate-800">{game.title}</h3>
                      <p className="text-xs text-slate-600 font-medium">
                        Toutes les pièces sont réassemblées, voici l'image complète dans son ensemble !
                      </p>
                    </div>

                    <div 
                      className="relative rounded-2xl overflow-hidden border-4 border-white shadow-xl bg-slate-900 max-w-xs sm:max-w-sm mx-auto group select-none"
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      <img
                        src={game.data?.imageUrl || '/assets/logo.png'}
                        alt={game.title}
                        draggable={false}
                        className="w-full h-auto object-contain max-h-72 mx-auto rounded-xl transition-transform duration-300 group-hover:scale-102 select-none pointer-events-none"
                      />
                      {/* Filigrane de protection Sticky & Kawaii */}
                      <ProtectedWatermarkOverlay label="Sticky and Kawaii" showTag={false} />
                      <button
                        type="button"
                        onClick={() => setShowFullImageModal(true)}
                        className="absolute bottom-2.5 right-2.5 z-20 bg-black/75 hover:bg-black/90 backdrop-blur-xs text-white text-[11px] font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer transition-colors"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Agrandir</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. MOTS MÊLÉS FINAL RESULT SHOWCASE */}
                {game.gameType === 'wordsearch' && (() => {
                  const wordsList: string[] = (game.data?.words && Array.isArray(game.data.words)) ? game.data.words : [];
                  return (
                    <div className="bg-gradient-to-br from-emerald-50 via-teal-50/50 to-emerald-50 border-2 border-emerald-200 rounded-3xl p-5 sm:p-7 max-w-lg mx-auto text-center space-y-4 shadow-sm animate-fade-in">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-600 text-white rounded-full text-xs font-black shadow-2xs">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mots Mêlés Complétés
                        </span>
                        <span className="text-[11px] font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-lg">
                          {wordsList.length} / {wordsList.length} mots trouvés 🎯
                        </span>
                      </div>

                      <div className="space-y-1 text-left">
                        <h3 className="text-lg font-black text-emerald-950">Résultat de la grille</h3>
                        <p className="text-xs text-slate-600 font-medium">
                          Félicitations ! Voici l'ensemble des mots trouvés dans la grille :
                        </p>
                      </div>

                      {/* Chips of all words */}
                      <div className="flex flex-wrap gap-2 justify-center py-1">
                        {wordsList.map((w, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-emerald-300 text-emerald-800 rounded-xl text-xs font-bold shadow-2xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{w}</span>
                          </span>
                        ))}
                      </div>

                      {/* Mystery hidden word if present */}
                      {game.data?.hiddenWord && (
                        <div className="mt-3 p-4 bg-gradient-to-r from-purple-50 via-pink-50/60 to-purple-50 border-2 border-purple-300 rounded-2xl text-center space-y-2 shadow-xs relative overflow-hidden">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
                              Mot Caché Mystère Découvert
                            </span>
                            <button
                              type="button"
                              onClick={triggerMysteryWordConfetti}
                              className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-black rounded-lg shadow-2xs transition-all active:scale-95 cursor-pointer flex items-center gap-1 shrink-0"
                              title="Relancer les confettis !"
                            >
                              🎉 Confettis
                            </button>
                          </div>
                          <div className="text-2xl sm:text-3xl font-black text-purple-900 tracking-widest uppercase">
                            {game.data.hiddenWord}
                          </div>
                          {game.data.hiddenWordClue && (
                            <p className="text-xs text-purple-700 italic font-medium">
                              Indice : "{game.data.hiddenWordClue}"
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 4. PHRASE CODÉE / CRYPTOGRAMME FINAL RESULT SHOWCASE */}
                {(game.gameType === 'coded_phrase' || game.gameType === 'cryptogram' || game.gameType === 'phrase') && (() => {
                  const phraseText = game.data?.text || game.data?.sentence || game.data?.phrase || "";
                  const phraseAuthor = game.data?.author || "";
                  return (
                    <div className="bg-gradient-to-br from-amber-50 via-orange-50/60 to-amber-50 border-2 border-amber-300 rounded-3xl p-5 sm:p-7 max-w-xl mx-auto text-center space-y-3.5 shadow-sm animate-fade-in">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-amber-600 text-white rounded-full text-xs font-black shadow-2xs">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Phrase Décodée avec Succès
                        </span>
                        <span className="text-[11px] font-extrabold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-lg">
                          100% résolu 🎯
                        </span>
                      </div>

                      <div className="space-y-2 p-4 bg-white/95 rounded-2xl border-2 border-amber-200 shadow-2xs">
                        <span className="text-[11px] font-black uppercase tracking-wider text-amber-800 block">
                          📜 Phrase Mystère Reconstituée
                        </span>
                        <p className="text-base sm:text-xl font-black text-slate-900 tracking-wide leading-relaxed">
                          « {phraseText} »
                        </p>
                        {phraseAuthor && (
                          <p className="text-xs font-semibold text-amber-700 italic pt-1">
                            — {phraseAuthor}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })()}

                <div className={`grid ${isTimeBasedGame ? (isWordSearch ? 'grid-cols-2' : 'grid-cols-1') : (isMoveBasedGame ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3')} gap-4 max-w-md mx-auto pt-2`}>
                  {isTimeBasedGame ? (
                    <>
                      <div className="bg-emerald-50/80 border-2 border-emerald-200 p-4 rounded-2xl shadow-xs">
                        <div className="text-[11px] uppercase tracking-wider font-black text-emerald-700">
                          Temps Réalisé ⏱️
                        </div>
                        <div className="text-2xl font-black text-emerald-950 mt-1 font-mono">
                          {formatGameDuration(gameResult.timeSpent)}
                        </div>
                      </div>
                      {isWordSearch && (
                        <div className="bg-stone-50 border-2 border-stone-200/80 p-4 rounded-2xl shadow-xs">
                          <div className="text-[11px] uppercase tracking-wider font-black text-slate-400">
                            Mots Trouvés
                          </div>
                          <div className="text-2xl font-black text-[#E11D48] mt-1">
                            {gameResult.score} / {gameResult.maxScore}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      {!isMoveBasedGame && (
                        <div className="bg-stone-50 border-2 border-stone-200/80 p-4 rounded-2xl shadow-xs">
                          <div className="text-[11px] uppercase tracking-wider font-black text-slate-400">
                            Score
                          </div>
                          <div className="text-2xl font-black text-[#E11D48] mt-1">
                            {gameResult.score} / {gameResult.maxScore}
                          </div>
                        </div>
                      )}
                      <div className="bg-stone-50 border-2 border-stone-200/80 p-4 rounded-2xl shadow-xs">
                        <div className="text-[11px] uppercase tracking-wider font-black text-slate-400">
                          Temps
                        </div>
                        <div className="text-2xl font-black text-slate-800 mt-1">
                          {formatGameDuration(gameResult.timeSpent)}
                        </div>
                      </div>
                    </>
                  )}
                  {gameResult.moves !== undefined && (
                    <div className="bg-stone-50 border-2 border-stone-200/80 p-4 rounded-2xl shadow-xs">
                      <div className="text-[11px] uppercase tracking-wider font-black text-slate-400">
                        {game.gameType === 'secret_code' ? 'Tentatives' : 'Nombre de Coups'}
                      </div>
                      <div className="text-2xl font-black text-[#E11D48] mt-1">
                        {gameResult.moves}
                      </div>
                    </div>
                  )}
                </div>

                {/* ALL-TIME BEST BADGES & FEEDBACK */}
                <div className="bg-purple-50/60 border border-purple-100 rounded-3xl p-4.5 max-w-md mx-auto flex flex-col gap-3 shadow-2xs">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5 text-left">
                      <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center text-lg shrink-0 shadow-xs">
                        {isTimeBasedGame ? '⚡' : '👑'}
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider font-extrabold text-purple-600 leading-none">
                          {isTimeBasedGame
                            ? 'Meilleur chrono de vitesse'
                            : isMoveBasedGame 
                            ? 'Meilleur record de coups' 
                            : 'Meilleur score historique'}
                        </div>
                        <div className="text-base font-black text-slate-800 mt-1">
                          {isTimeBasedGame
                            ? formatGameDuration(bestTimeOfAllTime || gameResult.timeSpent)
                            : isMoveBasedGame 
                            ? `${bestMovesOfAllTime !== undefined ? bestMovesOfAllTime : (gameResult.moves || 1)} ${game.gameType === 'secret_code' ? 'tentative(s)' : 'coups'}`
                            : `${bestScoreOfAllTime} / ${gameResult.maxScore}`
                          }
                        </div>
                      </div>
                    </div>
                    
                    <div className="text-right shrink-0">
                      {isTimeBasedGame ? (
                        isNewTimeRecord ? (
                          <span className="px-2.5 py-1 bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider rounded-lg shadow-2xs">
                            🏆 Nouveau Record !
                          </span>
                        ) : isTiedTimeRecord ? (
                          <span className="px-2.5 py-1 bg-purple-600 text-white text-[10px] font-black uppercase tracking-wider rounded-lg shadow-2xs">
                            ✨ Record Égalé !
                          </span>
                        ) : isSlowerThanBest ? (
                          <span className="px-2.5 py-1 bg-[#FF758F] text-white text-[10px] font-black uppercase tracking-wider rounded-lg shadow-2xs">
                            ⚡ Presque !
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 bg-purple-600 text-white text-[10px] font-black uppercase tracking-wider rounded-lg shadow-2xs">
                            ⭐ Premier Chrono !
                          </span>
                        )
                      ) : isNewRecord ? (
                        <span className="px-2.5 py-1 bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider rounded-lg shadow-2xs">
                          🏆 Nouveau Record !
                        </span>
                      ) : isTiedRecord ? (
                        <span className="px-2.5 py-1 bg-purple-600 text-white text-[10px] font-black uppercase tracking-wider rounded-lg shadow-2xs">
                          ✨ Record Égalé !
                        </span>
                      ) : isWorseThanBest ? (
                        <span className="px-2.5 py-1 bg-[#FF758F] text-white text-[10px] font-black uppercase tracking-wider rounded-lg shadow-2xs">
                          💪 Presque !
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 bg-purple-600 text-white text-[10px] font-black uppercase tracking-wider rounded-lg shadow-2xs">
                          ⭐ Premier essai !
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Motivations and CTA to decide if they want to improve */}
                  <div className="text-xs text-left border-t border-purple-100 pt-2.5 font-medium text-slate-600">
                    {isTimeBasedGame ? (
                      isNewTimeRecord ? (
                        <p className="text-emerald-700 font-semibold">
                          🎉 Félicitations{userFirstName ? `, ${userFirstName}` : ''} ! Tu viens d'établir ton nouveau record de vitesse avec seulement <strong>{formatGameDuration(currentTimeSpent)}</strong> !
                        </p>
                      ) : isTiedTimeRecord ? (
                        <p className="text-purple-700 font-semibold">
                          🔥 Excellent{userFirstName ? `, ${userFirstName}` : ''} ! Tu as égalé ton meilleur chrono de {formatGameDuration(currentTimeSpent)}. Rejoue pour essayer de passer sous cette barre !
                        </p>
                      ) : isSlowerThanBest ? (
                        <div className="space-y-1">
                          <p className="text-slate-700">
                            {isCodedPhrase ? "Phrase décodée" : "Grille terminée"} en <strong>{formatGameDuration(currentTimeSpent)}</strong>. {userFirstName ? `${userFirstName}, ton` : 'Ton'} record de vitesse est de <strong className="text-purple-700 font-extrabold">{formatGameDuration(previousBestTime!)}</strong>.
                          </p>
                          <p className="text-[#E11D48] font-bold text-xs flex items-center gap-1">
                            <span>👉 Rejoue dès maintenant pour essayer d'aller plus vite et battre ton chrono !</span>
                          </p>
                        </div>
                      ) : (
                        <p className="text-slate-700">
                          {isCodedPhrase ? "Phrase décodée" : "Grille terminée"} en <strong>{formatGameDuration(currentTimeSpent)}</strong>{userFirstName ? `, bravo ${userFirstName}` : ''} ! Rejoue dès maintenant pour tenter d'améliorer ton temps et finir encore plus vite !
                        </p>
                      )
                    ) : isMoveBasedGame ? (
                      isNewRecord ? (
                        <p className="text-slate-700 font-semibold">
                          🎉 Félicitations{userFirstName ? `, ${userFirstName}` : ''} ! Tu viens de battre ton record avec seulement {gameResult.moves} {game.gameType === 'secret_code' ? 'tentatives' : 'coups'} !
                        </p>
                      ) : isTiedRecord ? (
                        <p className="text-slate-700 font-semibold">
                          🔥 Excellent{userFirstName ? `, ${userFirstName}` : ''} ! Tu as égalé ton record de {gameResult.moves} {game.gameType === 'secret_code' ? 'tentatives' : 'coups'}.
                        </p>
                      ) : isWorseThanBest ? (
                        <p className="text-slate-700">
                          {userFirstName ? `${userFirstName}, ton` : 'Ton'} record est de <strong className="text-purple-700 font-extrabold">{previousBestMoves} {game.gameType === 'secret_code' ? 'tentatives' : 'coups'}</strong>. Réessaie pour faire encore mieux !
                        </p>
                      ) : (
                        <p className="text-slate-700">
                          Partie terminée en {gameResult.moves} {game.gameType === 'secret_code' ? 'tentatives' : 'coups'}. {userFirstName ? `Rejoue, ${userFirstName},` : 'Rejoue'} pour tenter de réduire ce nombre !
                        </p>
                      )
                    ) : (
                      isNewRecord ? (
                        <p className="text-slate-700 font-semibold">
                          🎉 Félicitations{userFirstName ? `, ${userFirstName}` : ''} ! Tu viens d'établir ton nouveau record absolu de tous les temps sur ce jeu !
                        </p>
                      ) : isTiedRecord ? (
                        <p className="text-slate-700 font-semibold">
                          🔥 Incroyable{userFirstName ? `, ${userFirstName}` : ''} ! Tu as égalé ton meilleur score historique de tous les temps. Tente de battre ton chrono !
                        </p>
                      ) : isWorseThanBest ? (
                        <div className="space-y-1.5">
                          <p className="text-slate-700">
                            {userFirstName ? `${userFirstName}, ton` : 'Ton'} record de tous les temps est de <strong className="text-purple-700 font-extrabold">{previousBestScore} points</strong>.
                          </p>
                          <p className="text-[#E11D48] font-extrabold text-xs flex items-center gap-1 animate-pulse">
                            <span>👉 Ton score actuel est de {currentScoreVal} pts. Veux-tu rejouer pour tenter de l'améliorer ?</span>
                          </p>
                        </div>
                      ) : (
                        <p className="text-slate-700">
                          C'est ta toute première partie sur ce jeu{userFirstName ? `, ${userFirstName}` : ''} ! Rejoue dès maintenant pour tenter de faire encore mieux ou de battre ton chrono.
                        </p>
                      )
                    )}
                  </div>
                </div>

                {/* GUEST RESULTS BANNER: SAVE PROGRESS BUTTON */}
                {!currentUserEmail && (
                  <div className="bg-[#FFF0F3] border border-[#FECDD3] rounded-2xl p-4 sm:p-5 text-center space-y-3 mt-4">
                    <div className="flex items-center justify-center gap-2 text-xs font-black text-[#E11D48] uppercase tracking-wider">
                      <Sparkles className="w-4 h-4 text-[#E11D48]" />
                      <span>Conserver ce score et débloquer ce jeu</span>
                    </div>
                    <p className="text-xs text-slate-600 max-w-md mx-auto font-medium">
                      Connecte-toi ou crée ton compte gratuit pour enregistrer {isTimeBasedGame ? <>ton temps de <strong>{formatGameDuration(gameResult.timeSpent)}</strong></> : <>ton score de <strong>{gameResult.score}/{gameResult.maxScore}</strong></>} et retrouver ce jeu à tout moment dans ton espace personnel.
                    </p>
                    <button
                      onClick={() => setShowSaveProgressModal(true)}
                      className="w-full sm:w-auto px-6 py-2.5 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs shadow-sm cursor-pointer transition-all active:scale-95 inline-flex items-center justify-center gap-2"
                    >
                      <Sparkles className="w-4 h-4 text-white" />
                      <span>Sauvegarder ma progression</span>
                    </button>
                  </div>
                )}

                <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
                  <button
                    onClick={handleResetGame}
                    className="w-full sm:w-auto px-6 py-3 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-sm cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Rejouer une partie</span>
                  </button>

                  {onBackToPortal && (
                    <button
                      onClick={onBackToPortal}
                      className="w-full sm:w-auto px-6 py-3 bg-white hover:bg-stone-50 border border-stone-200 text-slate-700 font-black rounded-2xl text-xs sm:text-sm shadow-2xs cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-2"
                    >
                      <Home className="w-4 h-4 text-[#FF758F]" />
                      <span>Retourner à l'accueil</span>
                    </button>
                  )}

                  {currentUserEmail && onOpenMemberDashboard && (
                    <button
                      onClick={onOpenMemberDashboard}
                      className="w-full sm:w-auto px-6 py-3 bg-stone-100 hover:bg-stone-200 text-slate-700 font-black rounded-2xl text-xs sm:text-sm cursor-pointer transition-colors"
                    >
                      <span>Accéder à mes jeux</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* DEDICATED GAME PLAYERS */
              <div className="w-full relative">
                {/* MAIN GAME AREA */}
                <div className={`w-full mx-auto space-y-4 ${isFullScreen ? 'fixed inset-0 z-[100] bg-black/80 backdrop-blur-md p-4 overflow-auto flex flex-col items-center justify-center max-w-none' : 'max-w-7xl'}`}>
              {isFullScreen && (
                <button 
                  onClick={() => setIsFullScreen(false)}
                  className="fixed top-6 right-6 p-4 bg-white/20 hover:bg-white/30 backdrop-blur-xl rounded-full transition-all shadow-2xl z-[110] active:scale-95 group border border-white/30"
                >
                  <X className="w-8 h-8 text-white group-hover:rotate-90 transition-transform" strokeWidth={3} />
                </button>
              )}

              {/* BEST RECORD BADGE INTEGRATED INTO GAME BLOCK */}
              {!gameResult && !isFullScreen && (
                <div className={`flex justify-center mb-2 animate-fade-in ${isFullScreen ? 'mt-8' : ''}`}>
                  {isTimeBasedGame ? (
                    previousBestTime !== undefined ? (
                      <div className="flex items-center gap-2 bg-purple-50 border-2 border-purple-100 px-5 py-2.5 rounded-2xl shadow-sm">
                        <span className="text-purple-700 font-black text-xs sm:text-base">⚡ Meilleur temps :</span>
                        <span className="bg-purple-600 text-white font-black text-xs sm:text-base px-4 py-1 rounded-xl shadow-md font-mono">
                          {formatGameDuration(previousBestTime)}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-stone-50 border-2 border-stone-150 px-5 py-2.5 rounded-2xl shadow-sm">
                        <span className="text-slate-600 font-black text-xs sm:text-base">
                          ⏱️ Objectif : {isCodedPhrase ? "Décoder la phrase le plus vite possible !" : "Trouver tous les mots le plus vite possible !"}
                        </span>
                      </div>
                    )
                  ) : isMoveBasedGame ? (
                    previousBestMoves !== undefined ? (
                      <div className="flex items-center gap-2 bg-purple-50 border-2 border-purple-100 px-5 py-2.5 rounded-2xl shadow-sm">
                        <span className="text-purple-700 font-black text-xs sm:text-base">👑 Meilleur record :</span>
                        <span className="bg-purple-600 text-white font-black text-xs sm:text-base px-4 py-1 rounded-xl shadow-md">
                          {previousBestMoves} {game.gameType === 'secret_code' ? 'tentative(s)' : 'coups'}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-stone-50 border-2 border-stone-150 px-5 py-2.5 rounded-2xl shadow-sm">
                        <span className="text-slate-600 font-black text-xs sm:text-base">🎯 Objectif : Réussir en un minimum de {game.gameType === 'secret_code' ? 'tentatives' : 'coups'} !</span>
                      </div>
                    )
                  ) : (
                    historicalScores.length > 0 ? (
                      <div className="flex items-center gap-2 bg-purple-50 border-2 border-purple-100 px-5 py-2.5 rounded-2xl shadow-sm">
                        <span className="text-purple-700 font-black text-xs sm:text-base">👑 Meilleur score :</span>
                        <span className="bg-purple-600 text-white font-black text-xs sm:text-base px-4 py-1 rounded-xl shadow-md">
                          {previousBestScore} pts
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 bg-stone-50 border-2 border-stone-150 px-5 py-2.5 rounded-2xl shadow-sm">
                        <span className="text-slate-600 font-black text-xs sm:text-base">⭐ Premier essai !</span>
                      </div>
                    )
                  )}
                </div>
              )}

              <div key={`${game.id}-${resetKey}`} className="relative group w-full flex flex-col items-center">
                <div className={`w-full transition-all duration-300 ${isGamePaused ? 'blur-md select-none pointer-events-none' : ''} ${isFullScreen ? 'max-w-3xl sm:max-w-4xl lg:max-w-6xl bg-white rounded-[40px] shadow-2xl p-4 sm:p-8' : 'max-w-7xl'}`}>
                  {game.gameType === 'wordsearch' && (
                    <WordSearchPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      allowPngDownload={game.settings?.allowPngDownload ?? true}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                      isFullScreen={isFullScreen}
                    />
                  )}
                  {game.gameType === 'quiz' && (
                    <QuizPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isFullScreen={isFullScreen}
                    />
                  )}
                  {game.gameType === 'hangman' && (
                    <HangmanPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                    />
                  )}
                  {game.gameType === 'memory' && (
                    <MemoryPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                      playerName={userFirstName}
                      isFullScreen={isFullScreen}
                    />
                  )}
                  {game.gameType === 'scramble' && (
                    <ScramblePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isFullScreen={isFullScreen}
                    />
                  )}
                  {game.gameType === 'flashcards' && (
                    <FlashcardPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                    />
                  )}
                  {game.gameType === 'crossword' && (
                    <CrosswordPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                    />
                  )}
                  {game.gameType === 'slidingpuzzle' && (
                    <SlidingPuzzlePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isFullScreen={isFullScreen}
                    />
                  )}
                  {game.gameType === 'fortune_wheel' && (
                    <FortuneWheelPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      gameId={game.id}
                      onComplete={handleComplete}
                    />
                  )}
                  {game.gameType === 'nonogram' && (
                    <NonogramPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                      isFullScreen={isFullScreen}
                      allowPngDownload={game.settings?.allowPngDownload !== false}
                    />
                  )}
                  {game.gameType === 'logigramme' && (
                    <LogigrammePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                      allowPngDownload={game.settings?.allowPngDownload !== false}
                    />
                  )}
                  {game.gameType === 'takuzu' && (
                    <TakuzuPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'kakuro' && (
                    <KakuroPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {(game.gameType === 'secret_code' || game.gameType === 'digital_lock') && (
                    <SecretCodePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {(game.gameType === 'maze' || game.gameType === 'maze_quiz') && (
                    <MazePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                      isFullScreen={isFullScreen}
                    />
                  )}
                  {game.gameType === 'odd_one_out' && (
                    <OddOneOutPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'hidden_objects' && (
                    <HiddenObjectsPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                      isFullScreen={isFullScreen}
                    />
                  )}
                  {game.gameType === 'sudoku' && (
                    <SudokuPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'spot_difference' && (
                    <SpotDifferencePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                      isFullScreen={isFullScreen}
                    />
                  )}
                  {game.gameType === 'cryptogram' && (
                    <CryptogramPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {(game.gameType === 'coded_phrase' || game.gameType === 'phrase') && (
                    <CodedPhrasePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                      isFullScreen={isFullScreen}
                      allowPngDownload={game.settings?.allowPngDownload !== false}
                    />
                  )}
                  {game.gameType === 'text_ajoure' && (
                    <TextAjoureEditor
                      data={game.data}
                      setData={() => {}}
                    />
                  )}
                  {game.gameType === 'logical_sequence' && (
                    <LogicSequencePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'true_false' && (
                    <TrueFalsePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'who_am_i' && (
                    <WhoAmIPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'association' && (
                    <AssociationPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'battleship' && (
                    <BattleshipPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'magic_square' && (
                    <MagicSquarePlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'hitori' && (
                    <HitoriPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'futoshiki' && (
                    <FutoshikiPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'hashi' && (
                    <HashiPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'slitherlink' && (
                    <SlitherlinkPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {game.gameType === 'shadow_match' && (
                    <ShadowMatchPlayer
                      gameData={game.data}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                      isPaused={isGamePaused}
                    />
                  )}
                  {['categorization', 'mathpuzzle', 'sorting', 'decomposer', 'bingo', 'typing', 'acrostic', 'phrase', 'strands', 'treasure_hunt'].includes(game.gameType) && (
                    <QuizPlayer
                      gameData={{
                        questions: [
                          {
                            question: `Valider votre participation au jeu "${game.title}" (${game.gameType})`,
                            options: ["Terminer la partie avec succès", "Enregistrer mon score", "Valider", "Terminer"],
                            correctIndex: 0,
                            explanation: "Partie complétée en ligne avec succès !"
                          }
                        ]
                      }}
                      title={game.title}
                      description={game.description}
                      onComplete={handleComplete}
                    />
                  )}
                </div>

                {/* TOOLBAR DESSOUS DE JEU : Recommencer, Accueil, Plein écran, Sauvegarder */}
                {!gameResult && (
                  <div className="mt-5 w-full flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-5 bg-white border border-[#FFE3E8] rounded-2xl shadow-2xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetGame}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-50 hover:bg-stone-100 text-slate-700 text-xs font-bold rounded-xl border border-stone-200/80 transition-colors shadow-2xs cursor-pointer active:scale-95"
                        title="Recommencer ce jeu depuis le début"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-purple-600" />
                        <span>Recommencer</span>
                      </button>

                      {onBackToPortal && (
                        <button
                          type="button"
                          onClick={onBackToPortal}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-50 hover:bg-stone-100 text-slate-700 text-xs font-bold rounded-xl border border-stone-200/80 transition-colors shadow-2xs cursor-pointer active:scale-95"
                          title="Retourner à l'accueil"
                        >
                          <Home className="w-3.5 h-3.5 text-[#FF758F]" />
                          <span>Retour à l'accueil</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!currentUserEmail && (
                        <button
                          type="button"
                          onClick={() => setShowSaveProgressModal(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] text-xs font-bold rounded-xl border border-[#FECDD3] transition-colors shadow-2xs cursor-pointer active:scale-95"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#E11D48]" />
                          <span className="hidden sm:inline">Sauvegarder ma progression</span>
                          <span className="sm:hidden">Sauvegarder</span>
                        </button>
                      )}

                      {!isFullScreen && (game.gameType === 'slidingpuzzle' || game.gameType === 'memory' || game.gameType === 'hidden_objects' || game.gameType === 'spot_difference') && (
                        <button
                          onClick={() => setIsFullScreen(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-stone-50 text-slate-700 text-xs font-bold rounded-xl border border-stone-200 shadow-2xs cursor-pointer active:scale-95"
                        >
                          <Maximize2 className="w-3.5 h-3.5 text-[#FF758F]" />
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
          <div className="absolute inset-0 bg-white/75 backdrop-blur-xs rounded-3xl z-40 flex flex-col items-center justify-center p-6 text-center space-y-6 animate-fade-in shadow-inner border border-[#FFE3E8]">
            <div className="w-16 h-16 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-center text-3xl shadow-xs text-amber-500 animate-pulse">
              ⏸️
            </div>
            <div className="space-y-1 max-w-xs">
              <h3 className="text-lg font-black text-slate-800">Partie en pause</h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                Le chronomètre est suspendu. Reprenez le jeu à tout moment pour continuer !
              </p>
            </div>

            {historicalScores.length > 0 && (
              <div className="bg-purple-50/80 border border-purple-100 px-4 py-2.5 rounded-xl text-left max-w-xs w-full flex items-center gap-3">
                <div className="w-8 h-8 bg-purple-100 text-purple-700 rounded-lg flex items-center justify-center text-sm shadow-2xs">
                  👑
                </div>
                <div>
                  <div className="text-[9px] uppercase font-black tracking-wider text-purple-500 leading-none">Votre record actuel</div>
                  <div className="text-xs font-black text-slate-800 mt-0.5">{previousBestScore} points</div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleTogglePause}
              className="px-6 py-2.5 bg-[#FF758F] hover:bg-[#FF5277] text-white text-xs font-black rounded-xl shadow-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current text-white" />
              <span>Reprendre la partie</span>
            </button>
          </div>
        )}
      </div>
    )}

        {/* INVITATION À DÉCOUVRIR LE CLUB DES MOUSQUETAIRES (POUR LES JOUEURS EN DESSOUS DU JEU) */}
        {!isSubscriber && (
          <div className="mt-8 w-full max-w-4xl mx-auto bg-gradient-to-br from-white via-[#FFF5F7] to-[#FCE7F3]/70 border-2 border-[#FECDD3] rounded-[32px] p-6 sm:p-8 shadow-sm relative overflow-hidden">
            {/* Background decorative soft glows */}
            <div className="absolute -top-10 -right-10 w-44 h-44 rounded-full bg-[#FFE4E6]/50 blur-2xl pointer-events-none" />
            <div className="absolute -bottom-10 -left-10 w-44 h-44 rounded-full bg-purple-100/40 blur-2xl pointer-events-none" />

            <div className="relative flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
              {/* Snail Mascot badge */}
              <div className="relative shrink-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl overflow-hidden border-4 border-white shadow-md bg-[#FFE4E6]">
                  <img
                    src={snailMascotImg}
                    alt="Mascotte Escargot Mousquetaire"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[10px] font-black shadow-xs border border-white flex items-center gap-1">
                  ⭐ Club
                </span>
              </div>

              {/* Text content */}
              <div className="flex-1 space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-[#E11D48] rounded-full text-xs font-black border border-[#FECDD3] shadow-2xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#E11D48]" />
                  <span>The Snail's Gazette • Club Postal Mensuel</span>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-slate-800">
                  Tu as aimé ce jeu ? Rejoins le Club des Mousquetaires !
                </h3>

                <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-xl">
                  Chaque mois, les membres reçoivent par la poste une gazette illustrée originale, de nouveaux jeux exclusifs, des stickers et des surprises créatives dans leur boîte aux lettres !
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3">
                  <a
                    href="https://www.patreon.com/cw/Stickyandkawaii62"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 py-3 px-6 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-95 group"
                  >
                    <Heart className="w-4 h-4 fill-white text-white group-hover:scale-110 transition-transform" />
                    <span>Découvrir le Club & s'abonner</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>

                  {onBackToPortal && (
                    <button
                      type="button"
                      onClick={onBackToPortal}
                      className="inline-flex items-center justify-center gap-1.5 py-3 px-5 bg-white hover:bg-stone-50 border border-stone-200 text-slate-700 font-extrabold rounded-2xl text-xs sm:text-sm shadow-2xs transition-all cursor-pointer active:scale-95"
                    >
                      <Home className="w-4 h-4 text-purple-600" />
                      <span>Retourner à l'accueil</span>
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
    </div>
  );
};
