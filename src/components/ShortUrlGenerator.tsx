import React, { useState, useEffect, useRef } from 'react';
import { GameItem } from '../types';
import { 
  getGameShortUrl, 
  getGameShortCode, 
  getPublicBaseUrl, 
  getGameCategory, 
  encodeGamePayload,
  getCustomSlugs,
  saveCustomSlug,
  removeCustomSlug,
  generateShortId,
  getCustomDomain,
  setCustomDomain
} from '../utils/categoriesAndUrls';
import { 
  Link2, 
  QrCode, 
  Copy, 
  Check, 
  ExternalLink, 
  Download, 
  Sparkles, 
  Search, 
  FileSpreadsheet, 
  Share2, 
  Code, 
  RefreshCw, 
  Trash2, 
  Plus, 
  Sliders, 
  Layers,
  ArrowRight,
  Eye,
  Smartphone,
  Printer,
  Globe,
  HelpCircle,
  Settings,
  ChevronDown,
  ChevronUp,
  Info
} from 'lucide-react';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';

interface ShortUrlGeneratorProps {
  games: GameItem[];
  onPlayGame?: (game: GameItem) => void;
}

export const ShortUrlGenerator: React.FC<ShortUrlGeneratorProps> = ({ games, onPlayGame }) => {
  const [selectedGameId, setSelectedGameId] = useState<string>(games[0]?.id || 'game-178868');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Custom Domain Configuration
  const [customDomainInput, setCustomDomainInput] = useState<string>(() => (getCustomDomain() || 'https://jeux.stickyandkawaii.eu').replace(/\/$/, ''));
  const [isCustomDomainActive, setIsCustomDomainActive] = useState<boolean>(() => !!getCustomDomain());
  const [showDomainConfig, setShowDomainConfig] = useState<boolean>(false);
  const [domainSuccessMsg, setDomainSuccessMsg] = useState<string | null>(null);

  // URL customization options
  const [urlType, setUrlType] = useState<'short' | 'custom_slug' | 'payload' | 'external'>('short');
  const [customSlugInput, setCustomSlugInput] = useState('');
  const [slugSuccessMsg, setSlugSuccessMsg] = useState<string | null>(null);
  const [customSlugsList, setCustomSlugsList] = useState<Record<string, string>>({});

  // External URL Mode
  const [externalUrlInput, setExternalUrlInput] = useState('');
  const [externalSlugInput, setExternalSlugInput] = useState('');

  // Active Tab within the Short URL Generator
  const [activeSubTab, setActiveSubTab] = useState<'single' | 'batch' | 'external'>('single');

  // QR Code settings
  const [qrColor, setQrColor] = useState('#E11D48'); // Gazete Rose
  const [qrBgColor, setQrBgColor] = useState('#FFFFFF');
  const [qrSize, setQrSize] = useState<number>(512);
  const [includeLogo, setIncludeLogo] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setCustomSlugsList(getCustomSlugs());
  }, []);

  const selectedGame = games.find(g => g.id === selectedGameId) || games[0];

  const handleApplyCustomDomain = (domainToSet: string) => {
    setCustomDomain(domainToSet);
    setIsCustomDomainActive(true);
    setCustomDomainInput(domainToSet);
    setDomainSuccessMsg(`✨ Domaine "${domainToSet}" activé ! Tous les liens et QR codes utilisent maintenant votre domaine.`);
    setTimeout(() => setDomainSuccessMsg(null), 4000);
  };

  const handleResetToCloudDomain = () => {
    setCustomDomain('__CLOUD__');
    setIsCustomDomainActive(false);
    setDomainSuccessMsg('🔄 Retour au lien Cloud Run standard.');
    setTimeout(() => setDomainSuccessMsg(null), 3000);
  };

  // Calculate the target URL based on current selections
  const computeCurrentUrl = (): string => {
    const baseUrl = getPublicBaseUrl();
    if (activeSubTab === 'external') {
      if (externalSlugInput.trim()) {
        const cleanSlug = externalSlugInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
        return `${baseUrl}#g=${cleanSlug}`;
      }
      return externalUrlInput.trim() || baseUrl;
    }

    if (!selectedGame) return baseUrl;

    if (urlType === 'custom_slug' && customSlugInput.trim()) {
      const cleanSlug = customSlugInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      return `${baseUrl}#g=${cleanSlug}`;
    }

    if (urlType === 'payload') {
      return getGameShortUrl(selectedGame);
    }

    // Default short code
    const shortCode = getGameShortCode(selectedGame);
    return `${baseUrl}#g=${shortCode}`;
  };

  const currentComputedUrl = computeCurrentUrl();

  // Draw QR Code on canvas
  useEffect(() => {
    if (!canvasRef.current || !currentComputedUrl) return;

    const canvas = canvasRef.current;
    QRCode.toCanvas(
      canvas,
      currentComputedUrl,
      {
        width: 320,
        margin: 2,
        color: {
          dark: qrColor,
          light: qrBgColor
        },
        errorCorrectionLevel: 'H' // High to allow logo overlay
      },
      (error) => {
        if (error) {
          console.error('QR code generation error:', error);
          return;
        }

        // Draw Kawaii snail badge in the center if requested
        if (includeLogo) {
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          const size = canvas.width;
          const centerSize = Math.floor(size * 0.22);
          const centerPos = (size - centerSize) / 2;

          // White circle background with subtle border
          ctx.save();
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, centerSize / 2 + 4, 0, 2 * Math.PI);
          ctx.fillStyle = qrBgColor;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = qrColor;
          ctx.stroke();

          // Snail emoji / text icon
          ctx.font = `${Math.floor(centerSize * 0.65)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🐌', size / 2, size / 2 + 2);
          ctx.restore();
        }
      }
    );
  }, [currentComputedUrl, qrColor, qrBgColor, includeLogo, selectedGameId, urlType, customSlugInput, activeSubTab, externalUrlInput, externalSlugInput]);

  const copyText = (text: string, key: string) => {
    try {
      navigator.clipboard.writeText(text);
    } catch (e) {
      const input = document.createElement('input');
      input.value = text;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleSaveCustomSlug = () => {
    if (!selectedGame || !customSlugInput.trim()) return;
    const cleanSlug = customSlugInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const shortCode = getGameShortCode(selectedGame);
    saveCustomSlug(cleanSlug, shortCode);
    setCustomSlugsList(getCustomSlugs());
    setSlugSuccessMsg(`✨ Lien court "#g=${cleanSlug}" activé avec succès !`);
    setTimeout(() => setSlugSuccessMsg(null), 3500);
  };

  const handleSaveExternalSlug = () => {
    if (!externalUrlInput.trim() || !externalSlugInput.trim()) return;
    const cleanSlug = externalSlugInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    saveCustomSlug(cleanSlug, externalUrlInput.trim());
    setCustomSlugsList(getCustomSlugs());
    setSlugSuccessMsg(`✨ Lien externe associé au slug "#g=${cleanSlug}" !`);
    setTimeout(() => setSlugSuccessMsg(null), 3500);
  };

  const handleDeleteSlug = (slug: string) => {
    removeCustomSlug(slug);
    setCustomSlugsList(getCustomSlugs());
  };

  // Download QR Code PNG in high definition
  const downloadQrCodePng = async () => {
    try {
      // Create high-res offscreen canvas
      const offscreen = document.createElement('canvas');
      await QRCode.toCanvas(offscreen, currentComputedUrl, {
        width: qrSize,
        margin: 2,
        color: {
          dark: qrColor,
          light: qrBgColor
        },
        errorCorrectionLevel: 'H'
      });

      if (includeLogo) {
        const ctx = offscreen.getContext('2d');
        if (ctx) {
          const size = offscreen.width;
          const centerSize = Math.floor(size * 0.22);
          ctx.save();
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, centerSize / 2 + 6, 0, 2 * Math.PI);
          ctx.fillStyle = qrBgColor;
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = qrColor;
          ctx.stroke();

          ctx.font = `${Math.floor(centerSize * 0.65)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🐌', size / 2, size / 2 + 4);
          ctx.restore();
        }
      }

      const link = document.createElement('a');
      const gameTitle = selectedGame ? selectedGame.title.replace(/[^a-zA-Z0-9]/g, '_') : 'qrcode';
      link.download = `QRCode_${gameTitle}_${qrSize}px.png`;
      link.href = offscreen.toDataURL('image/png');
      link.click();
    } catch (e) {
      console.error(e);
    }
  };

  // Download QR Code SVG
  const downloadQrCodeSvg = async () => {
    try {
      const svgString = await QRCode.toString(currentComputedUrl, {
        type: 'svg',
        color: {
          dark: qrColor,
          light: qrBgColor
        },
        margin: 2
      });
      const blob = new Blob([svgString], { type: 'image/svg+xml' });
      const link = document.createElement('a');
      const gameTitle = selectedGame ? selectedGame.title.replace(/[^a-zA-Z0-9]/g, '_') : 'qrcode';
      link.download = `QRCode_${gameTitle}.svg`;
      link.href = URL.createObjectURL(blob);
      link.click();
    } catch (e) {
      console.error(e);
    }
  };

  // Export all games to Excel / CSV
  const handleExportAllToExcel = () => {
    const baseUrl = getPublicBaseUrl();
    const rows = games.map((game, idx) => {
      const shortCode = getGameShortCode(game);
      const shortUrl = `${baseUrl}#g=${shortCode}`;
      const standaloneUrl = getGameShortUrl(game);
      return {
        'N°': idx + 1,
        'Titre du Jeu': game.title,
        'Type': game.gameType,
        'Catégorie': getGameCategory(game),
        'Code Court': shortCode,
        'Lien Court Simple': shortUrl,
        'Lien Autonome (Portable)': standaloneUrl,
        'Date de Création': new Date(game.createdAt || Date.now()).toLocaleDateString('fr-FR')
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Liens_Jeux_Gazette");
    XLSX.writeFile(workbook, "The_Snails_Gazette_Liens_Jeux.xlsx");
  };

  const filteredGames = games.filter(g => {
    const matchesSearch = !searchQuery || g.title.toLowerCase().includes(searchQuery.toLowerCase()) || g.gameType.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = selectedCategory === 'all' || getGameCategory(g) === selectedCategory;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* HEADER CARD */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xs border border-[#FFE3E8] relative overflow-hidden">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#FFE3E8]/80 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFE4E6] text-[#E11D48] text-xs font-black mb-2">
              <Link2 className="w-3.5 h-3.5" />
              <span>GÉNÉRATEUR D'URLS COURTES & QR CODES</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight flex items-center gap-2">
              Liez vos Jeux à vos Gazettes Imprimées 🐌
            </h2>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 max-w-2xl">
              Générez des liens courts, des alias personnalisés (slugs) et des QR Codes haute résolution à imprimer sur vos magazines papier, newsletters et réseaux sociaux.
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportAllToExcel}
              className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-extrabold rounded-2xl text-xs flex items-center gap-2 transition-all cursor-pointer shadow-2xs"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Exporter tous les liens (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* SUB-TABS SELECTOR */}
        <div className="pt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveSubTab('single')}
              className={`px-4 py-2 rounded-2xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer ${
                activeSubTab === 'single'
                  ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                  : 'bg-stone-100 text-slate-600 hover:bg-stone-200'
              }`}
            >
              <QrCode className="w-4 h-4" />
              <span>Générer pour un Jeu ({games.length})</span>
            </button>

            <button
              onClick={() => setActiveSubTab('batch')}
              className={`px-4 py-2 rounded-2xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer ${
                activeSubTab === 'batch'
                  ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                  : 'bg-stone-100 text-slate-600 hover:bg-stone-200'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Tous mes Liens & Slugs ({games.length + Object.keys(customSlugsList).length})</span>
            </button>

            <button
              onClick={() => setActiveSubTab('external')}
              className={`px-4 py-2 rounded-2xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer ${
                activeSubTab === 'external'
                  ? 'bg-[#FF758F] text-white shadow-2xs scale-[1.02]'
                  : 'bg-stone-100 text-slate-600 hover:bg-stone-200'
              }`}
            >
              <Link2 className="w-4 h-4" />
              <span>Raccourcir un Lien Externe</span>
            </button>
          </div>

          {/* CUSTOM DOMAIN TOGGLE BUTTON */}
          <button
            onClick={() => setShowDomainConfig(!showDomainConfig)}
            className={`px-3.5 py-2 rounded-2xl text-xs font-black flex items-center gap-2 transition-all cursor-pointer border ${
              isCustomDomainActive
                ? 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100 shadow-2xs'
                : 'bg-stone-50 text-slate-600 border-stone-200 hover:bg-stone-100'
            }`}
          >
            <Globe className={`w-3.5 h-3.5 ${isCustomDomainActive ? 'text-purple-600' : 'text-slate-500'}`} />
            <span>Domaine : {isCustomDomainActive ? (customDomainInput.replace(/^https?:\/\//, '').replace(/\/$/, '') || 'jeux.stickyandkawaii.eu') : 'Cloud standard'}</span>
            {showDomainConfig ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* DOMAIN CONFIGURATION EXPANDABLE PANEL */}
        {showDomainConfig && (
          <div className="mt-4 pt-4 border-t border-[#FFE3E8] bg-[#FFFBFB] p-5 rounded-2xl border border-[#FECDD3] space-y-4 animate-fade-in">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm text-slate-800 flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-purple-600" />
                    <span>Configuration de votre Nom de Domaine Personnalisé</span>
                  </span>
                  {isCustomDomainActive && (
                    <span className="bg-purple-100 text-purple-700 text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                      Actif ✨
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Rendez tous vos liens ultra-courts et professionnels : <code className="bg-purple-50 text-purple-700 font-mono px-1 rounded">https://jeux.stickyandkawaii.eu/#g=puzzle-septembre26</code>
                </p>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => handleApplyCustomDomain('https://jeux.stickyandkawaii.eu')}
                  className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-300 rounded-xl text-[11px] font-bold transition-all cursor-pointer shadow-2xs"
                >
                  jeux.stickyandkawaii.eu (Par défaut)
                </button>
                <button
                  onClick={() => handleApplyCustomDomain('https://stickyandkawaii.eu')}
                  className="px-2.5 py-1 bg-white hover:bg-purple-50 text-purple-700 border border-purple-200 rounded-xl text-[11px] font-bold transition-all cursor-pointer shadow-2xs"
                >
                  stickyandkawaii.eu
                </button>
                {isCustomDomainActive && (
                  <button
                    onClick={handleResetToCloudDomain}
                    className="px-2.5 py-1 bg-white hover:bg-stone-100 text-slate-600 border border-stone-200 rounded-xl text-[11px] font-bold transition-all cursor-pointer"
                  >
                    Cloud standard
                  </button>
                )}
              </div>
            </div>

            {/* Input and Save */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 flex items-center bg-white border border-[#FECDD3] rounded-xl px-3 py-2 text-xs font-mono text-slate-800">
                <Globe className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                <input
                  type="text"
                  value={customDomainInput}
                  onChange={e => setCustomDomainInput(e.target.value)}
                  placeholder="https://jeux.stickyandkawaii.eu"
                  className="flex-1 bg-transparent focus:outline-none font-bold text-slate-800"
                />
              </div>
              <button
                onClick={() => handleApplyCustomDomain(customDomainInput)}
                className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-black rounded-xl text-xs shadow-2xs transition-all cursor-pointer"
              >
                Appliquer à tous les liens
              </button>
            </div>

            {/* Practical Setup Guide (OVH, Hostinger, WordPress) */}
            <div className="bg-white p-4 rounded-xl border border-purple-100 text-xs text-slate-700 space-y-2.5">
              <div className="font-extrabold text-purple-900 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-purple-600 shrink-0" />
                <span>Comment relier stickyandkawaii.eu/#avent et stickyandkawaii.eu/#poste ?</span>
              </div>
              <ul className="space-y-1.5 text-[11px] list-disc list-inside text-slate-600 font-medium pl-1">
                <li>
                  <strong className="text-slate-800">Accès direct sur stickyandkawaii.eu (#avent, #poste, #p=..., #g=...) :</strong> Comme <code className="bg-stone-100 text-slate-800 px-1 py-0.5 rounded">stickyandkawaii.eu</code> est hébergé sur ta boutique principale, colle ce script dans le <code className="bg-stone-100 text-slate-800 px-1 py-0.5 rounded">&lt;head&gt;</code> de <code className="bg-stone-100 text-slate-800 px-1 py-0.5 rounded">stickyandkawaii.eu</code> pour ouvrir l’appli directement sur <code className="bg-stone-100 text-slate-800 px-1 py-0.5 rounded">stickyandkawaii.eu/#avent</code> et <code className="bg-stone-100 text-slate-800 px-1 py-0.5 rounded">stickyandkawaii.eu/#poste</code>.
                </li>
                <li>
                  <strong className="text-slate-800">Sous-domaine :</strong> Chez ton hébergeur, fais pointer <code className="bg-stone-100 text-slate-800 px-1 py-0.5 rounded">jeux.stickyandkawaii.eu</code> vers l’adresse publique du studio.
                </li>
              </ul>
              <button
                type="button"
                onClick={() => {
                  const snippet = `<script>(function(){var r=/^#(avent|poste|p=|g=|i=|play=|game=)/i;function openApp(){if(!r.test(location.hash||''))return;var f=document.getElementById('sk-app-frame');var target='https://jeux.stickyandkawaii.eu/'+location.hash;if(!f){document.documentElement.style.overflow='hidden';f=document.createElement('iframe');f.id='sk-app-frame';f.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:2147483647;background:#fff;';f.allow='clipboard-write';document.body.innerHTML='';document.body.appendChild(f);}f.src=target;}window.addEventListener('DOMContentLoaded',openApp);window.addEventListener('hashchange',openApp);window.addEventListener('message',function(e){if(e.data&&e.data.type==='sticky_hash_sync'&&typeof e.data.hash==='string'){if(location.hash!==e.data.hash)history.replaceState(null,'',e.data.hash||'#');}});})();</script>`;
                  copyText(snippet, 'main_domain_bridge');
                }}
                className="px-3.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedKey === 'main_domain_bridge' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Code className="w-3.5 h-3.5" />}
                <span>
                  {copiedKey === 'main_domain_bridge'
                    ? 'Script copié pour stickyandkawaii.eu !'
                    : 'Copier le script pour stickyandkawaii.eu/#avent et /#poste'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* DOMAIN TOAST MESSAGE */}
      {domainSuccessMsg && (
        <div className="bg-purple-50 border border-purple-300 text-purple-800 px-4 py-3 rounded-2xl text-xs font-extrabold flex items-center gap-2 animate-fade-in shadow-sm">
          <Globe className="w-4 h-4 text-purple-600" />
          <span>{domainSuccessMsg}</span>
        </div>
      )}

      {/* TOAST MESSAGE */}
      {slugSuccessMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-4 py-3 rounded-2xl text-xs font-extrabold flex items-center gap-2 animate-fade-in shadow-sm">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <span>{slugSuccessMsg}</span>
        </div>
      )}

      {/* VIEW 1: SINGLE GAME URL & QR CODE GENERATOR */}
      {activeSubTab === 'single' && selectedGame && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* LEFT COLUMN: GAME SELECTION & URL CONFIG (7 COLS) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* 1. SELECT GAME CARD */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-2xs border border-[#FFE3E8] space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-xs font-black">1</span>
                  <span>Sélectionner le jeu à partager</span>
                </span>
                <span className="text-[11px] font-extrabold text-[#E11D48] bg-[#FFF0F3] px-2.5 py-0.5 rounded-full">
                  {games.length} jeux disponibles
                </span>
              </div>

              {/* Game Selector Dropdown & Filter */}
              <div className="space-y-2">
                <select
                  value={selectedGameId}
                  onChange={(e) => {
                    setSelectedGameId(e.target.value);
                    const chosen = games.find(g => g.id === e.target.value);
                    if (chosen) {
                      setCustomSlugInput(chosen.title.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 24));
                    }
                  }}
                  className="w-full bg-[#FFFBFB] border border-[#FECDD3] rounded-2xl px-4 py-3 text-xs sm:text-sm font-extrabold text-slate-800 focus:outline-none focus:border-[#FF758F] shadow-2xs cursor-pointer"
                >
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      [{getGameCategory(g)}] {g.title} ({g.gameType.toUpperCase()}) • Code: {getGameShortCode(g)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Current Selected Game Summary Card */}
              <div className="bg-stone-50 border border-stone-200/80 rounded-2xl p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#FECDD3] flex items-center justify-center text-lg shrink-0 shadow-2xs">
                    🐌
                  </div>
                  <div className="truncate">
                    <div className="text-xs font-black text-slate-800 truncate">{selectedGame.title}</div>
                    <div className="text-[10px] text-slate-500 font-bold flex items-center gap-2 mt-0.5">
                      <span className="text-[#E11D48]">{getGameCategory(selectedGame)}</span>
                      <span>•</span>
                      <span>Type: {selectedGame.gameType}</span>
                      <span>•</span>
                      <span className="font-mono bg-white px-1.5 py-0.2 rounded border border-stone-200 text-slate-700">
                        Code: {getGameShortCode(selectedGame)}
                      </span>
                    </div>
                  </div>
                </div>

                {onPlayGame && (
                  <button
                    onClick={() => onPlayGame(selectedGame)}
                    className="px-3 py-1.5 bg-white hover:bg-stone-100 text-slate-700 border border-stone-200 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#E11D48]" />
                    <span>Aperçu</span>
                  </button>
                )}
              </div>
            </div>

            {/* 2. CHOOSE URL FORMAT */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-2xs border border-[#FFE3E8] space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-xs font-black">2</span>
                  <span>Format de l'URL courte</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* OPTION A: ULTRA-SHORT STANDARD */}
                <button
                  type="button"
                  onClick={() => setUrlType('short')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    urlType === 'short'
                      ? 'bg-[#FFF0F3] border-[#FF758F] text-[#E11D48] shadow-2xs ring-2 ring-[#FF758F]/20'
                      : 'bg-stone-50 border-stone-200 text-slate-700 hover:bg-stone-100'
                  }`}
                >
                  <div className="font-black text-xs">⚡ Code Court Simple</div>
                  <div className="text-[10px] text-slate-500 font-medium mt-1 leading-tight">
                    Le plus court (#g={getGameShortCode(selectedGame)})
                  </div>
                </button>

                {/* OPTION B: CUSTOM SLUG / ALIAS */}
                <button
                  type="button"
                  onClick={() => setUrlType('custom_slug')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    urlType === 'custom_slug'
                      ? 'bg-[#FFF0F3] border-[#FF758F] text-[#E11D48] shadow-2xs ring-2 ring-[#FF758F]/20'
                      : 'bg-stone-50 border-stone-200 text-slate-700 hover:bg-stone-100'
                  }`}
                >
                  <div className="font-black text-xs">🏷️ Alias / Slug Perso</div>
                  <div className="text-[10px] text-slate-500 font-medium mt-1 leading-tight">
                    Nom personnalisé (#g=mon-jeu)
                  </div>
                </button>

                {/* OPTION C: PORTABLE DATA PAYLOAD */}
                <button
                  type="button"
                  onClick={() => setUrlType('payload')}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    urlType === 'payload'
                      ? 'bg-[#FFF0F3] border-[#FF758F] text-[#E11D48] shadow-2xs ring-2 ring-[#FF758F]/20'
                      : 'bg-stone-50 border-stone-200 text-slate-700 hover:bg-stone-100'
                  }`}
                >
                  <div className="font-black text-xs">📦 Lien Autonome</div>
                  <div className="text-[10px] text-slate-500 font-medium mt-1 leading-tight">
                    Données intégrées (infaillible)
                  </div>
                </button>
              </div>

              {/* SLUG INPUT IF CUSTOM SLUG IS SELECTED */}
              {urlType === 'custom_slug' && (
                <div className="bg-[#FFFBFB] border border-[#FECDD3] rounded-2xl p-4 space-y-2 animate-fade-in">
                  <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider block">
                    Personnaliser le texte du lien (Slug) :
                  </label>
                  <div className="flex gap-2">
                    <div className="flex-1 flex items-center bg-white border border-[#FECDD3] rounded-xl px-3 py-2 text-xs font-mono text-slate-800">
                      <span className="text-slate-400 select-none">#g=</span>
                      <input
                        type="text"
                        value={customSlugInput}
                        onChange={(e) => setCustomSlugInput(e.target.value)}
                        placeholder="ex: gazette-avril-mots"
                        className="flex-1 bg-transparent focus:outline-none font-bold text-slate-800 ml-1"
                      />
                    </div>
                    <button
                      onClick={handleSaveCustomSlug}
                      disabled={!customSlugInput.trim()}
                      className="px-4 py-2 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-xl text-xs shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                    >
                      Enregistrer le Slug
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Ce lien ouvrira directement <strong>{selectedGame.title}</strong> pour tous vos abonnés.
                  </p>
                </div>
              )}
            </div>

            {/* 3. GENERATED LINK BOX & QUICK ACTIONS */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-2xs border border-[#FFE3E8] space-y-4">
              <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center text-xs font-black">3</span>
                <span>Votre Lien Raccourci Prêt à Partager</span>
              </span>

              {/* URL Display Bar */}
              <div className="bg-stone-50 border border-stone-200/90 rounded-2xl p-3 flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-slate-800 truncate select-all">
                  {currentComputedUrl}
                </span>
                <button
                  onClick={() => copyText(currentComputedUrl, 'main_url')}
                  className="px-3.5 py-1.5 bg-[#FF758F] hover:bg-[#FF5277] text-white font-extrabold rounded-xl text-xs shrink-0 transition-all active:scale-95 cursor-pointer shadow-2xs flex items-center gap-1.5"
                >
                  {copiedKey === 'main_url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'main_url' ? 'Copié !' : 'Copier'}</span>
                </button>
              </div>

              {/* Quick Tools Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                {/* 1. TEST LINK */}
                <a
                  href={currentComputedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-2xl text-xs font-extrabold text-slate-700 flex items-center justify-center gap-1.5 transition-all text-center"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#E11D48]" />
                  <span>Tester le Lien</span>
                </a>

                {/* 2. COPY READY-TO-USE GAZETTE TEXT */}
                <button
                  onClick={() => {
                    const text = `🐌 Le nouveau jeu de The Snail's Gazette est en ligne !\n✨ ${selectedGame.title} (${getGameCategory(selectedGame)})\n👉 Jouez dès maintenant : ${currentComputedUrl}`;
                    copyText(text, 'share_text');
                  }}
                  className="p-2.5 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-2xl text-xs font-extrabold text-slate-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center"
                >
                  {copiedKey === 'share_text' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5 text-[#E11D48]" />}
                  <span>{copiedKey === 'share_text' ? 'Texte Copié !' : 'Texte Gazette'}</span>
                </button>

                {/* 3. COPY IFRAME EMBED CODE */}
                <button
                  onClick={() => {
                    const iframe = `<iframe src="${currentComputedUrl}" width="100%" height="700" frameborder="0" style="border-radius: 20px; box-shadow: 0 4px 20px rgba(0,0,0,0.08);"></iframe>`;
                    copyText(iframe, 'iframe_code');
                  }}
                  className="p-2.5 bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-2xl text-xs font-extrabold text-slate-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer text-center"
                >
                  {copiedKey === 'iframe_code' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Code className="w-3.5 h-3.5 text-[#E11D48]" />}
                  <span>{copiedKey === 'iframe_code' ? 'Code Copié !' : 'Code Iframe'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: QR CODE GENERATOR & PRINT EXPORT (5 COLS) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl p-6 shadow-2xs border border-[#FFE3E8] text-center space-y-5">
              <div className="flex items-center justify-between border-b border-[#FFE3E8]/80 pb-3">
                <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-[#E11D48]" />
                  <span>QR Code Haute Définition</span>
                </span>
                <span className="text-[10px] font-extrabold text-slate-500 bg-stone-100 px-2 py-0.5 rounded-full">
                  Prêt à imprimer
                </span>
              </div>

              {/* QR Code Canvas Box */}
              <div className="flex justify-center p-4 bg-[#FFFBFB] border border-[#FECDD3] rounded-3xl shadow-inner relative group">
                <canvas ref={canvasRef} className="rounded-xl shadow-2xs max-w-full" />
              </div>

              {/* QR Code Customization Options */}
              <div className="space-y-3 text-left pt-1">
                <div className="text-[11px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <Sliders className="w-3.5 h-3.5 text-slate-500" />
                  <span>Personnaliser l'apparence :</span>
                </div>

                {/* Color presets */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-bold">Couleur :</span>
                  {[
                    { color: '#E11D48', label: 'Rose Gazette' },
                    { color: '#7C3AED', label: 'Violet' },
                    { color: '#1E293B', label: 'Noir Ardoise' },
                    { color: '#059669', label: 'Émeraude' },
                    { color: '#D97706', label: 'Ambre' }
                  ].map(c => (
                    <button
                      key={c.color}
                      onClick={() => setQrColor(c.color)}
                      style={{ backgroundColor: c.color }}
                      className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                        qrColor === c.color ? 'scale-125 ring-2 ring-offset-2 ring-slate-400' : 'hover:scale-110'
                      }`}
                      title={c.label}
                    />
                  ))}
                </div>

                {/* Logo toggle & Resolution selector */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="flex items-center gap-2 p-2 bg-stone-50 rounded-xl border border-stone-200 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeLogo}
                      onChange={e => setIncludeLogo(e.target.checked)}
                      className="accent-[#FF758F] rounded"
                    />
                    <span>Badge 🐌 au centre</span>
                  </label>

                  <select
                    value={qrSize}
                    onChange={e => setQrSize(Number(e.target.value))}
                    className="p-2 bg-stone-50 rounded-xl border border-stone-200 text-xs font-bold text-slate-700 cursor-pointer focus:outline-none"
                  >
                    <option value={256}>Standard (256px)</option>
                    <option value={512}>HD (512px)</option>
                    <option value={1024}>Impression Print (1024px)</option>
                  </select>
                </div>
              </div>

              {/* Download Buttons */}
              <div className="space-y-2 pt-2 border-t border-stone-100">
                <button
                  onClick={downloadQrCodePng}
                  className="w-full py-3 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-sm transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Télécharger QR Code (PNG HD)</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={downloadQrCodeSvg}
                    className="py-2 px-3 bg-stone-100 hover:bg-stone-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                    <span>Format SVG</span>
                  </button>

                  <button
                    onClick={() => copyText(currentComputedUrl, 'qr_url_copy')}
                    className="py-2 px-3 bg-stone-100 hover:bg-stone-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {copiedKey === 'qr_url_copy' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                    <span>{copiedKey === 'qr_url_copy' ? 'URL Copiée' : 'Copier URL'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: BATCH / ALL LINKS TABLE */}
      {activeSubTab === 'batch' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xs border border-[#FFE3E8] space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h3 className="text-xl font-black text-slate-800">
                Répertoire de Tous vos Liens de Jeux
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Copiez les liens en un clic ou exportez-les pour vos gazettes papier.
              </p>
            </div>

            {/* Filter by category and search */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un jeu..."
                  className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#FF758F]"
                />
              </div>

              <select
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value)}
                className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="all">Toutes Catégories</option>
                <option value="Mots">Mots</option>
                <option value="Mémoire">Mémoire</option>
                <option value="Logique">Logique</option>
                <option value="Quiz">Quiz</option>
              </select>
            </div>
          </div>

          {/* TABLE OF ALL GAMES */}
          <div className="overflow-x-auto border border-stone-200 rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF0F3] text-slate-700 font-black border-b border-[#FECDD3] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5">Jeu</th>
                  <th className="p-3.5">Type & Catégorie</th>
                  <th className="p-3.5">Code Court</th>
                  <th className="p-3.5">Lien Direct Partage</th>
                  <th className="p-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredGames.map((game) => {
                  const shortCode = getGameShortCode(game);
                  const directUrl = `${getPublicBaseUrl()}#g=${shortCode}`;
                  return (
                    <tr key={game.id} className="hover:bg-stone-50/80 transition-colors">
                      <td className="p-3.5 font-bold text-slate-800">
                        <div className="font-extrabold text-slate-900">{game.title}</div>
                        <div className="text-[10px] text-slate-400 font-medium truncate max-w-xs">{game.description}</div>
                      </td>
                      <td className="p-3.5">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-[#FFE4E6] text-[#E11D48] text-[10px] font-black mr-1">
                          {getGameCategory(game)}
                        </span>
                        <span className="text-slate-500 font-medium uppercase text-[10px]">{game.gameType}</span>
                      </td>
                      <td className="p-3.5 font-mono font-bold text-slate-700">
                        <span className="bg-stone-100 px-2 py-1 rounded-md border border-stone-200">
                          {shortCode}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-slate-600 max-w-xs truncate">
                        {directUrl}
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => copyText(directUrl, `table_${game.id}`)}
                            className="p-1.5 bg-[#FFF0F3] hover:bg-[#FFE4E6] text-[#E11D48] rounded-lg transition-colors cursor-pointer"
                            title="Copier le lien"
                          >
                            {copiedKey === `table_${game.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={() => {
                              setSelectedGameId(game.id);
                              setActiveSubTab('single');
                            }}
                            className="p-1.5 bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-lg transition-colors cursor-pointer"
                            title="Générer QR Code et Slug"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* CUSTOM SLUGS SAVED SECTION */}
          {Object.keys(customSlugsList).length > 0 && (
            <div className="pt-4 border-t border-stone-200 space-y-3">
              <h4 className="font-black text-slate-800 text-sm flex items-center gap-2">
                <span>🏷️ Alias & Slugs Personnalisés Enregistrés</span>
                <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold">
                  {Object.keys(customSlugsList).length}
                </span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {Object.entries(customSlugsList).map(([slug, target]) => (
                  <div key={slug} className="p-3 bg-stone-50 border border-stone-200 rounded-2xl flex items-center justify-between gap-2">
                    <div className="truncate">
                      <div className="font-mono font-black text-xs text-[#E11D48]">#g={slug}</div>
                      <div className="text-[10px] text-slate-500 font-bold truncate">Cible: {target}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => copyText(`${getPublicBaseUrl()}#g=${slug}`, `slug_${slug}`)}
                        className="p-1 hover:bg-stone-200 rounded-lg text-slate-600 cursor-pointer"
                        title="Copier l'URL de ce slug"
                      >
                        {copiedKey === `slug_${slug}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() => handleDeleteSlug(slug)}
                        className="p-1 hover:bg-red-100 rounded-lg text-red-500 cursor-pointer"
                        title="Supprimer ce slug"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: EXTERNAL URL SHORTENER */}
      {activeSubTab === 'external' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xs border border-[#FFE3E8] max-w-2xl mx-auto space-y-5">
          <div>
            <h3 className="text-xl font-black text-slate-800">
              Raccourcir un Lien Externe ou Spécial
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-1">
              Associez n'importe quelle adresse web à un code court ou un slug facile à taper pour vos lecteurs.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-black text-slate-700 uppercase tracking-wider block mb-1">
                URL de Destination (ex: lien Dropbox, boutique, blog) :
              </label>
              <input
                type="url"
                value={externalUrlInput}
                onChange={e => setExternalUrlInput(e.target.value)}
                placeholder="https://mon-site.com/mon-fichier.pdf"
                className="w-full bg-stone-50 border border-stone-200 rounded-2xl px-4 py-2.5 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#FF758F]"
              />
            </div>

            <div>
              <label className="text-xs font-black text-slate-700 uppercase tracking-wider block mb-1">
                Alias Court Souhaité (Slug) :
              </label>
              <div className="flex items-center bg-stone-50 border border-stone-200 rounded-2xl px-4 py-2.5 text-xs font-mono text-slate-800">
                <span className="text-slate-400 select-none mr-1">{getPublicBaseUrl()}#g=</span>
                <input
                  type="text"
                  value={externalSlugInput}
                  onChange={e => setExternalSlugInput(e.target.value)}
                  placeholder="bonus-gazette-printemps"
                  className="flex-1 bg-transparent focus:outline-none font-bold text-slate-800"
                />
              </div>
            </div>

            <button
              onClick={handleSaveExternalSlug}
              disabled={!externalUrlInput.trim() || !externalSlugInput.trim()}
              className="w-full py-3 bg-[#FF758F] hover:bg-[#FF5277] text-white font-black rounded-2xl text-xs sm:text-sm shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Créer le Lien Raccourci & QR Code</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
