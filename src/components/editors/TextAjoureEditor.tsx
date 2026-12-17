import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Scissors, Sparkles, Download, Printer, RefreshCw, KeyRound, Grid, Eye, Compass } from 'lucide-react';
import { toPng } from 'html-to-image';
import { WordSearchShape, WordSearchDirection, isCellInShape } from '../../utils/wordSearchGenerator';

interface TextAjoureEditorProps {
  data: any;
  setData: (data: any) => void;
}

const shapesList: { id: WordSearchShape; label: string }[] = [
  { id: 'square', label: 'Carré' },
  { id: 'circle', label: 'Cercle' },
  { id: 'diamond', label: 'Losange' },
  { id: 'star', label: 'Étoile' },
  { id: 'cross', label: 'Croix' },
  { id: 'x', label: 'Forme X' },
  { id: 'pyramid', label: 'Pyramide' },
  { id: 'smiley', label: 'Sourire' },
];

const ShapePreview: React.FC<{ shape: WordSearchShape; isSelected: boolean }> = ({ shape, isSelected }) => {
  const dotColor = isSelected ? 'bg-sky-600' : 'bg-slate-400';
  const emptyColor = 'bg-transparent';

  const matrix = useMemo(() => {
    const m: boolean[][] = Array(7).fill(false).map(() => Array(7).fill(false));
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        m[r][c] = isCellInShape(r, c, 7, shape);
      }
    }
    return m;
  }, [shape]);

  return (
    <div className="grid grid-cols-7 gap-0.5 w-8 h-8 mx-auto p-0.5 items-center justify-center">
      {matrix.map((row, r) =>
        row.map((active, c) => (
          <div
            key={`${r}-${c}`}
            className={`w-0.5 h-0.5 rounded-2xs transition-colors ${active ? dotColor : emptyColor}`}
          />
        ))
      )}
    </div>
  );
};

export const TextAjoureEditor: React.FC<TextAjoureEditorProps> = ({ data, setData }) => {
  const [secretText, setSecretText] = useState<string>(() => {
    return data?.secretText || "VALBRUME LE VILLAGE CACHE";
  });
  const [author, setAuthor] = useState<string>(() => {
    const raw = data?.author;
    if (!raw) return "Club Sticky";
    const normalized = raw.trim().toLowerCase().replace(/[\u2019\u2018]/g, "'");
    if (
      normalized === "the snail's gazette" ||
      normalized === "snail's gazette" ||
      normalized.includes("snail's gazette")
    )
      return "Club Sticky";
    return raw;
  });
  const [gridWidth, setGridWidth] = useState<number>(() => {
    return data?.gridWidth || 10;
  });
  const [gridHeight, setGridHeight] = useState<number>(() => {
    return data?.gridHeight || 6;
  });
  const [shape, setShape] = useState<WordSearchShape>(() => data?.shape || 'square');
  const [letterShape, setLetterShape] = useState<'square' | 'rounded' | 'circle' | 'hexagon' | 'bubble'>(() => data?.letterShape || 'rounded');
  const [letterSize, setLetterSize] = useState<'sm' | 'md' | 'lg' | 'xl'>(() => data?.letterSize || 'md');
  const [allowedDirections, setAllowedDirections] = useState<WordSearchDirection[]>(() => data?.allowedDirections || ['E', 'S', 'SE', 'SW']);
  const [scatterSeed, setScatterSeed] = useState<number>(() => data?.scatterSeed || 1);
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>('a4');
  const [isExporting, setIsExporting] = useState(false);
  const [activeTab, setActiveTab] = useState<'letters' | 'stencil' | 'overlay'>('letters');

  const exportGridRef = useRef<HTMLDivElement>(null);
  const exportStencilRef = useRef<HTMLDivElement>(null);

  // Clean secret text uppercase letters only
  const cleanSecret = useMemo(() => {
    return secretText.toUpperCase().replace(/[^A-Z]/g, '');
  }, [secretText]);

  // Generate grid layout with distributed word placement across directions and shape cells
  const layout = useMemo(() => {
    const maxDim = Math.max(gridWidth, gridHeight);
    const cells: { r: number; c: number; char: string; isSecret: boolean; isActive: boolean; secretIndex: number; index: number }[] = [];
    const activeMap = new Map<string, { r: number; c: number }>();
    let cellIdx = 0;

    for (let r = 0; r < gridHeight; r++) {
      for (let c = 0; c < gridWidth; c++) {
        const isActive = isCellInShape(r, c, maxDim, shape);
        cells.push({
          r,
          c,
          char: '',
          isSecret: false,
          isActive,
          secretIndex: -1,
          index: cellIdx++
        });
        if (isActive) {
          activeMap.set(`${r},${c}`, { r, c });
        }
      }
    }

    const words = secretText.toUpperCase().replace(/[^A-Z ]/g, '').split(/\s+/).filter(Boolean);
    const secretChars = cleanSecret.split('');
    const secretMap = new Map<string, number>();

    let seed = 12345 + scatterSeed * 997 + cleanSecret.length * 31;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };

    const dirVectors: Record<string, { dr: number; dc: number }> = {
      'E': { dr: 0, dc: 1 },
      'W': { dr: 0, dc: -1 },
      'S': { dr: 1, dc: 0 },
      'N': { dr: -1, dc: 0 },
      'SE': { dr: 1, dc: 1 },
      'SW': { dr: 1, dc: -1 },
      'NE': { dr: -1, dc: 1 },
      'NW': { dr: -1, dc: -1 }
    };

    const activeCoords = Array.from(activeMap.values());
    let currentSecretGlobalIdx = 0;

    for (const word of words) {
      if (currentSecretGlobalIdx >= secretChars.length) break;
      const wordChars = word.split('');
      let placed = false;

      for (let attempt = 0; attempt < 40 && !placed; attempt++) {
        const startCoord = activeCoords[Math.floor(random() * activeCoords.length)];
        const dirs = allowedDirections.length > 0 ? allowedDirections : ['E', 'S'];
        const dirKey = dirs[Math.floor(random() * dirs.length)];
        const vec = dirVectors[dirKey] || { dr: 0, dc: 1 };

        const candidateCoords: { r: number; c: number; char: string; globalIdx: number }[] = [];
        let canFit = true;

        for (let i = 0; i < wordChars.length; i++) {
          const r = startCoord.r + vec.dr * i;
          const c = startCoord.c + vec.dc * i;
          const key = `${r},${c}`;
          if (!activeMap.has(key)) {
            canFit = false;
            break;
          }
          if (secretMap.has(key)) {
            const existingIdx = secretMap.get(key)!;
            if (secretChars[existingIdx] !== wordChars[i]) {
              canFit = false;
              break;
            }
          }
          candidateCoords.push({ r, c, char: wordChars[i], globalIdx: currentSecretGlobalIdx + i });
        }

        if (canFit) {
          for (const cand of candidateCoords) {
            const key = `${cand.r},${cand.c}`;
            if (!secretMap.has(key)) {
              secretMap.set(key, cand.globalIdx);
            }
          }
          currentSecretGlobalIdx += wordChars.length;
          placed = true;
        }
      }

      if (!placed) {
        for (const char of wordChars) {
          if (currentSecretGlobalIdx >= secretChars.length) break;
          const unassigned = activeCoords.filter(coord => !secretMap.has(`${coord.r},${coord.c}`));
          if (unassigned.length > 0) {
            const coord = unassigned[Math.floor(random() * unassigned.length)];
            secretMap.set(`${coord.r},${coord.c}`, currentSecretGlobalIdx);
          }
          currentSecretGlobalIdx++;
        }
      }
    }

    while (currentSecretGlobalIdx < secretChars.length) {
      const unassigned = activeCoords.filter(coord => !secretMap.has(`${coord.r},${coord.c}`));
      if (unassigned.length > 0) {
        const coord = unassigned[Math.floor(random() * unassigned.length)];
        secretMap.set(`${coord.r},${coord.c}`, currentSecretGlobalIdx);
      }
      currentSecretGlobalIdx++;
    }

    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    for (let cell of cells) {
      if (!cell.isActive) {
        cell.char = '';
        cell.isSecret = false;
        cell.secretIndex = -1;
        continue;
      }
      const key = `${cell.r},${cell.c}`;
      if (secretMap.has(key)) {
        const sIdx = secretMap.get(key)!;
        cell.char = secretChars[sIdx] || 'A';
        cell.isSecret = true;
        cell.secretIndex = sIdx;
      } else {
        const randChar = alphabet[Math.floor(random() * alphabet.length)];
        cell.char = randChar;
        cell.isSecret = false;
        cell.secretIndex = -1;
      }
    }

    return cells;
  }, [gridWidth, gridHeight, shape, scatterSeed, cleanSecret, secretText, allowedDirections]);

  useEffect(() => {
    setData({
      secretText: secretText.trim(),
      author: author.trim(),
      gridWidth,
      gridHeight,
      shape,
      letterShape,
      letterSize,
      allowedDirections,
      scatterSeed,
      layout
    });
  }, [secretText, author, gridWidth, gridHeight, shape, letterShape, letterSize, allowedDirections, scatterSeed, layout, setData]);

  const getShapeClass = (s: string) => {
    switch (s) {
      case 'circle': return 'rounded-full';
      case 'rounded': return 'rounded-xl';
      case 'hexagon': return 'rotate-45 rounded-md';
      case 'bubble': return 'rounded-3xl shadow-sm border-2';
      case 'square': default: return 'rounded-md';
    }
  };

  const getSizeClass = (sz: string) => {
    switch (sz) {
      case 'sm': return 'w-7 h-7 text-xs';
      case 'lg': return 'w-11 h-11 text-base';
      case 'xl': return 'w-14 h-14 text-lg';
      case 'md': default: return 'w-9 h-9 text-sm';
    }
  };

  // Handle export PNG for Grid (Fiche 1)
  const handleExportGrid = async () => {
    if (!exportGridRef.current) return;
    setIsExporting(true);
    try {
      await new Promise(r => setTimeout(r, 200));
      const dataUrl = await toPng(exportGridRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: exportFormat === 'a5' ? 3 : 2.5
      });
      const link = document.createElement('a');
      const safeTitle = (secretText.slice(0, 15).toLowerCase().replace(/[^a-z0-9]/g, '_') || 'texte_ajoure');
      link.download = `texte_ajoure_grille_${safeTitle}_${exportFormat.toUpperCase()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Erreur export Grille PNG:', err);
    } finally {
      setIsExporting(false);
    }
  };

  // Handle export PNG for Stencil (Fiche 2)
  const handleExportStencil = async () => {
    if (!exportStencilRef.current) return;
    setIsExporting(true);
    try {
      await new Promise(r => setTimeout(r, 200));
      const dataUrl = await toPng(exportStencilRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: exportFormat === 'a5' ? 3 : 2.5
      });
      const link = document.createElement('a');
      const safeTitle = (secretText.slice(0, 15).toLowerCase().replace(/[^a-z0-9]/g, '_') || 'texte_ajoure');
      link.download = `texte_ajoure_pochoir_${safeTitle}_${exportFormat.toUpperCase()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Erreur export Pochoir PNG:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* HEADER CARD */}
      <div className="p-5 sm:p-6 bg-gradient-to-r from-sky-50 via-indigo-50 to-purple-50 border-2 border-sky-200/85 rounded-3xl shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-500 text-white flex items-center justify-center text-2xl shadow-xs font-bold shrink-0">
              ✂️
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-800 flex items-center gap-2">
                <span>Éditeur de Texte Ajouré & Pochoir</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-sky-200 text-sky-900 font-extrabold">2 Pages A4/A5</span>
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                Page 1 : Grille de lettres mélangées • Page 2 : Pochoir ajouré numéroté à découper.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-white p-1 rounded-2xl border border-sky-300 shadow-2xs text-xs font-bold">
              <span className="text-[10px] text-sky-800 px-1.5 uppercase font-black">Format :</span>
              <button
                type="button"
                onClick={() => setExportFormat('a4')}
                className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                  exportFormat === 'a4' ? 'bg-sky-500 text-white shadow-2xs font-black' : 'text-slate-600'
                }`}
              >
                A4
              </button>
              <button
                type="button"
                onClick={() => setExportFormat('a5')}
                className={`px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                  exportFormat === 'a5' ? 'bg-purple-600 text-white shadow-2xs font-black' : 'text-slate-600'
                }`}
              >
                A5
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportGrid}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black shadow-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="Télécharger la Fiche 1 (Grille de lettres)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? '...' : 'Fiche 1 (Grille)'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportStencil}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="Télécharger la Fiche 2 (Pochoir numéroté)"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{isExporting ? '...' : 'Fiche 2 (Pochoir)'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-2.5 rounded-2xl bg-white hover:bg-sky-50 text-sky-700 border border-sky-300 shadow-2xs cursor-pointer"
              title="Imprimer les 2 pages"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* CONFIGURATION PANEL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-5 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase text-slate-800 tracking-wider">
              Paramètres du Jeu
            </h4>
            <button
              type="button"
              onClick={() => setScatterSeed(prev => prev + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-extrabold transition-all cursor-pointer"
              title="Mélanger la position des lettres secrètes"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Mélanger positions</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Message Secret (Phrase cachée)
            </label>
            <textarea
              rows={3}
              value={secretText}
              onChange={(e) => setSecretText(e.target.value)}
              placeholder="Ex: VALBRUME LE VILLAGE CACHE"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-black uppercase tracking-wider focus:ring-2 focus:ring-sky-400"
            />
            <p className="text-[10px] text-slate-500 mt-1">
              {cleanSecret.length} lettres secrètes dispersées dans la grille ({shape}).
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Auteur / Signature
            </label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Ex: Club Sticky"
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-sky-400"
            />
          </div>

          {/* GRID DIMENSIONS */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Largeur grille (Colonnes)
              </label>
              <input
                type="number"
                min="6"
                max="20"
                value={gridWidth}
                onChange={(e) => setGridWidth(Math.max(6, parseInt(e.target.value) || 10))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Hauteur grille (Lignes)
              </label>
              <input
                type="number"
                min="4"
                max="15"
                value={gridHeight}
                onChange={(e) => setGridHeight(Math.max(4, parseInt(e.target.value) || 6))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
              />
            </div>
          </div>

          {/* FORME DE LA GRILLE */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Forme de la grille / masque
            </label>
            <div className="grid grid-cols-4 gap-2 pt-1">
              {shapesList.map((s) => {
                const isSelected = shape === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setShape(s.id)}
                    className={`p-2 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50 border-sky-500 text-sky-900 shadow-2xs ring-1 ring-sky-400'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-600'
                    }`}
                  >
                    <ShapePreview shape={s.id} isSelected={isSelected} />
                    <span className="text-[10px] font-bold mt-1">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* FORME DES LETTRES / CASES */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Forme des lettres (Cases)
            </label>
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {[
                { id: 'square', label: 'Carré' },
                { id: 'rounded', label: 'Arrondi' },
                { id: 'circle', label: 'Cercle' },
                { id: 'hexagon', label: 'Hex' },
                { id: 'bubble', label: 'Bulle' },
              ].map(ls => (
                <button
                  key={ls.id}
                  type="button"
                  onClick={() => setLetterShape(ls.id as any)}
                  className={`py-1.5 px-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                    letterShape === ls.id
                      ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {ls.label}
                </button>
              ))}
            </div>
          </div>

          {/* TAILLE DES LETTRES */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Taille des lettres
            </label>
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {[
                { id: 'sm', label: 'Compact' },
                { id: 'md', label: 'Normal' },
                { id: 'lg', label: 'Grand' },
                { id: 'xl', label: 'Très Grand' },
              ].map(sz => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => setLetterSize(sz.id as any)}
                  className={`py-1.5 px-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                    letterSize === sz.id
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>

          {/* SENS DES MOTS (COMME MOTS MÊLÉS) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Sens des mots cachés (Mots Mêlés)
            </label>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {[
                { id: 'E', label: '➡️ Horizontal (Droite)' },
                { id: 'W', label: '⬅️ Horizontal (Gauche)' },
                { id: 'S', label: '⬇️ Vertical (Bas)' },
                { id: 'N', label: '⬆️ Vertical (Haut)' },
                { id: 'SE', label: '↘️ Diagonal (Bas-Droite)' },
                { id: 'SW', label: '↙️ Diagonal (Bas-Gauche)' },
              ].map(dir => {
                const isSelected = allowedDirections.includes(dir.id as any);
                return (
                  <button
                    key={dir.id}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        if (allowedDirections.length > 1) {
                          setAllowedDirections(allowedDirections.filter(d => d !== dir.id));
                        }
                      } else {
                        setAllowedDirections([...allowedDirections, dir.id as any]);
                      }
                    }}
                    className={`p-2 rounded-xl border text-[11px] font-bold flex items-center justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-purple-50 border-purple-500 text-purple-900 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span>{dir.label}</span>
                    <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] ${isSelected ? 'bg-purple-600 text-white' : 'border border-slate-300'}`}>
                      {isSelected ? '✓' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* LIVE PREVIEW TABS */}
        <div className="lg:col-span-7 p-5 bg-stone-50 border border-slate-200 rounded-3xl shadow-inner space-y-4 flex flex-col items-center">
          <div className="flex items-center justify-between w-full border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse"></span>
              <span className="text-xs font-black uppercase tracking-wider text-slate-700">Aperçu Interactif</span>
            </div>
            <div className="flex bg-white p-1 rounded-xl border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab('letters')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${activeTab === 'letters' ? 'bg-sky-500 text-white font-black' : 'text-slate-600'}`}
              >
                Fiche 1 (Grille)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stencil')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${activeTab === 'stencil' ? 'bg-indigo-600 text-white font-black' : 'text-slate-600'}`}
              >
                Fiche 2 (Pochoir)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('overlay')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${activeTab === 'overlay' ? 'bg-emerald-600 text-white font-black' : 'text-slate-600'}`}
              >
                Solution (Superposé)
              </button>
            </div>
          </div>

          {/* PREVIEW CONTAINER */}
          <div className="w-full bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center min-h-[300px] overflow-x-auto">
            {activeTab === 'letters' && (
              <div className="space-y-3 text-center">
                <span className="text-xs font-bold text-sky-700">Fiche 1 : Grille de lettres mélangées ({shape})</span>
                <div 
                  className="grid gap-1.5 mx-auto"
                  style={{ gridTemplateColumns: `repeat(${gridWidth}, minmax(0, 1fr))` }}
                >
                  {layout.map((cell) => (
                    cell.isActive ? (
                      <div
                        key={cell.index}
                        className={`${getSizeClass(letterSize)} ${getShapeClass(letterShape)} bg-slate-50 border border-slate-200 flex items-center justify-center font-black text-slate-800 shadow-2xs`}
                      >
                        {cell.char}
                      </div>
                    ) : (
                      <div key={cell.index} className={`${getSizeClass(letterSize)} bg-transparent border-transparent pointer-events-none`} />
                    )
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'stencil' && (
              <div className="space-y-3 text-center">
                <span className="text-xs font-bold text-indigo-700">Fiche 2 : Pochoir avec fenêtres numérotées (1, 2, 3...) ✂️</span>
                <div 
                  className="grid gap-1.5 mx-auto"
                  style={{ gridTemplateColumns: `repeat(${gridWidth}, minmax(0, 1fr))` }}
                >
                  {layout.map((cell) => (
                    cell.isActive ? (
                      <div
                        key={cell.index}
                        className={`${getSizeClass(letterSize)} ${getShapeClass(letterShape)} flex items-center justify-center font-bold text-[10px] ${
                          cell.isSecret
                            ? 'bg-white border-2 border-dashed border-indigo-600 text-indigo-700 shadow-inner'
                            : 'bg-slate-900 border border-slate-900 text-slate-900'
                        }`}
                      >
                        {cell.isSecret ? (cell.secretIndex + 1) : ''}
                      </div>
                    ) : (
                      <div key={cell.index} className={`${getSizeClass(letterSize)} bg-transparent border-transparent pointer-events-none`} />
                    )
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">Les cases numérotées (1, 2, 3...) sont les fenêtres à découper.</p>
              </div>
            )}

            {activeTab === 'overlay' && (
              <div className="space-y-3 text-center">
                <span className="text-xs font-bold text-emerald-700">Résultat superposé (Message révélé dans l'ordre 1, 2, 3...)</span>
                <div 
                  className="grid gap-1.5 mx-auto"
                  style={{ gridTemplateColumns: `repeat(${gridWidth}, minmax(0, 1fr))` }}
                >
                  {layout.map((cell) => (
                    cell.isActive ? (
                      <div
                        key={cell.index}
                        className={`${getSizeClass(letterSize)} ${getShapeClass(letterShape)} flex items-center justify-center font-black relative ${
                          cell.isSecret
                            ? 'bg-emerald-100 border-2 border-emerald-500 text-emerald-900 shadow-xs'
                            : 'bg-slate-100 border border-slate-200 text-slate-300 opacity-40'
                        }`}
                      >
                        {cell.char}
                        {cell.isSecret && (
                          <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-indigo-600 text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-2xs">
                            {cell.secretIndex + 1}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div key={cell.index} className={`${getSizeClass(letterSize)} bg-transparent border-transparent pointer-events-none`} />
                    )
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* OFFSCREEN PRINTABLE / PNG EXPORT CONTAINERS (SEPARATE PAGE 1 & PAGE 2) */}
      <div className="overflow-hidden h-0 w-0 opacity-0 pointer-events-none space-y-12">
        {/* PAGE 1 : GRILLE DE LETTRES */}
        <div
          ref={exportGridRef}
          className={`${
            exportFormat === 'a5'
              ? 'w-[595px] p-5 space-y-5 bg-white text-slate-900 font-sans border border-stone-300'
              : 'w-[800px] p-8 space-y-6 bg-white text-slate-900 font-sans border border-stone-300'
          }`}
          style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b-2 border-sky-400 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center font-bold text-xl">
                  ✂️
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-sky-600 uppercase tracking-wider">Club Sticky</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
                      Fiche 1 : Grille de Lettres ({exportFormat.toUpperCase()})
                    </span>
                  </div>
                  <h1 className="text-xl font-black text-slate-900 leading-tight">Texte Ajouré : Le Message Secret</h1>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-500">Ton Nom / Prénom : ........................</span>
                {author && <p className="text-xs font-semibold text-sky-600 mt-0.5">{author}</p>}
              </div>
            </div>

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs text-slate-700">
              <strong>Consigne :</strong> Pose ton pochoir ajouré numéroté (Fiche 2) sur cette grille pour faire apparaître le message secret dans l'ordre des numéros !
            </div>

            <div className="flex justify-center p-6 bg-white rounded-2xl border-2 border-slate-300">
              <div 
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${gridWidth}, minmax(0, 1fr))` }}
              >
                {layout.map((cell) => (
                  cell.isActive ? (
                    <div
                      key={`p1-${cell.index}`}
                      className={`${getSizeClass(letterSize)} ${getShapeClass(letterShape)} bg-slate-50 border border-slate-300 flex items-center justify-center font-black text-slate-900 shadow-2xs`}
                    >
                      {cell.char}
                    </div>
                  ) : (
                    <div key={`p1-${cell.index}`} className={`${getSizeClass(letterSize)} bg-transparent border-transparent pointer-events-none`} />
                  )
                ))}
              </div>
            </div>
          </div>

          <div className="text-center pt-2 border-t border-stone-200 text-[10px] font-semibold text-slate-500">
            Club Sticky • Fiche 1 (Grille) • Format {exportFormat.toUpperCase()} • Tous droits réservés
          </div>
        </div>

        {/* PAGE 2 : POCHOIR AJOURÉ NUMÉROTÉ */}
        <div
          ref={exportStencilRef}
          className={`${
            exportFormat === 'a5'
              ? 'w-[595px] p-5 space-y-5 bg-white text-slate-900 font-sans border border-stone-300'
              : 'w-[800px] p-8 space-y-6 bg-white text-slate-900 font-sans border border-stone-300'
          }`}
          style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b-2 border-indigo-400 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold text-xl">
                  🪟
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-indigo-600 uppercase tracking-wider">Club Sticky</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                      Fiche 2 : Pochoir Numéroté à Découper ✂️ ({exportFormat.toUpperCase()})
                    </span>
                  </div>
                  <h1 className="text-xl font-black text-slate-900 leading-tight">Découpez les fenêtres et suivez l'ordre des chiffres</h1>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-500">Format {exportFormat.toUpperCase()}</span>
                {author && <p className="text-xs font-semibold text-indigo-600 mt-0.5">{author}</p>}
              </div>
            </div>

            <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-200 text-xs text-indigo-900">
              <strong>Instructions de découpe :</strong> Évidez soigneusement les cases numérotées (1, 2, 3...) puis lisez les lettres dans l'ordre croissant des chiffres.
            </div>

            <div className="flex justify-center p-6 bg-white rounded-2xl border-2 border-slate-300">
              <div 
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${gridWidth}, ${exportFormat === 'a5' ? '28px' : '36px'})` }}
              >
                {layout.map((cell) => (
                  cell.isActive ? (
                    <div
                      key={`p2-${cell.index}`}
                      className={`${exportFormat === 'a5' ? 'w-7 h-7 text-xs' : 'w-9 h-9 text-sm'} rounded-lg flex items-center justify-center font-extrabold ${
                        cell.isSecret
                          ? 'bg-white border-2 border-dashed border-indigo-600 text-indigo-700 shadow-inner'
                          : 'bg-slate-900 border border-slate-900 text-slate-900'
                      }`}
                    >
                      {cell.isSecret ? (cell.secretIndex + 1) : ''}
                    </div>
                  ) : (
                    <div key={`p2-${cell.index}`} className={`${exportFormat === 'a5' ? 'w-7 h-7' : 'w-9 h-9'} bg-transparent border-transparent pointer-events-none`} />
                  )
                ))}
              </div>
            </div>
          </div>

          <div className="text-center pt-2 border-t border-stone-200 text-[10px] font-semibold text-slate-500">
            Club Sticky • Fiche 2 (Pochoir) • Format {exportFormat.toUpperCase()} • Tous droits réservés
          </div>
        </div>
      </div>

      {/* PRINT STYLES */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print-page-1, .print-page-2 {
            visibility: visible;
          }
        }
      `}</style>
    </div>
  );
};
