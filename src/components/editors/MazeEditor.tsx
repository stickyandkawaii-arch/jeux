import React, { useState, useEffect, useMemo } from 'react';
import {
  Compass,
  Palette,
  Sparkles,
  Play,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Trash2,
  SlidersHorizontal,
  KeyRound,
  Flag,
  Clock,
  EyeOff,
  GitBranch,
  Zap,
  Ban,
  Star,
  Save,
  Copy,
  Download,
  Smartphone,
  Monitor,
  Layers,
  Wand2,
  Image as ImageIcon,
} from 'lucide-react';
import {
  MazeData,
  MazeDifficulty,
  MAZE_DIFFICULTIES,
  MAZE_DIFFICULTY_META,
  MazeVisualAsset,
  MazeTextureConfig,
  MazeThemeConfig,
  MazeMechanicsConfig,
  MazeAmbientEffectId,
  DEFAULT_VALBRUME_MAZE_DATA,
  DEFAULT_MAZE_THEME,
  DEFAULT_MAZE_MECHANICS,
  parseAndValidateMazeData,
  generateVerifiedMaze,
  randomSeed,
} from '../../utils/mazeEngine';
import {
  MAZE_THEME_PRESETS,
  MAZE_WALL_STYLES,
  MAZE_PATH_STYLES,
  MAZE_DECOR_STYLES,
  MAZE_TRAIL_STYLES,
  MAZE_FOG_STYLES,
  MAZE_BORDER_STYLES,
  MAZE_AMBIENT_EFFECTS_META,
  CustomSavedMazeTheme,
  loadCustomMazeThemes,
  saveCustomMazeThemes,
  exportMazeThemesToJson,
  parseImportedMazeThemesJson,
  createAmbientEffects,
} from '../../utils/mazeThemes';
import {
  MAZE_SVG_LIBRARY,
  MAZE_BUILT_IN_ICONS,
  MazeAssetBadge,
} from '../../utils/mazeAssets';
import { MazePlayer } from '../players/MazePlayer';

interface MazeEditorProps {
  data: any;
  setData: (data: any) => void;
  title?: string;
}

// Reusable Hex + Color Picker input
const HexColorInput: React.FC<{
  label: string;
  value: string;
  onChange: (hex: string) => void;
}> = ({ label, value, onChange }) => {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#1E3354';
  return (
    <label className="flex items-center justify-between gap-2 text-xs font-bold text-[#4A5A54] bg-white px-2.5 py-1.5 rounded-xl border border-[#DFD5C3]">
      <span className="truncate">{label}</span>
      <span className="flex items-center gap-1.5 shrink-0">
        <input
          type="color"
          value={safeHex}
          onChange={(e) => onChange(e.target.value)}
          className="w-6 h-6 rounded cursor-pointer border border-[#D4C7B2] bg-transparent p-0"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => {
            const v = e.target.value.trim();
            if (/^#[0-9a-fA-F]{0,6}$/.test(v)) onChange(v);
          }}
          className="w-[70px] px-1.5 py-0.5 bg-[#FAF6EE] border border-[#E2D8C5] rounded text-[11px] font-mono text-[#1D3B31]"
        />
      </span>
    </label>
  );
};

// Reusable Asset Picker (38 Kawaii SVG + 12 Built-in Icons + PNG/WebP/SVG Upload + Scale & Offset)
const AssetPickerPanel: React.FC<{
  label: string;
  asset: MazeVisualAsset;
  onChange: (next: MazeVisualAsset) => void;
  allowClear?: boolean;
  onClear?: () => void;
}> = ({ label, asset, onChange, allowClear = false, onClear }) => {
  const [tab, setTab] = useState<'svg' | 'icon' | 'image'>(
    asset.kind === 'image' ? 'image' : asset.kind === 'icon' ? 'icon' : 'svg'
  );
  const [customUrl, setCustomUrl] = useState(asset.kind === 'image' ? asset.value : '');
  const [svgSearch, setSvgSearch] = useState('');

  const filteredSvgs = useMemo(() => {
    const q = svgSearch.trim().toLowerCase();
    if (!q) return MAZE_SVG_LIBRARY;
    return MAZE_SVG_LIBRARY.filter(
      (s) => s.label.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)
    );
  }, [svgSearch]);

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomUrl(reader.result);
        onChange({
          ...asset,
          kind: 'image',
          value: reader.result,
          scale: asset.scale ?? 1,
          offsetX: asset.offsetX ?? 0,
          offsetY: asset.offsetY ?? 0,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-3.5 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 bg-white border border-[#D4C7B2] rounded-xl flex items-center justify-center shrink-0">
            <MazeAssetBadge asset={asset} size={28} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#1D3B31] truncate">{label}</p>
            <p className="text-[11px] text-[#5C534A] truncate">
              {asset.kind === 'svg'
                ? `SVG local : ${MAZE_SVG_LIBRARY.find((s) => s.id === asset.value)?.label || asset.value}`
                : asset.kind === 'icon'
                ? 'Icône intégrée'
                : 'Image personnalisée (PNG/WebP/SVG)'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {allowClear && onClear && (
            <button
              type="button"
              onClick={onClear}
              className="p-1.5 bg-white hover:bg-red-50 border border-red-200 text-red-700 rounded-lg cursor-pointer"
              title="Revenir au rendu par défaut"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="inline-flex bg-white border border-[#D4C7B2] rounded-lg p-0.5 text-[11px] font-bold">
            {(['svg', 'icon', 'image'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  tab === t ? 'bg-[#21463A] text-white' : 'text-[#4A5A54]'
                }`}
              >
                {t === 'svg' ? 'SVG' : t === 'icon' ? 'Icônes' : 'Image'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'svg' && (
        <div className="space-y-2">
          <input
            type="text"
            value={svgSearch}
            onChange={(e) => setSvgSearch(e.target.value)}
            placeholder="Filtrer (ex: enveloppe, beffroi, renard, sapin...)"
            className="w-full px-2.5 py-1.5 bg-white border border-[#DFD5C3] rounded-lg text-xs text-[#1D3B31]"
          />
          <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-40 overflow-y-auto p-1.5 bg-white rounded-xl border border-[#E6DEC8]">
            {filteredSvgs.map((item) => {
              const active = asset.kind === 'svg' && asset.value === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...asset,
                      kind: 'svg',
                      value: item.id,
                    })
                  }
                  className={`p-1.5 rounded-lg border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform hover:scale-105 ${
                    active
                      ? 'bg-[#EEF6F3] border-[#21463A] ring-2 ring-[#21463A]/30'
                      : 'bg-transparent border-transparent hover:border-[#D4C7B2]'
                  }`}
                  title={item.label}
                >
                  <MazeAssetBadge asset={{ kind: 'svg', value: item.id }} size={24} />
                  <span className="text-[9px] text-[#4A5A54] font-semibold truncate w-full text-center">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'icon' && (
        <div className="space-y-2">
          <div className="grid grid-cols-6 gap-1.5 p-1.5 bg-white rounded-xl border border-[#E6DEC8]">
            {MAZE_BUILT_IN_ICONS.map((ic) => {
              const active = asset.kind === 'icon' && asset.value === ic.id;
              return (
                <button
                  key={ic.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...asset,
                      kind: 'icon',
                      value: ic.id,
                      color:
                        asset.kind === 'icon' ? asset.color || ic.defaultColor : ic.defaultColor,
                    })
                  }
                  className={`p-1.5 rounded-lg border flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EEF6F3] border-[#21463A]'
                      : 'bg-transparent border-transparent hover:bg-[#FAF6EE]'
                  }`}
                  title={ic.label}
                >
                  <MazeAssetBadge
                    asset={{ kind: 'icon', value: ic.id, color: ic.defaultColor }}
                    size={22}
                  />
                  <span className="text-[9px] font-semibold text-[#4A5A54] truncate max-w-full">
                    {ic.label}
                  </span>
                </button>
              );
            })}
          </div>
          {asset.kind === 'icon' && (
            <HexColorInput
              label="Couleur de l’icône"
              value={asset.color || '#21463A'}
              onChange={(hex) => onChange({ ...asset, color: hex })}
            />
          )}
        </div>
      )}

      {tab === 'image' && (
        <div className="space-y-2 bg-white p-3 rounded-xl border border-[#E6DEC8]">
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3 py-1.5 bg-[#21463A] hover:bg-[#1D3B31] text-white rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Importer PNG / WebP / SVG</span>
              <input
                type="file"
                accept="image/png,image/webp,image/svg+xml,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="Ou colle une URL d’image..."
              className="flex-1 px-2.5 py-1.5 bg-[#FAF6EE] border border-[#D4C7B2] rounded-lg text-xs text-[#1D3B31]"
            />
            <button
              type="button"
              onClick={() => {
                if (customUrl.trim()) {
                  onChange({ ...asset, kind: 'image', value: customUrl.trim() });
                }
              }}
              className="px-3 py-1.5 bg-[#B82E3D] text-white rounded-lg text-xs font-bold cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Scale & Position fine-tuning for any visual asset */}
      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#E6DEC8]">
        <label className="text-[10px] font-bold text-[#5C534A]">
          Taille ({Math.round((asset.scale ?? 1) * 100)}%)
          <input
            type="range"
            min={50}
            max={160}
            value={Math.round((asset.scale ?? 1) * 100)}
            onChange={(e) => onChange({ ...asset, scale: Number(e.target.value) / 100 })}
            className="w-full accent-[#21463A]"
          />
        </label>
        <label className="text-[10px] font-bold text-[#5C534A]">
          Décal. X ({asset.offsetX ?? 0}%)
          <input
            type="range"
            min={-40}
            max={40}
            value={asset.offsetX ?? 0}
            onChange={(e) => onChange({ ...asset, offsetX: Number(e.target.value) })}
            className="w-full accent-[#21463A]"
          />
        </label>
        <label className="text-[10px] font-bold text-[#5C534A]">
          Décal. Y ({asset.offsetY ?? 0}%)
          <input
            type="range"
            min={-40}
            max={40}
            value={asset.offsetY ?? 0}
            onChange={(e) => onChange({ ...asset, offsetY: Number(e.target.value) })}
            className="w-full accent-[#21463A]"
          />
        </label>
      </div>
    </div>
  );
};

// Custom Texture uploader (for walls or paths with tile/cell fit, scale, opacity)
const TextureUploadCard: React.FC<{
  label: string;
  texture?: MazeTextureConfig;
  onChange: (next?: MazeTextureConfig) => void;
}> = ({ label, texture, onChange }) => {
  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({
          imageUrl: reader.result,
          fit: texture?.fit || 'tile',
          scale: texture?.scale ?? 1,
          offsetX: texture?.offsetX ?? 0,
          offsetY: texture?.offsetY ?? 0,
          opacity: texture?.opacity ?? 1,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="p-3 bg-white border border-[#DFD5C3] rounded-xl space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold text-[#1D3B31] inline-flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-[#C99A3B]" />
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          <label className="px-2.5 py-1 bg-[#21463A] hover:bg-[#1D3B31] text-white rounded-full text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
            <Upload className="w-3 h-3" />
            <span>Importer PNG/WebP/SVG</span>
            <input
              type="file"
              accept="image/png,image/webp,image/svg+xml,image/jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = '';
              }}
            />
          </label>
          {texture?.imageUrl && (
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="p-1 bg-red-50 border border-red-200 text-red-700 rounded-lg cursor-pointer"
              title="Retirer la texture"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {texture?.imageUrl && (
        <div className="grid grid-cols-3 gap-2 pt-1 text-[10px] font-bold text-[#5C534A]">
          <label>
            Répétition
            <select
              value={texture.fit}
              onChange={(e) =>
                onChange({ ...texture, fit: e.target.value as 'tile' | 'cell' })
              }
              className="mt-0.5 w-full px-1.5 py-1 bg-[#FAF6EE] border border-[#D4C7B2] rounded text-[11px]"
            >
              <option value="tile">Mosaïque continue</option>
              <option value="cell">Par case</option>
            </select>
          </label>
          <label>
            Échelle ({Math.round((texture.scale ?? 1) * 100)}%)
            <input
              type="range"
              min={40}
              max={200}
              value={Math.round((texture.scale ?? 1) * 100)}
              onChange={(e) => onChange({ ...texture, scale: Number(e.target.value) / 100 })}
              className="w-full accent-[#21463A]"
            />
          </label>
          <label>
            Opacité ({Math.round((texture.opacity ?? 1) * 100)}%)
            <input
              type="range"
              min={20}
              max={100}
              value={Math.round((texture.opacity ?? 1) * 100)}
              onChange={(e) => onChange({ ...texture, opacity: Number(e.target.value) / 100 })}
              className="w-full accent-[#21463A]"
            />
          </label>
        </div>
      )}
    </div>
  );
};

export const MazeEditor: React.FC<MazeEditorProps> = ({ data, setData, title }) => {
  const initialConfig = useMemo(() => {
    if (!data || Object.keys(data).length === 0) {
      return parseAndValidateMazeData(DEFAULT_VALBRUME_MAZE_DATA, { title }).normalizedData;
    }
    return parseAndValidateMazeData(data, { title }).normalizedData;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [activeTab, setActiveTab] = useState<'general' | 'theme' | 'mechanics' | 'preview'>(
    'theme'
  );
  const [themeSubTab, setThemeSubTab] = useState<'presets' | 'assets' | 'surfaces' | 'effects'>(
    'presets'
  );

  const [generationMode, setGenerationMode] = useState<'random' | 'fixed'>(
    initialConfig.generationMode
  );
  const [fixedSeed, setFixedSeed] = useState<number>(initialConfig.fixedSeed);
  const [enabledDifficulties, setEnabledDifficulties] = useState<MazeDifficulty[]>(
    initialConfig.enabledDifficulties
  );
  const [defaultDifficulty, setDefaultDifficulty] = useState<MazeDifficulty>(
    initialConfig.defaultDifficulty
  );
  const [introText, setIntroText] = useState<string>(initialConfig.introText);
  const [victoryTitle, setVictoryTitle] = useState<string>(initialConfig.victoryTitle);
  const [victoryText, setVictoryText] = useState<string>(initialConfig.victoryText);
  const [theme, setTheme] = useState<MazeThemeConfig>(
    initialConfig.theme || { ...DEFAULT_MAZE_THEME }
  );
  const [mechanics, setMechanics] = useState<MazeMechanicsConfig>(
    initialConfig.mechanics || { ...DEFAULT_MAZE_MECHANICS }
  );
  const [customGrid, setCustomGrid] = useState<number[][] | undefined>(
    initialConfig.mazeGrid
  );
  const [customStartPos, setCustomStartPos] = useState(initialConfig.startPos);
  const [customGoalPos, setCustomGoalPos] = useState(initialConfig.goalPos);
  const [previewDifficulty, setPreviewDifficulty] = useState<MazeDifficulty>(
    initialConfig.defaultDifficulty
  );
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [verifyTrigger, setVerifyTrigger] = useState(0);

  // Personal Theme Library
  const [savedThemes, setSavedThemes] = useState<CustomSavedMazeTheme[]>(() =>
    loadCustomMazeThemes()
  );
  const [newThemeName, setNewThemeName] = useState('');
  const [libraryNotice, setLibraryNotice] = useState<string | null>(null);

  const flashLibraryNotice = (msg: string) => {
    setLibraryNotice(msg);
    window.setTimeout(() => setLibraryNotice(null), 2800);
  };

  // Build current MazeData object cleanly
  const currentMazeData: MazeData = useMemo(() => {
    const out: MazeData = {
      version: 2,
      generationMode,
      fixedSeed,
      defaultDifficulty: enabledDifficulties.includes(defaultDifficulty)
        ? defaultDifficulty
        : enabledDifficulties[0] || 'medium',
      enabledDifficulties:
        enabledDifficulties.length > 0 ? enabledDifficulties : ['easy', 'medium', 'hard', 'expert'],
      introText,
      victoryTitle,
      victoryText,
      theme,
      mechanics,
    };
    if (customGrid && customStartPos && customGoalPos) {
      out.mazeGrid = customGrid;
      out.startPos = customStartPos;
      out.goalPos = customGoalPos;
    }
    return out;
  }, [
    generationMode,
    fixedSeed,
    defaultDifficulty,
    enabledDifficulties,
    introText,
    victoryTitle,
    victoryText,
    theme,
    mechanics,
    customGrid,
    customStartPos,
    customGoalPos,
  ]);

  // Sync upward to GameCreator
  useEffect(() => {
    setData(currentMazeData);
  }, [currentMazeData, setData]);

  // Automatic solvability verification across all enabled difficulties
  const verificationReports = useMemo(() => {
    return (enabledDifficulties.length > 0 ? enabledDifficulties : MAZE_DIFFICULTIES).map(
      (diff) => {
        const seed =
          (fixedSeed + MAZE_DIFFICULTIES.indexOf(diff) * 104729 + verifyTrigger * 97) >>> 0;
        const layout = generateVerifiedMaze(diff, mechanics, seed);
        return {
          diff,
          meta: MAZE_DIFFICULTY_META[diff],
          solvable: layout.solvable,
          optimalMoves: layout.optimalMoves,
          junctions: layout.metrics.junctionCount,
          deadEnds: layout.metrics.deadEndCount,
          maxDeadEndDepth: layout.metrics.maxDeadEndDepth,
          turns: layout.metrics.turnCountOnOptimal,
        };
      }
    );
  }, [enabledDifficulties, mechanics, fixedSeed, verifyTrigger]);

  const allSolvable = verificationReports.every((r) => r.solvable);

  const toggleDifficulty = (diff: MazeDifficulty) => {
    setEnabledDifficulties((prev) => {
      if (prev.includes(diff)) {
        if (prev.length <= 1) return prev;
        return prev.filter((d) => d !== diff);
      }
      return MAZE_DIFFICULTIES.filter((d) => d === diff || prev.includes(d));
    });
  };

  const handleBgImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setTheme((t) => ({ ...t, backgroundImageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  // Personal Theme Library actions
  const handleSaveCustomTheme = () => {
    const clean = newThemeName.trim() || `Thème perso ${savedThemes.length + 1}`;
    const now = Date.now();
    const entry: CustomSavedMazeTheme = {
      id: `custom_theme_${now}`,
      name: clean,
      createdAt: now,
      updatedAt: now,
      theme: JSON.parse(JSON.stringify(theme)),
    };
    const next = [entry, ...savedThemes];
    setSavedThemes(next);
    saveCustomMazeThemes(next);
    setNewThemeName('');
    flashLibraryNotice(`Thème « ${clean} » enregistré dans ta bibliothèque.`);
  };

  const handleDuplicateCustomTheme = (item: CustomSavedMazeTheme) => {
    const now = Date.now();
    const copy: CustomSavedMazeTheme = {
      id: `custom_theme_${now}`,
      name: `${item.name} (copie)`,
      createdAt: now,
      updatedAt: now,
      theme: JSON.parse(JSON.stringify(item.theme)),
    };
    const next = [copy, ...savedThemes];
    setSavedThemes(next);
    saveCustomMazeThemes(next);
    flashLibraryNotice(`Thème « ${copy.name} » dupliqué.`);
  };

  const handleOverwriteCustomTheme = (id: string) => {
    const next = savedThemes.map((t) =>
      t.id === id ? { ...t, updatedAt: Date.now(), theme: JSON.parse(JSON.stringify(theme)) } : t
    );
    setSavedThemes(next);
    saveCustomMazeThemes(next);
    flashLibraryNotice('Thème mis à jour avec tes réglages actuels.');
  };

  const handleDeleteCustomTheme = (id: string) => {
    const next = savedThemes.filter((t) => t.id !== id);
    setSavedThemes(next);
    saveCustomMazeThemes(next);
    flashLibraryNotice('Thème supprimé.');
  };

  const handleExportCustomThemes = () => {
    const listToExport =
      savedThemes.length > 0
        ? savedThemes
        : [{ id: `current_${Date.now()}`, name: 'Thème actuel', savedAt: Date.now(), theme }];
    const json = exportMazeThemesToJson(listToExport);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `themes_labyrinthe_sticky_kawaii.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCustomThemesFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const parsed = parseImportedMazeThemesJson(reader.result);
        if (parsed.length === 0) {
          flashLibraryNotice('Aucun thème valide détecté dans ce fichier JSON.');
          return;
        }
        const next = [...parsed, ...savedThemes];
        setSavedThemes(next);
        saveCustomMazeThemes(next);
        flashLibraryNotice(`${parsed.length} thème(s) importé(s) !`);
      }
    };
    reader.readAsText(file);
  };

  const toggleAmbientEffect = (id: MazeAmbientEffectId, enabled: boolean) => {
    setTheme((prev) => {
      const fx = createAmbientEffects(prev.ambientEffects);
      fx[id] = { ...fx[id], enabled };
      return { ...prev, ambientEffects: fx };
    });
  };

  const setAmbientIntensity = (id: MazeAmbientEffectId, intensity: number) => {
    setTheme((prev) => {
      const fx = createAmbientEffects(prev.ambientEffects);
      fx[id] = { ...fx[id], intensity };
      return { ...prev, ambientEffects: fx };
    });
  };

  return (
    <div className="bg-white border-2 border-[#C99A3B]/45 rounded-3xl overflow-hidden shadow-xs text-left">
      {/* EDITOR HEADER & SUB-TABS */}
      <div className="bg-[#FAF6EE] border-b border-[#E2D8C5] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-editorial text-lg font-bold text-[#1D3B31]">
                Studio Labyrinthe & Personnalisation Graphique
              </h3>
              <p className="text-xs text-[#4A5A54]">
                12 univers illustrés, textures & sprites sur mesure, 8 effets d’ambiance, 4 difficultés et aperçu en direct.
              </p>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
              allSolvable ? 'text-emerald-800' : 'text-red-700'
            }`}
          >
            {allSolvable ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>4 niveaux vérifiés solvables</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-red-600" />
                <span>Vérification requise</span>
              </>
            )}
          </div>
        </div>

        {/* TOP NAVIGATION TABS */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'theme', label: 'Personnalisation graphique', icon: Palette },
            { id: 'general', label: 'Histoire & Difficultés', icon: SlidersHorizontal },
            { id: 'mechanics', label: 'Mécaniques (8)', icon: Sparkles },
            { id: 'preview', label: 'Test grand format', icon: Play },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#21463A] text-[#FAF6EE]'
                    : 'bg-white text-[#21463A] border border-[#D4C7B2] hover:bg-[#F2EAD8]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB CONTENT */}
      <div className="p-4 sm:p-6 space-y-6">
        {/* ============================================================
            TAB 1: FULL GRAPHICAL CUSTOMIZATION STUDIO + LIVE PREVIEW
        ============================================================ */}
        {activeTab === 'theme' && (
          <div className="space-y-5">
            {/* LIVE REAL-TIME PREVIEW BAR (ALWAYS VISIBLE IN THEME STUDIO) */}
            <div className="p-4 bg-[#FAF6EE] border border-[#C99A3B]/45 rounded-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Play className="w-4 h-4 text-[#B82E3D]" />
                  <span className="text-xs font-extrabold text-[#1D3B31]">
                    Aperçu en temps réel (conserve thème & illustrations sur les 4 niveaux)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {MAZE_DIFFICULTIES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setPreviewDifficulty(d)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                        previewDifficulty === d
                          ? 'bg-[#21463A] text-white'
                          : 'bg-white text-[#21463A] border border-[#D4C7B2] hover:bg-[#F2EAD8]'
                      }`}
                    >
                      {MAZE_DIFFICULTY_META[d].label} ({MAZE_DIFFICULTY_META[d].size}×
                      {MAZE_DIFFICULTY_META[d].size})
                    </button>
                  ))}
                  <div className="inline-flex bg-white border border-[#D4C7B2] rounded-full p-0.5 ml-1">
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('desktop')}
                      className={`p-1 rounded-full cursor-pointer ${
                        previewViewport === 'desktop'
                          ? 'bg-[#B82E3D] text-white'
                          : 'text-[#4A5A54]'
                      }`}
                      title="Aperçu ordinateur"
                    >
                      <Monitor className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('mobile')}
                      className={`p-1 rounded-full cursor-pointer ${
                        previewViewport === 'mobile'
                          ? 'bg-[#B82E3D] text-white'
                          : 'text-[#4A5A54]'
                      }`}
                      title="Aperçu mobile"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div
                className={`mx-auto transition-all ${
                  previewViewport === 'mobile' ? 'max-w-[375px]' : 'w-full'
                }`}
              >
                <MazePlayer
                  gameId="maze_live_studio_preview"
                  gameData={currentMazeData}
                  title={title || 'Aperçu du labyrinthe'}
                  description={introText || 'Aperçu en temps réel.'}
                  onComplete={() => {}}
                  previewDifficulty={previewDifficulty}
                  autoStart
                />
              </div>
            </div>

            {/* SUB-TABS INSIDE GRAPHICAL STUDIO */}
            <div className="flex flex-wrap gap-1.5 border-b border-[#E6DEC8] pb-3">
              {[
                { id: 'presets', label: '12 Thèmes & Bibliothèque perso', icon: Palette },
                { id: 'assets', label: 'Personnage, Arrivée & Objets', icon: ImageIcon },
                { id: 'surfaces', label: 'Murs, Chemins, Fond & Bordures', icon: Layers },
                { id: 'effects', label: 'Effets d’ambiance (8), Trace & Brouillard', icon: Wand2 },
              ].map((st) => {
                const Icon = st.icon;
                const active = themeSubTab === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setThemeSubTab(st.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#B82E3D] text-white'
                        : 'bg-[#FAF6EE] text-[#1D3B31] border border-[#DFD5C3] hover:bg-[#EFE7D8]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>

            {/* SUB-TAB A: 12 CURATED THEMES + PERSONAL LIBRARY */}
            {themeSubTab === 'presets' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-extrabold text-[#1D3B31]">
                    Bibliothèque de 12 thèmes graphiques prédéfinis (clic pour appliquer)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {MAZE_THEME_PRESETS.map((preset) => {
                      const active = theme.presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setTheme((prev) => ({
                              ...preset.theme,
                              ambientEffects: createAmbientEffects(preset.theme.ambientEffects),
                              // Preserve custom uploaded background if user added one
                              backgroundImageUrl: prev.backgroundImageUrl || '',
                            }))
                          }
                          className={`p-3 rounded-2xl border text-left cursor-pointer transition-all flex items-start gap-3 ${
                            active
                              ? 'bg-[#EEF6F3] border-[#21463A] ring-2 ring-[#21463A]/20'
                              : 'bg-[#FAF6EE] border-[#E2D8C5] hover:bg-white'
                          }`}
                        >
                          <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                            <div className="flex -space-x-1">
                              <span
                                className="w-5 h-5 rounded-full border border-white shadow-2xs"
                                style={{ backgroundColor: preset.swatches[0] }}
                              />
                              <span
                                className="w-5 h-5 rounded-full border border-white shadow-2xs"
                                style={{ backgroundColor: preset.swatches[1] }}
                              />
                              <span
                                className="w-5 h-5 rounded-full border border-white shadow-2xs"
                                style={{ backgroundColor: preset.swatches[2] }}
                              />
                            </div>
                            <div className="flex items-center gap-1 pt-0.5">
                              <MazeAssetBadge asset={preset.theme.playerAsset} size={18} />
                              <MazeAssetBadge asset={preset.theme.goalAsset} size={18} />
                            </div>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#1D3B31] truncate">
                              {preset.name}
                            </p>
                            <p className="text-[11px] text-[#5C534A] leading-snug mt-0.5">
                              {preset.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* PERSONAL THEME LIBRARY */}
                <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-[#1D3B31]">
                        Ta bibliothèque personnelle de thèmes
                      </p>
                      <p className="text-[11px] text-[#5C534A]">
                        Enregistre ton ambiance actuelle pour la réutiliser, la dupliquer ou l’exporter en JSON.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleExportCustomThemes}
                        className="px-2.5 py-1.5 bg-white hover:bg-[#F2EAD8] border border-[#D4C7B2] text-[#1D3B31] rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        Exporter JSON
                      </button>
                      <label className="px-2.5 py-1.5 bg-white hover:bg-[#F2EAD8] border border-[#D4C7B2] text-[#1D3B31] rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Upload className="w-3 h-3" />
                        Importer JSON
                        <input
                          type="file"
                          accept="application/json,.json"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleImportCustomThemesFile(f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newThemeName}
                      onChange={(e) => setNewThemeName(e.target.value)}
                      placeholder="Nom de ton thème personnalisé (ex : Valbrume Hiver 2026)..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 bg-white border border-[#D4C7B2] rounded-xl text-xs text-[#1D3B31]"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCustomTheme}
                      className="px-3.5 py-1.5 bg-[#21463A] hover:bg-[#1D3B31] text-white rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-[#F3D27A]" />
                      Enregistrer le thème actuel
                    </button>
                  </div>

                  {libraryNotice && (
                    <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900">
                      {libraryNotice}
                    </div>
                  )}

                  {savedThemes.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {savedThemes.map((st) => (
                        <div
                          key={st.id}
                          className="p-2.5 bg-white border border-[#DFD5C3] rounded-xl flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setTheme({
                                ...st.theme,
                                ambientEffects: createAmbientEffects(st.theme.ambientEffects),
                              });
                              flashLibraryNotice(`Thème « ${st.name} » appliqué.`);
                            }}
                            className="flex items-center gap-2 min-w-0 text-left cursor-pointer flex-1"
                          >
                            <span
                              className="w-5 h-5 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: st.theme.wallColor }}
                            />
                            <span className="text-xs font-extrabold text-[#1D3B31] truncate">
                              {st.name}
                            </span>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOverwriteCustomTheme(st.id)}
                              className="p-1.5 hover:bg-[#FAF6EE] rounded-lg text-[#21463A] cursor-pointer"
                              title="Mettre à jour avec le thème actuel"
                            >
                              <Save className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateCustomTheme(st)}
                              className="p-1.5 hover:bg-[#FAF6EE] rounded-lg text-[#4A5A54] cursor-pointer"
                              title="Dupliquer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomTheme(st.id)}
                              className="p-1.5 hover:bg-red-50 rounded-lg text-red-600 cursor-pointer"
                              title="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB B: PLAYER, GOAL, COLLECTIBLES, KEYS, DOORS, OBSTACLES & DECOR ASSETS */}
            {themeSubTab === 'assets' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <AssetPickerPanel
                    label="Personnage ou objet à déplacer"
                    asset={theme.playerAsset}
                    onChange={(next) => setTheme((t) => ({ ...t, playerAsset: next }))}
                  />
                  <AssetPickerPanel
                    label="Destination (Arrivée)"
                    asset={theme.goalAsset}
                    onChange={(next) => setTheme((t) => ({ ...t, goalAsset: next }))}
                  />
                  <AssetPickerPanel
                    label="Objets à collecter"
                    asset={mechanics.collectibles.asset || { kind: 'svg', value: 'star' }}
                    onChange={(next) =>
                      setMechanics((m) => ({
                        ...m,
                        collectibles: { ...m.collectibles, asset: next },
                      }))
                    }
                  />
                  <AssetPickerPanel
                    label="Élément décoratif sur les murs (optionnel)"
                    asset={theme.decorAsset || { kind: 'svg', value: 'snowflake' }}
                    onChange={(next) =>
                      setTheme((t) => ({
                        ...t,
                        decorAsset: next,
                        decorStyle: t.decorStyle === 'none' ? 'snowflakes' : t.decorStyle,
                        decorDensity: t.decorDensity || 40,
                      }))
                    }
                    allowClear={Boolean(theme.decorAsset?.value)}
                    onClear={() => setTheme((t) => ({ ...t, decorAsset: undefined }))}
                  />
                  <AssetPickerPanel
                    label="Clés personnalisées (optionnel)"
                    asset={theme.keyAsset || { kind: 'svg', value: 'key' }}
                    onChange={(next) => setTheme((t) => ({ ...t, keyAsset: next }))}
                    allowClear={Boolean(theme.keyAsset?.value)}
                    onClear={() => setTheme((t) => ({ ...t, keyAsset: undefined }))}
                  />
                  <AssetPickerPanel
                    label="Portes verrouillées personnalisées (optionnel)"
                    asset={theme.doorAsset || { kind: 'svg', value: 'door' }}
                    onChange={(next) => setTheme((t) => ({ ...t, doorAsset: next }))}
                    allowClear={Boolean(theme.doorAsset?.value)}
                    onClear={() => setTheme((t) => ({ ...t, doorAsset: undefined }))}
                  />
                  <AssetPickerPanel
                    label="Obstacles personnalisés (optionnel)"
                    asset={theme.obstacleAsset || { kind: 'svg', value: 'rock' }}
                    onChange={(next) => setTheme((t) => ({ ...t, obstacleAsset: next }))}
                    allowClear={Boolean(theme.obstacleAsset?.value)}
                    onClear={() => setTheme((t) => ({ ...t, obstacleAsset: undefined }))}
                  />
                </div>
              </div>
            )}

            {/* SUB-TAB C: WALLS, PATHS, BACKGROUND, BORDERS, CORNERS & DECOR */}
            {themeSubTab === 'surfaces' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* WALLS */}
                  <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3">
                    <p className="text-xs font-extrabold text-[#1D3B31]">Murs (Couleurs, Texture & Relief)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <HexColorInput
                        label="Couleur murs"
                        value={theme.wallColor}
                        onChange={(hex) => setTheme((t) => ({ ...t, wallColor: hex }))}
                      />
                      <HexColorInput
                        label="Accent / Neige"
                        value={theme.wallAccentColor || '#E5F0FB'}
                        onChange={(hex) => setTheme((t) => ({ ...t, wallAccentColor: hex }))}
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                      {MAZE_WALL_STYLES.map((ws) => (
                        <button
                          key={ws.id}
                          type="button"
                          onClick={() => setTheme((t) => ({ ...t, wallStyle: ws.id }))}
                          className={`p-2 rounded-xl border text-left cursor-pointer ${
                            theme.wallStyle === ws.id
                              ? 'bg-white border-[#21463A] ring-1 ring-[#21463A]'
                              : 'bg-white/60 border-[#D4C7B2] hover:bg-white'
                          }`}
                        >
                          <p className="text-[11px] font-bold text-[#1D3B31] leading-tight">
                            {ws.label}
                          </p>
                          <p className="text-[10px] text-[#5C534A] truncate">{ws.desc}</p>
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="text-[11px] font-bold text-[#4A5A54]">
                        Arrondi murs ({theme.wallRadius ?? 3}px)
                        <input
                          type="range"
                          min={0}
                          max={12}
                          value={theme.wallRadius ?? 3}
                          onChange={(e) =>
                            setTheme((t) => ({ ...t, wallRadius: Number(e.target.value) }))
                          }
                          className="w-full accent-[#21463A]"
                        />
                      </label>
                      <label className="text-[11px] font-bold text-[#4A5A54]">
                        Ombre / Relief
                        <select
                          value={theme.wallElevation || 'medium'}
                          onChange={(e) =>
                            setTheme((t) => ({ ...t, wallElevation: e.target.value as any }))
                          }
                          className="mt-1 w-full px-2 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs"
                        >
                          <option value="none">Plat (sans ombre)</option>
                          <option value="soft">Doux</option>
                          <option value="medium">Moyen</option>
                          <option value="strong">Prononcé</option>
                        </select>
                      </label>
                    </div>
                    <TextureUploadCard
                      label="Texture personnalisée des murs"
                      texture={theme.wallTexture}
                      onChange={(next) => setTheme((t) => ({ ...t, wallTexture: next }))}
                    />
                  </div>

                  {/* PATHS */}
                  <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3">
                    <p className="text-xs font-extrabold text-[#1D3B31]">Chemins (Couleurs & Sols)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <HexColorInput
                        label="Couleur chemin"
                        value={theme.pathColor}
                        onChange={(hex) => setTheme((t) => ({ ...t, pathColor: hex }))}
                      />
                      <HexColorInput
                        label="Accent sol"
                        value={theme.pathAccentColor || '#DCE8F5'}
                        onChange={(hex) => setTheme((t) => ({ ...t, pathAccentColor: hex }))}
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                      {MAZE_PATH_STYLES.map((ps) => (
                        <button
                          key={ps.id}
                          type="button"
                          onClick={() => setTheme((t) => ({ ...t, pathStyle: ps.id }))}
                          className={`p-2 rounded-xl border text-left cursor-pointer ${
                            theme.pathStyle === ps.id
                              ? 'bg-white border-[#21463A] ring-1 ring-[#21463A]'
                              : 'bg-white/60 border-[#D4C7B2] hover:bg-white'
                          }`}
                        >
                          <p className="text-[11px] font-bold text-[#1D3B31] leading-tight">
                            {ps.label}
                          </p>
                          <p className="text-[10px] text-[#5C534A] truncate">{ps.desc}</p>
                        </button>
                      ))}
                    </div>
                    <TextureUploadCard
                      label="Texture personnalisée des chemins"
                      texture={theme.pathTexture}
                      onChange={(next) => setTheme((t) => ({ ...t, pathTexture: next }))}
                    />
                  </div>
                </div>

                {/* BORDERS, CORNERS & DECORATIONS */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3">
                    <p className="text-xs font-extrabold text-[#1D3B31]">Bordures & Cadre du plateau</p>
                    <div className="grid grid-cols-2 gap-2">
                      <HexColorInput
                        label="Bordure"
                        value={theme.borderColor || '#C99A3B'}
                        onChange={(hex) => setTheme((t) => ({ ...t, borderColor: hex }))}
                      />
                      <label className="text-[11px] font-bold text-[#4A5A54] bg-white px-2.5 py-1.5 rounded-xl border border-[#DFD5C3] flex items-center justify-between">
                        <span>Style</span>
                        <select
                          value={theme.borderStyle || 'solid'}
                          onChange={(e) =>
                            setTheme((t) => ({ ...t, borderStyle: e.target.value as any }))
                          }
                          className="bg-transparent text-xs font-bold text-[#1D3B31]"
                        >
                          {MAZE_BORDER_STYLES.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] font-bold text-[#4A5A54]">
                        Épaisseur ({theme.borderWidth ?? 3}px)
                        <input
                          type="range"
                          min={0}
                          max={10}
                          value={theme.borderWidth ?? 3}
                          onChange={(e) =>
                            setTheme((t) => ({ ...t, borderWidth: Number(e.target.value) }))
                          }
                          className="w-full accent-[#21463A]"
                        />
                      </label>
                      <label className="text-[11px] font-bold text-[#4A5A54]">
                        Arrondi cadre ({theme.boardRadius ?? 14}px)
                        <input
                          type="range"
                          min={0}
                          max={28}
                          value={theme.boardRadius ?? 14}
                          onChange={(e) =>
                            setTheme((t) => ({ ...t, boardRadius: Number(e.target.value) }))
                          }
                          className="w-full accent-[#21463A]"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3">
                    <p className="text-xs font-extrabold text-[#1D3B31]">Éléments décoratifs sur les murs</p>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] font-bold text-[#4A5A54]">
                        Motif décoratif
                        <select
                          value={theme.decorStyle || 'none'}
                          onChange={(e) =>
                            setTheme((t) => ({ ...t, decorStyle: e.target.value as any }))
                          }
                          className="mt-1 w-full px-2.5 py-1.5 bg-white border border-[#D4C7B2] rounded-xl text-xs"
                        >
                          {MAZE_DECOR_STYLES.map((ds) => (
                            <option key={ds.id} value={ds.id}>
                              {ds.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[11px] font-bold text-[#4A5A54]">
                        Densité ({theme.decorDensity ?? 35}%)
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={theme.decorDensity ?? 35}
                          onChange={(e) =>
                            setTheme((t) => ({ ...t, decorDensity: Number(e.target.value) }))
                          }
                          className="mt-2 w-full accent-[#21463A]"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* BACKGROUND COLOR & OPTIONAL IMAGE */}
                <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs font-extrabold text-[#1D3B31]">
                      Couleur et image de fond facultative
                    </p>
                    <div className="w-56">
                      <HexColorInput
                        label="Couleur fond"
                        value={theme.backgroundColor}
                        onChange={(hex) => setTheme((t) => ({ ...t, backgroundColor: hex }))}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 bg-[#21463A] hover:bg-[#1D3B31] text-white rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Importer une image de fond</span>
                      <input
                        type="file"
                        accept="image/png,image/webp,image/svg+xml,image/jpeg"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleBgImageUpload(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <input
                      type="url"
                      value={theme.backgroundImageUrl || ''}
                      onChange={(e) =>
                        setTheme((t) => ({ ...t, backgroundImageUrl: e.target.value }))
                      }
                      placeholder="Ou colle une URL d’image de fond..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 bg-white border border-[#D4C7B2] rounded-lg text-xs text-[#1D3B31]"
                    />
                    {theme.backgroundImageUrl && (
                      <button
                        type="button"
                        onClick={() => setTheme((t) => ({ ...t, backgroundImageUrl: '' }))}
                        className="p-1.5 bg-white border border-red-200 text-red-700 rounded-lg cursor-pointer"
                        title="Supprimer l’image de fond"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {theme.backgroundImageUrl && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] font-bold text-[#4A5A54]">
                      <label>
                        Cadrage
                        <select
                          value={theme.backgroundFit || 'cover'}
                          onChange={(e) =>
                            setTheme((t) => ({ ...t, backgroundFit: e.target.value as any }))
                          }
                          className="mt-1 w-full px-2 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs"
                        >
                          <option value="cover">Couvrir</option>
                          <option value="contain">Contenir</option>
                          <option value="tile">Mosaïque</option>
                        </select>
                      </label>
                      <label>
                        Opacité ({Math.round((theme.backgroundOpacity ?? 0.25) * 100)}%)
                        <input
                          type="range"
                          min={5}
                          max={95}
                          value={Math.round((theme.backgroundOpacity ?? 0.25) * 100)}
                          onChange={(e) =>
                            setTheme((t) => ({
                              ...t,
                              backgroundOpacity: Number(e.target.value) / 100,
                            }))
                          }
                          className="w-full accent-[#21463A]"
                        />
                      </label>
                      <label>
                        Zoom ({Math.round((theme.backgroundScale ?? 1) * 100)}%)
                        <input
                          type="range"
                          min={50}
                          max={180}
                          value={Math.round((theme.backgroundScale ?? 1) * 100)}
                          onChange={(e) =>
                            setTheme((t) => ({
                              ...t,
                              backgroundScale: Number(e.target.value) / 100,
                            }))
                          }
                          className="w-full accent-[#21463A]"
                        />
                      </label>
                      <label>
                        Position Y ({theme.backgroundOffsetY ?? 0}%)
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={theme.backgroundOffsetY ?? 0}
                          onChange={(e) =>
                            setTheme((t) => ({
                              ...t,
                              backgroundOffsetY: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#21463A]"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB D: 8 AMBIENT EFFECTS + TRAIL + FOG + GLOW */}
            {themeSubTab === 'effects' && (
              <div className="space-y-4">
                {/* 8 OPTIONAL AMBIENT EFFECTS */}
                <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3">
                  <div>
                    <p className="text-xs font-extrabold text-[#1D3B31]">
                      8 effets d’ambiance légers et facultatifs (adaptés mobile & réduction de mouvement)
                    </p>
                    <p className="text-[11px] text-[#5C534A]">
                      Active un ou plusieurs effets indépendants et ajuste leur intensité en direct.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {MAZE_AMBIENT_EFFECTS_META.map((fxMeta) => {
                      const entry = theme.ambientEffects?.[fxMeta.id] || {
                        enabled: false,
                        intensity: 50,
                      };
                      return (
                        <div
                          key={fxMeta.id}
                          className={`p-3 rounded-xl border space-y-2 transition-colors ${
                            entry.enabled
                              ? 'bg-white border-[#21463A] ring-1 ring-[#21463A]/20'
                              : 'bg-white/60 border-[#DFD5C3]'
                          }`}
                        >
                          <label className="flex items-start justify-between gap-2 cursor-pointer">
                            <div>
                              <p className="text-xs font-extrabold text-[#1D3B31]">
                                {fxMeta.label}
                              </p>
                              <p className="text-[10px] text-[#5C534A]">{fxMeta.desc}</p>
                            </div>
                            <input
                              type="checkbox"
                              checked={entry.enabled}
                              onChange={(e) => toggleAmbientEffect(fxMeta.id, e.target.checked)}
                              className="w-4 h-4 accent-[#21463A] mt-0.5"
                            />
                          </label>
                          {entry.enabled && (
                            <label className="block text-[10px] font-bold text-[#4A5A54]">
                              Intensité ({entry.intensity}%)
                              <input
                                type="range"
                                min={10}
                                max={100}
                                value={entry.intensity}
                                onChange={(e) =>
                                  setAmbientIntensity(fxMeta.id, Number(e.target.value))
                                }
                                className="w-full accent-[#21463A]"
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* TRAIL, FOG & GLOW */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Trail */}
                  <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                    <p className="text-xs font-extrabold text-[#1D3B31]">Trace du joueur</p>
                    <HexColorInput
                      label="Couleur trace"
                      value={theme.trailColor || '#C99A3B'}
                      onChange={(hex) => setTheme((t) => ({ ...t, trailColor: hex }))}
                    />
                    <label className="block text-[11px] font-bold text-[#4A5A54]">
                      Style de trace
                      <select
                        value={theme.trailStyle || 'dots'}
                        onChange={(e) =>
                          setTheme((t) => ({ ...t, trailStyle: e.target.value as any }))
                        }
                        className="mt-1 w-full px-2.5 py-1.5 bg-white border border-[#D4C7B2] rounded-xl text-xs"
                      >
                        {MAZE_TRAIL_STYLES.map((ts) => (
                          <option key={ts.id} value={ts.id}>
                            {ts.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[11px] font-bold text-[#4A5A54]">
                      Opacité ({Math.round((theme.trailOpacity ?? 0.32) * 100)}%)
                      <input
                        type="range"
                        min={10}
                        max={85}
                        value={Math.round((theme.trailOpacity ?? 0.32) * 100)}
                        onChange={(e) =>
                          setTheme((t) => ({ ...t, trailOpacity: Number(e.target.value) / 100 }))
                        }
                        className="w-full accent-[#21463A]"
                      />
                    </label>
                  </div>

                  {/* Fog */}
                  <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                    <p className="text-xs font-extrabold text-[#1D3B31]">Brouillard de découverte</p>
                    <HexColorInput
                      label="Couleur brouillard"
                      value={theme.fogColor || '#142620'}
                      onChange={(hex) => setTheme((t) => ({ ...t, fogColor: hex }))}
                    />
                    <label className="block text-[11px] font-bold text-[#4A5A54]">
                      Style du brouillard
                      <select
                        value={theme.fogStyle || 'mist'}
                        onChange={(e) =>
                          setTheme((t) => ({ ...t, fogStyle: e.target.value as any }))
                        }
                        className="mt-1 w-full px-2.5 py-1.5 bg-white border border-[#D4C7B2] rounded-xl text-xs"
                      >
                        {MAZE_FOG_STYLES.map((fs) => (
                          <option key={fs.id} value={fs.id}>
                            {fs.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[11px] font-bold text-[#4A5A54]">
                      Opacité ({Math.round((theme.fogOpacity ?? 0.94) * 100)}%)
                      <input
                        type="range"
                        min={55}
                        max={100}
                        value={Math.round((theme.fogOpacity ?? 0.94) * 100)}
                        onChange={(e) =>
                          setTheme((t) => ({ ...t, fogOpacity: Number(e.target.value) / 100 }))
                        }
                        className="w-full accent-[#21463A]"
                      />
                    </label>
                  </div>

                  {/* Glow */}
                  <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                    <label className="flex items-center justify-between text-xs font-extrabold text-[#1D3B31] cursor-pointer">
                      <span>Halo lumineux (joueur & sortie)</span>
                      <input
                        type="checkbox"
                        checked={theme.glowEnabled !== false}
                        onChange={(e) =>
                          setTheme((t) => ({ ...t, glowEnabled: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#21463A]"
                      />
                    </label>
                    <HexColorInput
                      label="Couleur halo"
                      value={theme.glowColor || '#F3D27A'}
                      onChange={(hex) => setTheme((t) => ({ ...t, glowColor: hex }))}
                    />
                    <label className="block text-[11px] font-bold text-[#4A5A54]">
                      Intensité ({theme.glowIntensity ?? 55}%)
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={theme.glowIntensity ?? 55}
                        onChange={(e) =>
                          setTheme((t) => ({ ...t, glowIntensity: Number(e.target.value) }))
                        }
                        className="w-full accent-[#21463A]"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            TAB 2: GENERAL, STORY & DIFFICULTIES
        ============================================================ */}
        {activeTab === 'general' && (
          <div className="space-y-5">
            {customGrid && (
              <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold text-amber-950">
                    Grille personnalisée active ({customGrid.length} × {customGrid[0]?.length})
                  </p>
                  <p className="text-[11px] text-amber-900">
                    Cette grille importée reste jouable. Tu peux aussi la retirer pour utiliser uniquement les 4 niveaux générés intelligemment.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomGrid(undefined);
                    setCustomStartPos(undefined);
                    setCustomGoalPos(undefined);
                  }}
                  className="px-3 py-1.5 bg-white hover:bg-amber-100 border border-amber-400 text-amber-950 rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Retirer la grille fixe
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-[#1D3B31]">
                  Texte d’introduction (commun aux 4 niveaux)
                </label>
                <textarea
                  rows={3}
                  value={introText}
                  onChange={(e) => setIntroText(e.target.value)}
                  placeholder="Plonge le joueur dans l’ambiance de ton labyrinthe..."
                  className="w-full px-3.5 py-2.5 bg-[#FAF6EE] border border-[#D4C7B2] rounded-xl text-xs sm:text-sm text-[#1D3B31] focus:outline-none focus:border-[#21463A]"
                />
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-[#1D3B31]">
                    Titre de victoire (repli interne)
                  </label>
                  <input
                    type="text"
                    value={victoryTitle}
                    onChange={(e) => setVictoryTitle(e.target.value)}
                    placeholder="Sortie atteinte !"
                    className="w-full px-3.5 py-2 bg-[#FAF6EE] border border-[#D4C7B2] rounded-xl text-xs sm:text-sm text-[#1D3B31]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-[#1D3B31]">
                    Texte de conclusion rapide
                  </label>
                  <textarea
                    rows={2}
                    value={victoryText}
                    onChange={(e) => setVictoryText(e.target.value)}
                    placeholder="Texte affiché lorsque le joueur atteint la destination..."
                    className="w-full px-3.5 py-2 bg-[#FAF6EE] border border-[#D4C7B2] rounded-xl text-xs sm:text-sm text-[#1D3B31]"
                  />
                </div>
              </div>
            </div>

            {/* GENERATION MODE */}
            <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3">
              <p className="text-xs font-extrabold text-[#1D3B31]">
                Mode de génération du parcours
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setGenerationMode('random')}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                    generationMode === 'random'
                      ? 'bg-white border-[#21463A] ring-2 ring-[#21463A]/20'
                      : 'bg-white/60 border-[#D4C7B2] hover:bg-white'
                  }`}
                >
                  <p className="text-xs font-extrabold text-[#1D3B31]">
                    Nouveau parcours à chaque partie
                  </p>
                  <p className="text-[11px] text-[#5C534A] mt-0.5">
                    Génère un labyrinthe inédit et vérifié à chaque nouvelle tentative.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setGenerationMode('fixed')}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                    generationMode === 'fixed'
                      ? 'bg-white border-[#21463A] ring-2 ring-[#21463A]/20'
                      : 'bg-white/60 border-[#D4C7B2] hover:bg-white'
                  }`}
                >
                  <p className="text-xs font-extrabold text-[#1D3B31]">
                    Parcours fixe (identique pour tous)
                  </p>
                  <p className="text-[11px] text-[#5C534A] mt-0.5">
                    Chaque niveau conserve toujours exactement le même tracé déterministe.
                  </p>
                </button>
              </div>

              {generationMode === 'fixed' && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs font-bold text-[#4A5A54]">
                    Graine du parcours fixe :
                  </span>
                  <input
                    type="number"
                    value={fixedSeed}
                    onChange={(e) => setFixedSeed(Math.max(1, Number(e.target.value) || 1))}
                    className="w-32 px-2.5 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs font-mono font-bold text-[#1D3B31]"
                  />
                  <button
                    type="button"
                    onClick={() => setFixedSeed(randomSeed())}
                    className="px-3 py-1 bg-[#21463A] text-white rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Nouvelle graine
                  </button>
                </div>
              )}
            </div>

            {/* ENABLED DIFFICULTIES */}
            <div className="space-y-2.5">
              <p className="text-xs font-extrabold text-[#1D3B31]">
                Niveaux de difficulté proposés au joueur
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {MAZE_DIFFICULTIES.map((diff) => {
                  const meta = MAZE_DIFFICULTY_META[diff];
                  const active = enabledDifficulties.includes(diff);
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => toggleDifficulty(diff)}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        active
                          ? 'bg-[#EEF6F3] border-[#21463A] text-[#1D3B31]'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold">{meta.label}</span>
                        <span className="text-[11px] font-bold tabular-nums">
                          {meta.size}×{meta.size}
                        </span>
                      </div>
                      <p className="text-[11px] mt-1 opacity-85">{meta.timeEstimate}</p>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 pt-1 text-xs">
                <span className="font-bold text-[#4A5A54]">Niveau par défaut :</span>
                <select
                  value={defaultDifficulty}
                  onChange={(e) => setDefaultDifficulty(e.target.value as MazeDifficulty)}
                  className="px-2.5 py-1 bg-[#FAF6EE] border border-[#D4C7B2] rounded-lg text-xs font-bold text-[#1D3B31]"
                >
                  {enabledDifficulties.map((d) => (
                    <option key={d} value={d}>
                      {MAZE_DIFFICULTY_META[d].label} ({MAZE_DIFFICULTY_META[d].size}×
                      {MAZE_DIFFICULTY_META[d].size})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 3: 8 OPTIONAL MECHANICS + AUTOMATIC SOLVABILITY CHECK
        ============================================================ */}
        {activeTab === 'mechanics' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* 1. COLLECTIBLES */}
              <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-extrabold text-[#1D3B31]">
                    <Star className="w-4 h-4 text-[#C99A3B]" />
                    Objets à récupérer avant la sortie
                  </span>
                  <input
                    type="checkbox"
                    checked={mechanics.collectibles.enabled}
                    onChange={(e) =>
                      setMechanics((m) => ({
                        ...m,
                        collectibles: { ...m.collectibles, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#21463A]"
                  />
                </label>
                {mechanics.collectibles.enabled && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="text-[11px] font-bold text-[#4A5A54]">
                      Nombre (1 à 6)
                      <input
                        type="number"
                        min={1}
                        max={6}
                        value={mechanics.collectibles.count}
                        onChange={(e) =>
                          setMechanics((m) => ({
                            ...m,
                            collectibles: {
                              ...m.collectibles,
                              count: Math.min(6, Math.max(1, Number(e.target.value) || 1)),
                            },
                          }))
                        }
                        className="mt-1 w-full px-2.5 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs"
                      />
                    </label>
                    <label className="text-[11px] font-bold text-[#4A5A54]">
                      Nom des objets
                      <input
                        type="text"
                        value={mechanics.collectibles.label || 'Objets'}
                        onChange={(e) =>
                          setMechanics((m) => ({
                            ...m,
                            collectibles: { ...m.collectibles, label: e.target.value },
                          }))
                        }
                        className="mt-1 w-full px-2.5 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* 2. KEYS & DOORS */}
              <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-extrabold text-[#1D3B31]">
                    <KeyRound className="w-4 h-4 text-[#B82E3D]" />
                    Clés ouvrant des portes verrouillées
                  </span>
                  <input
                    type="checkbox"
                    checked={mechanics.keysAndDoors.enabled}
                    onChange={(e) =>
                      setMechanics((m) => ({
                        ...m,
                        keysAndDoors: { ...m.keysAndDoors, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#21463A]"
                  />
                </label>
                {mechanics.keysAndDoors.enabled && (
                  <label className="block text-[11px] font-bold text-[#4A5A54] pt-1">
                    Paires clé/porte (1 à 3) :
                    <input
                      type="number"
                      min={1}
                      max={3}
                      value={mechanics.keysAndDoors.pairs}
                      onChange={(e) =>
                        setMechanics((m) => ({
                          ...m,
                          keysAndDoors: {
                            ...m.keysAndDoors,
                            pairs: Math.min(3, Math.max(1, Number(e.target.value) || 1)),
                          },
                        }))
                      }
                      className="ml-2 w-16 px-2 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs"
                    />
                  </label>
                )}
              </div>

              {/* 3. SECRET PASSAGES */}
              <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-extrabold text-[#1D3B31]">
                    <GitBranch className="w-4 h-4 text-[#C99A3B]" />
                    Passages secrets (raccourcis cachés)
                  </span>
                  <input
                    type="checkbox"
                    checked={mechanics.secretPassages.enabled}
                    onChange={(e) =>
                      setMechanics((m) => ({
                        ...m,
                        secretPassages: { ...m.secretPassages, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#21463A]"
                  />
                </label>
                {mechanics.secretPassages.enabled && (
                  <label className="block text-[11px] font-bold text-[#4A5A54] pt-1">
                    Nombre de passages (1 à 6) :
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={mechanics.secretPassages.count}
                      onChange={(e) =>
                        setMechanics((m) => ({
                          ...m,
                          secretPassages: {
                            ...m.secretPassages,
                            count: Math.min(6, Math.max(1, Number(e.target.value) || 1)),
                          },
                        }))
                      }
                      className="ml-2 w-16 px-2 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs"
                    />
                  </label>
                )}
              </div>

              {/* 4. TELEPORTERS */}
              <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-extrabold text-[#1D3B31]">
                    <Zap className="w-4 h-4 text-purple-600" />
                    Téléporteurs (portails reliés)
                  </span>
                  <input
                    type="checkbox"
                    checked={mechanics.teleporters.enabled}
                    onChange={(e) =>
                      setMechanics((m) => ({
                        ...m,
                        teleporters: { ...m.teleporters, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#21463A]"
                  />
                </label>
                {mechanics.teleporters.enabled && (
                  <label className="block text-[11px] font-bold text-[#4A5A54] pt-1">
                    Paires de portails (1 à 3) :
                    <input
                      type="number"
                      min={1}
                      max={3}
                      value={mechanics.teleporters.pairs}
                      onChange={(e) =>
                        setMechanics((m) => ({
                          ...m,
                          teleporters: {
                            ...m.teleporters,
                            pairs: Math.min(3, Math.max(1, Number(e.target.value) || 1)),
                          },
                        }))
                      }
                      className="ml-2 w-16 px-2 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs"
                    />
                  </label>
                )}
              </div>

              {/* 5. FOG OF WAR */}
              <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-extrabold text-[#1D3B31]">
                    <EyeOff className="w-4 h-4 text-[#21463A]" />
                    Brouillard de découverte progressif
                  </span>
                  <input
                    type="checkbox"
                    checked={mechanics.fogOfWar.enabled}
                    onChange={(e) =>
                      setMechanics((m) => ({
                        ...m,
                        fogOfWar: { ...m.fogOfWar, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#21463A]"
                  />
                </label>
                {mechanics.fogOfWar.enabled && (
                  <label className="block text-[11px] font-bold text-[#4A5A54] pt-1">
                    Rayon de vision ({mechanics.fogOfWar.visionRadius} cases) :
                    <input
                      type="range"
                      min={2}
                      max={6}
                      value={mechanics.fogOfWar.visionRadius}
                      onChange={(e) =>
                        setMechanics((m) => ({
                          ...m,
                          fogOfWar: {
                            ...m.fogOfWar,
                            visionRadius: Number(e.target.value),
                          },
                        }))
                      }
                      className="ml-2 align-middle accent-[#21463A]"
                    />
                  </label>
                )}
              </div>

              {/* 6. CHECKPOINTS */}
              <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-extrabold text-[#1D3B31]">
                    <Flag className="w-4 h-4 text-emerald-600" />
                    Points de sauvegarde
                  </span>
                  <input
                    type="checkbox"
                    checked={mechanics.checkpoints.enabled}
                    onChange={(e) =>
                      setMechanics((m) => ({
                        ...m,
                        checkpoints: { ...m.checkpoints, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#21463A]"
                  />
                </label>
                {mechanics.checkpoints.enabled && (
                  <label className="block text-[11px] font-bold text-[#4A5A54] pt-1">
                    Nombre de repères (1 à 4) :
                    <input
                      type="number"
                      min={1}
                      max={4}
                      value={mechanics.checkpoints.count}
                      onChange={(e) =>
                        setMechanics((m) => ({
                          ...m,
                          checkpoints: {
                            ...m.checkpoints,
                            count: Math.min(4, Math.max(1, Number(e.target.value) || 1)),
                          },
                        }))
                      }
                      className="ml-2 w-16 px-2 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs"
                    />
                  </label>
                )}
              </div>

              {/* 7. OBSTACLES */}
              <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-extrabold text-[#1D3B31]">
                    <Ban className="w-4 h-4 text-amber-700" />
                    Obstacles obligeant à un détour
                  </span>
                  <input
                    type="checkbox"
                    checked={mechanics.obstacles.enabled}
                    onChange={(e) =>
                      setMechanics((m) => ({
                        ...m,
                        obstacles: { ...m.obstacles, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#21463A]"
                  />
                </label>
                {mechanics.obstacles.enabled && (
                  <label className="block text-[11px] font-bold text-[#4A5A54] pt-1">
                    Nombre d’obstacles (1 à 8) :
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={mechanics.obstacles.count}
                      onChange={(e) =>
                        setMechanics((m) => ({
                          ...m,
                          obstacles: {
                            ...m.obstacles,
                            count: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                          },
                        }))
                      }
                      className="ml-2 w-16 px-2 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs"
                    />
                  </label>
                )}
              </div>

              {/* 8. TIMED MODE */}
              <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-extrabold text-[#1D3B31]">
                    <Clock className="w-4 h-4 text-[#B82E3D]" />
                    Mode chronométré
                  </span>
                  <input
                    type="checkbox"
                    checked={mechanics.timedMode.enabled}
                    onChange={(e) =>
                      setMechanics((m) => ({
                        ...m,
                        timedMode: { ...m.timedMode, enabled: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-[#21463A]"
                  />
                </label>
                {mechanics.timedMode.enabled && (
                  <label className="block text-[11px] font-bold text-[#4A5A54] pt-1">
                    Temps limite en secondes (0 = adapté auto par niveau) :
                    <input
                      type="number"
                      min={0}
                      max={3600}
                      value={mechanics.timedMode.timeLimitSeconds}
                      onChange={(e) =>
                        setMechanics((m) => ({
                          ...m,
                          timedMode: {
                            ...m.timedMode,
                            timeLimitSeconds: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="mt-1 w-28 px-2 py-1 bg-white border border-[#D4C7B2] rounded-lg text-xs block"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* SOLVABILITY MATRIX */}
            <div className="p-4 bg-[#FAF6EE] border border-[#E2D8C5] rounded-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#1D3B31]">
                  Vérification automatique de complexité et solvabilité
                </p>
                <button
                  type="button"
                  onClick={() => setVerifyTrigger((v) => v + 1)}
                  className="px-3 py-1 bg-[#21463A] text-white rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Recalculer un échantillon
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {verificationReports.map((rep) => (
                  <div
                    key={rep.diff}
                    className="p-3 bg-white border border-[#DFD5C3] rounded-xl text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-extrabold text-[#1D3B31]">
                      <span>
                        {rep.meta.label} ({rep.meta.size}×{rep.meta.size})
                      </span>
                      {rep.solvable ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-red-600" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#5C534A]">
                      Optimal : <b>{rep.optimalMoves}</b> pas · Virages : <b>{rep.turns}</b>
                    </p>
                    <p className="text-[11px] text-[#5C534A]">
                      Carrefours : <b>{rep.junctions}</b> · Impasses : <b>{rep.deadEnds}</b>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            TAB 4: FULL-SCREEN INTERACTIVE TEST
        ============================================================ */}
        {activeTab === 'preview' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {MAZE_DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPreviewDifficulty(d)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      previewDifficulty === d
                        ? 'bg-[#21463A] text-white'
                        : 'bg-[#FAF6EE] text-[#21463A] border border-[#D4C7B2]'
                    }`}
                  >
                    {MAZE_DIFFICULTY_META[d].label} ({MAZE_DIFFICULTY_META[d].size}×
                    {MAZE_DIFFICULTY_META[d].size})
                  </button>
                ))}
              </div>
            </div>

            <MazePlayer
              gameId="maze_editor_full_preview"
              gameData={currentMazeData}
              title={title || 'Test interactif du labyrinthe'}
              description={introText || 'Teste ton labyrinthe en conditions réelles.'}
              onComplete={() => {}}
              previewDifficulty={previewDifficulty}
              autoStart
            />
          </div>
        )}
      </div>
    </div>
  );
};
