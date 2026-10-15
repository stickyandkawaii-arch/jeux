import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Upload,
  Trash2,
  Palette,
  Settings,
  Image as ImageIcon,
  Sparkles,
  Check,
  RefreshCw,
  Download,
  Eye,
  Sliders,
  FlipHorizontal,
  FlipVertical,
  HelpCircle,
  Wand2
} from 'lucide-react';

interface NonogramGeneratorProps {
  initialGame?: any;
  nonogramData: any;
  setNonogramData: (data: any) => void;
  title?: string;
  setTitle?: (title: string) => void;
}

const PRESETS: Record<string, { width: number; height: number; unit: 'mm' | 'cm' | 'in' }> = {
  'a4': { width: 210, height: 297, unit: 'mm' },
  'a5': { width: 148, height: 210, unit: 'mm' },
  'letter': { width: 216, height: 279, unit: 'mm' },
  'square': { width: 200, height: 200, unit: 'mm' }
};

const PALETTE_COLORS = [
  { id: 'purple', hex: '#8B5CF6', label: 'Violet' },
  { id: 'blue', hex: '#0EA5E9', label: 'Bleu' },
  { id: 'green', hex: '#10B981', label: 'Vert' },
  { id: 'orange', hex: '#F97316', label: 'Orange' },
  { id: 'pink', hex: '#EC4899', label: 'Rose' },
  { id: 'black', hex: '#1E293B', label: 'Noir Ardoise' }
];

const REVEAL_EMOJIS = ['❤️', '⭐', '🐱', '🦆', '🌲', '🏠', '🐌', '🌸', '🦋', '🍄', '🍀', '🍎', '🚀', '☕'];

// Pre-designed templates scaled to different sizes
const TEMPLATES: { name: string; emoji: string; size: number; matrix: number[][] }[] = [
  {
    name: 'Cœur Romantique',
    emoji: '❤️',
    size: 9,
    matrix: [
      [0, 1, 1, 0, 0, 0, 1, 1, 0],
      [1, 1, 1, 1, 0, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1],
      [0, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0]
    ]
  },
  {
    name: 'Étoile Brillante',
    emoji: '⭐',
    size: 9,
    matrix: [
      [0, 0, 0, 0, 1, 0, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1, 1],
      [0, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 1, 1, 1, 0, 0],
      [0, 1, 1, 0, 1, 0, 1, 1, 0],
      [1, 1, 0, 0, 0, 0, 0, 1, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 1],
      [0, 0, 0, 0, 0, 0, 0, 0, 0]
    ]
  },
  {
    name: 'Petit Canard',
    emoji: '🦆',
    size: 10,
    matrix: [
      [0, 0, 0, 1, 1, 1, 0, 0, 0, 0],
      [0, 0, 1, 1, 0, 1, 1, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
      [0, 1, 1, 1, 1, 1, 0, 0, 0, 0],
      [0, 0, 0, 1, 1, 0, 0, 0, 0, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 1, 0, 0, 0]
    ]
  },
  {
    name: 'Chat Mignon',
    emoji: '🐱',
    size: 10,
    matrix: [
      [0, 1, 0, 0, 0, 0, 0, 1, 0, 0],
      [1, 1, 1, 0, 0, 0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [1, 0, 1, 1, 1, 1, 1, 0, 1, 0],
      [1, 1, 1, 0, 1, 0, 1, 1, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 1, 1, 0, 0, 1],
      [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 0, 0],
      [0, 1, 0, 1, 0, 0, 1, 0, 1, 0]
    ]
  },
  {
    name: 'Sapin de Noël',
    emoji: '🌲',
    size: 9,
    matrix: [
      [0, 0, 0, 0, 1, 0, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 0, 0, 0],
      [0, 0, 1, 1, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 1, 1, 0, 0, 0],
      [0, 0, 1, 1, 1, 1, 1, 0, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1, 1],
      [0, 0, 0, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 0, 0, 0]
    ]
  },
  {
    name: 'Petite Maison',
    emoji: '🏠',
    size: 10,
    matrix: [
      [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
      [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
      [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [0, 1, 1, 0, 1, 1, 0, 1, 1, 0],
      [0, 1, 1, 0, 1, 1, 0, 1, 1, 0],
      [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 1, 1, 0, 0, 0, 0, 1, 1, 0],
      [0, 1, 1, 0, 0, 0, 0, 1, 1, 0]
    ]
  },
  {
    name: 'Escargot Kawaii',
    emoji: '🐌',
    size: 5,
    matrix: [
      [0, 1, 1, 0, 0],
      [1, 1, 1, 1, 0],
      [1, 0, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 1]
    ]
  }
];

export function calculateClues(grid: number[][], size: number) {
  const rowClues: number[][] = [];
  const colClues: number[][] = [];

  for (let r = 0; r < size; r++) {
    const clues: number[] = [];
    let count = 0;
    for (let c = 0; c < size; c++) {
      if (grid[r]?.[c] === 1) {
        count++;
      } else if (count > 0) {
        clues.push(count);
        count = 0;
      }
    }
    if (count > 0) clues.push(count);
    rowClues.push(clues.length > 0 ? clues : [0]);
  }

  for (let c = 0; c < size; c++) {
    const clues: number[] = [];
    let count = 0;
    for (let r = 0; r < size; r++) {
      if (grid[r]?.[c] === 1) {
        count++;
      } else if (count > 0) {
        clues.push(count);
        count = 0;
      }
    }
    if (count > 0) clues.push(count);
    colClues.push(clues.length > 0 ? clues : [0]);
  }

  return { rowClues, colClues };
}

export const NonogramGenerator: React.FC<NonogramGeneratorProps> = ({
  initialGame,
  nonogramData,
  setNonogramData,
  title = '',
  setTitle
}) => {
  const [gridSize, setGridSize] = useState<number>(() => {
    return nonogramData?.gridSize || 10;
  });

  const [puzzleTitle, setPuzzleTitle] = useState<string>(() => {
    return nonogramData?.title || title || 'Mon Nonogramme Mystère';
  });

  const [revealTitle, setRevealTitle] = useState<string>(() => {
    return nonogramData?.revealTitle || 'Une Illustration Mystère !';
  });

  const [revealEmoji, setRevealEmoji] = useState<string>(() => {
    return nonogramData?.revealEmoji || '🎨';
  });

  const [unit, setUnit] = useState<'mm' | 'cm' | 'in'>('mm');
  const [preset, setPreset] = useState<string>('a4');
  const [width, setWidth] = useState<number>(210);
  const [height, setHeight] = useState<number>(297);

  const [activeColor, setActiveColor] = useState<string>(
    nonogramData?.appearance?.color || '#8B5CF6'
  );
  const [lineThickness, setLineThickness] = useState<'thin' | 'standard' | 'thick'>(
    nonogramData?.appearance?.lineThickness || 'standard'
  );
  const [footerNote, setFooterNote] = useState<string>(nonogramData?.footerNote || '');

  // Current drawing tool: 1 = draw/pencil, 0 = eraser
  const [currentTool, setCurrentTool] = useState<1 | 0>(1);

  // Image upload threshold slider (10 to 240)
  const [imageThreshold, setImageThreshold] = useState<number>(140);
  const [lastUploadedImage, setLastUploadedImage] = useState<HTMLImageElement | null>(null);

  // The 2D grid: 1 = filled, 0 = empty
  const [grid, setGrid] = useState<number[][]>(() => {
    if (nonogramData?.solution && Array.isArray(nonogramData.solution)) {
      return nonogramData.solution;
    }
    if (nonogramData?.grid && Array.isArray(nonogramData.grid)) {
      return nonogramData.grid;
    }
    // Default 10x10 empty or duck
    const defaultDuck = TEMPLATES[2];
    return defaultDuck.matrix;
  });

  const [isMouseDown, setIsMouseDown] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  // Sync with parent nonogramData
  const syncToParent = useCallback(
    (
      currentGrid: number[][],
      currentSize: number,
      color: string,
      thickness: string,
      footer: string,
      pTitle: string,
      rTitle: string,
      rEmoji: string
    ) => {
      const { rowClues, colClues } = calculateClues(currentGrid, currentSize);
      setNonogramData({
        gridSize: currentSize,
        grid: currentGrid,
        solution: currentGrid,
        rowClues,
        colClues,
        title: pTitle,
        revealTitle: rTitle,
        revealEmoji: rEmoji,
        dimensions: { unit, width, height },
        appearance: { color, lineThickness: thickness },
        footerNote: footer
      });
    },
    [unit, width, height, setNonogramData]
  );

  // Trigger sync on mount or basic state changes
  useEffect(() => {
    syncToParent(grid, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  }, []);

  // Resize grid preserving current contents
  const handleGridSizeChange = (newSize: number) => {
    setGridSize(newSize);
    const newGrid: number[][] = Array.from({ length: newSize }, (_, r) =>
      Array.from({ length: newSize }, (_, c) => (grid[r]?.[c] ? 1 : 0))
    );
    setGrid(newGrid);
    syncToParent(newGrid, newSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  };

  // Load a pre-made template
  const handleApplyTemplate = (tpl: typeof TEMPLATES[0]) => {
    setGridSize(tpl.size);
    setGrid(tpl.matrix);
    setRevealTitle(tpl.name);
    setRevealEmoji(tpl.emoji);
    syncToParent(tpl.matrix, tpl.size, activeColor, lineThickness, footerNote, puzzleTitle, tpl.name, tpl.emoji);
  };

  // Cell interactions
  const handleCellMouseDown = (r: number, c: number) => {
    setIsMouseDown(true);
    const target = currentTool;
    const newGrid = grid.map((row, ri) =>
      row.map((val, ci) => (ri === r && ci === c ? target : val))
    );
    setGrid(newGrid);
    syncToParent(newGrid, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  };

  const handleCellMouseEnter = (r: number, c: number) => {
    if (!isMouseDown) return;
    if (grid[r][c] === currentTool) return;
    const newGrid = grid.map((row, ri) =>
      row.map((val, ci) => (ri === r && ci === c ? currentTool : val))
    );
    setGrid(newGrid);
    syncToParent(newGrid, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  };

  const handleClearGrid = () => {
    const emptyGrid = Array.from({ length: gridSize }, () => Array(gridSize).fill(0));
    setGrid(emptyGrid);
    syncToParent(emptyGrid, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  };

  // Invert colors (negative)
  const handleInvertGrid = () => {
    const inverted = grid.map(row => row.map(cell => (cell === 1 ? 0 : 1)));
    setGrid(inverted);
    syncToParent(inverted, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  };

  // Horizontal flip
  const handleFlipHorizontal = () => {
    const flipped = grid.map(row => [...row].reverse());
    setGrid(flipped);
    syncToParent(flipped, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  };

  // Vertical flip
  const handleFlipVertical = () => {
    const flipped = [...grid].reverse();
    setGrid(flipped);
    syncToParent(flipped, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  };

  // Random fill
  const handleRandomize = () => {
    const randomGrid = Array.from({ length: gridSize }, () =>
      Array.from({ length: gridSize }, () => (Math.random() > 0.65 ? 1 : 0))
    );
    setGrid(randomGrid);
    syncToParent(randomGrid, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  };

  // Process image with threshold
  const processImageToGrid = (img: HTMLImageElement, thresh: number, size: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    const newGrid: number[][] = [];

    for (let r = 0; r < size; r++) {
      const row: number[] = [];
      for (let c = 0; c < size; c++) {
        const idx = (r * size + c) * 4;
        const red = data[idx];
        const green = data[idx + 1];
        const blue = data[idx + 2];
        const alpha = data[idx + 3];

        const luminosity = 0.299 * red + 0.587 * green + 0.114 * blue;
        const isDark = alpha > 50 && luminosity < thresh;
        row.push(isDark ? 1 : 0);
      }
      newGrid.push(row);
    }

    setGrid(newGrid);
    syncToParent(newGrid, size, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
  };

  // Convert uploaded image
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        setLastUploadedImage(img);
        processImageToGrid(img, imageThreshold, gridSize);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Re-run threshold on slider change
  const handleThresholdChange = (val: number) => {
    setImageThreshold(val);
    if (lastUploadedImage) {
      processImageToGrid(lastUploadedImage, val, gridSize);
    }
  };

  // Export Nonogram Grid as PNG Image (Download ready for print or sharing, supporte A4 et A5)
  const handleExportPNG = (isSolution: boolean, chosenFormat: 'a4' | 'a5' = (preset === 'a5' ? 'a5' : 'a4')) => {
    const isA5 = chosenFormat === 'a5';
    const canvas = document.createElement('canvas');
    const cellSize = isA5 ? 24 : 28;
    const maxCluesCol = Math.max(...colClues.map(c => c.length), 1);
    const maxCluesRow = Math.max(...rowClues.map(r => r.length), 1);
    const topCluesHeight = Math.max(maxCluesCol * (isA5 ? 16 : 18) + 15, isA5 ? 55 : 60);
    const leftCluesWidth = Math.max(maxCluesRow * (isA5 ? 16 : 18) + 15, isA5 ? 60 : 70);

    const canvasWidth = leftCluesWidth + gridSize * cellSize + (isA5 ? 30 : 40);
    const canvasHeight = topCluesHeight + gridSize * cellSize + (isA5 ? 85 : 100);

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Title & Badge
    ctx.fillStyle = '#0F172A';
    ctx.font = isA5 ? 'bold 16px sans-serif' : 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isSolution ? `${puzzleTitle} (Solution)` : puzzleTitle,
      canvasWidth / 2,
      28
    );

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(
      isA5 ? 'Format A5 (Carnet 148×210 mm) • The Snail\'s Gazette' : 'Format A4 (210×297 mm) • The Snail\'s Gazette',
      canvasWidth / 2,
      44
    );

    const startX = leftCluesWidth + (isA5 ? 15 : 20);
    const startY = topCluesHeight + (isA5 ? 40 : 50);

    // Draw Column Clues
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'center';
    for (let c = 0; c < gridSize; c++) {
      const clues = colClues[c] || [0];
      const cx = startX + c * cellSize + cellSize / 2;
      clues.forEach((num, nIdx) => {
        const clueY = startY - (clues.length - nIdx) * 16 - 4;
        ctx.fillText(num.toString(), cx, clueY);
      });
    }

    // Draw Row Clues
    ctx.textAlign = 'right';
    for (let r = 0; r < gridSize; r++) {
      const clues = rowClues[r] || [0];
      const cy = startY + r * cellSize + cellSize / 2 + 4;
      const clueStr = clues.join('   ');
      ctx.fillText(clueStr, startX - 8, cy);
    }

    // Draw Grid Cells
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const x = startX + c * cellSize;
        const y = startY + r * cellSize;
        const isFilled = isSolution && grid[r]?.[c] === 1;

        ctx.fillStyle = isFilled ? activeColor : '#FFFFFF';
        ctx.fillRect(x, y, cellSize, cellSize);

        // Thin borders
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, cellSize, cellSize);

        // Bold 5-line dividers
        if ((c + 1) % 5 === 0 && c + 1 < gridSize) {
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x + cellSize, y);
          ctx.lineTo(x + cellSize, y + cellSize);
          ctx.stroke();
        }
        if ((r + 1) % 5 === 0 && r + 1 < gridSize) {
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x, y + cellSize);
          ctx.lineTo(x + cellSize, y + cellSize);
          ctx.stroke();
        }
      }
    }

    // Outer grid border
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 3;
    ctx.strokeRect(startX, startY, gridSize * cellSize, gridSize * cellSize);

    // Footer note
    if (footerNote) {
      ctx.fillStyle = '#64748B';
      ctx.font = 'italic 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(footerNote, canvasWidth / 2, canvasHeight - 20);
    }

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `${puzzleTitle.replace(/\s+/g, '_')}_${isSolution ? 'solution' : 'grille'}_${chosenFormat.toUpperCase()}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handlePresetSelect = (p: string) => {
    setPreset(p);
    if (PRESETS[p]) {
      setWidth(PRESETS[p].width);
      setHeight(PRESETS[p].height);
      setUnit(PRESETS[p].unit);
    }
  };

  const { rowClues, colClues } = calculateClues(grid, gridSize);

  return (
    <div
      className="space-y-6 select-none"
      onMouseUp={() => setIsMouseDown(false)}
      onMouseLeave={() => setIsMouseDown(false)}
    >
      {/* 1. MODÈLES PRÊTS À L'EMPLOI (PRESETS) */}
      <div className="p-5 bg-gradient-to-r from-purple-50 via-pink-50 to-amber-50 border border-purple-200 rounded-3xl space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wand2 className="w-5 h-5 text-purple-600" />
            <h3 className="text-sm font-extrabold text-purple-950">
              Modèles Prêts à l'Emploi (Chargement Rapide)
            </h3>
          </div>
          <span className="text-[11px] font-bold text-purple-700 bg-white/80 px-2.5 py-1 rounded-full border border-purple-200">
            Cliquez pour charger un dessin
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {TEMPLATES.map((tpl, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleApplyTemplate(tpl)}
              className="p-2.5 bg-white/90 hover:bg-white hover:border-purple-400 border border-purple-100 rounded-2xl flex flex-col items-center gap-1 transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
            >
              <span className="text-2xl">{tpl.emoji}</span>
              <span className="text-[11px] font-extrabold text-slate-800 text-center truncate w-full">
                {tpl.name}
              </span>
              <span className="text-[9px] font-bold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded-md">
                {tpl.size}×{tpl.size}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. PARAMÈTRES DU PUZZLE & TAILLE */}
      <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-5">
        <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
          <Settings className="w-5 h-5 text-sky-600" />
          Paramètres du Puzzle & Grille
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Titre du Puzzle */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Titre du Puzzle
            </label>
            <input
              type="text"
              value={puzzleTitle}
              onChange={(e) => {
                setPuzzleTitle(e.target.value);
                if (setTitle) setTitle(e.target.value);
                syncToParent(grid, gridSize, activeColor, lineThickness, footerNote, e.target.value, revealTitle, revealEmoji);
              }}
              placeholder="Ex: Mon Nonogramme Mystère"
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-sky-400"
            />
          </div>

          {/* Révélation de Victoire (Titre & Emoji) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
              <span>Illustration Révélée (Victoire)</span>
              <span className="text-[10px] text-pink-600 font-bold">Visible après résolution</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={revealTitle}
                onChange={(e) => {
                  setRevealTitle(e.target.value);
                  syncToParent(grid, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, e.target.value, revealEmoji);
                }}
                placeholder="Ex: Un Adorable Petit Canard !"
                className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-sky-400"
              />
              <div className="relative flex items-center">
                <select
                  value={revealEmoji}
                  onChange={(e) => {
                    setRevealEmoji(e.target.value);
                    syncToParent(grid, gridSize, activeColor, lineThickness, footerNote, puzzleTitle, revealTitle, e.target.value);
                  }}
                  className="px-3 py-2.5 bg-pink-50 border border-pink-200 rounded-xl text-lg font-bold cursor-pointer"
                >
                  {REVEAL_EMOJIS.map(em => (
                    <option key={em} value={em}>{em}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Boutons Rapides de Taille de Grille */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex justify-between items-center">
            <label className="text-xs font-bold text-slate-700">
              Taille de la Grille :{' '}
              <span className="text-sky-600 font-black text-sm">{gridSize} × {gridSize}</span>
            </label>
            <div className="flex items-center gap-1">
              {[5, 8, 10, 15, 20, 25].map(sz => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleGridSizeChange(sz)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    gridSize === sz
                      ? 'bg-sky-500 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {sz}×{sz}
                </button>
              ))}
            </div>
          </div>

          <input
            type="range"
            min="5"
            max="25"
            step="1"
            value={gridSize}
            onChange={(e) => handleGridSizeChange(parseInt(e.target.value))}
            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-500"
          />
        </div>
      </div>

      {/* 3. CONVERTIR UNE IMAGE AVEC CURSEUR DE SENSIBILITÉ */}
      <div className="p-6 bg-gradient-to-br from-sky-50 to-indigo-50/50 border-2 border-sky-100 rounded-3xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-sky-900 flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-sky-600" />
            Convertir une Image en Grille Nonogramme
          </h3>
          <span className="text-xs text-sky-700 font-bold bg-white/70 px-3 py-1 rounded-full border border-sky-200">
            Conversion instantanée
          </span>
        </div>

        <p className="text-xs text-slate-600">
          Importez une image, un logo ou une icône. Le filtre pixelise et calcule automatiquement les indices de lignes et colonnes.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 items-center">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full sm:w-auto px-6 py-3 bg-white hover:bg-sky-100 text-sky-700 border-2 border-sky-300 font-extrabold text-xs rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
          >
            <Upload className="w-4 h-4 text-sky-600" />
            <span>Choisir une Image</span>
          </button>

          {lastUploadedImage && (
            <div className="flex-1 w-full bg-white/80 p-3 rounded-2xl border border-sky-200 flex items-center gap-3">
              <Sliders className="w-4 h-4 text-sky-600 shrink-0" />
              <div className="flex-1">
                <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                  <span>Sensibilité du contraste (Seuil Noir/Blanc)</span>
                  <span className="text-sky-600 font-black">{imageThreshold}</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="230"
                  value={imageThreshold}
                  onChange={(e) => handleThresholdChange(parseInt(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-500"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. BARRE D'OUTILS D'ÉDITION MANUELLE & GRILLE */}
      <div className="p-6 bg-white border border-slate-200 rounded-3xl shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h4 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
              <Palette className="w-5 h-5 text-sky-600" />
              Édition Manuelle de la Grille
            </h4>
            <p className="text-xs text-slate-500">
              Clique ou glisse pour dessiner. Les indices se mettent à jour en temps réel.
            </p>
          </div>

          {/* Palette de couleurs */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 mr-1">Couleur :</span>
            {PALETTE_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveColor(c.hex);
                  syncToParent(grid, gridSize, c.hex, lineThickness, footerNote, puzzleTitle, revealTitle, revealEmoji);
                }}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                  activeColor === c.hex ? 'ring-3 ring-offset-2 ring-sky-500 scale-110' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
              >
                {activeColor === c.hex && <Check className="w-3.5 h-3.5 text-white" />}
              </button>
            ))}
          </div>
        </div>

        {/* Action Tools Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-slate-50 rounded-2xl border border-slate-200">
          <div className="flex items-center gap-2">
            {/* Draw tool */}
            <button
              type="button"
              onClick={() => setCurrentTool(1)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                currentTool === 1
                  ? 'bg-sky-500 text-white shadow-2xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-current inline-block" />
              <span>Crayon (Noircir)</span>
            </button>

            {/* Eraser tool */}
            <button
              type="button"
              onClick={() => setCurrentTool(0)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                currentTool === 0
                  ? 'bg-rose-500 text-white shadow-2xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <span>Gomme (Effacer)</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Invert */}
            <button
              type="button"
              onClick={handleInvertGrid}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer"
              title="Inverser les cases noires et blanches"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              <span>Inverser</span>
            </button>

            {/* Flip H */}
            <button
              type="button"
              onClick={handleFlipHorizontal}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer"
              title="Miroir horizontal"
            >
              <FlipHorizontal className="w-3.5 h-3.5 text-sky-600" />
              <span>Miroir H</span>
            </button>

            {/* Flip V */}
            <button
              type="button"
              onClick={handleFlipVertical}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer"
              title="Miroir vertical"
            >
              <FlipVertical className="w-3.5 h-3.5 text-sky-600" />
              <span>Miroir V</span>
            </button>

            {/* Randomize */}
            <button
              type="button"
              onClick={handleRandomize}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer"
              title="Remplissage aléatoire"
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
              <span>Aléatoire</span>
            </button>

            {/* Clear */}
            <button
              type="button"
              onClick={handleClearGrid}
              className="px-2.5 py-1.5 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 font-bold text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer"
              title="Vider la grille"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vider</span>
            </button>
          </div>
        </div>

        {/* 5. GRILLE INTERACTIVE AVEC INDICES */}
        <div className="flex justify-center pt-3 select-none overflow-x-auto" ref={gridContainerRef}>
          <div className="inline-block border border-slate-300 rounded-2xl p-4 bg-slate-50 shadow-inner">
            {/* Top Column Clues */}
            <div className="flex">
              {/* Top-left blank corner */}
              <div className="w-20 sm:w-24 shrink-0 bg-transparent" />

              {/* Column clues above grid */}
              <div className="flex">
                {colClues.map((cClue, cIdx) => (
                  <div
                    key={cIdx}
                    className="w-6 sm:w-7 flex flex-col justify-end items-center pb-1 text-[10px] font-black text-slate-700"
                  >
                    {cClue.map((num, nIdx) => (
                      <span key={nIdx} className="leading-tight">{num}</span>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Rows with Row Clues on left */}
            {grid.map((row, rIdx) => (
              <div key={rIdx} className="flex items-center">
                {/* Row Clues */}
                <div className="w-20 sm:w-24 shrink-0 flex justify-end items-center gap-1 pr-2 text-[10px] font-black text-slate-700">
                  {rowClues[rIdx]?.map((num, nIdx) => (
                    <span key={nIdx}>{num}</span>
                  ))}
                </div>

                {/* Cells in row */}
                <div className="flex">
                  {row.map((cellVal, cIdx) => {
                    const isBorderRightMajor = (cIdx + 1) % 5 === 0 && cIdx + 1 < gridSize;
                    const isBorderBottomMajor = (rIdx + 1) % 5 === 0 && rIdx + 1 < gridSize;

                    return (
                      <div
                        key={cIdx}
                        onMouseDown={() => handleCellMouseDown(rIdx, cIdx)}
                        onMouseEnter={() => handleCellMouseEnter(rIdx, cIdx)}
                        style={{
                          backgroundColor: cellVal === 1 ? activeColor : '#FFFFFF'
                        }}
                        className={`w-6 sm:w-7 h-6 sm:h-7 border border-slate-300 cursor-pointer transition-colors ${
                          isBorderRightMajor ? 'border-r-2 border-r-slate-800' : ''
                        } ${
                          isBorderBottomMajor ? 'border-b-2 border-b-slate-800' : ''
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 6. BOUTONS D'EXPORTATION PNG (IMPRIMABLE & SOLUTION) */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 font-medium">
            💡 Vous pouvez aussi exporter des versions images haute résolution prêtes pour l'impression papier.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
              <span className="text-[10px] text-slate-500 px-1 uppercase font-black">Format :</span>
              <button
                type="button"
                onClick={() => setPreset('a4')}
                className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
                  preset !== 'a5' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-500'
                }`}
                title="Format A4 (Standard 210×297 mm)"
              >
                A4
              </button>
              <button
                type="button"
                onClick={() => setPreset('a5')}
                className={`px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
                  preset === 'a5' ? 'bg-purple-600 text-white shadow-2xs font-black' : 'text-slate-500'
                }`}
                title="Format A5 (Carnet 148×210 mm)"
              >
                A5
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleExportPNG(false, preset === 'a5' ? 'a5' : 'a4')}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5 text-sky-600" />
              <span>Grille Vierge ({preset === 'a5' ? 'A5' : 'A4'})</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportPNG(true, preset === 'a5' ? 'a5' : 'a4')}
              className="px-4 py-2 bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5 text-purple-600" />
              <span>Solution ({preset === 'a5' ? 'A5' : 'A4'})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
