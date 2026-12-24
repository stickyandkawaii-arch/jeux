import React, { useState, useEffect } from 'react';
import { GameItem, WheelGameData, WheelSegment, WheelSpinRecord } from '../types';
import { FortuneWheelPlayer } from './players/FortuneWheelPlayer';
import { 
  Sparkles, Plus, Trash2, Save, Link2, Download, Gift, Mail, Clock, 
  Check, Eye, RefreshCw, Settings, Users, Edit3, 
  Sliders, Globe, Layers, Copy, Code, CheckCircle2, Lock
} from 'lucide-react';
import { db, collection, getDocs, setDoc, doc, deleteDoc, query, where, limit } from '../firebase';
import { getPublicBaseUrl } from '../utils/categoriesAndUrls';
import * as XLSX from 'xlsx';

interface FortuneWheelGeneratorProps {
  initialGame?: GameItem | null;
  onSaveGame?: (game: GameItem) => void;
}

const DEFAULT_SEGMENTS: WheelSegment[] = [
  { id: '1', label: '-10% Réduction', color: '#9D4EDD', textColor: '#FFFFFF', probability: 25, isWin: true, prizeCode: 'KAWAII10', prizeDetails: 'Valable sur toute la boutique sans minimum', deliveryMode: 'screen_and_email' },
  { id: '2', label: 'Sticker Offert', color: '#00B4D8', textColor: '#FFFFFF', probability: 20, isWin: true, prizeCode: 'STICKERFREE', prizeDetails: 'Ajouté à ta prochaine commande', deliveryMode: 'screen_and_email' },
  { id: '3', label: 'Perdu !', color: '#F77F00', textColor: '#FFFFFF', probability: 15, isWin: false, prizeDetails: 'Retente ta chance très bientôt !', deliveryMode: 'screen_only' },
  { id: '4', label: 'Livraison Offerte', color: '#38B000', textColor: '#FFFFFF', probability: 15, isWin: true, prizeCode: 'FREESHIP', prizeDetails: 'Frais de port offerts dès 15€ d\'achat', deliveryMode: 'screen_and_email' },
  { id: '5', label: '-20% Réduction', color: '#C9184A', textColor: '#FFFFFF', probability: 10, isWin: true, prizeCode: 'KAWAII20', prizeDetails: 'Valable dès 25€ d\'achats', deliveryMode: 'screen_and_email' },
  { id: '6', label: 'Cadeau Surprise Secret', color: '#7B2CBF', textColor: '#FFFFFF', probability: 15, isWin: true, prizeCode: 'MYSTERYGIFT', prizeDetails: 'Un mini-goodie kawaii glissé dans ton colis', deliveryMode: 'email_only' }
];

export const FortuneWheelGenerator: React.FC<FortuneWheelGeneratorProps> = ({
  initialGame,
  onSaveGame
}) => {
  // Current wheel being edited
  const [currentWheelId, setCurrentWheelId] = useState<string>(initialGame?.id || 'game-fortune-wheel');
  const [currentShortCode, setCurrentShortCode] = useState<string>(initialGame?.shortCode || 'roue');
  const [title, setTitle] = useState(initialGame?.title || 'Roue de la Fortune • Sticky & Kawaii');
  const [description, setDescription] = useState(
    initialGame?.description || 'Tourne la roue magique et tente de remporter des réductions exclusives et des cadeaux kawaii !'
  );
  const [preLaunchMessage, setPreLaunchMessage] = useState<string>(
    initialGame?.data?.preLaunchMessage || ''
  );
  const [spinButtonLabel, setSpinButtonLabel] = useState<string>(
    initialGame?.data?.spinButtonLabel || 'Lancer la Roue Directement'
  );
  
  // Game rules & options
  const [frequencyLimit, setFrequencyLimit] = useState<WheelGameData['frequencyLimit']>(
    initialGame?.data?.frequencyLimit || 'once_per_day'
  );
  const [isSurpriseMode, setIsSurpriseMode] = useState<boolean>(
    Boolean(initialGame?.data?.isSurpriseMode ?? true)
  );
  const [playTickSound, setPlayTickSound] = useState<boolean>(
    initialGame?.data?.playTickSound !== false
  );
  const [spinDurationSeconds, setSpinDurationSeconds] = useState<number>(
    initialGame?.data?.spinDurationSeconds || 7
  );
  const [manualStop, setManualStop] = useState<boolean>(
    Boolean(initialGame?.data?.manualStop)
  );
  const [varySpins, setVarySpins] = useState<boolean>(
    initialGame?.data?.varySpins !== false
  );
  const [fullSpinsCount, setFullSpinsCount] = useState<number>(
    initialGame?.data?.fullSpinsCount || 7
  );
  const [fairDistribution, setFairDistribution] = useState<boolean>(
    Boolean(initialGame?.data?.fairDistribution ?? true)
  );

  // Tentatives et réponses (TEMPS ET TENTATIVES)
  const [singleSpinOnly, setSingleSpinOnly] = useState<boolean>(
    Boolean(initialGame?.data?.singleSpinOnly)
  );
  const [rememberResponses, setRememberResponses] = useState<boolean>(
    Boolean(initialGame?.data?.rememberResponses ?? true)
  );
  const [singleAttemptOnly, setSingleAttemptOnly] = useState<boolean>(
    Boolean(initialGame?.data?.singleAttemptOnly)
  );

  // Participation & Collecte d'emails (Anonymous mode & timing)
  const [participationMode, setParticipationMode] = useState<'100_percent_anonymous' | 'require_email_after' | 'require_email_before'>(() => {
    if (initialGame?.data?.requireEmailTiming === 'before') return 'require_email_before';
    if (initialGame?.data?.anonymousMode === 'require_email_after' || initialGame?.data?.requireEmailTiming === 'after') return 'require_email_after';
    return '100_percent_anonymous';
  });

  const [allowAnonymousPlay, setAllowAnonymousPlay] = useState<boolean>(
    initialGame?.data?.allowAnonymousPlay !== false
  );
  const [requireEmailTiming, setRequireEmailTiming] = useState<'before' | 'after' | 'optional'>(
    initialGame?.data?.requireEmailTiming || 'after'
  );

  const [segments, setSegments] = useState<WheelSegment[]>(() => {
    if (initialGame?.data?.segments && initialGame.data.segments.length >= 2) {
      return initialGame.data.segments.map(s => ({
        ...s,
        deliveryMode: s.deliveryMode || 'screen_and_email'
      }));
    }
    return DEFAULT_SEGMENTS;
  });

  const [senderEmail, setSenderEmail] = useState('contact@stickyandkawaii.eu');
  const [emailSubject, setEmailSubject] = useState('Félicitations {prenom} ! Voici ton gain à la Roue de la Fortune Sticky & Kawaii');
  const [emailTemplate, setEmailTemplate] = useState(
    'Bonjour {prenom},\n\nFélicitations ! Tu viens de remporter le lot suivant :\n👉 {lot}\n\nCode promo : {code}\nInstructions : {instructions}\n\nÀ très vite sur Sticky and Kawaii !\nhttps://stickyandkawaii.eu'
  );

  // Tabs: editor, history (mes roues), sumup (export), spins (stats), email
  const [activeTab, setActiveTab] = useState<'editor' | 'history' | 'sumup' | 'spins' | 'email'>('editor');
  const [previewKey, setPreviewKey] = useState<number>(0);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [emailSaveSuccess, setEmailSaveSuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedIframe, setCopiedIframe] = useState(false);
  const [copiedFloatingCode, setCopiedFloatingCode] = useState(false);
  const [copiedEditorIframe, setCopiedEditorIframe] = useState(false);
  const [copiedEditorFloating, setCopiedEditorFloating] = useState(false);

  // All saved wheels
  const [savedWheelsList, setSavedWheelsList] = useState<GameItem[]>([]);
  const [isLoadingWheels, setIsLoadingWheels] = useState(false);

  // Selected wheel ID for Export Tab (defaults to current)
  const [selectedExportWheelId, setSelectedExportWheelId] = useState<string>(currentWheelId);

  // Spins & Stats
  const [spinsList, setSpinsList] = useState<WheelSpinRecord[]>([]);
  const [isLoadingSpins, setIsLoadingSpins] = useState(false);
  const [statsWheelFilter, setStatsWheelFilter] = useState<string>('all');
  const [statsSearchQuery, setStatsSearchQuery] = useState<string>('');

  // SMTP Test state
  const [testEmail, setTestEmail] = useState('stickyandkawaii@gmail.com');
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{ success?: boolean; message?: string; error?: string; configured?: boolean } | null>(null);

  // Load list of wheels from Firestore & LocalStorage
  const loadSavedWheels = async () => {
    setIsLoadingWheels(true);
    try {
      let localGames: GameItem[] = [];
      try {
        const raw = localStorage.getItem('gamecraft_games');
        if (raw) {
          localGames = JSON.parse(raw).filter((g: GameItem) => g.gameType === 'fortune_wheel');
        }
      } catch (e) {}

      let cloudGames: GameItem[] = [];
      try {
        const snap = await getDocs(
          query(collection(db, 'games'), where('gameType', '==', 'fortune_wheel'), limit(50))
        );
        cloudGames = snap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
      } catch (e) {}

      const map = new Map<string, GameItem>();
      [...localGames, ...cloudGames].forEach(g => {
        if (g && g.id) map.set(g.id, g);
      });

      if (map.size === 0 && initialGame) {
        map.set(initialGame.id, initialGame);
      }

      setSavedWheelsList(Array.from(map.values()));
    } catch (err) {
      console.warn("Could not load wheels list:", err);
    } finally {
      setIsLoadingWheels(false);
    }
  };

  // Load spins & stats from Firestore (bounded)
  const loadSpins = async () => {
    setIsLoadingSpins(true);
    try {
      const snap = await getDocs(query(collection(db, 'wheel_spins'), limit(150)));
      const list: WheelSpinRecord[] = snap.docs.map(d => ({
        id: d.id,
        ...(d.data() as any)
      }));
      list.sort((a, b) => b.timestamp - a.timestamp);
      setSpinsList(list);
    } catch (err) {
      console.warn("Could not load wheel spins:", err);
    } finally {
      setIsLoadingSpins(false);
    }
  };

  useEffect(() => {
    loadSavedWheels();
  }, []);

  useEffect(() => {
    if (activeTab === 'spins' && spinsList.length === 0 && !isLoadingSpins) {
      loadSpins();
    }
  }, [activeTab]);

  useEffect(() => {
    setSelectedExportWheelId(currentWheelId);
  }, [currentWheelId]);

  // Switch to creating a fresh new wheel
  const handleCreateNewWheel = () => {
    const newId = `game-fortune-wheel-${Date.now().toString(36)}`;
    const newShort = `roue-${Math.random().toString(36).substring(2, 6)}`;
    setCurrentWheelId(newId);
    setCurrentShortCode(newShort);
    setTitle('Nouvelle Roue de la Fortune');
    setDescription('Fais tourner la roue pour remporter de superbes cadeaux !');
    setSegments(DEFAULT_SEGMENTS);
    setFrequencyLimit('once_per_day');
    setIsSurpriseMode(true);
    setSingleSpinOnly(false);
    setRememberResponses(true);
    setSingleAttemptOnly(false);
    setParticipationMode('require_email_after');
    setAllowAnonymousPlay(true);
    setRequireEmailTiming('after');
    setActiveTab('editor');
    setPreviewKey(k => k + 1);
  };

  // Add a new slice to the wheel
  const handleAddSegment = () => {
    const palette = ['#9D4EDD', '#00B4D8', '#F77F00', '#38B000', '#C9184A', '#7B2CBF', '#FF758F'];
    const newSeg: WheelSegment = {
      id: Date.now().toString(36),
      label: `Nouveau Lot #${segments.length + 1}`,
      color: palette[segments.length % palette.length],
      textColor: '#FFFFFF',
      probability: 10,
      isWin: true,
      prizeCode: `CODE${segments.length + 1}`,
      prizeDetails: 'Valable sur toute la boutique',
      deliveryMode: 'screen_and_email'
    };
    setSegments([...segments, newSeg]);
    setPreviewKey(k => k + 1);
  };

  // Update a segment
  const handleUpdateSegment = (idx: number, updates: Partial<WheelSegment>) => {
    setSegments(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...updates };
      return next;
    });
    setPreviewKey(k => k + 1);
  };

  // Remove a segment
  const handleRemoveSegment = (idx: number) => {
    if (segments.length <= 2) {
      alert("Une roue doit comporter au moins 2 portions.");
      return;
    }
    setSegments(prev => prev.filter((_, i) => i !== idx));
    setPreviewKey(k => k + 1);
  };

  // Load a wheel from history for editing
  const handleLoadWheelForEdit = (wheel: GameItem) => {
    setCurrentWheelId(wheel.id);
    setCurrentShortCode(wheel.shortCode || 'roue');
    setTitle(wheel.title || 'Roue de la Fortune');
    setDescription(wheel.description || '');
    setPreLaunchMessage(wheel.data?.preLaunchMessage || '');
    setSpinButtonLabel(wheel.data?.spinButtonLabel || 'Lancer la Roue Directement');
    if (wheel.data) {
      setSegments((wheel.data.segments || DEFAULT_SEGMENTS).map(s => ({
        ...s,
        deliveryMode: s.deliveryMode || 'screen_and_email'
      })));
      setFrequencyLimit(wheel.data.frequencyLimit || 'once_per_day');
      setIsSurpriseMode(wheel.data.isSurpriseMode ?? true);
      setPlayTickSound(wheel.data.playTickSound !== false);
      setSpinDurationSeconds(wheel.data.spinDurationSeconds || 7);
      setManualStop(Boolean(wheel.data.manualStop));
      setVarySpins(wheel.data.varySpins !== false);
      setFullSpinsCount(wheel.data.fullSpinsCount || 7);
      setFairDistribution(wheel.data.fairDistribution ?? true);
      setSingleSpinOnly(Boolean(wheel.data.singleSpinOnly));
      setRememberResponses(Boolean(wheel.data.rememberResponses ?? true));
      setSingleAttemptOnly(Boolean(wheel.data.singleAttemptOnly));
      
      if (wheel.data.requireEmailTiming === 'before') {
        setParticipationMode('require_email_before');
      } else if (wheel.data.anonymousMode === 'require_email_after' || wheel.data.requireEmailTiming === 'after') {
        setParticipationMode('require_email_after');
      } else {
        setParticipationMode('100_percent_anonymous');
      }

      setAllowAnonymousPlay(wheel.data.allowAnonymousPlay !== false);
      setRequireEmailTiming(wheel.data.requireEmailTiming || 'after');
      setSenderEmail(wheel.data.senderEmail || 'contact@stickyandkawaii.eu');
      setEmailSubject(wheel.data.emailSubject || 'Félicitations {prenom} ! Voici votre gain à la Roue de la Fortune');
      setEmailTemplate(wheel.data.emailTemplate || '');
    }
    setActiveTab('editor');
    setPreviewKey(k => k + 1);
  };

  // Switch to Export tab for a specific wheel
  const handleOpenExportForWheel = (wheel: GameItem) => {
    handleLoadWheelForEdit(wheel);
    setSelectedExportWheelId(wheel.id);
    setActiveTab('sumup');
  };

  // Delete a wheel from history
  const handleDeleteWheel = async (wheelId: string) => {
    if (!window.confirm("Êtes-vous sûre de vouloir supprimer cette roue ?")) return;
    try {
      await deleteDoc(doc(db, 'games', wheelId));
      
      const raw = localStorage.getItem('gamecraft_games');
      if (raw) {
        const games: GameItem[] = JSON.parse(raw);
        const updated = games.filter(g => g.id !== wheelId);
        localStorage.setItem('gamecraft_games', JSON.stringify(updated));
      }

      setSavedWheelsList(prev => prev.filter(w => w.id !== wheelId));
    } catch (e) {
      console.warn("Could not delete wheel:", e);
    }
  };

  // Save current wheel
  const handleSave = async (isEmailSave = false) => {
    const computedRequireEmailTiming = participationMode === 'require_email_before' ? 'before' : 'after';
    const computedAllowAnonymous = participationMode !== 'require_email_before';
    const computedAnonymousMode = participationMode === 'require_email_after' ? 'require_email_after' : '100_percent_anonymous';

    const gameData: WheelGameData = {
      segments,
      frequencyLimit,
      senderEmail,
      emailSubject,
      emailTemplate,
      isSurpriseMode,
      playTickSound,
      spinDurationSeconds,
      manualStop,
      varySpins,
      fullSpinsCount,
      fairDistribution,
      singleSpinOnly,
      rememberResponses,
      singleAttemptOnly,
      allowAnonymousPlay: computedAllowAnonymous,
      anonymousMode: computedAnonymousMode,
      requireEmailTiming: computedRequireEmailTiming,
      preLaunchMessage,
      spinButtonLabel
    };

    const wheelGame: GameItem = {
      id: currentWheelId,
      shortCode: currentShortCode,
      title,
      description,
      gameType: 'fortune_wheel',
      category: 'Logique',
      creatorName: 'Sticky & Kawaii',
      themeColor: 'rose',
      createdAt: initialGame?.createdAt || Date.now(),
      updatedAt: Date.now(),
      data: gameData,
      settings: {
        allowRetry: !singleAttemptOnly && frequencyLimit === 'unlimited',
        showLeaderboard: false
      },
      stats: {
        playsCount: spinsList.filter(s => s.gameId === currentWheelId).length,
        completionsCount: spinsList.filter(s => s.gameId === currentWheelId && s.isWin).length
      }
    };

    // 1. Save to Firestore
    try {
      await setDoc(doc(db, 'games', wheelGame.id), wheelGame, { merge: true });
    } catch (e) {
      console.warn("Firestore save fallback to local:", e);
    }

    // 2. Save to local storage
    try {
      const raw = localStorage.getItem('gamecraft_games');
      let games: GameItem[] = raw ? JSON.parse(raw) : [];
      const idx = games.findIndex(g => g.id === wheelGame.id);
      if (idx >= 0) {
        games[idx] = wheelGame;
      } else {
        games.unshift(wheelGame);
      }
      localStorage.setItem('gamecraft_games', JSON.stringify(games));
    } catch (e) {}

    // 3. Inform parent app
    if (onSaveGame) {
      onSaveGame(wheelGame);
    }

    if (isEmailSave) {
      setEmailSaveSuccess(true);
      setTimeout(() => setEmailSaveSuccess(false), 3500);
    } else {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    }
    loadSavedWheels();
  };

  const handleCopyShareLink = (code: string) => {
    const url = `${getPublicBaseUrl()}#g=${code}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // Export Excel
  const handleExportExcel = () => {
    const filtered = filteredSpins;
    if (filtered.length === 0) {
      alert("Aucune participation à exporter pour le moment.");
      return;
    }

    const rows = filtered.map(s => ({
      'Date & Heure': new Date(s.timestamp).toLocaleString('fr-FR'),
      'Roue': s.gameTitle || s.gameId || 'Roue Principale',
      'Prénom': s.firstName,
      'E-mail': s.email,
      'Mode Anonyme': s.isAnonymous ? 'Oui' : 'Non',
      'Lot Gagné': s.prizeLabel,
      'Gagné ?': s.isWin ? 'OUI' : 'NON',
      'Code Promo': s.prizeCode || '-',
      'E-mail Envoyé': s.emailSent ? 'Envoyé' : 'Non envoyé'
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Participants Roue');
    XLSX.writeFile(wb, `StickyKawaii_Roue_Gagnants_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Helper to build specific standalone HTML for any wheel
  const generateStandaloneHtmlForWheel = (wheelTitle: string, wheelDesc: string, wheelShortCode: string, wheelSegs: WheelSegment[], surprise: boolean, duration: number) => {
    const safeSegmentsJson = JSON.stringify(wheelSegs);
    
    return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${wheelTitle}</title>
  <script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.5.1/dist/confetti.browser.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    body { background: #FFF5F7; color: #1E293B; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 16px; }
    .card { background: #FFFFFF; width: 100%; max-width: 580px; border-radius: 28px; border: 1px solid #FFE3E8; box-shadow: 0 10px 30px rgba(225, 29, 72, 0.08); padding: 24px; text-align: center; }
    .badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 999px; background: #FFE4E6; color: #E11D48; font-size: 11px; font-weight: 800; text-transform: uppercase; margin-bottom: 8px; }
    h1 { font-size: 24px; font-weight: 900; color: #0F172A; margin-bottom: 6px; }
    p.desc { font-size: 13px; color: #64748B; margin-bottom: 20px; }
    .wheel-box { position: relative; width: 340px; height: 340px; margin: 0 auto 20px; display: flex; align-items: center; justify-content: center; }
    .pointer { position: absolute; top: -8px; left: 50%; transform: translateX(-50%); width: 0; height: 0; border-left: 14px solid transparent; border-right: 14px solid transparent; border-top: 26px solid #E11D48; z-index: 10; }
    canvas { width: 340px; height: 340px; border-radius: 50%; }
    .center-btn { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 84px; height: 84px; border-radius: 50%; background: linear-gradient(135deg, #FF758F, #E11D48); color: white; border: 4px solid #FFFFFF; box-shadow: 0 4px 14px rgba(0,0,0,0.2); font-weight: 900; font-size: 11px; text-transform: uppercase; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; transition: all 0.2s; z-index: 5; }
    .center-btn:hover { transform: translate(-50%, -50%) scale(1.05); }
    .spin-btn { width: 100%; padding: 14px 20px; background: linear-gradient(90deg, #FF758F, #E11D48); color: white; border: none; border-radius: 18px; font-size: 14px; font-weight: 900; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 12px rgba(225, 29, 72, 0.2); }
    .spin-btn:hover { opacity: 0.95; }
    .result-card { display: none; padding: 20px; animation: fadeIn 0.5s ease forwards; }
    .prize-box { padding: 16px; border-radius: 20px; color: white; font-size: 20px; font-weight: 900; margin: 16px 0; }
    .secret-box { padding: 20px; border-radius: 20px; background: #FFFBEB; border: 2px dashed #F59E0B; color: #92400E; margin: 16px 0; }
    .promo-box { border: 2px dashed #FF758F; background: #FFF0F3; border-radius: 18px; padding: 14px; margin: 14px 0; }
    .promo-code { font-family: monospace; font-size: 22px; font-weight: 900; color: #0F172A; }
    .cta-btn { display: inline-block; padding: 12px 24px; background: #E11D48; color: white; text-decoration: none; border-radius: 16px; font-size: 13px; font-weight: 800; margin-top: 10px; }
    @keyframes fadeIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
  </style>
</head>
<body>
  <div class="card">
    <div id="game-view">
      <div class="badge">✨ Sticky & Kawaii</div>
      <h1>${wheelTitle}</h1>
      <p class="desc">${wheelDesc}</p>
      <div class="wheel-box">
        <div class="pointer"></div>
        <canvas id="wheel" width="340" height="340"></canvas>
        <button id="center-btn" class="center-btn" onclick="startSpin()"><span>Tourner</span><small style="font-size:8px">la roue</small></button>
      </div>
      <button id="main-spin-btn" class="spin-btn" onclick="startSpin()">🎲 Lancer la Roue Directement</button>
    </div>

    <div id="result-view" class="result-card">
      <div class="badge">🎉 Félicitations !</div>
      
      <div id="standard-prize-block">
        <h2 style="font-size:22px; font-weight:900;">Tu viens de remporter :</h2>
        <div id="prize-name" class="prize-box"></div>
        <div id="promo-container" class="promo-box" style="display:none;">
          <div style="font-size:11px; font-weight:800; color:#E11D48; text-transform:uppercase;">Ton Code Promo :</div>
          <div id="promo-code" class="promo-code"></div>
          <div id="promo-desc" style="font-size:12px; color:#64748B; margin-top:4px;"></div>
        </div>
      </div>

      <div id="secret-prize-block" class="secret-box" style="display:none;">
        <h3 style="font-size:18px; font-weight:900; margin-bottom:6px;">🎁 Lot Secret Expédié par E-mail !</h3>
        <p style="font-size:12px; line-height:1.5;">Ce lot exclusif t'est envoyé directement par e-mail afin de te réserver une surprise magique lors de l'ouverture de ta boîte de réception !</p>
      </div>

      <a href="https://stickyandkawaii.eu" target="_blank" class="cta-btn">Utiliser sur Sticky and Kawaii →</a>
    </div>
  </div>

  <script>
    const segments = ${safeSegmentsJson};
    const isSurpriseMode = ${surprise ? 'true' : 'false'};
    const spinDuration = ${duration};
    const canvas = document.getElementById('wheel');
    const ctx = canvas.getContext('2d');
    let currentAngle = 0;
    let spinning = false;

    function drawWheel(highlightIdx = null) {
      const num = segments.length;
      const arc = (2 * Math.PI) / num;
      const center = 170;
      const radius = 152;
      ctx.clearRect(0, 0, 340, 340);

      segments.forEach((seg, i) => {
        const angle = i * arc;
        ctx.save();
        ctx.beginPath();
        ctx.fillStyle = seg.color;
        ctx.moveTo(center, center);
        ctx.arc(center, center, radius, angle, angle + arc);
        ctx.lineTo(center, center);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();

        if (highlightIdx === i) {
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 6;
          ctx.stroke();
        }

        if (!isSurpriseMode) {
          ctx.translate(center, center);
          ctx.rotate(angle + arc / 2);
          ctx.textAlign = 'right';
          ctx.fillStyle = seg.textColor || '#FFFFFF';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(seg.label, radius - 18, 4);
        }
        ctx.restore();
      });

      // Center ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(center, center, 24, 0, 2 * Math.PI);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    drawWheel();

    function startSpin() {
      if (spinning) return;
      spinning = true;
      document.getElementById('center-btn').disabled = true;
      document.getElementById('main-spin-btn').disabled = true;

      const chosenIdx = Math.floor(Math.random() * segments.length);
      const chosenSeg = segments[chosenIdx];
      const num = segments.length;
      const arcDeg = 360 / num;
      const segCenter = (chosenIdx * arcDeg) + (arcDeg / 2);
      const targetBase = 270 - segCenter;
      const spins = 7 * 360;
      const finalAngle = currentAngle + spins + ((targetBase - (currentAngle % 360) + 360) % 360);

      canvas.style.transition = 'transform ' + spinDuration + 's cubic-bezier(0.12, 0.95, 0.32, 1)';
      canvas.style.transform = 'rotate(' + finalAngle + 'deg)';
      currentAngle = finalAngle;

      setTimeout(() => {
        drawWheel(chosenIdx);
        if (chosenSeg.isWin && window.confetti) {
          confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        }

        setTimeout(() => {
          document.getElementById('game-view').style.display = 'none';
          document.getElementById('result-view').style.display = 'block';
          
          if (chosenSeg.deliveryMode === 'email_only') {
            document.getElementById('standard-prize-block').style.display = 'none';
            document.getElementById('secret-prize-block').style.display = 'block';
          } else {
            document.getElementById('standard-prize-block').style.display = 'block';
            document.getElementById('secret-prize-block').style.display = 'none';
            const pBox = document.getElementById('prize-name');
            pBox.innerText = chosenSeg.label;
            pBox.style.backgroundColor = chosenSeg.color;

            if (chosenSeg.prizeCode) {
              document.getElementById('promo-container').style.display = 'block';
              document.getElementById('promo-code').innerText = chosenSeg.prizeCode;
              document.getElementById('promo-desc').innerText = chosenSeg.prizeDetails || '';
            }
          }
        }, 1500);
      }, spinDuration * 1000);
    }
  </script>
</body>
</html>`;
  };

  // Download Standalone Single-file HTML for the currently edited wheel
  const handleDownloadStandaloneHtml = (targetTitle = title, targetDesc = description, targetShortCode = currentShortCode, targetSegs = segments, targetSurprise = isSurpriseMode, targetDuration = spinDurationSeconds) => {
    const htmlContent = generateStandaloneHtmlForWheel(targetTitle, targetDesc, targetShortCode, targetSegs, targetSurprise, targetDuration);
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Roue_StickyKawaii_${targetShortCode}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Filtered spins
  const filteredSpins = spinsList.filter(s => {
    if (statsWheelFilter !== 'all') {
      if (s.gameId !== statsWheelFilter) return false;
    }
    if (statsSearchQuery.trim()) {
      const q = statsSearchQuery.toLowerCase();
      const matchEmail = (s.email || '').toLowerCase().includes(q);
      const matchName = (s.firstName || '').toLowerCase().includes(q);
      const matchPrize = (s.prizeLabel || '').toLowerCase().includes(q);
      if (!matchEmail && !matchName && !matchPrize) return false;
    }
    return true;
  });

  const totalWins = filteredSpins.filter(s => s.isWin).length;
  const winRate = filteredSpins.length > 0 ? Math.round((totalWins / filteredSpins.length) * 100) : 0;

  // Build live preview game data object
  const currentPreviewGameData: WheelGameData = {
    segments,
    frequencyLimit,
    isSurpriseMode,
    playTickSound,
    spinDurationSeconds,
    manualStop,
    varySpins,
    fullSpinsCount,
    fairDistribution,
    singleSpinOnly,
    rememberResponses,
    singleAttemptOnly,
    allowAnonymousPlay: participationMode !== 'require_email_before',
    anonymousMode: participationMode === 'require_email_after' ? 'require_email_after' : '100_percent_anonymous',
    requireEmailTiming: participationMode === 'require_email_before' ? 'before' : 'after',
    senderEmail,
    emailSubject,
    emailTemplate,
    preLaunchMessage,
    spinButtonLabel
  };

  // The wheel currently selected in the dedicated Export Tab
  const activeExportWheel = savedWheelsList.find(w => w.id === selectedExportWheelId) || {
    id: currentWheelId,
    shortCode: currentShortCode,
    title,
    description,
    data: currentPreviewGameData
  };

  const activeExportShortCode = activeExportWheel.shortCode || currentShortCode;
  const activeExportTitle = activeExportWheel.title || title;
  const activeExportUrl = `${getPublicBaseUrl()}#g=${activeExportShortCode}`;

  // Iframe snippet for active exported wheel
  const activeExportIframeSnippet = `<!-- Roue de la Fortune Sticky & Kawaii : ${activeExportTitle} (Intégration SumUp) -->
<div style="width:100%; max-width:850px; margin:0 auto; overflow:hidden; border-radius:24px; box-shadow:0 8px 30px rgba(0,0,0,0.06);">
  <iframe 
    src="${activeExportUrl}" 
    style="width:100%; height:780px; border:none; display:block;" 
    allow="autoplay; clipboard-write;"
    title="${activeExportTitle}"
  ></iframe>
</div>`;

  const activeExportFloatingSnippet = `<!-- Bouton Flottant Roue : ${activeExportTitle} pour SumUp -->
<script>
(function() {
  var btn = document.createElement('div');
  btn.innerHTML = '<a href="${activeExportUrl}" target="_blank" style="position:fixed; bottom:20px; right:20px; background:linear-gradient(135deg, #FF758F, #E11D48); color:#FFF; padding:12px 20px; border-radius:50px; font-weight:900; font-size:14px; text-decoration:none; box-shadow:0 8px 24px rgba(225,29,72,0.4); display:flex; align-items:center; gap:8px; z-index:999999; font-family:sans-serif; transition:transform 0.2s;" onmouseover="this.style.transform=\\'scale(1.08)\\'" onmouseout="this.style.transform=\\'scale(1)\\'">🎡 ${activeExportTitle}</a>';
  document.body.appendChild(btn);
})();
</script>`;

  // Editor-specific snippet for currently edited wheel
  const currentEditedUrl = `${getPublicBaseUrl()}#g=${currentShortCode}`;
  const editorIframeSnippet = `<!-- Roue : ${title} (Intégration SumUp) -->
<div style="width:100%; max-width:850px; margin:0 auto; overflow:hidden; border-radius:24px; box-shadow:0 8px 30px rgba(0,0,0,0.06);">
  <iframe 
    src="${currentEditedUrl}" 
    style="width:100%; height:780px; border:none; display:block;" 
    allow="autoplay; clipboard-write;"
    title="${title}"
  ></iframe>
</div>`;

  const editorFloatingSnippet = `<!-- Bouton Flottant : ${title} pour SumUp -->
<script>
(function() {
  var btn = document.createElement('div');
  btn.innerHTML = '<a href="${currentEditedUrl}" target="_blank" style="position:fixed; bottom:20px; right:20px; background:linear-gradient(135deg, #FF758F, #E11D48); color:#FFF; padding:12px 20px; border-radius:50px; font-weight:900; font-size:14px; text-decoration:none; box-shadow:0 8px 24px rgba(225,29,72,0.4); display:flex; align-items:center; gap:8px; z-index:999999; font-family:sans-serif;">🎡 ${title}</a>';
  document.body.appendChild(btn);
})();
</script>`;

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-fade-in pb-12">
      {/* HEADER BAR */}
      <div className="bg-gradient-to-r from-[#FFF0F3] via-white to-[#FFE4E6] p-6 rounded-3xl border border-[#FFE3E8] shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFE4E6] text-[#E11D48] text-xs font-black uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Générateur de Roue de la Fortune</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight">
            {title || 'Roue de la Fortune'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            Roue active : <span className="font-bold text-[#E11D48]">{title}</span> (Code : <code className="bg-white/80 px-1.5 py-0.5 rounded border border-rose-200 text-rose-800 font-mono">#g={currentShortCode}</code>)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCreateNewWheel}
            className="px-4 py-2.5 bg-white hover:bg-stone-50 border border-[#FECDD3] text-slate-700 font-black rounded-2xl text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
          >
            <Plus className="w-4 h-4 text-[#FF758F]" />
            <span>Nouvelle roue</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopyShareLink(currentShortCode)}
            className="px-4 py-2.5 bg-white hover:bg-stone-50 border border-stone-200 text-slate-700 font-bold rounded-2xl text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Link2 className="w-4 h-4 text-slate-400" />}
            <span>{copiedLink ? 'Lien copié !' : 'Copier lien public'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave(false)}
            className="px-5 py-2.5 bg-gradient-to-r from-[#FF758F] to-[#E11D48] hover:opacity-95 text-white font-black rounded-2xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-all active:scale-95"
          >
            <Save className="w-4 h-4 text-amber-200" />
            <span>Enregistrer la roue</span>
          </button>
        </div>
      </div>

      {/* SAVE SUCCESS NOTIFICATION */}
      {saveSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl flex items-center justify-between text-xs font-bold animate-fade-in shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Votre roue « {title} » a été enregistrée avec succès dans votre historique et dans le cloud !</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className="text-emerald-700 underline hover:text-emerald-900 font-black text-xs cursor-pointer"
          >
            Voir mes roues →
          </button>
        </div>
      )}

      {/* NAVIGATION TABS */}
      <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('editor')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'editor'
              ? 'bg-[#E11D48] text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-stone-100 border border-stone-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Éditeur de la Roue</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sumup')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'sumup'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-stone-100 border border-stone-200'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>Intégration SumUp & Code HTML</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'history'
              ? 'bg-purple-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-stone-100 border border-stone-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Mes Roues ({savedWheelsList.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('spins')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'spins'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-stone-100 border border-stone-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Statistiques Joueurs ({spinsList.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('email')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'email'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-stone-100 border border-stone-200'
          }`}
        >
          <Mail className="w-4 h-4" />
          <span>Modèle d'E-mail & SMTP</span>
        </button>
      </div>

      {/* TAB 1: EDITOR */}
      {activeTab === 'editor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT COLUMN: SETTINGS FORM (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* 1. GENERAL INFO */}
            <div className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-2xs space-y-4">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-stone-100">
                <Settings className="w-4 h-4 text-[#FF758F]" />
                <span>1. Informations Générales</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">Titre de l'activité</label>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="Ex: Roue 1 • Soldes d'Été"
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-[#FF758F]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">Identifiant URL Unique (Shortcode)</label>
                  <div className="flex items-center">
                    <span className="px-3 py-2.5 bg-stone-100 border border-r-0 border-stone-200 rounded-l-2xl text-xs text-slate-500 font-mono">#g=</span>
                    <input
                      type="text"
                      value={currentShortCode}
                      onChange={e => setCurrentShortCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                      className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-r-2xl text-xs font-mono font-bold text-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">Description & Règles pour les visiteurs</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  rows={2}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-medium text-slate-700 focus:ring-2 focus:ring-[#FF758F]"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#E11D48] mb-1">
                  Message personnalisé affiché juste avant de tourner la roue (optionnel)
                </label>
                <textarea
                  value={preLaunchMessage}
                  onChange={e => setPreLaunchMessage(e.target.value)}
                  placeholder="Ex : 🎉 Tentez votre chance ! Entrez votre e-mail pour recevoir votre cadeau par e-mail !"
                  rows={2}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-medium text-slate-700 focus:ring-2 focus:ring-[#FF758F]"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#E11D48] mb-1">
                  Texte du bouton de lancement (optionnel)
                </label>
                <input
                  type="text"
                  value={spinButtonLabel}
                  onChange={e => setSpinButtonLabel(e.target.value)}
                  placeholder="Ex : Lancer la Roue Directement, Tourner la roue !, Tenter ma chance"
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-medium text-slate-700 focus:ring-2 focus:ring-[#FF758F]"
                />
              </div>
            </div>

            {/* 2. TEMPS ET TENTATIVES */}
            <div className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-2xs space-y-4">
              <div className="space-y-0.5 pb-2 border-b border-stone-100">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Temps et Tentatives</span>
                <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#FF758F]" />
                  <span>Tentatives et réponses</span>
                </h3>
              </div>

              <div className="space-y-4 divide-y divide-stone-100">
                
                {/* UN SEUL LANCER PAR JOUEUR */}
                <div className="flex items-center justify-between pt-1">
                  <div className="space-y-0.5 max-w-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-800 block">Un seul lancer par joueur</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase">Strict</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      L'activité est terminée après un seul lancer, et les joueurs n'ont pas de bouton de réinitialisation.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                    <input
                      type="checkbox"
                      checked={singleSpinOnly}
                      onChange={e => setSingleSpinOnly(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#E11D48]"></div>
                  </label>
                </div>

                {/* MÉMORISER LES RÉPONSES D'UNE VISITE À L'AUTRE */}
                <div className="flex items-center justify-between pt-3">
                  <div className="space-y-0.5 max-w-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-800 block">Mémoriser les réponses d'une visite à l'autre</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Les réponses et lots remportés reviennent quand un joueur rouvre l'activité dans le même navigateur.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                    <input
                      type="checkbox"
                      checked={rememberResponses}
                      onChange={e => setRememberResponses(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#E11D48]"></div>
                  </label>
                </div>

                {/* UNE SEULE TENTATIVE PAR JOUEUR */}
                <div className="flex items-center justify-between pt-3">
                  <div className="space-y-0.5 max-w-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-800 block">Une seule tentative par joueur</span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      L'activité ne peut plus être relancée une fois qu'elle est terminée.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                    <input
                      type="checkbox"
                      checked={singleAttemptOnly}
                      onChange={e => setSingleAttemptOnly(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#E11D48]"></div>
                  </label>
                </div>

              </div>
            </div>

            {/* 3. PARTICIPATION ANONYME & COLLECTE D'EMAILS */}
            <div className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-2xs space-y-4">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-stone-100">
                <Users className="w-4 h-4 text-[#FF758F]" />
                <span>3. Participation & Mode de Collecte d'E-mail</span>
              </h3>

              <div className="space-y-3">
                <label className="block text-xs font-extrabold text-slate-700">Flux de participation des joueurs :</label>

                <div className="grid grid-cols-1 gap-2.5">
                  
                  {/* OPTION 1: 100% ANONYMOUS */}
                  <label className={`p-3.5 rounded-2xl border-2 flex items-start gap-3 cursor-pointer transition-all ${
                    participationMode === '100_percent_anonymous' 
                      ? 'border-[#FF758F] bg-[#FFF0F3]' 
                      : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
                  }`}>
                    <input
                      type="radio"
                      name="participationMode"
                      value="100_percent_anonymous"
                      checked={participationMode === '100_percent_anonymous'}
                      onChange={() => setParticipationMode('100_percent_anonymous')}
                      className="mt-0.5 text-[#E11D48] focus:ring-[#FF758F]"
                    />
                    <div className="space-y-0.5">
                      <span className="text-xs font-extrabold text-slate-900 block">
                        🥷 100% Anonyme (Aucun e-mail requis)
                      </span>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Le joueur tourne immédiatement. Les gains et codes promo s'affichent uniquement à l'écran, sans jamais demander d'adresse e-mail.
                      </p>
                    </div>
                  </label>

                  {/* OPTION 2: EMAIL AFTER SPIN */}
                  <label className={`p-3.5 rounded-2xl border-2 flex items-start gap-3 cursor-pointer transition-all ${
                    participationMode === 'require_email_after' 
                      ? 'border-[#FF758F] bg-[#FFF0F3]' 
                      : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
                  }`}>
                    <input
                      type="radio"
                      name="participationMode"
                      value="require_email_after"
                      checked={participationMode === 'require_email_after'}
                      onChange={() => setParticipationMode('require_email_after')}
                      className="mt-0.5 text-[#E11D48] focus:ring-[#FF758F]"
                    />
                    <div className="space-y-0.5">
                      <span className="text-xs font-extrabold text-slate-900 block flex items-center gap-1.5">
                        <span>✉️ Demander l'e-mail APRÈS avoir joué</span>
                        <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[9px] font-black rounded uppercase">Recommandé</span>
                      </span>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Le joueur tourne en 1 clic sans barrière. Une fois le lot gagné, on lui demande son adresse e-mail pour lui envoyer son lot (obligatoire pour les lots secrets envoyés uniquement par mail).
                      </p>
                    </div>
                  </label>

                  {/* OPTION 3: EMAIL BEFORE SPIN */}
                  <label className={`p-3.5 rounded-2xl border-2 flex items-start gap-3 cursor-pointer transition-all ${
                    participationMode === 'require_email_before' 
                      ? 'border-[#FF758F] bg-[#FFF0F3]' 
                      : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
                  }`}>
                    <input
                      type="radio"
                      name="participationMode"
                      value="require_email_before"
                      checked={participationMode === 'require_email_before'}
                      onChange={() => setParticipationMode('require_email_before')}
                      className="mt-0.5 text-[#E11D48] focus:ring-[#FF758F]"
                    />
                    <div className="space-y-0.5">
                      <span className="text-xs font-extrabold text-slate-900 block">
                        📋 Demander l'e-mail AVANT de faire tourner la roue
                      </span>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Formulaire préalable obligatoire : le joueur doit obligatoirement renseigner son prénom et son e-mail avant de lancer la rotation.
                      </p>
                    </div>
                  </label>

                </div>

                {/* FRÉQUENCE DE PARTICIPATION */}
                <div className="pt-3 border-t border-stone-100 space-y-1.5">
                  <label className="block text-xs font-extrabold text-slate-700">Fréquence de jeu autorisée</label>
                  <select
                    value={frequencyLimit}
                    onChange={e => setFrequencyLimit(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-bold text-slate-800"
                  >
                    <option value="once_per_day">1 fois par jour</option>
                    <option value="once_per_week">1 fois par semaine</option>
                    <option value="once_per_month">1 fois par mois</option>
                    <option value="once_per_account">1 fois par e-mail</option>
                    <option value="unlimited">Tours illimités (Rejouable sans délai)</option>
                  </select>
                </div>

              </div>
            </div>

            {/* 4. DÉROULEMENT DU JEU & ANIMATIONS */}
            <div className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-2xs space-y-4">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-stone-100">
                <Sliders className="w-4 h-4 text-[#FF758F]" />
                <span>4. Déroulement du jeu & Animations</span>
              </h3>

              <div className="space-y-4 divide-y divide-stone-100">
                
                {/* MODE SURPRISE */}
                <div className="flex items-center justify-between pt-1">
                  <div className="space-y-0.5 max-w-sm">
                    <span className="text-xs font-extrabold text-slate-800 block">
                      Mode Surprise / Mystère (Couleurs uniquement)
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Les noms des lots ne sont pas affichés sur la roue pour préserver le suspense jusqu'à l'arrêt.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={isSurpriseMode}
                      onChange={e => setIsSurpriseMode(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#E11D48]"></div>
                  </label>
                </div>

                {/* ARRÊTER LA ROUE MANUELLEMENT (AVEC DÉCÉLÉRATION PROGRESSIVE) */}
                <div className="flex items-center justify-between pt-3">
                  <div className="space-y-0.5 max-w-sm">
                    <span className="text-xs font-extrabold text-slate-800 block">
                      Arrêter la roue manuellement
                    </span>
                    <p className="text-[11px] text-slate-500">
                      La roue tourne en continu jusqu'au clic sur « Arrêter ». Elle ralentit alors progressivement vers le lot gagnant sans à-coups ni inversion de sens.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={manualStop}
                      onChange={e => setManualStop(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>

                {/* CLIQUETIS SONORE */}
                <div className="flex items-center justify-between pt-3">
                  <div className="space-y-0.5 max-w-sm">
                    <span className="text-xs font-extrabold text-slate-800 block">
                      Cliquetis sonore pendant la rotation
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Émet un son de cliquetis réaliste synchronisé avec la vitesse de la roue.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={playTickSound}
                      onChange={e => setPlayTickSound(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>

                {/* DURÉE DU LANCER */}
                <div className="flex items-center justify-between pt-3">
                  <div className="space-y-0.5 max-w-sm">
                    <span className="text-xs font-extrabold text-slate-800 block">
                      Durée du lancer automatique (secondes)
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Temps de rotation et de décélération de la roue (1 à 60s).
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSpinDurationSeconds(prev => Math.max(1, prev - 1))}
                      className="w-8 h-8 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-800 font-black text-sm flex items-center justify-center cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-8 text-center text-xs font-black text-slate-800">
                      {spinDurationSeconds}s
                    </span>
                    <button
                      type="button"
                      onClick={() => setSpinDurationSeconds(prev => Math.min(60, prev + 1))}
                      className="w-8 h-8 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-800 font-black text-sm flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* TOUS UNE FOIS AVANT QUICONQUE DEUX FOIS */}
                <div className="flex items-center justify-between pt-3">
                  <div className="space-y-0.5 max-w-sm">
                    <span className="text-xs font-extrabold text-slate-800 block">
                      Tous une fois avant quiconque deux fois
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Chaque lancer choisit en priorité parmi les segments sortis le moins souvent, si bien que la roue les parcourt tous avant de répéter.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={fairDistribution}
                      onChange={e => setFairDistribution(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>

              </div>
            </div>

            {/* 5. LOTS & SEGMENTS EDITOR */}
            <div className="bg-white p-5 rounded-3xl border border-stone-200/80 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-stone-100">
                <div>
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <Gift className="w-4 h-4 text-[#FF758F]" />
                    <span>5. Lots & Portions de la Roue ({segments.length})</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Configurez le nom, la couleur et le mode de remise (Écran, E-mail secret, etc.)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddSegment}
                  className="px-3 py-1.5 bg-[#FFF0F3] text-[#E11D48] hover:bg-[#FFE4E6] rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter un lot</span>
                </button>
              </div>

              <div className="space-y-3">
                {segments.map((seg, idx) => (
                  <div
                    key={seg.id || idx}
                    className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl space-y-2.5 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0 shadow-2xs" style={{ backgroundColor: seg.color }}>
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={seg.label}
                          onChange={e => handleUpdateSegment(idx, { label: e.target.value })}
                          placeholder="Intitulé du lot (ex: -10% Réduction)"
                          className="flex-1 px-3 py-1.5 bg-white border border-stone-200 rounded-xl text-xs font-bold text-slate-800"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        {/* COLOR SELECTOR */}
                        <div className="flex items-center gap-1">
                          <input
                            type="color"
                            value={seg.color}
                            onChange={e => handleUpdateSegment(idx, { color: e.target.value })}
                            className="w-7 h-7 rounded-lg border border-stone-300 cursor-pointer p-0.5 bg-white"
                          />
                        </div>

                        {/* DELETE BUTTON */}
                        <button
                          type="button"
                          onClick={() => handleRemoveSegment(idx)}
                          className="p-1.5 text-stone-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          title="Supprimer ce segment"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1 border-t border-stone-200/60">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase">Type</label>
                        <select
                          value={seg.isWin ? 'win' : 'lose'}
                          onChange={e => handleUpdateSegment(idx, { isWin: e.target.value === 'win' })}
                          className="w-full px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-xs font-bold text-slate-800"
                        >
                          <option value="win">🎁 Lot Gagnant</option>
                          <option value="lose">🥺 Lot Perdant</option>
                        </select>
                      </div>

                      {/* MODE DE REMISE DU GAIN (Écran vs E-mail uniquement) */}
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase">Affichage du gain</label>
                        <select
                          value={seg.deliveryMode || 'screen_and_email'}
                          onChange={e => handleUpdateSegment(idx, { deliveryMode: e.target.value as any })}
                          className="w-full px-2 py-1 bg-white border border-stone-200 rounded-lg text-xs font-bold text-slate-800"
                        >
                          <option value="screen_and_email">🖥️ + ✉️ Écran & E-mail</option>
                          <option value="email_only">✉️ Uniquement par E-mail (Secret)</option>
                          <option value="screen_only">🖥️ Uniquement à l'écran</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase">Probabilité (Poids)</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={seg.probability}
                          onChange={e => handleUpdateSegment(idx, { probability: parseInt(e.target.value, 10) || 1 })}
                          className="w-full px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-xs font-bold text-slate-800"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase">Gagnants max</label>
                        <input
                          type="number"
                          min={0}
                          disabled={!seg.isWin}
                          value={seg.isWin ? (seg.maxWinners ?? '') : ''}
                          onChange={e => {
                            const raw = e.target.value.trim();
                            if (!raw) {
                              handleUpdateSegment(idx, { maxWinners: undefined });
                            } else {
                              const parsed = Math.max(0, parseInt(raw, 10) || 0);
                              handleUpdateSegment(idx, { maxWinners: parsed > 0 ? parsed : undefined });
                            }
                          }}
                          placeholder={seg.isWin ? 'Illimité' : '—'}
                          title="Nombre maximal de gagnants possibles pour ce lot (vide ou 0 = illimité)"
                          className="w-full px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-xs font-bold text-slate-800 disabled:bg-stone-100 disabled:text-slate-400"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase">Code Promo (Optionnel)</label>
                        <input
                          type="text"
                          value={seg.prizeCode || ''}
                          onChange={e => handleUpdateSegment(idx, { prizeCode: e.target.value.toUpperCase() })}
                          placeholder="KAWAII10"
                          className="w-full px-2.5 py-1 bg-white border border-stone-200 rounded-lg text-xs font-mono font-bold text-slate-800"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 6. INTEGRATION & CODE HTML DIRECT DANS L'EDITEUR POUR CETTE ROUE EN PARTICULIER */}
            <div className="bg-gradient-to-br from-white to-sky-50/50 p-5 rounded-3xl border border-sky-200 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-2 border-b border-sky-100">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-black uppercase text-sky-600 tracking-wider flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Intégration SumUp & Export HTML pour CETTE Roue</span>
                  </span>
                  <h3 className="text-sm font-black text-slate-800">
                    Code pour « {title} » (#g={currentShortCode})
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadStandaloneHtml(title, description, currentShortCode, segments, isSurpriseMode, spinDurationSeconds)}
                  className="px-3.5 py-2 bg-gradient-to-r from-sky-500 to-indigo-600 hover:opacity-95 text-white font-black rounded-xl text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger le .html de cette roue</span>
                </button>
              </div>

              {/* CODE IFRAME PRECIS POUR CETTE ROUE */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Code className="w-3.5 h-3.5 text-sky-600" />
                    <span>Code Iframe SumUp (Spécifique à {title}) :</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(editorIframeSnippet);
                      setCopiedEditorIframe(true);
                      setTimeout(() => setCopiedEditorIframe(false), 2500);
                    }}
                    className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer"
                  >
                    {copiedEditorIframe ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedEditorIframe ? 'Copié !' : 'Copier Iframe'}</span>
                  </button>
                </div>

                <pre className="p-3 bg-slate-900 text-sky-200 rounded-xl text-[11px] font-mono overflow-x-auto select-all leading-relaxed">
                  {editorIframeSnippet}
                </pre>
              </div>

              {/* CODE SCRIPT BOUTON FLOTTANT */}
              <div className="space-y-2 pt-2 border-t border-sky-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#FF758F]" />
                    <span>Script Bouton Flottant (Coin inférieur SumUp) :</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(editorFloatingSnippet);
                      setCopiedEditorFloating(true);
                      setTimeout(() => setCopiedEditorFloating(false), 2500);
                    }}
                    className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer"
                  >
                    {copiedEditorFloating ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedEditorFloating ? 'Copié !' : 'Copier Script'}</span>
                  </button>
                </div>

                <pre className="p-3 bg-slate-900 text-amber-200 rounded-xl text-[11px] font-mono overflow-x-auto select-all leading-relaxed">
                  {editorFloatingSnippet}
                </pre>
              </div>

            </div>

          </div>

          {/* RIGHT COLUMN: LIVE INTERACTIVE PREVIEW (5 cols) */}
          <div className="lg:col-span-5 sticky top-4 space-y-4">
            <div className="bg-white p-4 rounded-3xl border border-stone-200/80 shadow-xs">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#FF758F]" />
                  <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                    Aperçu Direct du Joueur
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewKey(k => k + 1)}
                  className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  title="Réinitialiser l'aperçu"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Réinitialiser</span>
                </button>
              </div>

              {/* LIVE PLAYER */}
              <div className="p-1 rounded-2xl">
                <FortuneWheelPlayer
                  key={previewKey}
                  gameData={currentPreviewGameData}
                  title={title}
                  description={description}
                  gameId={currentWheelId}
                  previewMode={true}
                />
              </div>
            </div>
          </div>

        </div>
      )}

      {/* TAB 2: SUMUP INTEGRATION & EXPORT CODES */}
      {activeTab === 'sumup' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-2xs space-y-6">
            
            {/* WHEEL SELECTOR FOR EXPORT */}
            <div className="p-4 bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <span className="text-[11px] font-black uppercase text-sky-800 tracking-wider block">
                  Sélectionnez la roue à exporter pour SumUp :
                </span>
                <p className="text-xs text-slate-600">
                  Le code généré ci-dessous affichera précisément cette roue sur votre boutique.
                </p>
              </div>

              <select
                value={selectedExportWheelId}
                onChange={e => {
                  const val = e.target.value;
                  setSelectedExportWheelId(val);
                  const target = savedWheelsList.find(w => w.id === val);
                  if (target) handleLoadWheelForEdit(target);
                }}
                className="px-4 py-2.5 bg-white border border-sky-300 rounded-xl text-xs font-black text-sky-900 shadow-2xs focus:ring-2 focus:ring-sky-500"
              >
                {savedWheelsList.map(w => (
                  <option key={w.id} value={w.id}>
                    {w.title} (#g={w.shortCode || w.id.slice(0, 8)})
                  </option>
                ))}
              </select>
            </div>

            {/* DIRECT PUBLIC LINK */}
            <div className="p-5 bg-stone-50 border border-stone-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-[#FF758F]" />
                  <span>Lien d'Accès Direct Public (Pour « {activeExportTitle} »)</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyShareLink(activeExportShortCode)}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copié !' : 'Copier le lien'}</span>
                </button>
              </div>

              <div className="p-3 bg-white border border-stone-200 rounded-xl font-mono text-xs text-slate-700 break-all select-all font-bold">
                {activeExportUrl}
              </div>
            </div>

            {/* OPTION 1: IFRAME EMBED CODE */}
            <div className="p-5 bg-stone-50 border border-stone-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                    <Code className="w-4 h-4 text-sky-600" />
                    <span>Option 1 : Code Iframe SumUp pour « {activeExportTitle} »</span>
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Collez ce bloc dans un élément « Code personnalisé » ou « HTML » de votre éditeur de site SumUp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(activeExportIframeSnippet);
                    setCopiedIframe(true);
                    setTimeout(() => setCopiedIframe(false), 2500);
                  }}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {copiedIframe ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedIframe ? 'Copié !' : 'Copier le code Iframe'}</span>
                </button>
              </div>

              <pre className="p-4 bg-slate-900 text-sky-200 rounded-xl text-xs font-mono overflow-x-auto select-all leading-relaxed">
                {activeExportIframeSnippet}
              </pre>
            </div>

            {/* OPTION 2: FLOATING BUTTON SCRIPT */}
            <div className="p-5 bg-stone-50 border border-stone-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#FF758F]" />
                    <span>Option 2 : Bouton Flottant Kawaii pour « {activeExportTitle} »</span>
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Affiche un bouton « 🎡 {activeExportTitle} » en bas à droite de votre boutique SumUp qui ouvre cette roue spécifique en un clic.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(activeExportFloatingSnippet);
                    setCopiedFloatingCode(true);
                    setTimeout(() => setCopiedFloatingCode(false), 2500);
                  }}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {copiedFloatingCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedFloatingCode ? 'Copié !' : 'Copier le script flottant'}</span>
                </button>
              </div>

              <pre className="p-4 bg-slate-900 text-amber-200 rounded-xl text-xs font-mono overflow-x-auto select-all leading-relaxed">
                {activeExportFloatingSnippet}
              </pre>
            </div>

            {/* GUIDE PAS-A-PAS SUMUP */}
            <div className="p-5 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2">
              <h4 className="text-xs font-black uppercase text-emerald-900 tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Comment ajouter cette roue sur ta boutique SumUp :</span>
              </h4>
              <ol className="text-xs text-emerald-900 space-y-1.5 list-decimal list-inside font-medium leading-relaxed">
                <li>Connecte-toi à ton tableau de bord <strong>SumUp</strong> puis va dans <strong>Boutique en ligne &gt; Éditeur de site</strong>.</li>
                <li>Clique sur <strong>« Ajouter une section »</strong> puis choisis <strong>« Code personnalisé » (ou « Intégration HTML »)</strong>.</li>
                <li>Colle le code Iframe ou le script flottant copié ci-dessus.</li>
                <li>Clique sur <strong>Publier</strong> : ta roue de la fortune est immédiatement active sur ta boutique !</li>
              </ol>
            </div>

          </div>
        </div>
      )}

      {/* TAB 3: HISTORY (MES ROUES) */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-stone-200">
            <div>
              <h2 className="text-lg font-black text-slate-800">Mes Roues de la Fortune Enregistrées</h2>
              <p className="text-xs text-slate-500">Chaque roue dispose de ses propres lots, de son propre lien et de son propre code HTML d'intégration SumUp.</p>
            </div>
            <button
              type="button"
              onClick={handleCreateNewWheel}
              className="px-4 py-2 bg-gradient-to-r from-[#FF758F] to-[#E11D48] text-white font-black rounded-2xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Créer une autre roue</span>
            </button>
          </div>

          {isLoadingWheels ? (
            <div className="p-8 text-center text-xs font-bold text-slate-400">Chargement de vos roues...</div>
          ) : savedWheelsList.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-stone-200 space-y-3">
              <Gift className="w-10 h-10 text-stone-300 mx-auto" />
              <p className="text-sm font-bold text-slate-600">Aucune autre roue trouvée pour le moment.</p>
              <button
                type="button"
                onClick={handleCreateNewWheel}
                className="px-4 py-2 bg-[#FF758F] text-white font-black rounded-xl text-xs cursor-pointer"
              >
                Créer ma première roue
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedWheelsList.map(wheel => {
                const segs: WheelSegment[] = wheel.data?.segments || [];
                const isSelected = wheel.id === currentWheelId;
                const spinCount = spinsList.filter(s => s.gameId === wheel.id).length;

                return (
                  <div
                    key={wheel.id}
                    className={`bg-white p-5 rounded-3xl border-2 transition-all space-y-4 ${
                      isSelected ? 'border-[#FF758F] shadow-sm' : 'border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono font-bold text-slate-400">
                          Code : #g={wheel.shortCode || wheel.id.slice(0, 10)}
                        </span>
                        <h3 className="text-sm font-black text-slate-800 line-clamp-1">{wheel.title}</h3>
                      </div>
                      {isSelected && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FFE4E6] text-[#E11D48] text-[9px] font-black uppercase">
                          Édition en cours
                        </span>
                      )}
                    </div>

                    {/* MINI WHEEL SEGMENTS PREVIEW */}
                    <div className="flex items-center gap-1 overflow-hidden py-1">
                      {segs.slice(0, 8).map((s, idx) => (
                        <div
                          key={idx}
                          className="h-3 flex-1 rounded-sm shadow-2xs"
                          style={{ backgroundColor: s.color }}
                          title={s.label}
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-stone-100">
                      <span>{segs.length} portions</span>
                      <span className="font-bold text-[#E11D48]">{spinCount} lancers</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleLoadWheelForEdit(wheel)}
                        className="py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Modifier</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenExportForWheel(wheel)}
                        className="py-2 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Globe className="w-3.5 h-3.5 text-sky-600" />
                        <span>Code SumUp</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyShareLink(wheel.shortCode || 'roue')}
                        className="py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Copier Lien</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteWheel(wheel.id)}
                        className="py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Supprimer</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SPINS & STATS */}
      {activeTab === 'spins' && (
        <div className="space-y-6">
          
          {/* STATS OVERVIEW CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase text-slate-400">Total Participations</span>
              <div className="text-3xl font-black text-slate-800 mt-1">{filteredSpins.length}</div>
              <span className="text-xs text-slate-500 font-medium">Lancers enregistrés</span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase text-slate-400">Lots Remportés</span>
              <div className="text-3xl font-black text-emerald-600 mt-1">{totalWins}</div>
              <span className="text-xs text-slate-500 font-medium">Taux de gain : {winRate}%</span>
            </div>

            <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase text-slate-400">E-mails Collectés</span>
              <div className="text-3xl font-black text-[#E11D48] mt-1">
                {filteredSpins.filter(s => s.email && s.email.includes('@') && !s.email.includes('anonyme@')).length}
              </div>
              <span className="text-xs text-slate-500 font-medium">Contacts qualifiés</span>
            </div>
          </div>

          {/* TABLE CONTROLS */}
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1">
                <input
                  type="text"
                  value={statsSearchQuery}
                  onChange={e => setStatsSearchQuery(e.target.value)}
                  placeholder="Rechercher par prénom, e-mail ou lot gagné..."
                  className="w-full sm:max-w-xs px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-medium text-slate-800"
                />

                <select
                  value={statsWheelFilter}
                  onChange={e => setStatsWheelFilter(e.target.value)}
                  className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-slate-700"
                >
                  <option value="all">Toutes les roues</option>
                  {savedWheelsList.map(w => (
                    <option key={w.id} value={w.id}>{w.title}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadSpins}
                  className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Actualiser</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-2xs transition-all active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter Excel</span>
                </button>
              </div>
            </div>

            {/* SPINS TABLE */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-slate-400 uppercase text-[10px] font-black">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Roue</th>
                    <th className="py-2.5 px-3">Prénom</th>
                    <th className="py-2.5 px-3">E-mail</th>
                    <th className="py-2.5 px-3">Lot Gagné</th>
                    <th className="py-2.5 px-3">Code Promo</th>
                    <th className="py-2.5 px-3">E-mail Envoyé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredSpins.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 font-medium">
                        Aucun joueur enregistré pour ces critères.
                      </td>
                    </tr>
                  ) : (
                    filteredSpins.map(s => (
                      <tr key={s.id} className="hover:bg-stone-50/60 transition-colors">
                        <td className="py-2.5 px-3 text-slate-500 font-mono">
                          {new Date(s.timestamp).toLocaleDateString('fr-FR')} {new Date(s.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-800">
                          {s.gameTitle || 'Roue Principale'}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-700">
                          {s.firstName || 'Anonyme'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {s.email && !s.email.includes('anonyme@') ? s.email : <span className="text-slate-400 italic">Anonyme</span>}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                            s.isWin ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-slate-600'
                          }`}>
                            {s.prizeLabel}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                          {s.prizeCode || '-'}
                        </td>
                        <td className="py-2.5 px-3">
                          {s.emailSent ? (
                            <span className="text-emerald-600 font-bold flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Envoyé
                            </span>
                          ) : (
                            <span className="text-slate-400">Non envoyé</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

          </div>
        </div>
      )}

      {/* TAB 5: EMAIL & SMTP SETTINGS */}
      {activeTab === 'email' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
              <div className="space-y-0.5">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#FF758F]" />
                  <span>Modèle d'E-mail Envoyé au Gagnant</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Personnalisez l'e-mail automatique envoyé aux participants qui remportent un lot.
                </p>
              </div>

              {/* SAVE BUTTON FOR EMAIL TEMPLATE */}
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="px-5 py-2.5 bg-gradient-to-r from-[#FF758F] to-[#E11D48] hover:opacity-95 text-white font-black rounded-2xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-all active:scale-95 shrink-0"
              >
                <Save className="w-4 h-4 text-amber-200" />
                <span>Enregistrer le modèle d'e-mail</span>
              </button>
            </div>

            {/* EMAIL SAVE SUCCESS CONFIRMATION */}
            {emailSaveSuccess && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl flex items-center gap-2 text-xs font-bold animate-fade-in shadow-2xs">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Modèle d'e-mail et paramètres SMTP enregistrés avec succès !</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">E-mail Expéditeur (SMTP)</label>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={e => setSenderEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">Objet de l'e-mail</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={e => setEmailSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-bold text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">Corps du message (Variables dynamiques disponibles)</label>
              <textarea
                value={emailTemplate}
                onChange={e => setEmailTemplate(e.target.value)}
                rows={7}
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs font-mono font-medium text-slate-800 leading-relaxed"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Variables disponibles : <code className="text-[#E11D48] font-bold">{'{prenom}'}</code>, <code className="text-[#E11D48] font-bold">{'{lot}'}</code>, <code className="text-[#E11D48] font-bold">{'{code}'}</code>, <code className="text-[#E11D48] font-bold">{'{instructions}'}</code>.
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="px-5 py-2.5 bg-gradient-to-r from-[#FF758F] to-[#E11D48] hover:opacity-95 text-white font-black rounded-2xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-all active:scale-95"
              >
                <Save className="w-4 h-4 text-amber-200" />
                <span>Enregistrer le modèle d'e-mail</span>
              </button>
            </div>

            {/* SMTP TEST WIDGET */}
            <div className="pt-4 border-t border-stone-100 space-y-3">
              <span className="text-xs font-black uppercase text-slate-800 tracking-wider block">
                Tester l'envoi SMTP (contact@stickyandkawaii.eu)
              </span>

              <div className="flex items-center gap-2">
                <input
                  type="email"
                  value={testEmail}
                  onChange={e => setTestEmail(e.target.value)}
                  placeholder="votre-email@gmail.com"
                  className="flex-1 max-w-sm px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-slate-800"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!testEmail || !testEmail.includes('@')) return;
                    setIsTestingSmtp(true);
                    setSmtpTestResult(null);
                    try {
                      const res = await fetch('/api/test-smtp', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email: testEmail })
                      });
                      const data = await res.json();
                      setSmtpTestResult(data);
                    } catch (e: any) {
                      setSmtpTestResult({ error: e.message || 'Erreur réseau' });
                    } finally {
                      setIsTestingSmtp(false);
                    }
                  }}
                  disabled={isTestingSmtp}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{isTestingSmtp ? 'Test en cours...' : 'Envoyer un e-mail de test'}</span>
                </button>
              </div>

              {smtpTestResult && (
                <div className={`p-3 rounded-2xl text-xs font-medium ${
                  smtpTestResult.success ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}>
                  {smtpTestResult.message || smtpTestResult.error}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
