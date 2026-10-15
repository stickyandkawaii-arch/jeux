import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Plus, Trash2, Sparkles, Sliders, Compass, Eye, EyeOff, Grid, 
  RefreshCw, Printer, Download, Share2, HelpCircle, Check, AlertCircle,
  FileText, Palette, Clock, Shuffle, ArrowRight, Settings2, ChevronDown,
  Image as ImageIcon, Volume2, Play, Pause, Lightbulb, Upload, Music, X
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { 
  WordSearchDirection, 
  WordSearchShape, 
  ALL_DIRECTIONS, 
  generateWordSearchGrid, 
  GeneratedGridResult,
  HIGHLIGHT_COLORS,
  DIRECTION_MAP,
  normalizeWord,
  EmptyCellsMode,
  EmptyCellColor,
  EMPTY_CELL_STYLES
} from '../utils/wordSearchGenerator';

export type WordMediaType = 'text' | 'image' | 'audio';

export interface WordMediaItem {
  type?: WordMediaType;
  text?: string;
  definition?: string;
  imageUrl?: string;
  audioUrl?: string;
  audioName?: string;
  hint?: string;
}

export interface WordSearchEditorProps {
  words: string[];
  onChangeWords: (words: string[]) => void;
  wordMedia?: Record<string, WordMediaItem>;
  onChangeWordMedia?: (media: Record<string, WordMediaItem>) => void;
  clueMode?: 'words' | 'definitions';
  onChangeClueMode?: (mode: 'words' | 'definitions') => void;
  hiddenWord: string;
  onChangeHiddenWord: (hiddenWord: string) => void;
  hiddenWordClue: string;
  onChangeHiddenWordClue: (clue: string) => void;
  minGridSize: number;
  onChangeMinGridSize: (size: number) => void;
  allowedDirections: WordSearchDirection[];
  onChangeAllowedDirections: (dirs: WordSearchDirection[]) => void;
  shape: WordSearchShape;
  onChangeShape: (shape: WordSearchShape) => void;
  definitionsPosition?: 'right' | 'bottom' | 'left' | 'hidden';
  onChangeDefinitionsPosition?: (pos: 'right' | 'bottom' | 'left' | 'hidden') => void;
  showFirstLetterClue?: boolean;
  onChangeShowFirstLetterClue?: (val: boolean) => void;
  letterCase?: 'upper' | 'lower';
  onChangeLetterCase?: (val: 'upper' | 'lower') => void;
  removeAccents?: boolean;
  onChangeRemoveAccents?: (val: boolean) => void;
  highlightTheme?: string;
  onChangeHighlightTheme?: (val: string) => void;
  regenerateOnEachVisit?: boolean;
  onChangeRegenerateOnEachVisit?: (val: boolean) => void;
  emptyCellsMode?: EmptyCellsMode;
  onChangeEmptyCellsMode?: (mode: EmptyCellsMode) => void;
  emptyCellColor?: EmptyCellColor;
  onChangeEmptyCellColor?: (color: EmptyCellColor) => void;
  onGridGenerated?: (result: GeneratedGridResult) => void;
  gameTitle?: string;
}

export interface ParsedWordItem {
  word: string;
  definition?: string;
}

export const parseImportedWordList = (rawText: string, splitBySpaces: boolean = true): ParsedWordItem[] => {
  if (!rawText || !rawText.trim()) return [];

  // Split by line breaks first
  const lines = rawText.split(/[\r\n]+/);
  const items: ParsedWordItem[] = [];
  const seenWords = new Set<string>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Check if line contains multiple comma, semicolon, tab or pipe separated segments
    const segments = line.split(/[;,\t|]+/).map(s => s.trim()).filter(Boolean);

    for (const segment of segments) {
      if (!segment) continue;

      let wordPart = segment;
      let defPart: string | undefined = undefined;

      // Check if definition is included via colon or hyphen
      const colonIdx = segment.indexOf(':');
      if (colonIdx > 0 && colonIdx < segment.length - 1) {
        wordPart = segment.substring(0, colonIdx).trim();
        defPart = segment.substring(colonIdx + 1).trim();
      } else {
        const hyphenMatch = segment.match(/^([A-Za-zÀ-ÖØ-öø-ÿ0-9\s]{2,})\s*[-–—]\s*(.+)$/);
        if (hyphenMatch && hyphenMatch[2] && hyphenMatch[2].length > 1) {
          wordPart = hyphenMatch[1].trim();
          defPart = hyphenMatch[2].trim();
        }
      }

      // Clean leading numbering / bullets like "1. ", "02) ", "3 - ", "• ", "- ", "* "
      wordPart = wordPart.replace(/^(\d+[\.\)\-:]\s*|[-*•#]\s*)+/, '').trim();
      // Remove enclosing quotes or brackets
      wordPart = wordPart.replace(/^["'«“\[\(]+|["'»”\]\)]+$/g, '').trim();

      if (!wordPart) continue;

      // If splitBySpaces is enabled and no definition was attached, check for space separated tokens
      if (splitBySpaces && !defPart && /\s+/.test(wordPart)) {
        const spaceTokens = wordPart
          .split(/\s+/)
          .map(t => t.replace(/^(\d+[\.\)\-:]\s*|[-*•#]\s*)+/, '').replace(/^["'«“\[\(]+|["'»”\]\)]+$/g, '').trim())
          .filter(t => t.length > 0);

        if (spaceTokens.length > 1) {
          for (const token of spaceTokens) {
            const clean = token.toUpperCase().trim();
            if (clean && !seenWords.has(clean)) {
              seenWords.add(clean);
              items.push({ word: clean });
            }
          }
          continue;
        }
      }

      const cleanWord = wordPart.toUpperCase().trim();
      if (cleanWord && !seenWords.has(cleanWord)) {
        seenWords.add(cleanWord);
        items.push({
          word: cleanWord,
          definition: defPart ? defPart.trim() : undefined
        });
      }
    }
  }

  return items;
};

// 7x7 miniature shape preview matrix
const ShapePreview: React.FC<{ shape: WordSearchShape; isSelected: boolean }> = ({ shape, isSelected }) => {
  const dotColor = isSelected ? 'bg-emerald-600' : 'bg-slate-400';
  const emptyColor = 'bg-transparent';

  const matrix = useMemo(() => {
    const m: boolean[][] = Array(7).fill(false).map(() => Array(7).fill(false));
    const cx = 3;
    const cy = 3;

    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const dx = (c - cx) / 3;
        const dy = (r - cy) / 3;
        if (shape === 'square') {
          m[r][c] = true;
        } else if (shape === 'circle') {
          m[r][c] = dx * dx + dy * dy <= 1.08;
        } else if (shape === 'diamond') {
          m[r][c] = Math.abs(dx) + Math.abs(dy) <= 1.08;
        } else if (shape === 'cross') {
          m[r][c] = Math.abs(dx) <= 0.35 || Math.abs(dy) <= 0.35;
        } else if (shape === 'x') {
          m[r][c] = Math.abs(Math.abs(dx) - Math.abs(dy)) <= 0.35;
        } else if (shape === 'pyramid') {
          const width = (dy + 1) * 0.55;
          m[r][c] = Math.abs(dx) <= width && dy >= -0.9;
        } else if (shape === 'smiley') {
          const inCircle = dx * dx + dy * dy <= 1.05;
          const eyeL = r === 2 && c === 2;
          const eyeR = r === 2 && c === 4;
          m[r][c] = inCircle && !eyeL && !eyeR;
        } else if (shape === 'star') {
          const dist = Math.hypot(dx, dy);
          const angle = Math.atan2(dy, dx);
          const rMax = 0.55 + 0.45 * Math.cos(5 * angle - Math.PI / 2);
          m[r][c] = dist <= rMax * 1.1;
        }
      }
    }
    return m;
  }, [shape]);

  return (
    <div className="grid grid-cols-7 gap-0.5 w-10 h-10 mx-auto p-1 items-center justify-center">
      {matrix.map((row, r) =>
        row.map((active, c) => (
          <div
            key={`${r}-${c}`}
            className={`w-1 h-1 rounded-2xs transition-colors ${active ? dotColor : emptyColor}`}
          />
        ))
      )}
    </div>
  );
};

export const WordSearchEditor: React.FC<WordSearchEditorProps> = ({
  words,
  onChangeWords,
  wordMedia = {},
  onChangeWordMedia,
  hiddenWord,
  onChangeHiddenWord,
  hiddenWordClue,
  onChangeHiddenWordClue,
  minGridSize,
  onChangeMinGridSize,
  allowedDirections,
  onChangeAllowedDirections,
  shape,
  onChangeShape,
  definitionsPosition = 'right',
  onChangeDefinitionsPosition,
  showFirstLetterClue = false,
  onChangeShowFirstLetterClue,
  letterCase = 'upper',
  onChangeLetterCase,
  removeAccents = true,
  onChangeRemoveAccents,
  highlightTheme = 'pastel',
  onChangeHighlightTheme,
  regenerateOnEachVisit = true,
  onChangeRegenerateOnEachVisit,
  emptyCellsMode = 'colored_empty',
  onChangeEmptyCellsMode,
  emptyCellColor = 'amber',
  onChangeEmptyCellColor,
  onGridGenerated,
  clueMode = 'words',
  onChangeClueMode,
  gameTitle = "Mots Mêlés"
}) => {
  // Navigation tabs (matching Image 2)
  const [activeTab, setActiveTab] = useState<'mots' | 'deroulement' | 'apparence' | 'export'>('mots');
  
  // Media toggle (Image 1 "Avec média PREMIUM")
  const [withMedia, setWithMedia] = useState<boolean>(() => {
    return Object.keys(wordMedia).length > 0 || clueMode === 'definitions';
  });

  // Audio player state for live editor preview
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);
  const editorAudioRef = useRef<HTMLAudioElement | null>(null);

  const togglePlayAudio = (key: string, audioUrl: string) => {
    if (playingAudioKey === key) {
      if (editorAudioRef.current) {
        editorAudioRef.current.pause();
        editorAudioRef.current = null;
      }
      setPlayingAudioKey(null);
    } else {
      if (editorAudioRef.current) {
        editorAudioRef.current.pause();
      }
      try {
        const audio = new Audio(audioUrl);
        editorAudioRef.current = audio;
        setPlayingAudioKey(key);
        audio.play().catch(e => console.error("Erreur lecture audio:", e));
        audio.onended = () => {
          setPlayingAudioKey(null);
          editorAudioRef.current = null;
        };
      } catch (err) {
        console.error("Audio error:", err);
      }
    }
  };

  // Bulk import state
  const [quickInput, setQuickInput] = useState('');
  const [splitBySpaces, setSplitBySpaces] = useState(true);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Live preview state
  const [showSolutions, setShowSolutions] = useState(true);
  const [showWordsListInPreview, setShowWordsListInPreview] = useState(true);
  const [regenSeed, setRegenSeed] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<'a4' | 'a5'>('a4');

  // Reference for PNG export
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const offscreenExportRef = useRef<HTMLDivElement>(null);

  // Direction toggle
  const toggleDirection = (dir: WordSearchDirection) => {
    if (allowedDirections.includes(dir)) {
      if (allowedDirections.length > 1) {
        onChangeAllowedDirections(allowedDirections.filter(d => d !== dir));
      }
    } else {
      onChangeAllowedDirections([...allowedDirections, dir]);
    }
  };

  // Add multiple words
  const addWordsCount = (count: number) => {
    const newItems = Array(count).fill('');
    onChangeWords([...words, ...newItems]);
    setShowAddMenu(false);
  };

  // Live parsed words for bulk import
  const parsedImportWords = useMemo(() => {
    return parseImportedWordList(quickInput, splitBySpaces);
  }, [quickInput, splitBySpaces]);

  // Bulk add with options to append or replace
  const handleBulkImport = (mode: 'append' | 'replace' = 'append') => {
    if (parsedImportWords.length === 0) return;

    const importedWords = parsedImportWords.map(item => item.word);
    let finalWords: string[] = [];

    if (mode === 'append') {
      const existingClean = words.filter(w => w.trim().length > 0);
      finalWords = Array.from(new Set([...existingClean, ...importedWords]));
    } else {
      finalWords = Array.from(new Set(importedWords));
    }

    if (finalWords.length === 0) {
      finalWords = [''];
    }

    // Attach any extracted definitions
    if (onChangeWordMedia) {
      const newMedia = mode === 'replace' ? {} : { ...wordMedia };
      parsedImportWords.forEach(item => {
        if (item.definition) {
          newMedia[item.word] = {
            ...(newMedia[item.word] || {}),
            type: 'text',
            text: item.definition,
            definition: item.definition
          };
        }
      });
      onChangeWordMedia(newMedia);
    }

    onChangeWords(finalWords);
    setQuickInput('');
    setShowQuickAdd(false);
  };

  // Handle file upload for bulk import (.txt, .csv)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setQuickInput(prev => prev ? `${prev}\n${content}` : content);
      }
    };
    reader.readAsText(file);
    // Reset file input
    if (e.target) e.target.value = '';
  };

  // Update media for a word
  const updateMedia = (wordIndex: number, field: string, val: any) => {
    if (!onChangeWordMedia) return;
    const wordKey = words[wordIndex] || `word_${wordIndex}`;
    const current = wordMedia[wordKey] || {};
    onChangeWordMedia({
      ...wordMedia,
      [wordKey]: {
        ...current,
        [field]: val,
        ...(field === 'text' ? { definition: val } : {}),
        ...(field === 'definition' ? { text: val } : {})
      }
    });
  };

  const updateMediaItem = (wordIndex: number, partial: Partial<WordMediaItem>) => {
    if (!onChangeWordMedia) return;
    const wordKey = words[wordIndex] || `word_${wordIndex}`;
    const current = wordMedia[wordKey] || { type: 'text' };
    onChangeWordMedia({
      ...wordMedia,
      [wordKey]: {
        ...current,
        ...partial,
        ...(partial.text !== undefined ? { definition: partial.text } : {}),
        ...(partial.definition !== undefined ? { text: partial.definition } : {})
      }
    });
  };

  const handleImageUpload = (wordIndex: number, file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      updateMediaItem(wordIndex, { imageUrl: dataUrl, type: 'image' });
    };
    reader.readAsDataURL(file);
  };

  const handleAudioUpload = (wordIndex: number, file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      updateMediaItem(wordIndex, { audioUrl: dataUrl, audioName: file.name, type: 'audio' });
    };
    reader.readAsDataURL(file);
  };

  // Generate live grid result
  const gridResult: GeneratedGridResult = useMemo(() => {
    return generateWordSearchGrid(words, {
      minGridSize,
      allowedDirections,
      shape,
      hiddenWord,
      removeAccents,
      emptyCellsMode: emptyCellsMode as EmptyCellsMode,
      emptyCellColor: emptyCellColor as EmptyCellColor
    });
  }, [words, minGridSize, allowedDirections, shape, hiddenWord, removeAccents, regenSeed, emptyCellsMode, emptyCellColor]);

  // Pass generated grid up to parent for persistent storage
  useEffect(() => {
    if (onGridGenerated) {
      onGridGenerated(gridResult);
    }
  }, [gridResult, onGridGenerated]);

  // Set of placed words for quick placement indicator (green dot)
  const placedWordsSet = useMemo(() => {
    return new Set(gridResult.placedWords.map(p => p.originalWord.toUpperCase()));
  }, [gridResult]);

  // Export as PNG (Supporte formats A4 et A5)
  const handleExportPNG = async (selectedFormat: 'a4' | 'a5' = exportFormat) => {
    const targetEl = offscreenExportRef.current || previewContainerRef.current;
    if (!targetEl) return;
    setIsExporting(true);
    try {
      await new Promise(r => setTimeout(r, 200));
      const dataUrl = await toPng(targetEl, {
        backgroundColor: '#ffffff',
        pixelRatio: selectedFormat === 'a5' ? 3 : 2
      });
      const link = document.createElement('a');
      const safeTitle = (gameTitle || 'mots_meles').toLowerCase().replace(/[^a-z0-9]/g, '_');
      link.download = `${safeTitle}_grille_${selectedFormat.toUpperCase()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (e) {
      console.error('Erreur export PNG:', e);
    } finally {
      setIsExporting(false);
    }
  };

  // Print function (Blank or with Answers)
  const handlePrint = (withAnswers: boolean) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Veuillez autoriser les fenêtres pop-up pour l'impression.");
      return;
    }

    const size = gridResult.size;
    const grid = gridResult.grid;
    const placed = gridResult.placedWords;
    const hidden = gridResult.hiddenWord;

    const cellSize = 30;
    const gap = 3;
    const step = cellSize + gap;
    const gridPx = size * step - gap;

    // SVG Line capsules overlay for answers
    let svgOverlay = '';
    if (withAnswers) {
      const svgLines = placed.map((p, idx) => {
        const color = HIGHLIGHT_COLORS[idx % HIGHLIGHT_COLORS.length];
        const x1 = p.start.c * step + cellSize / 2;
        const y1 = p.start.r * step + cellSize / 2;
        const x2 = p.end.c * step + cellSize / 2;
        const y2 = p.end.r * step + cellSize / 2;
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color.border}" stroke-width="${cellSize * 0.82}" stroke-linecap="round" opacity="0.32" />
                <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color.text}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4,3" opacity="0.75" />`;
      }).join('\n');

      svgOverlay = `
        <svg style="position: absolute; top: 0; left: 0; width: ${gridPx}px; height: ${gridPx}px; pointer-events: none; z-index: 10;">
          ${svgLines}
        </svg>
      `;
    }

    // Map hidden word cells if answers enabled
    const hiddenWordSet = new Map<string, number>();
    if (withAnswers && gridResult.hiddenWordCells) {
      gridResult.hiddenWordCells.forEach(item => {
        hiddenWordSet.set(`${item.r},${item.c}`, item.index + 1);
      });
    }

    let cellsHtml = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const char = grid[r][c];
        if (char === null) {
          cellsHtml += `<div style="width: ${cellSize}px; height: ${cellSize}px;"></div>`;
        } else {
          const hiddenIndex = hiddenWordSet.get(`${r},${c}`);
          const isHidden = hiddenIndex !== undefined;

          let cellStyle = `
            width: ${cellSize}px; 
            height: ${cellSize}px; 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; 
            font-size: 14px; 
            font-weight: 800; 
            border: 1px solid ${isHidden ? '#a855f7' : '#e5e7eb'}; 
            background-color: ${isHidden ? '#f3e8ff' : '#ffffff'};
            border-radius: 6px;
            color: ${isHidden ? '#6b21a8' : '#111827'};
            position: relative;
            z-index: 20;
            box-shadow: ${isHidden ? '0 0 0 1.5px #c084fc' : 'none'};
          `;

          cellsHtml += `
            <div style="${cellStyle}">
              ${char}
              ${isHidden ? `<span style="position: absolute; top: -3px; right: -3px; background: #9333ea; color: white; border-radius: 50%; width: 13px; height: 13px; font-size: 8px; display: flex; align-items: center; justify-content: center; font-weight: 900;">${hiddenIndex}</span>` : ''}
            </div>`;
        }
      }
    }

    const gridContainerHtml = `
      <div style="display: flex; justify-content: center; margin: 20px 0;">
        <div style="position: relative; display: inline-block;">
          ${svgOverlay}
          <div style="display: grid; grid-template-columns: repeat(${size}, ${cellSize}px); gap: ${gap}px; justify-content: center;">
            ${cellsHtml}
          </div>
        </div>
      </div>
    `;

    const wordListHtml = `
      <div style="margin-top: 24px; background: #f9fafb; padding: 16px 18px; border-radius: 12px; border: 1px solid #e5e7eb;">
        <h3 style="font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #374151; margin: 0 0 12px 0; display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #e5e7eb; padding-bottom: 6px;">
          <span>Mots à trouver (${placed.length})</span>
          ${withAnswers ? '<span style="font-size: 11px; color: #6b7280; font-weight: 600;">(Solutions & Emplacements)</span>' : ''}
        </h3>
        <div style="display: flex; flex-wrap: wrap; gap: 8px;">
          ${placed.map((p, idx) => {
            const color = HIGHLIGHT_COLORS[idx % HIGHLIGHT_COLORS.length];
            const dirArrow = DIRECTION_MAP[p.direction]?.arrow || '';

            if (withAnswers) {
              return `
                <div style="
                  font-size: 12px; 
                  font-weight: 700; 
                  padding: 5px 10px; 
                  background-color: ${color.bg}; 
                  border: 1.5px solid ${color.border}; 
                  color: ${color.text}; 
                  border-radius: 8px;
                  display: flex;
                  align-items: center;
                  gap: 6px;
                ">
                  <span>${p.originalWord}</span>
                  <span style="font-size: 10px; opacity: 0.9; background: rgba(255,255,255,0.85); padding: 1px 4px; border-radius: 4px; font-family: monospace;">
                    ${dirArrow} L${p.start.r + 1},C${p.start.c + 1}
                  </span>
                </div>
              `;
            } else {
              return `
                <div style="
                  font-size: 12px; 
                  font-weight: 600; 
                  padding: 5px 10px; 
                  background-color: #ffffff; 
                  border: 1px solid #d1d5db; 
                  color: #1f2937; 
                  border-radius: 8px;
                ">
                  ${p.originalWord}
                </div>
              `;
            }
          }).join('')}
        </div>
      </div>
    `;

    const hiddenWordHtml = hidden ? `
      <div style="margin-top: 18px; padding: 14px; border: 2px dashed #a855f7; border-radius: 12px; background: #faf5ff;">
        <h4 style="margin: 0 0 4px 0; font-size: 12px; color: #7e22ce; text-transform: uppercase; font-weight: 800; letter-spacing: 0.05em;">
          ⭐ Mot Mystère / Solution cachée
        </h4>
        <p style="margin: 0 0 8px 0; font-size: 11px; color: #581c87;">
          Les lettres inutilisées dans la grille forment la solution secrète !
          ${hiddenWordClue ? `<br/><strong>Indice :</strong> ${hiddenWordClue}` : ''}
        </p>
        <div style="display: flex; gap: 6px; font-weight: 900; font-size: 16px; align-items: center;">
          ${withAnswers 
            ? `<span style="color: #6b21a8; background: #f3e8ff; padding: 5px 12px; border-radius: 8px; border: 1px solid #c084fc; letter-spacing: 3px;">${hidden}</span>` 
            : hidden.split('').map(() => `<span style="border-bottom: 2.5px solid #a855f7; display: inline-block; width: 22px; height: 24px; text-align: center;">&nbsp;</span>`).join('')}
        </div>
      </div>
    ` : '';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${gameTitle} - ${withAnswers ? 'Corrigé' : 'Grille Vierge'}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 30px; color: #1f2937; max-width: 800px; margin: 0 auto; }
            h1 { font-size: 22px; text-align: center; margin-bottom: 2px; color: #111827; }
            .subtitle { font-size: 12px; text-align: center; color: #6b7280; font-weight: 600; margin-bottom: 16px; text-transform: uppercase; letter-spacing: 0.05em; }
            @media print {
              body { padding: 0; }
              @page { margin: 1cm; }
            }
          </style>
        </head>
        <body>
          <h1>${gameTitle}</h1>
          <div class="subtitle">${withAnswers ? 'FICHE CORRIGÉ (SOLUTIONS PAR CAPSULES)' : 'GRILLE DE MOTS MÊLÉS À IMPRIMER'}</div>
          ${gridContainerHtml}
          ${hiddenWordHtml}
          ${wordListHtml}
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const shapesList: { id: WordSearchShape; label: string }[] = [
    { id: 'square', label: 'Carré' },
    { id: 'circle', label: 'Cercle' },
    { id: 'x', label: 'X' },
    { id: 'diamond', label: 'Losange' },
    { id: 'pyramid', label: 'Pyramide' },
    { id: 'smiley', label: 'Smiley' },
    { id: 'star', label: 'Étoile' },
    { id: 'cross', label: 'Croix' },
  ];

  const presetSizes = [6, 8, 10, 12, 15, 20];

  return (
    <div className="space-y-6 text-slate-800">
      
      {/* HEADER BANNER INSPIRED BY IMAGE 1 */}
      <div className="bg-[#FAF7F2] p-5 rounded-3xl border border-amber-200/60 shadow-2xs space-y-1">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900">
          Générateur De Mots Mêlés
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 max-w-5xl leading-relaxed">
          Crée des mots mêlés en ligne gratuitement : colle une liste de mots et le générateur de mots mêlés les cache dans une grille en quelques secondes, prêts à jouer, imprimer ou partager.
        </p>
      </div>

      {/* TOP CATEGORY NAVIGATION TABS (MATCHING IMAGE 2 HIERARCHY) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('mots')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'mots'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          <span>Mots et grille</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
            activeTab === 'mots' ? 'bg-slate-800 text-slate-200' : 'bg-slate-200 text-slate-700'
          }`}>
            {words.filter(w => w.trim().length > 0).length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('deroulement')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'deroulement'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>Déroulement & Options</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-black bg-emerald-100 text-emerald-800">
            5
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('apparence')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'apparence'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Apparence</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('export')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'export'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Exportation & Impression</span>
        </button>
      </div>

      {/* 2-COLUMN MAIN WORKSPACE: CONFIGURATION (LEFT) + REAL-TIME PREVIEW (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        
        {/* LEFT COLUMN: OPTIONS & SETTINGS (7 COLS ON LG/XL) */}
        <div className="lg:col-span-7 xl:col-span-7 2xl:col-span-7 space-y-6">

          {/* TAB 1: MOTS ET GRILLE */}
          {activeTab === 'mots' && (
            <div className="space-y-6 animate-fade-in">
              
              {/* SECTION 1: MOTS ET GRILLE (EXACT REPRODUCTION OF IMAGE 1) */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                
                {/* TITLE & TOGGLES */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    <h3 className="text-base font-bold text-slate-900">
                      Mots et grille
                    </h3>
                    <span className="text-xs font-mono font-bold text-slate-500 uppercase">
                      {words.filter(w => w.trim().length > 0).length} MOTS
                    </span>
                  </div>

                  {/* AVEC MÉDIA TOGGLE (IMAGE 1) */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">Avec média</span>
                    <button
                      type="button"
                      onClick={() => setWithMedia(!withMedia)}
                      aria-label="Activer définitions et indices"
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                        withMedia ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                          withMedia ? 'translate-x-4' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* MODE DE JEU: MOTS BRUTS VS DÉFINITIONS SEULES */}
                <div className="bg-gradient-to-r from-amber-50/90 via-orange-50/70 to-purple-50/90 p-3.5 rounded-2xl border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                        Mode d'affichage joueur
                      </span>
                      {clueMode === 'definitions' ? (
                        <span className="text-[10px] font-black px-2 py-0.5 bg-purple-600 text-white rounded-full shadow-2xs">
                          MODE DÉFINITIONS (ÉNIGME)
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-200 text-slate-700 rounded-full">
                          MODE CLASSIQUE
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      {clueMode === 'definitions'
                        ? "Les joueurs ne voient QUE vos définitions (textes, images ou sons). Le mot associé reste secret et doit être deviné pour le trouver dans la grille !"
                        : "Les joueurs voient directement les mots exacts à chercher dans la grille (mode traditionnel)."}
                    </p>
                  </div>

                  <div className="flex items-center bg-white p-1 rounded-xl border border-slate-200 shadow-2xs shrink-0 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => onChangeClueMode && onChangeClueMode('words')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                        clueMode === 'words'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <span>Mots bruts</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (onChangeClueMode) onChangeClueMode('definitions');
                        if (!withMedia) setWithMedia(true);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                        clueMode === 'definitions'
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
                      <span>Définitions seules</span>
                    </button>
                  </div>
                </div>

                {/* BULK IMPORT MODAL / COLLAPSIBLE */}
                {showQuickAdd && (
                  <div className="p-4 bg-gradient-to-br from-amber-50 to-orange-50/60 border-2 border-amber-300 rounded-2xl space-y-3 animate-fade-in shadow-xs">
                    <div className="flex items-center justify-between gap-2 border-b border-amber-200/80 pb-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-600" />
                        <h4 className="text-xs font-black text-amber-950 uppercase tracking-wide">
                          Importer une liste de mots individuels
                        </h4>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".txt,.csv"
                          className="hidden"
                          onChange={handleFileUpload}
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-2.5 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                          title="Importer depuis un fichier texte ou CSV"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Fichier .txt / .csv</span>
                        </button>
                      </div>
                    </div>

                    <p className="text-[11px] text-amber-900/80 leading-relaxed">
                      Collez vos mots : chaque mot sera automatiquement importé dans sa propre case individuelle. Séparateurs acceptés : retours à la ligne, virgules, points-virgules, tabulations ou espaces. Vous pouvez aussi renseigner une définition avec le format <code className="bg-amber-200/60 px-1 py-0.5 rounded font-mono text-[10px]">MOT : Définition</code>.
                    </p>

                    <textarea
                      value={quickInput}
                      onChange={e => setQuickInput(e.target.value)}
                      placeholder={"SOLEIL, PLAGE, VACANCES, MER, COQUILLAGE\nou une liste ligne par ligne :\nPARIS : Capitale de la France\nLONDRES : Capitale du Royaume-Uni\nROME : Capitale de l'Italie"}
                      rows={4}
                      className="w-full text-xs font-bold p-3 bg-white border border-amber-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none placeholder:text-slate-400 uppercase shadow-inner"
                    />

                    {/* IMPORT OPTIONS */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700 font-bold text-[11px]">
                        <input
                          type="checkbox"
                          checked={splitBySpaces}
                          onChange={e => setSplitBySpaces(e.target.checked)}
                          className="rounded border-amber-300 text-amber-600 focus:ring-amber-500 w-3.5 h-3.5"
                        />
                        <span>Découper aussi les mots séparés par des espaces (ex: "CHAT CHIEN" donne 2 mots)</span>
                      </label>
                    </div>

                    {/* LIVE PARSED WORDS PREVIEW */}
                    {parsedImportWords.length > 0 && (
                      <div className="p-2.5 bg-white/90 border border-amber-200 rounded-xl space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-amber-900">
                          <span>✅ {parsedImportWords.length} mots individuels prêts à être importés :</span>
                          <span className="text-[10px] font-mono text-slate-500">{words.filter(w => w.trim().length > 0).length} déjà existants</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1 bg-amber-50/40 rounded-lg">
                          {parsedImportWords.map((item, pIdx) => (
                            <span
                              key={pIdx}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-amber-300 rounded-md text-[11px] font-extrabold text-slate-800 shadow-2xs"
                              title={item.definition ? `Définition: ${item.definition}` : item.word}
                            >
                              <span className="text-amber-600 text-[9px]">#{pIdx + 1}</span>
                              <span>{item.word}</span>
                              {item.definition && (
                                <span className="text-[9px] text-purple-600 font-bold bg-purple-50 px-1 rounded">
                                  déf.
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* ACTION BUTTONS */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-amber-200/80">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickInput('');
                          setShowQuickAdd(false);
                        }}
                        className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                      >
                        Annuler
                      </button>

                      <button
                        type="button"
                        disabled={parsedImportWords.length === 0}
                        onClick={() => handleBulkImport('append')}
                        className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black cursor-pointer shadow-xs transition-colors flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter aux mots existants ({parsedImportWords.length})</span>
                      </button>

                      <button
                        type="button"
                        disabled={parsedImportWords.length === 0}
                        onClick={() => handleBulkImport('replace')}
                        className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black cursor-pointer shadow-xs transition-colors flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3 h-3 text-amber-300" />
                        <span>Remplacer toute la liste ({parsedImportWords.length})</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* NUMBERED WORD ROWS (MATCHING IMAGE 1) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-2.5">
                  {words.map((word, idx) => {
                    const isPlaced = placedWordsSet.has(word.toUpperCase().trim());
                    const mediaKey = word || `word_${idx}`;
                    const mediaItem = wordMedia[mediaKey] || wordMedia[word] || { type: 'text' };
                    const currentType = mediaItem.type || (mediaItem.imageUrl ? 'image' : mediaItem.audioUrl ? 'audio' : 'text');

                    return (
                      <div key={idx} className="space-y-1.5 bg-white border border-slate-200 rounded-xl p-2 shadow-2xs hover:border-slate-300 transition-colors">
                        <div className="flex items-center gap-2 bg-[#FBFBFB] border border-slate-200/80 rounded-lg p-1.5 focus-within:border-emerald-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-100 transition-all">
                          {/* NUMBER CIRCLE */}
                          <div className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </div>

                          {/* WORD INPUT WITH ONPASTE AND SMART SPLIT */}
                          <input
                            type="text"
                            value={word}
                            onPaste={e => {
                              const pasteText = e.clipboardData.getData('text');
                              if (!pasteText) return;
                              const parsed = parseImportedWordList(pasteText, true);
                              if (parsed.length > 1) {
                                e.preventDefault();
                                const newWords = [...words];
                                const newMedia = onChangeWordMedia ? { ...wordMedia } : undefined;
                                
                                parsed.forEach((item, offset) => {
                                  const targetIdx = idx + offset;
                                  if (targetIdx < newWords.length) {
                                    newWords[targetIdx] = item.word;
                                  } else {
                                    newWords.push(item.word);
                                  }
                                  if (item.definition && newMedia) {
                                    newMedia[item.word] = {
                                      ...(newMedia[item.word] || {}),
                                      type: 'text',
                                      text: item.definition,
                                      definition: item.definition
                                    };
                                  }
                                });

                                onChangeWords(newWords);
                                if (newMedia && onChangeWordMedia) {
                                  onChangeWordMedia(newMedia);
                                }
                              }
                            }}
                            onChange={e => {
                              const val = e.target.value;
                              // Auto split if contains comma, semicolon, tab or newline
                              if (val.includes(',') || val.includes(';') || val.includes('\n') || val.includes('\t')) {
                                const parsed = parseImportedWordList(val, true);
                                if (parsed.length > 1) {
                                  const newWords = [...words];
                                  const newMedia = onChangeWordMedia ? { ...wordMedia } : undefined;
                                  parsed.forEach((item, offset) => {
                                    const targetIdx = idx + offset;
                                    if (targetIdx < newWords.length) {
                                      newWords[targetIdx] = item.word;
                                    } else {
                                      newWords.push(item.word);
                                    }
                                    if (item.definition && newMedia) {
                                      newMedia[item.word] = {
                                        ...(newMedia[item.word] || {}),
                                        type: 'text',
                                        text: item.definition,
                                        definition: item.definition
                                      };
                                    }
                                  });
                                  onChangeWords(newWords);
                                  if (newMedia && onChangeWordMedia) {
                                    onChangeWordMedia(newMedia);
                                  }
                                  return;
                                }
                              }

                              const oldWord = word;
                              const newWord = val.toUpperCase();
                              const copy = [...words];
                              copy[idx] = newWord;
                              onChangeWords(copy);
                              // Keep media attached to the word
                              if (onChangeWordMedia && wordMedia[oldWord]) {
                                const newMedia = { ...wordMedia };
                                newMedia[newWord] = newMedia[oldWord];
                                delete newMedia[oldWord];
                                onChangeWordMedia(newMedia);
                              }
                            }}
                            placeholder="MOT RÉPONSE"
                            className="flex-1 bg-transparent text-xs font-extrabold text-slate-800 uppercase focus:outline-none"
                          />

                          {/* STATUS DOT (GREEN IF PLACED, RED IF TOO LONG) */}
                          <div
                            title={isPlaced ? "Mot placé dans la grille" : "En cours de placement"}
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              word.trim().length === 0
                                ? 'bg-slate-300'
                                : isPlaced
                                ? 'bg-emerald-500'
                                : 'bg-amber-400 animate-pulse'
                            }`}
                          />

                          {/* DELETE 'X' BUTTON */}
                          <button
                            type="button"
                            onClick={() => {
                              const filtered = words.filter((_, i) => i !== idx);
                              onChangeWords(filtered.length > 0 ? filtered : ['']);
                            }}
                            title="Supprimer"
                            className="w-5 h-5 flex items-center justify-center text-slate-400 hover:text-rose-600 rounded cursor-pointer transition-colors text-xs font-bold"
                          >
                            ×
                          </button>
                        </div>

                        {/* MEDIA CONFIGURATION (IF ACTIVATED OR DEFINITIONS MODE) */}
                        {(withMedia || clueMode === 'definitions') && (
                          <div className="pt-1 px-0.5 space-y-1.5 border-t border-slate-100">
                            {/* PER-LINE TYPE SELECTOR */}
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                                <button
                                  type="button"
                                  onClick={() => updateMediaItem(idx, { type: 'text' })}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                                    currentType === 'text'
                                      ? 'bg-slate-800 text-white shadow-2xs'
                                      : 'text-slate-600 hover:bg-white/60'
                                  }`}
                                  title="Définition textuelle classique"
                                >
                                  <FileText className="w-2.5 h-2.5" />
                                  <span>Texte</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateMediaItem(idx, { type: 'image' })}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                                    currentType === 'image'
                                      ? 'bg-sky-600 text-white shadow-2xs'
                                      : 'text-slate-600 hover:bg-white/60'
                                  }`}
                                  title="Image servant de définition"
                                >
                                  <ImageIcon className="w-2.5 h-2.5" />
                                  <span>Image</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateMediaItem(idx, { type: 'audio' })}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                                    currentType === 'audio'
                                      ? 'bg-purple-600 text-white shadow-2xs'
                                      : 'text-slate-600 hover:bg-white/60'
                                  }`}
                                  title="Son / Enregistrement audio servant de définition"
                                >
                                  <Volume2 className="w-2.5 h-2.5" />
                                  <span>Son</span>
                                </button>
                              </div>

                              <span className="text-[9px] font-mono text-slate-400">
                                {currentType === 'text' ? 'Définition' : currentType === 'image' ? 'Visuel' : 'Audio'}
                              </span>
                            </div>

                            {/* TYPE 1: TEXT DEFINITION */}
                            {currentType === 'text' && (
                              <input
                                type="text"
                                value={mediaItem.text || mediaItem.definition || ''}
                                onChange={e => updateMediaItem(idx, { text: e.target.value, definition: e.target.value })}
                                placeholder={`Définition texte pour "${word || 'ce mot'}"`}
                                className="w-full text-[11px] px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-400"
                              />
                            )}

                            {/* TYPE 2: IMAGE DEFINITION */}
                            {currentType === 'image' && (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5">
                                  {mediaItem.imageUrl ? (
                                    <div className="relative w-8 h-8 rounded-lg border border-sky-300 overflow-hidden shrink-0 bg-sky-50 shadow-2xs group">
                                      <img
                                        src={mediaItem.imageUrl}
                                        alt="Aperçu"
                                        className="w-full h-full object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => updateMediaItem(idx, { imageUrl: '' })}
                                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity cursor-pointer"
                                        title="Supprimer l'image"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="w-8 h-8 rounded-lg border-2 border-dashed border-sky-200 flex items-center justify-center shrink-0 text-sky-400 bg-sky-50/50">
                                      <ImageIcon className="w-4 h-4" />
                                    </div>
                                  )}

                                  <input
                                    type="text"
                                    value={mediaItem.imageUrl || ''}
                                    onChange={e => updateMediaItem(idx, { imageUrl: e.target.value })}
                                    placeholder="URL image (https://...)"
                                    className="flex-1 min-w-0 text-[10px] px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-sky-400"
                                  />

                                  <label className="px-2 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors">
                                    <Upload className="w-2.5 h-2.5" />
                                    <span className="hidden sm:inline">Upload</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={e => {
                                        const file = e.target.files?.[0];
                                        if (file) handleImageUpload(idx, file);
                                      }}
                                    />
                                  </label>
                                </div>

                                <input
                                  type="text"
                                  value={mediaItem.hint || ''}
                                  onChange={e => updateMediaItem(idx, { hint: e.target.value })}
                                  placeholder="Indice ou légende optionnelle..."
                                  className="w-full text-[10px] px-2 py-0.5 bg-slate-50/60 border border-slate-200 rounded text-slate-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-sky-400"
                                />
                              </div>
                            )}

                            {/* TYPE 3: AUDIO DEFINITION */}
                            {currentType === 'audio' && (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5">
                                  {mediaItem.audioUrl ? (
                                    <button
                                      type="button"
                                      onClick={() => togglePlayAudio(`audio_${idx}`, mediaItem.audioUrl!)}
                                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors shadow-2xs ${
                                        playingAudioKey === `audio_${idx}`
                                          ? 'bg-purple-600 border-purple-700 text-white animate-pulse'
                                          : 'bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100'
                                      }`}
                                      title={playingAudioKey === `audio_${idx}` ? "Arrêter" : "Tester le son"}
                                    >
                                      {playingAudioKey === `audio_${idx}` ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                                    </button>
                                  ) : (
                                    <div className="w-8 h-8 rounded-lg border-2 border-dashed border-purple-200 flex items-center justify-center shrink-0 text-purple-400 bg-purple-50/50">
                                      <Volume2 className="w-4 h-4" />
                                    </div>
                                  )}

                                  <input
                                    type="text"
                                    value={mediaItem.audioUrl || ''}
                                    onChange={e => updateMediaItem(idx, { audioUrl: e.target.value, audioName: 'Audio web' })}
                                    placeholder="URL audio (.mp3, .wav...)"
                                    className="flex-1 min-w-0 text-[10px] px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-400"
                                  />

                                  <label className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors">
                                    <Upload className="w-2.5 h-2.5" />
                                    <span className="hidden sm:inline">Upload</span>
                                    <input
                                      type="file"
                                      accept="audio/*"
                                      className="hidden"
                                      onChange={e => {
                                        const file = e.target.files?.[0];
                                        if (file) handleAudioUpload(idx, file);
                                      }}
                                    />
                                  </label>
                                </div>

                                <input
                                  type="text"
                                  value={mediaItem.hint || ''}
                                  onChange={e => updateMediaItem(idx, { hint: e.target.value })}
                                  placeholder="Indice d'écoute optionnel..."
                                  className="w-full text-[10px] px-2 py-0.5 bg-slate-50/60 border border-slate-200 rounded text-slate-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-400"
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* ADD WORD BUTTON & BULK IMPORT LINK */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="relative">
                    <div className="inline-flex rounded-xl shadow-2xs">
                      <button
                        type="button"
                        onClick={() => onChangeWords([...words, ''])}
                        className="px-4 py-2 bg-[#2E8B57] hover:bg-[#247045] text-white text-xs font-bold rounded-l-xl flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter un mot</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddMenu(!showAddMenu)}
                        className="px-2 py-2 bg-[#27794B] hover:bg-[#1E603A] text-white text-xs font-bold rounded-r-xl border-l border-emerald-600 cursor-pointer"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {showAddMenu && (
                      <div className="absolute left-0 mt-1.5 w-40 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1 text-xs font-bold text-slate-700">
                        <button
                          type="button"
                          onClick={() => addWordsCount(1)}
                          className="w-full text-left px-3 py-1.5 hover:bg-slate-100 cursor-pointer"
                        >
                          + 1 mot
                        </button>
                        <button
                          type="button"
                          onClick={() => addWordsCount(5)}
                          className="w-full text-left px-3 py-1.5 hover:bg-slate-100 cursor-pointer"
                        >
                          + 5 mots
                        </button>
                        <button
                          type="button"
                          onClick={() => addWordsCount(10)}
                          className="w-full text-left px-3 py-1.5 hover:bg-slate-100 cursor-pointer"
                        >
                          + 10 mots
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowQuickAdd(!showQuickAdd)}
                    className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline cursor-pointer"
                  >
                    Importer une liste de mots
                  </button>
                </div>
              </div>

              {/* SECTION 2: SOLUTION CACHÉE (EXACT MATCH IMAGE 1) */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">
                    Solution cachée
                  </h3>
                  {hiddenWord && (
                    <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                      {hiddenWord.length} lettres
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Les lettres qui restent une fois tous les mots placés forment un mot ou une phrase que les joueurs doivent trouver.
                </p>

                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={hiddenWord}
                    onChange={e => onChangeHiddenWord(e.target.value.toUpperCase())}
                    placeholder="ex. VACANCES D'ÉTÉ ou RIRE"
                    className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-extrabold text-slate-800 placeholder:text-slate-400 uppercase focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={hiddenWordClue}
                    onChange={e => onChangeHiddenWordClue(e.target.value)}
                    placeholder="Indice pour la solution cachée (ex. La saison la plus attendue de l'année !)"
                    className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-400 focus:outline-none"
                  />
                </div>

                {/* CASES RESTANTES / CASES INUTILES CONFIGURATION */}
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                    Remplissage des cases inutiles :
                  </label>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* OPTION 1: CASES COLORÉES SANS LETTRE */}
                    <button
                      type="button"
                      onClick={() => onChangeEmptyCellsMode && onChangeEmptyCellsMode('colored_empty')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        emptyCellsMode === 'colored_empty'
                          ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-400/40'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          emptyCellsMode === 'colored_empty'
                            ? 'border-amber-600 bg-amber-600'
                            : 'border-slate-300 bg-white'
                        }`}>
                          {emptyCellsMode === 'colored_empty' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </span>
                        <span className="text-xs font-bold text-slate-900">Cases colorées sans lettre</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 pl-5.5 leading-tight">
                        Cases vides et teintées pour indiquer qu'elles ne servent à rien. Seules les lettres du mot caché restent !
                      </p>
                    </button>

                    {/* OPTION 2: LETTRES ALÉATOIRES */}
                    <button
                      type="button"
                      onClick={() => onChangeEmptyCellsMode && onChangeEmptyCellsMode('random_letters')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        emptyCellsMode === 'random_letters'
                          ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-400/40'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          emptyCellsMode === 'random_letters'
                            ? 'border-amber-600 bg-amber-600'
                            : 'border-slate-300 bg-white'
                        }`}>
                          {emptyCellsMode === 'random_letters' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </span>
                        <span className="text-xs font-bold text-slate-900">Lettres aléatoires (A-Z)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 pl-5.5 leading-tight">
                        Remplissage complet avec des lettres de l'alphabet générées au hasard.
                      </p>
                    </button>
                  </div>

                  {/* PALETTE COULEUR DES CASES INUTILES */}
                  {emptyCellsMode === 'colored_empty' && (
                    <div className="pt-2 space-y-2">
                      <div className="text-[11px] font-bold text-slate-700 flex items-center justify-between">
                        <span>Couleur des cases inutiles :</span>
                        <span className="text-slate-500 font-mono text-[10px]">
                          {EMPTY_CELL_STYLES[emptyCellColor]?.name}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(Object.keys(EMPTY_CELL_STYLES) as EmptyCellColor[]).map(cKey => {
                          const conf = EMPTY_CELL_STYLES[cKey];
                          const isSel = emptyCellColor === cKey;
                          return (
                            <button
                              key={cKey}
                              type="button"
                              onClick={() => onChangeEmptyCellColor && onChangeEmptyCellColor(cKey)}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                                isSel
                                  ? 'border-slate-800 bg-slate-900 text-white shadow-xs'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded border"
                                style={{ backgroundColor: conf.hexBg, borderColor: conf.hexBorder }}
                              />
                              <span>{conf.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* SUMMARY INFO BANNER */}
                  {emptyCellsMode === 'colored_empty' && (
                    <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <p className="text-[11px] leading-relaxed">
                        {hiddenWord ? (
                          <>Les <strong>{gridResult.uselessCells.length} cases inutiles</strong> apparaissent teintées sans lettre. En découvrant tous les mots, seules les lettres de <strong>"{hiddenWord}"</strong> resteront visibles !</>
                        ) : (
                          <>Les <strong>{gridResult.uselessCells.length} cases inutiles</strong> apparaissent teintées sans lettre.</>
                        )}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* SECTION 3: LA GRILLE (EXACT MATCH IMAGE 1) */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
                <h3 className="text-base font-bold text-slate-900">
                  La grille
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                  
                  {/* LEFT: GRILLE MINIMALE */}
                  <div className="space-y-4">
                    <div className="text-xs font-mono font-bold tracking-wider text-slate-500 uppercase">
                      GRILLE MINIMALE
                    </div>

                    {/* PRESETS (8, 10, 12, 15, 20) */}
                    <div className="flex flex-wrap items-center gap-2">
                      {presetSizes.map(size => {
                        const isSelected = minGridSize === size;
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => onChangeMinGridSize(size)}
                            className={`min-w-[40px] h-9 px-3 rounded-full font-bold text-xs transition-all cursor-pointer border ${
                              isSelected
                                ? 'bg-[#EAF7F0] text-[#1E7245] border-[#A8DEC0] shadow-2xs scale-105'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>

                    {/* SLIDER WITH NUMERIC READOUT */}
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-600">
                        <span>GRILLE MINIMALE</span>
                        <span className="text-slate-900 font-black">{minGridSize} × {minGridSize}</span>
                      </div>
                      <input
                        type="range"
                        min="5"
                        max="22"
                        value={minGridSize}
                        onChange={e => onChangeMinGridSize(Number(e.target.value))}
                        className="w-full accent-[#2E8B57] cursor-pointer"
                      />
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Le générateur part de cette taille et n'agrandit la grille que si les mots ont besoin de plus de place.
                      </p>

                      {hiddenWord && hiddenWord.trim().length > 0 && (
                        <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-900">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                            <span className="font-bold">Taille auto-adaptée au mot caché :</span>
                          </div>
                          <span className="font-mono font-extrabold bg-white px-2 py-0.5 rounded-md border border-emerald-200 text-emerald-800 shadow-2xs">
                            {gridResult.size} × {gridResult.size} ({gridResult.uselessCells.length} cases inutiles ≤ 15)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* RIGHT: DIRECTIONS DE MOTS */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-500 uppercase">
                      <span>DIRECTIONS QUE LES MOTS PEUVENT PRENDRE</span>
                      <span className="text-emerald-700 font-extrabold">
                        {allowedDirections.length} SUR 8 ACTIVÉES
                      </span>
                    </div>

                    {/* 3x3 COMPASS MATRIX (EXACT MATCH IMAGE 1) */}
                    <div className="flex justify-start">
                      <div className="grid grid-cols-3 gap-2 w-44">
                        {(['NW', 'N', 'NE'] as WordSearchDirection[]).map(dir => (
                          <DirectionButton
                            key={dir}
                            dir={dir}
                            active={allowedDirections.includes(dir)}
                            onClick={() => toggleDirection(dir)}
                          />
                        ))}

                        <DirectionButton
                          dir="W"
                          active={allowedDirections.includes('W')}
                          onClick={() => toggleDirection('W')}
                        />
                        
                        {/* Center dot */}
                        <div className="w-12 h-12 rounded-xl bg-[#FBF7F0] border border-amber-100 flex items-center justify-center text-slate-300">
                          •
                        </div>

                        <DirectionButton
                          dir="E"
                          active={allowedDirections.includes('E')}
                          onClick={() => toggleDirection('E')}
                        />

                        {(['SW', 'S', 'SE'] as WordSearchDirection[]).map(dir => (
                          <DirectionButton
                            key={dir}
                            dir={dir}
                            active={allowedDirections.includes(dir)}
                            onClick={() => toggleDirection(dir)}
                          />
                        ))}
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 leading-relaxed">
                      Moins il y a de directions, plus le jeu est facile. Il faut en garder au moins une active.
                    </p>
                  </div>

                </div>
              </div>

              {/* SECTION 4: FORME DE LA GRILLE (EXACT MATCH IMAGE 1) */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-base font-bold text-slate-900">Forme de la grille</h3>
                </div>
                <p className="text-xs text-slate-500">
                  Une forme autre que le carré retire des cases, donc les mêmes mots ont besoin d'une grille plus grande.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {shapesList.map(item => {
                    const isSelected = shape === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangeShape(item.id)}
                        className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#EAF7F0] border-[#A8DEC0] shadow-xs text-[#1E7245]'
                            : 'bg-white border-slate-200 hover:border-slate-300 text-slate-600'
                        }`}
                      >
                        <ShapePreview shape={item.id} isSelected={isSelected} />
                        <span className="text-xs font-bold mt-2">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: DÉROULEMENT DU JEU (INSPIRED BY IMAGE 2 & 3) */}
          {activeTab === 'deroulement' && (
            <div className="space-y-5 animate-fade-in">
              
              {/* SUBSECTION: INDICES ET MÉDIAS (IMAGE 3) */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div>
                  <div className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                    DÉROULEMENT DU JEU
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">
                    Indices et médias
                  </h3>
                </div>

                <div className="flex items-center justify-between p-3.5 bg-[#FBF7F0] rounded-xl border border-amber-100/80">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      Position de la liste de définitions
                    </span>
                  </div>

                  <select
                    value={definitionsPosition}
                    onChange={e => onChangeDefinitionsPosition && onChangeDefinitionsPosition(e.target.value as any)}
                    className="text-xs font-bold px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-400 cursor-pointer"
                  >
                    <option value="right">À droite</option>
                    <option value="bottom">En bas</option>
                    <option value="left">À gauche</option>
                    <option value="hidden">Masquée (jouer sans liste)</option>
                  </select>
                </div>
              </div>

              {/* SUBSECTION: VERSIONS ET ALÉATOIRE (USER CORE REQUEST) */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
                <div className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                  VERSIONS ET GÉNÉRATION
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  Nouvelle version à chaque visite
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  À chaque chargement par un membre, les mots sont disposés et cachés à de nouveaux emplacements aléatoires dans la grille, mais toujours avec la même liste et la même solution finale !
                </p>

                <div className="flex items-center justify-between p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                  <div className="space-y-0.5">
                    <span className="text-xs font-extrabold text-emerald-950 block">
                      Variations infinies actives
                    </span>
                    <span className="text-[11px] text-emerald-700">
                      Génère une grille différente à chaque visite du membre
                    </span>
                  </div>

                  <input
                    type="checkbox"
                    checked={regenerateOnEachVisit !== false}
                    onChange={e => onChangeRegenerateOnEachVisit && onChangeRegenerateOnEachVisit(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* SUBSECTION: LETTRES ET CHIFFRES */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                  LETTRES ET CHIFFRES
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  Casse et diacritiques
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                    <label className="text-xs font-bold text-slate-800 block">Casse des lettres</label>
                    <select
                      value={letterCase}
                      onChange={e => onChangeLetterCase && onChangeLetterCase(e.target.value as any)}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-300 rounded-lg text-slate-800"
                    >
                      <option value="upper">MAJUSCULES (Standard)</option>
                      <option value="lower">minuscules</option>
                    </select>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                    <label className="text-xs font-bold text-slate-800 block">Gestion des accents</label>
                    <select
                      value={removeAccents ? 'yes' : 'no'}
                      onChange={e => onChangeRemoveAccents && onChangeRemoveAccents(e.target.value === 'yes')}
                      className="w-full text-xs font-bold p-2 bg-white border border-slate-300 rounded-lg text-slate-800"
                    >
                      <option value="yes">Normaliser sans accents (É -&gt; E)</option>
                      <option value="no">Conserver les lettres accentuées</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* SUBSECTION: AIDES À LA RÉSOLUTION */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
                <div className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                  AIDES À LA RÉSOLUTION
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  Assistance pour les joueurs
                </h3>

                <label className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-slate-800 block">
                      Indice 1ère lettre
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Permet au joueur de mettre en évidence la première lettre d'un mot non trouvé
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={showFirstLetterClue}
                    onChange={e => onChangeShowFirstLetterClue && onChangeShowFirstLetterClue(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
              </div>

            </div>
          )}

          {/* TAB 3: APPARENCE */}
          {activeTab === 'apparence' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-5 animate-fade-in">
              <h3 className="text-base font-bold text-slate-900">
                Personnalisation visuelle
              </h3>

              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-700">
                  Palette de surlignage des mots trouvés :
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: 'pastel', label: 'Pastel Doux', colors: ['#93C5FD', '#F472B6', '#6EE7B7', '#FDE047'] },
                    { id: 'vibrant', label: 'Vibrant & Pop', colors: ['#3B82F6', '#EC4899', '#10B981', '#F59E0B'] },
                    { id: 'rainbow', label: 'Arc-en-ciel', colors: ['#EF4444', '#F97316', '#10B981', '#6366F1'] },
                    { id: 'emerald', label: 'Forêt Émeraude', colors: ['#059669', '#10B981', '#34D399', '#6EE7B7'] },
                  ].map(theme => (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onChangeHighlightTheme && onChangeHighlightTheme(theme.id)}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        highlightTheme === theme.id
                          ? 'border-emerald-500 bg-emerald-50/50 shadow-xs ring-1 ring-emerald-400'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex gap-1 mb-2">
                        {theme.colors.map((c, i) => (
                          <div key={i} className="w-4 h-4 rounded-full" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                      <span className="text-xs font-bold text-slate-800">{theme.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: EXPORTATION & IMPRESSION */}
          {activeTab === 'export' && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4 animate-fade-in">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Printer className="w-4 h-4 text-emerald-600" />
                <span>Exporter et imprimer la grille</span>
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Téléchargez la grille au format image haute résolution pour vos fiches, revues ou imprimez-la directement prête à jouer !
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handlePrint(false)}
                  className="p-4 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 text-center space-y-1.5 cursor-pointer transition-all shadow-2xs"
                >
                  <Printer className="w-6 h-6 mx-auto text-emerald-600" />
                  <div className="text-xs font-extrabold text-slate-900">Imprimer vierge</div>
                  <div className="text-[11px] text-slate-500">Fiche jeu prête à distribuer</div>
                </button>

                <button
                  type="button"
                  onClick={() => handlePrint(true)}
                  className="p-4 rounded-xl border border-slate-200 hover:border-purple-400 hover:bg-purple-50/40 text-center space-y-1.5 cursor-pointer transition-all shadow-2xs"
                >
                  <Eye className="w-6 h-6 mx-auto text-purple-600" />
                  <div className="text-xs font-extrabold text-slate-900">Imprimer le corrigé</div>
                  <div className="text-[11px] text-slate-500">Avec réponses surlignées</div>
                </button>

                <div className="p-3 rounded-xl border border-slate-200 bg-white space-y-2 flex flex-col justify-between shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-slate-500">Format :</span>
                    <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-[10px] font-black">
                      <button
                        type="button"
                        onClick={() => setExportFormat('a4')}
                        className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                          exportFormat === 'a4' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-500'
                        }`}
                      >
                        A4
                      </button>
                      <button
                        type="button"
                        onClick={() => setExportFormat('a5')}
                        className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                          exportFormat === 'a5' ? 'bg-sky-600 text-white shadow-2xs font-black' : 'text-slate-500'
                        }`}
                      >
                        A5
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExportPNG(exportFormat)}
                    disabled={isExporting}
                    className="w-full py-2.5 px-3 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-center space-y-0.5 cursor-pointer transition-all shadow-xs disabled:opacity-50"
                  >
                    <div className="flex items-center justify-center gap-1.5 text-xs font-black">
                      <Download className="w-4 h-4" />
                      <span>{isExporting ? 'Export...' : `Télécharger PNG (${exportFormat.toUpperCase()})`}</span>
                    </div>
                    <div className="text-[10px] text-sky-100">Format {exportFormat === 'a5' ? 'A5 (Carnet)' : 'A4 (Standard)'}</div>
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* RIGHT COLUMN: LIVE REAL-TIME PREVIEW (5 COLS ON LG/XL - EXACT MATCH IMAGE 1) */}
        <div className="lg:col-span-5 xl:col-span-5 2xl:col-span-5 bg-[#FAF7F2] p-4 sm:p-6 rounded-3xl border border-amber-200/70 shadow-sm space-y-5 sticky top-4">
          
          {/* APERÇU HEADER & CONTROLS TOOLBAR */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-600">
                APERÇU EN TEMPS RÉEL
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* MASQUER / AFFICHER LES RÉPONSES */}
              <button
                type="button"
                onClick={() => setShowSolutions(!showSolutions)}
                className="text-[10px] font-bold px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                {showSolutions ? 'MASQUER LES RÉPONSES' : 'AFFICHER LES RÉPONSES'}
              </button>

              {/* RÉGÉNÉRER LA GRILLE (FRESH LAYOUT) */}
              <button
                type="button"
                onClick={() => setRegenSeed(prev => prev + 1)}
                title="Générer une autre disposition aléatoire"
                className="text-[10px] font-bold px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3 text-emerald-600" />
                <span>RÉGÉNÉRER</span>
              </button>
            </div>
          </div>

          {/* SECONDARY ACTION BAR: IMPRIMER VIERGE, EXPORT */}
          <div className="flex flex-wrap items-center justify-between text-xs font-bold text-slate-600 border-b border-amber-200/50 pb-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handlePrint(false)}
                className="flex items-center gap-1 hover:text-slate-900 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>IMPRIMER VIERGE</span>
              </button>
              <div className="flex items-center gap-1.5">
                <div className="flex bg-white px-1 py-0.5 rounded-lg border border-slate-300 text-[10px] font-black">
                  <button
                    type="button"
                    onClick={() => setExportFormat('a4')}
                    className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                      exportFormat === 'a4' ? 'bg-amber-500 text-white font-black' : 'text-slate-600'
                    }`}
                  >
                    A4
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('a5')}
                    className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                      exportFormat === 'a5' ? 'bg-sky-600 text-white font-black' : 'text-slate-600'
                    }`}
                  >
                    A5
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportPNG(exportFormat)}
                  disabled={isExporting}
                  className="flex items-center gap-1 hover:text-slate-900 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 text-sky-600" />
                  <span>EXPORTER PNG ({exportFormat.toUpperCase()})</span>
                </button>
              </div>
            </div>

            <span className="text-[11px] font-mono text-emerald-700 font-extrabold">
              {gridResult.placedWords.length} / {words.filter(w => w.trim().length > 0).length} PLACÉS
            </span>
          </div>

          {/* LIVE GRID CONTAINER (WITH SVG HIGHLIGHT PILLS MATCHING IMAGE 1) */}
          <div
            ref={previewContainerRef}
            className="p-4 bg-white rounded-2xl border border-amber-100 shadow-inner flex flex-col items-center justify-center relative select-none overflow-hidden"
          >
            {/* GRID DISPLAY */}
            <div
              className="relative inline-block"
              style={{
                fontFamily: 'ui-sans-serif, system-ui, sans-serif',
              }}
            >
              {/* SVG HIGHLIGHT CAPSULES OVERLAY */}
              {showSolutions && (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none z-10"
                  style={{ overflow: 'visible' }}
                >
                  {gridResult.placedWords.map((placedWord, idx) => {
                    const cellSize = 28; // matching cell dimensions in pixels
                    const gap = 4;
                    const step = cellSize + gap;
                    const padding = 4; // container padding offset

                    const x1 = padding + placedWord.start.c * step + cellSize / 2;
                    const y1 = padding + placedWord.start.r * step + cellSize / 2;
                    const x2 = padding + placedWord.end.c * step + cellSize / 2;
                    const y2 = padding + placedWord.end.r * step + cellSize / 2;

                    const color = HIGHLIGHT_COLORS[idx % HIGHLIGHT_COLORS.length];

                    return (
                      <line
                        key={idx}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={color.bg}
                        strokeWidth={cellSize * 0.88}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>
              )}

              {/* GRID CELLS MATRIX */}
              <div
                className="grid p-1"
                style={{
                  gridTemplateColumns: `repeat(${gridResult.size}, 28px)`,
                  gap: '4px'
                }}
              >
                {gridResult.grid.map((row, r) =>
                  row.map((letter, c) => {
                    if (letter === null) {
                      return (
                        <div
                          key={`${r}-${c}`}
                          className="w-7 h-7 pointer-events-none opacity-0"
                        />
                      );
                    }

                    if (letter === '') {
                      const style = EMPTY_CELL_STYLES[emptyCellColor] || EMPTY_CELL_STYLES.amber;
                      return (
                        <div
                          key={`${r}-${c}`}
                          title={`Case inutile (Ligne ${r + 1}, Col ${c + 1})`}
                          className={`w-7 h-7 rounded-lg border ${style.bgClass} ${style.borderClass} flex items-center justify-center transition-colors z-10 shadow-2xs`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-black/10" />
                        </div>
                      );
                    }

                    const hiddenWordItem = showSolutions ? gridResult.hiddenWordCells.find(h => h.r === r && h.c === c) : null;
                    const isHiddenWordCell = !!hiddenWordItem;

                    return (
                      <div
                        key={`${r}-${c}`}
                        className={`w-7 h-7 flex items-center justify-center font-bold text-sm text-slate-900 transition-colors z-20 relative ${
                          letterCase === 'lower' ? 'lowercase' : 'uppercase'
                        } ${
                          isHiddenWordCell
                            ? 'text-sky-950 font-black bg-white rounded-full border-2 border-sky-400 shadow-xs ring-2 ring-sky-100 scale-105'
                            : ''
                        }`}
                      >
                        {letter}
                        {isHiddenWordCell && (
                          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-sky-600 text-white rounded-full text-[8px] font-black flex items-center justify-center shadow-2xs">
                            {(hiddenWordItem?.index ?? 0) + 1}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* PLACED WORDS LIST FOR PNG EXPORT */}
            <div className="mt-4 pt-3 border-t border-slate-100 w-full">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-2 text-center">
                Mots à trouver ({gridResult.placedWords.length}) :
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-lg mx-auto">
                {gridResult.placedWords.map((p, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 bg-amber-50/80 border border-amber-200/80 rounded-lg text-xs font-extrabold text-slate-800 shadow-2xs"
                  >
                    {p.originalWord}
                  </span>
                ))}
              </div>
            </div>

            {/* HIDDEN WORD STATUS IN PREVIEW */}
            {gridResult.hiddenWord && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 w-full text-center">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-700">
                  Solution cachée :
                </div>
                <div className="font-mono font-black text-sm text-purple-950 tracking-widest mt-0.5">
                  {gridResult.hiddenWord}
                </div>
              </div>
            )}

            {/* WATERMARK FOOTER AT BOTTOM RIGHT */}
            <div className="mt-4 pt-2.5 border-t border-slate-100 w-full flex items-center justify-between text-[10px] text-slate-400 font-semibold">
              <span>The Snail's Gazette</span>
              <span className="font-extrabold text-slate-700">
                Tous droits réservés à Sticky and kawaii
              </span>
            </div>
          </div>

          {/* TOGGLE WORD LIST ACCORDION (IMAGE 1 "AFFICHER LA LISTE DE MOTS") */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowWordsListInPreview(!showWordsListInPreview)}
              className="w-full py-2 bg-white/80 hover:bg-white border border-amber-200/80 rounded-xl text-center text-xs font-mono font-extrabold uppercase text-slate-700 flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-2xs"
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showWordsListInPreview ? 'rotate-180' : ''}`} />
              <span>{showWordsListInPreview ? 'MASQUER LA LISTE DE MOTS' : 'AFFICHER LA LISTE DE MOTS'}</span>
            </button>

              {showWordsListInPreview && (
                <div className="mt-2 p-3 bg-white/70 rounded-xl border border-amber-200/60 space-y-3">
                  <div>
                    <div className="text-[10px] font-mono font-extrabold uppercase text-slate-500 mb-1.5 flex items-center justify-between">
                      <span>{clueMode === 'definitions' ? 'Définitions & Énigmes générées' : 'Mots placés'} ({gridResult.placedWords.length}) :</span>
                      {clueMode === 'definitions' && (
                        <span className="text-[9px] font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                          Mots masqués aux joueurs
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {gridResult.placedWords.map((p, i) => {
                        const m = wordMedia[p.originalWord] || {};
                        const mediaType = m.type || (m.imageUrl ? 'image' : m.audioUrl ? 'audio' : 'text');
                        return (
                          <div
                            key={i}
                            className="p-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 shadow-2xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                                  {i + 1}
                                </span>
                                <span className="font-extrabold text-slate-900">{p.originalWord}</span>
                                {clueMode === 'definitions' && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded border border-purple-200">
                                    {mediaType === 'image' ? '🖼️ Image' : mediaType === 'audio' ? '🎵 Audio' : '📝 Texte'}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-mono text-slate-500">
                                L.{p.start.r + 1}, C.{p.start.c + 1} ({p.direction})
                              </span>
                            </div>

                            {clueMode === 'definitions' && (
                              <div className="pl-6 text-[11px] text-slate-600 flex items-center gap-2">
                                {mediaType === 'image' && m.imageUrl && (
                                  <img src={m.imageUrl} alt="Aperçu" className="w-7 h-7 rounded object-cover border border-sky-300" referrerPolicy="no-referrer" />
                                )}
                                {mediaType === 'audio' && m.audioUrl && (
                                  <button
                                    type="button"
                                    onClick={() => togglePlayAudio(`prev_${i}`, m.audioUrl!)}
                                    className="px-2 py-0.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded border border-purple-200 text-[10px] flex items-center gap-1 cursor-pointer"
                                  >
                                    <Volume2 className="w-3 h-3" />
                                    <span>Écouter</span>
                                  </button>
                                )}
                                <span className="italic truncate">
                                  {m.text || m.definition || m.hint || "(Définition non renseignée)"}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {gridResult.hiddenWord && (
                    <div className="pt-2 border-t border-slate-100">
                      <div className="text-[10px] font-mono font-extrabold uppercase text-purple-700 mb-1">
                        Emplacement du mot caché ({gridResult.hiddenWord}) :
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {gridResult.hiddenWordCells.map((h, i) => (
                          <div
                            key={i}
                            className="px-2 py-0.5 bg-purple-50 border border-purple-200 rounded text-[11px] font-mono font-bold text-purple-900 flex items-center justify-between"
                          >
                            <span>Lettre <strong>{h.letter}</strong> ({i + 1})</span>
                            <span className="text-[10px] text-purple-600">L.{h.r + 1}, C.{h.c + 1}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

        </div>

      </div>

      {/* OFFSCREEN PRINTABLE / PNG EXPORT CONTAINER (FORMAT A4 / A5) */}
      <div className="overflow-hidden h-0 w-0 opacity-0 pointer-events-none">
        <div
          ref={offscreenExportRef}
          className={`${
            exportFormat === 'a5'
              ? 'w-[595px] p-5 space-y-4 bg-white text-slate-900 font-sans border border-stone-300'
              : 'w-[800px] p-8 space-y-6 bg-white text-slate-900 font-sans border border-stone-300'
          }`}
          style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}
        >
          {/* HEADER FICHE */}
          <div className="flex items-center justify-between border-b-2 border-amber-300 pb-3">
            <div className="flex items-center gap-3">
              <div className={`${exportFormat === 'a5' ? 'w-10 h-10 text-xl' : 'w-12 h-12 text-2xl'} rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold shadow-xs`}>
                🐌
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-amber-700 uppercase tracking-wider block">The Snail's Gazette</span>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                    exportFormat === 'a5'
                      ? 'bg-rose-100 text-rose-800 border border-rose-200'
                      : 'bg-stone-100 text-stone-700 border border-stone-200'
                  }`}>
                    {exportFormat === 'a5' ? 'Format A5 (Carnet)' : 'Format A4'}
                  </span>
                </div>
                <h1 className={`${exportFormat === 'a5' ? 'text-xl' : 'text-2xl'} font-black text-slate-900 tracking-tight leading-tight`}>
                  {gameTitle || 'Mots Mêlés'}
                </h1>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-bold text-slate-500">
                {gridResult.placedWords.length} mots à retrouver
              </span>
            </div>
          </div>

          {/* GRID DISPLAY */}
          <div className="flex justify-center p-3 bg-stone-50 rounded-2xl border border-stone-200">
            <div
              className="grid gap-1"
              style={{
                gridTemplateColumns: `repeat(${gridResult.size}, ${exportFormat === 'a5' ? '24px' : '30px'})`
              }}
            >
              {gridResult.grid.map((row, rIdx) =>
                row.map((letter, cIdx) => (
                  <div
                    key={`ws-ed-print-${rIdx}-${cIdx}`}
                    className={`${
                      exportFormat === 'a5' ? 'w-6 h-6 text-xs' : 'w-7.5 h-7.5 text-sm'
                    } flex items-center justify-center font-bold bg-white text-slate-900 rounded-md border border-stone-200 shadow-2xs select-none`}
                  >
                    {letter || ''}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* PLACED WORDS LIST */}
          <div className={`${exportFormat === 'a5' ? 'p-3' : 'p-4'} bg-white rounded-2xl border border-stone-200 space-y-2`}>
            <span className="text-xs font-black uppercase text-slate-800 tracking-wider block">
              Mots à chercher :
            </span>
            <div className={`grid ${exportFormat === 'a5' ? 'grid-cols-3 gap-1.5' : 'grid-cols-4 gap-2'} text-center`}>
              {gridResult.placedWords.map((p, idx) => (
                <div
                  key={`ws-ed-w-${idx}`}
                  className={`${exportFormat === 'a5' ? 'py-1 px-2 text-[11px]' : 'py-1.5 px-2.5 text-xs'} bg-amber-50/70 rounded-lg border border-amber-200/80 font-extrabold text-slate-800`}
                >
                  {p.originalWord}
                </div>
              ))}
            </div>
          </div>

          {/* WATERMARK FOOTER */}
          <div className="text-center pt-2 border-t border-stone-200 text-[10px] font-semibold text-slate-500">
            The Snail's Gazette • Format {exportFormat.toUpperCase()} ({exportFormat === 'a5' ? '148×210 mm Carnet' : '210×297 mm'}) • Tous droits réservés à Sticky and Kawaii
          </div>
        </div>
      </div>

    </div>
  );
};

// Direction Arrow Button
const DirectionButton: React.FC<{
  dir: WordSearchDirection;
  active: boolean;
  onClick: () => void;
}> = ({ dir, active, onClick }) => {
  const arrows: Record<WordSearchDirection, string> = {
    NW: '↖',
    N: '↑',
    NE: '↗',
    W: '←',
    E: '→',
    SW: '↙',
    S: '↓',
    SE: '↘',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Direction ${dir}`}
      className={`w-12 h-12 rounded-xl text-lg font-extrabold flex items-center justify-center cursor-pointer transition-all border ${
        active
          ? 'bg-[#EAF7F0] border-[#A8DEC0] text-[#1E7245] shadow-2xs hover:bg-[#DDF2E6]'
          : 'bg-white border-slate-200 text-slate-300 hover:bg-slate-50'
      }`}
    >
      {arrows[dir]}
    </button>
  );
};
