import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  SlidersHorizontal,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Upload,
  Image as ImageIcon,
  X,
  Code2,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import {
  LogigrammeData,
  LogigrammeDifficulty,
  LogigrammeConstraint,
  EntityRef,
  LOGIGRAMME_DIFFICULTIES,
  LOGIGRAMME_DIFFICULTY_META,
  DEFAULT_VALBRUME_LOGIGRAMME,
  SolverVerificationResult,
  normalizeLogigrammeData,
  verifyAllEnabledDifficulties,
  buildEmptySolution,
} from '../utils/logigrammeSolver';
import { LogigrammePlayer } from './players/LogigrammePlayer';
import { compressImageFileToDataUrl } from '../utils/imageUpload';

interface LogigrammeGeneratorProps {
  initialGame?: any;
  data?: any;
  setData?: (data: any) => void;
  title?: string;
  onTitleChange?: (value: string) => void;
  description?: string;
  onDescriptionChange?: (value: string) => void;
  logigrammeCategories?: any[];
  setLogigrammeCategories?: (categories: any[]) => void;
  logigrammeClues?: string[];
  setLogigrammeClues?: (clues: string[]) => void;
  renderLogigrammeGrid?: () => React.ReactNode;
}

const CONSTRAINT_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'none', label: 'Aucune (texte libre non vérifié)' },
  { value: 'equals', label: 'Égalité (A = B)' },
  { value: 'not_equals', label: 'Exclusion (A ≠ B)' },
  { value: 'before', label: 'Avant (A avant B)' },
  { value: 'after', label: 'Après (A après B)' },
  { value: 'immediately_before', label: 'Immédiatement avant (A juste avant B)' },
  { value: 'immediately_after', label: 'Immédiatement après (A juste après B)' },
  { value: 'exact_offset', label: 'Écart exact (A = B + écart)' },
  { value: 'between', label: 'Entre deux (Premier < Cible < Second)' },
  { value: 'either_or_pair', label: 'Alternative exclusive (Entre A et B, l’un = C, l’autre = D)' },
  { value: 'implies', label: 'Condition logique (Si… Alors… — JSON)' },
  { value: 'exact_true_count', label: 'Nombre exact d’affirmations vraies (JSON)' },
  { value: 'and', label: 'Combinaison ET (JSON)' },
  { value: 'xor', label: 'Alternative exclusive XOR (JSON)' },
];

export const LogigrammeGenerator: React.FC<LogigrammeGeneratorProps> = ({
  initialGame,
  data,
  setData,
  title = '',
  onTitleChange,
  description = '',
  onDescriptionChange,
  setLogigrammeCategories,
  setLogigrammeClues,
}) => {
  const [form, setForm] = useState<LogigrammeData>(() =>
    normalizeLogigrammeData(
      data && Object.keys(data).length > 0
        ? data
        : initialGame?.gameType === 'logigramme'
        ? initialGame.data
        : undefined
    )
  );

  const [activeDiffTab, setActiveDiffTab] = useState<LogigrammeDifficulty>('easy');
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [previewDifficulty, setPreviewDifficulty] = useState<
    LogigrammeDifficulty | 'selector'
  >('selector');
  const [previewKey, setPreviewKey] = useState<number>(0);

  const [verificationResults, setVerificationResults] = useState<
    Record<LogigrammeDifficulty, SolverVerificationResult | null> | null
  >(null);

  const [jsonEditClueId, setJsonEditClueId] = useState<string | null>(null);
  const [jsonDraft, setJsonDraft] = useState<string>('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastEmittedRef = useRef<string>('');

  const emitChange = (next: LogigrammeData) => {
    const cleanPayload: LogigrammeData = { ...next, version: 2 };
    delete cleanPayload.isLegacy;
    const serialized = JSON.stringify(cleanPayload);
    lastEmittedRef.current = serialized;
    if (setData) setData(cleanPayload);
    if (setLogigrammeCategories) setLogigrammeCategories(cleanPayload.categories);
    if (setLogigrammeClues) {
      const activeTexts =
        cleanPayload.difficulties[activeDiffTab]?.clues.map((c) => c.text) || [];
      setLogigrammeClues(activeTexts);
    }
  };

  useEffect(() => {
    emitChange(form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // External sync (e.g., JSON import in GameCreator)
  useEffect(() => {
    if (!data || typeof data !== 'object' || Object.keys(data).length === 0) return;
    const incoming = JSON.stringify(data);
    if (incoming === lastEmittedRef.current) return;
    const normalized = normalizeLogigrammeData(data);
    lastEmittedRef.current = JSON.stringify(normalized);
    setForm(normalized);
    setVerificationResults(null);
  }, [data]);

  const updateForm = (updater: (prev: LogigrammeData) => LogigrammeData) => {
    setForm((prev) => {
      const next = updater(prev);
      emitChange(next);
      return next;
    });
    setVerificationResults(null);
  };

  const defaultEntity = (catIdx = 0, itemIdx = 0): EntityRef => {
    const cat = form.categories[Math.min(catIdx, form.categories.length - 1)] || form.categories[0];
    return {
      category: cat?.name || '',
      item: cat?.items[Math.min(itemIdx, (cat?.items.length || 1) - 1)] || '',
    };
  };

  const defaultOrderCat = (): string => {
    const ordered = form.categories.find((c) => c.isOrdered);
    return ordered?.name || form.categories[form.categories.length - 1]?.name || '';
  };

  // Category & item editing
  const handleRenameCategory = (catIdx: number, newName: string) => {
    updateForm((prev) => {
      const oldName = prev.categories[catIdx].name;
      const categories = prev.categories.map((c, idx) =>
        idx === catIdx ? { ...c, name: newName } : c
      );
      const solution = prev.solution.map((row) => {
        const copy = { ...row };
        if (oldName in copy) {
          copy[newName] = copy[oldName];
          if (oldName !== newName) delete copy[oldName];
        }
        return copy;
      });
      return { ...prev, categories, solution };
    });
  };

  const handleRenameItem = (catIdx: number, itemIdx: number, newVal: string) => {
    updateForm((prev) => {
      const catName = prev.categories[catIdx].name;
      const oldVal = prev.categories[catIdx].items[itemIdx];
      const categories = prev.categories.map((c, idx) =>
        idx === catIdx
          ? { ...c, items: c.items.map((it, i) => (i === itemIdx ? newVal : it)) }
          : c
      );
      const solution = prev.solution.map((row) =>
        row[catName] === oldVal ? { ...row, [catName]: newVal } : row
      );
      return { ...prev, categories, solution };
    });
  };

  const handleAddCategory = () => {
    if (form.categories.length >= 6) return;
    const itemCount = form.categories[0]?.items.length || 4;
    const newCatName = `Catégorie ${form.categories.length + 1}`;
    const newItems = Array.from({ length: itemCount }, (_, i) => `Élément ${i + 1}`);
    updateForm((prev) => ({
      ...prev,
      categories: [...prev.categories, { name: newCatName, items: newItems }],
      solution: prev.solution.map((row, rIdx) => ({
        ...row,
        [newCatName]: newItems[rIdx] || newItems[0],
      })),
    }));
  };

  const handleRemoveCategory = (catIdx: number) => {
    if (form.categories.length <= 2) return;
    updateForm((prev) => {
      const removedName = prev.categories[catIdx].name;
      const categories = prev.categories.filter((_, idx) => idx !== catIdx);
      const solution =
        catIdx === 0
          ? buildEmptySolution(categories)
          : prev.solution.map((row) => {
              const copy = { ...row };
              delete copy[removedName];
              return copy;
            });
      return { ...prev, categories, solution };
    });
  };

  const handleResizeItems = (delta: 1 | -1) => {
    const currentN = form.categories[0]?.items.length || 3;
    const nextN = currentN + delta;
    if (nextN < 3 || nextN > 8) return;
    updateForm((prev) => {
      const categories = prev.categories.map((cat) => ({
        ...cat,
        items:
          delta > 0
            ? [...cat.items, `${cat.name} ${nextN}`]
            : cat.items.slice(0, nextN),
      }));
      let solution = prev.solution.slice(0, nextN);
      if (delta > 0) {
        const extraRow: Record<string, string> = {};
        categories.forEach((c) => {
          extraRow[c.name] = c.items[nextN - 1];
        });
        solution = [...solution, extraRow];
      }
      return { ...prev, categories, solution };
    });
  };

  // Clues & Constraints for active difficulty tab
  const activeDiff = form.difficulties[activeDiffTab];

  const updateActiveDifficulty = (
    updater: (cfg: LogigrammeData['difficulties'][LogigrammeDifficulty]) => LogigrammeData['difficulties'][LogigrammeDifficulty]
  ) => {
    updateForm((prev) => ({
      ...prev,
      difficulties: {
        ...prev.difficulties,
        [activeDiffTab]: updater(prev.difficulties[activeDiffTab]),
      },
    }));
  };

  const createDefaultConstraintOfType = (type: string): LogigrammeConstraint | null => {
    const a = defaultEntity(0, 0);
    const b = defaultEntity(1, 0);
    const c = defaultEntity(Math.min(2, form.categories.length - 1), 0);
    const d = defaultEntity(Math.min(3, form.categories.length - 1), 1);
    const oc = defaultOrderCat();

    switch (type) {
      case 'none':
        return null;
      case 'equals':
        return { type: 'equals', a, b };
      case 'not_equals':
        return { type: 'not_equals', a, b };
      case 'before':
        return { type: 'before', a, b, orderCategory: oc };
      case 'after':
        return { type: 'after', a, b, orderCategory: oc };
      case 'immediately_before':
        return { type: 'immediately_before', a, b, orderCategory: oc };
      case 'immediately_after':
        return { type: 'immediately_after', a, b, orderCategory: oc };
      case 'exact_offset':
        return { type: 'exact_offset', a, b, orderCategory: oc, offset: 1 };
      case 'between':
        return { type: 'between', target: b, first: a, second: c, orderCategory: oc };
      case 'either_or_pair':
        return { type: 'either_or_pair', left: [a, c], right: [b, d] };
      case 'implies':
        return {
          type: 'implies',
          condition: { type: 'equals', a, b },
          then: { type: 'equals', a, b: c },
        };
      case 'exact_true_count':
        return {
          type: 'exact_true_count',
          count: 1,
          constraints: [
            { type: 'equals', a, b },
            { type: 'equals', a, b: c },
            { type: 'not_equals', a: b, b: c },
          ],
        };
      case 'and':
        return {
          type: 'and',
          constraints: [
            { type: 'equals', a, b },
            { type: 'not_equals', a, b: c },
          ],
        };
      case 'xor':
        return {
          type: 'xor',
          a: { type: 'equals', a, b },
          b: { type: 'equals', a, b: c },
        };
      default:
        return null;
    }
  };

  const handleRunSolverVerification = () => {
    const results = verifyAllEnabledDifficulties(form);
    setVerificationResults(results);
  };

  const handleLoadValbrumeExample = () => {
    const cloned: LogigrammeData = JSON.parse(JSON.stringify(DEFAULT_VALBRUME_LOGIGRAMME));
    setForm(cloned);
    emitChange(cloned);
    setVerificationResults(verifyAllEnabledDifficulties(cloned));
    if (onTitleChange && !title.trim()) {
      onTitleChange('Le Mystère des Cinq Enveloppes de Valbrume');
    }
    if (onDescriptionChange && !description.trim()) {
      onDescriptionChange(
        'Une enquête de déduction logique en 4 niveaux de difficulté au cœur de Valbrume.'
      );
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setIsUploadingImage(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimension: 960,
        quality: 0.82,
      });
      updateForm((prev) => ({ ...prev, revealImageUrl: dataUrl }));
    } catch (err: any) {
      setUploadError(err?.message || 'Impossible de charger cette image.');
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Compact EntityRef picker (Category + Item)
  const renderEntityPicker = (
    refVal: EntityRef,
    onChange: (next: EntityRef) => void,
    label: string
  ) => {
    const selectedCat =
      form.categories.find((c) => c.name === refVal.category) || form.categories[0];
    return (
      <div className="flex flex-col gap-1 min-w-[140px]">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5B7269]">
          {label}
        </span>
        <div className="flex gap-1">
          <select
            value={selectedCat?.name || ''}
            onChange={(e) => {
              const nextCat = form.categories.find((c) => c.name === e.target.value);
              onChange({
                category: e.target.value,
                item: nextCat?.items[0] || '',
              });
            }}
            className="px-2 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs text-[#1D3B31] max-w-[115px]"
          >
            {form.categories.map((cat, idx) => (
              <option key={idx} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
          <select
            value={refVal.item}
            onChange={(e) => onChange({ category: selectedCat?.name || '', item: e.target.value })}
            className="px-2 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs font-semibold text-[#1D3B31] max-w-[115px]"
          >
            {(selectedCat?.items || []).map((item, idx) => (
              <option key={idx} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  };

  const renderOrderCategoryPicker = (
    orderCat: string,
    onChange: (nextCat: string) => void
  ) => (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5B7269]">
        Catégorie d’ordre
      </span>
      <select
        value={orderCat}
        onChange={(e) => onChange(e.target.value)}
        className="px-2 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs font-semibold text-[#1D3B31]"
      >
        {form.categories.map((cat, idx) => (
          <option key={idx} value={cat.name}>
            {cat.name}
            {cat.isOrdered ? ' (ordonnée)' : ''}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="space-y-5 text-left">
      {/* HEADER BAR & MODE SWITCH */}
      <div className="bg-[#FAF6EE] border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#1D3B31]">
            <Sparkles className="w-4 h-4 text-[#C99A3B] shrink-0" />
            <h4 className="font-serif text-base sm:text-lg font-bold">
              Logigramme multi-niveaux — Enquête de déduction logique
            </h4>
          </div>
          <p className="text-xs text-[#4B6158]">
            2 à 6 catégories · 3 à 8 éléments · 4 difficultés indépendantes sur une solution commune · Solveur de vérification exact.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <div className="inline-flex rounded-xl bg-white border border-[#D4E0DC] p-1">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                viewMode === 'edit'
                  ? 'bg-[#21463A] text-white'
                  : 'text-[#395248] hover:bg-[#EEF6F3]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Configuration</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewKey((k) => k + 1);
                setViewMode('preview');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                viewMode === 'preview'
                  ? 'bg-[#21463A] text-white'
                  : 'text-[#395248] hover:bg-[#EEF6F3]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Prévisualiser</span>
            </button>
          </div>
        </div>
      </div>

      {/* =================================================================
          PREVIEW MODE: TEST ANY DIFFICULTY LIVE
          ================================================================= */}
      {viewMode === 'preview' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#EEF6F3] border border-[#D4E0DC] rounded-2xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-[#21463A] mr-1">
                Tester :
              </span>
              <button
                type="button"
                onClick={() => {
                  setPreviewDifficulty('selector');
                  setPreviewKey((k) => k + 1);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  previewDifficulty === 'selector'
                    ? 'bg-[#21463A] text-white'
                    : 'bg-white text-[#1D3B31] border border-[#D4E0DC]'
                }`}
              >
                Écran de choix
              </button>
              {LOGIGRAMME_DIFFICULTIES.filter((d) => form.difficulties[d].enabled).map(
                (diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => {
                      setPreviewDifficulty(diff);
                      setPreviewKey((k) => k + 1);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      previewDifficulty === diff
                        ? 'bg-[#21463A] text-white'
                        : 'bg-white text-[#1D3B31] border border-[#D4E0DC]'
                    }`}
                  >
                    {LOGIGRAMME_DIFFICULTY_META[diff].label}
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewKey((k) => k + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#D4E0DC] text-xs font-semibold text-[#1D3B31] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className="px-3 py-1.5 rounded-xl bg-[#21463A] text-white text-xs font-semibold cursor-pointer"
              >
                Retour à l’édition
              </button>
            </div>
          </div>

          <LogigrammePlayer
            key={`${previewKey}-${previewDifficulty}`}
            gameId="admin-preview"
            gameData={form}
            title={title || 'Logigramme (Aperçu)'}
            description={description}
            initialDifficulty={
              previewDifficulty === 'selector' ? undefined : previewDifficulty
            }
            isPreview={true}
            onBackToPortal={() => setViewMode('edit')}
          />
        </div>
      ) : (
        /* =================================================================
           EDIT MODE
           ================================================================= */
        <div className="space-y-5">
          {/* Quick Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs text-[#5B7269] font-medium">
              {form.categories.length} catégories × {form.categories[0]?.items.length || 0} éléments (
              {(form.categories.length * (form.categories.length - 1)) / 2} tableaux triangulaires)
            </span>
            <button
              type="button"
              onClick={handleLoadValbrumeExample}
              className="text-xs font-semibold text-[#21463A] hover:underline cursor-pointer"
            >
              Charger l’enquête exemple « Valbrume » (5×5, 4 difficultés vérifiées)
            </button>
          </div>

          {/* 1. PRÉSENTATION & TEXTE D'INTRODUCTION */}
          <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-4">
            <h5 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
              1. Identité & histoire de l’enquête (communes aux 4 niveaux)
            </h5>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {onTitleChange && (
                <div>
                  <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                    Titre de l’enquête
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => onTitleChange(e.target.value)}
                    placeholder="Ex : Le Mystère des Cinq Enveloppes de Valbrume"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31]"
                  />
                </div>
              )}

              {onDescriptionChange && (
                <div>
                  <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                    Description courte (carte du Salon)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => onDescriptionChange(e.target.value)}
                    placeholder="Résumé court affiché dans le Salon de jeux…"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31]"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                Texte d’introduction immersif (affiché sur l’écran de choix de difficulté et dans l’enquête)
              </label>
              <textarea
                rows={3}
                value={form.storyIntro}
                onChange={(e) =>
                  updateForm((prev) => ({ ...prev, storyIntro: e.target.value }))
                }
                placeholder="Décris le contexte, les personnages et le mystère à élucider…"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31] leading-relaxed"
              />
            </div>
          </section>

          {/* 2. CATÉGORIES (2..6) & ÉLÉMENTS (3..8) */}
          <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h5 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
                2. Catégories ({form.categories.length}/6) & Éléments ({form.categories[0]?.items.length || 0}/8)
              </h5>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={form.categories.length >= 6}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter une catégorie</span>
                </button>
                <div className="inline-flex items-center gap-1 bg-[#FAF6EE] p-1 rounded-xl border border-[#D4E0DC] text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => handleResizeItems(-1)}
                    disabled={(form.categories[0]?.items.length || 0) <= 3}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EEF6F3] text-[#1D3B31] disabled:opacity-40 cursor-pointer"
                  >
                    −1 élément
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResizeItems(1)}
                    disabled={(form.categories[0]?.items.length || 0) >= 8}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EEF6F3] text-[#1D3B31] disabled:opacity-40 cursor-pointer"
                  >
                    +1 élément
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {form.categories.map((cat, catIdx) => (
                <div
                  key={catIdx}
                  className="p-3.5 rounded-xl bg-[#FAF6EE]/75 border border-[#D4E0DC] space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-[#5B7269]">
                        #{catIdx + 1}
                      </span>
                      <input
                        type="text"
                        value={cat.name}
                        onChange={(e) => handleRenameCategory(catIdx, e.target.value)}
                        placeholder="Nom de la catégorie"
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs sm:text-sm font-bold text-[#1D3B31]"
                      />
                      <label className="inline-flex items-center gap-1.5 text-xs text-[#4B6158] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(cat.isOrdered)}
                          onChange={(e) =>
                            updateForm((prev) => ({
                              ...prev,
                              categories: prev.categories.map((c, i) =>
                                i === catIdx ? { ...c, isOrdered: e.target.checked } : c
                              ),
                            }))
                          }
                          className="accent-[#21463A]"
                        />
                        <span>Catégorie ordonnée (horaires, rangs…)</span>
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveCategory(catIdx)}
                      disabled={form.categories.length <= 2}
                      className="p-1.5 rounded-lg text-[#5B7269] hover:text-[#B82E3D] hover:bg-white disabled:opacity-30 cursor-pointer"
                      title="Supprimer cette catégorie"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                    {cat.items.map((item, itemIdx) => (
                      <input
                        key={itemIdx}
                        type="text"
                        value={item}
                        onChange={(e) => handleRenameItem(catIdx, itemIdx, e.target.value)}
                        placeholder={`Élément ${itemIdx + 1}`}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs font-medium text-[#1D3B31]"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3. SOLUTION COMMUNE */}
          <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-3">
            <div>
              <h5 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
                3. Solution commune à tous les niveaux de difficulté
              </h5>
              <p className="text-xs text-[#5B7269] mt-0.5">
                Chaque colonne doit utiliser chaque élément une seule fois (correspondance bijective).
              </p>
            </div>

            <div className="overflow-x-auto border border-[#D4E0DC] rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#EEF6F3] border-b border-[#D4E0DC]">
                    {form.categories.map((cat, idx) => (
                      <th key={idx} className="px-3 py-2 font-bold text-[#1D3B31]">
                        {cat.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {form.categories[0]?.items.map((primaryItem, rowIdx) => {
                    const row = form.solution[rowIdx] || {};
                    return (
                      <tr
                        key={rowIdx}
                        className="border-b border-[#EEF6F3] last:border-b-0"
                      >
                        <td className="px-3 py-2 font-bold text-[#21463A] bg-[#FAF6EE]/50">
                          {primaryItem}
                        </td>
                        {form.categories.slice(1).map((cat, cOffset) => {
                          const currentVal = row[cat.name] || '';
                          const isDuplicate =
                            currentVal &&
                            form.solution.filter((r) => r[cat.name] === currentVal).length > 1;
                          return (
                            <td key={cOffset} className="px-2 py-1.5">
                              <select
                                value={currentVal}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  updateForm((prev) => {
                                    const nextSol = [...prev.solution];
                                    while (nextSol.length <= rowIdx) {
                                      nextSol.push({});
                                    }
                                    nextSol[rowIdx] = {
                                      ...nextSol[rowIdx],
                                      [prev.categories[0].name]: primaryItem,
                                      [cat.name]: nextVal,
                                    };
                                    return { ...prev, solution: nextSol };
                                  });
                                }}
                                className={`w-full px-2 py-1.5 rounded-lg border text-xs font-medium ${
                                  isDuplicate
                                    ? 'bg-rose-50 border-[#B82E3D] text-[#7A202B]'
                                    : 'bg-white border-[#D4E0DC] text-[#1D3B31]'
                                }`}
                              >
                                {cat.items.map((it, iIdx) => (
                                  <option key={iIdx} value={it}>
                                    {it}
                                  </option>
                                ))}
                              </select>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. ONGLETS DE DIFFICULTÉ, INDICES & CONTRAINTES LOGIQUES */}
          <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h5 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
                4. Indices & contraintes logiques par niveau de difficulté
              </h5>

              <button
                type="button"
                onClick={handleRunSolverVerification}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#F3D27A]" />
                <span>Vérifier la solvabilité</span>
              </button>
            </div>

            {/* Difficulty Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LOGIGRAMME_DIFFICULTIES.map((diff) => {
                const meta = LOGIGRAMME_DIFFICULTY_META[diff];
                const cfg = form.difficulties[diff];
                const isActive = activeDiffTab === diff;
                const verif = verificationResults?.[diff];
                return (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setActiveDiffTab(diff)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                      isActive
                        ? 'bg-[#EEF6F3] border-[#21463A]'
                        : 'bg-[#FAF6EE]/60 border-[#D4E0DC] hover:bg-[#EEF6F3]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-[#1D3B31]">
                        {meta.label}
                      </span>
                      {verif && (
                        verif.status === 'unique_matches_solution' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                        )
                      )}
                    </div>
                    <div className="text-[11px] text-[#5B7269]">
                      {cfg.enabled ? `${cfg.clues.length} indices` : 'Désactivé'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Verification Results Panel */}
            {verificationResults && (
              <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#D4E0DC] space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A] block">
                  Rapport du solveur logique (vérification indépendante par niveau)
                </span>
                <div className="space-y-2">
                  {LOGIGRAMME_DIFFICULTIES.map((diff) => {
                    const res = verificationResults[diff];
                    if (!res) return null;
                    const ok = res.status === 'unique_matches_solution';
                    return (
                      <div
                        key={diff}
                        className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                          ok
                            ? 'bg-[#EEF6F3] border-[#21463A]/35 text-[#1D3B31]'
                            : 'bg-rose-50/75 border-[#B82E3D]/40 text-[#7A202B]'
                        }`}
                      >
                        {ok ? (
                          <CheckCircle2 className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[#B82E3D] shrink-0 mt-0.5" />
                        )}
                        <div className="space-y-1 flex-1">
                          <div className="font-bold">
                            {LOGIGRAMME_DIFFICULTY_META[diff].label} — {res.constrainedClues}/
                            {res.totalClues} indices contraints
                          </div>
                          <p className="leading-relaxed">{res.summary}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Difficulty Enable Toggle */}
            <div className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#D4E0DC] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#1D3B31]">
                  Niveau {LOGIGRAMME_DIFFICULTY_META[activeDiffTab].label} (
                  {LOGIGRAMME_DIFFICULTY_META[activeDiffTab].timeEstimate})
                </p>
                <p className="text-[11px] text-[#5B7269]">
                  {LOGIGRAMME_DIFFICULTY_META[activeDiffTab].description}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1D3B31] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeDiff.enabled}
                  onChange={(e) =>
                    updateActiveDifficulty((cfg) => ({
                      ...cfg,
                      enabled: e.target.checked,
                    }))
                  }
                  className="accent-[#21463A]"
                />
                <span>Activer ce niveau</span>
              </label>
            </div>

            {/* Active Difficulty Clues List */}
            {activeDiff.enabled && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1D3B31]">
                    Indices du niveau {LOGIGRAMME_DIFFICULTY_META[activeDiffTab].label} (
                    {activeDiff.clues.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveDifficulty((cfg) => ({
                        ...cfg,
                        clues: [
                          ...cfg.clues,
                          {
                            id: `${activeDiffTab}-${Date.now()}`,
                            text: '',
                            constraint: null,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#D4E0DC]/70 text-[#21463A] border border-[#D4E0DC] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ajouter un indice</span>
                  </button>
                </div>

                {activeDiff.clues.map((clue, idx) => {
                  const cType = clue.constraint?.type || 'none';
                  const isEditingJson = jsonEditClueId === clue.id;

                  const setClueConstraint = (nextC: LogigrammeConstraint | null) => {
                    updateActiveDifficulty((cfg) => ({
                      ...cfg,
                      clues: cfg.clues.map((cl, i) =>
                        i === idx ? { ...cl, constraint: nextC } : cl
                      ),
                    }));
                  };

                  return (
                    <div
                      key={clue.id}
                      className="p-3.5 rounded-xl bg-[#FAF6EE]/70 border border-[#D4E0DC] space-y-3"
                    >
                      <div className="flex items-start gap-2">
                        <span className="w-6 h-6 rounded-lg bg-[#EEF6F3] text-[#21463A] font-serif text-xs font-bold flex items-center justify-center shrink-0 mt-1">
                          {idx + 1}
                        </span>
                        <textarea
                          rows={2}
                          value={clue.text}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateActiveDifficulty((cfg) => ({
                              ...cfg,
                              clues: cfg.clues.map((cl, i) =>
                                i === idx ? { ...cl, text: val } : cl
                              ),
                            }));
                          }}
                          placeholder="Texte de l’indice affiché au joueur…"
                          className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#D4E0DC] focus:border-[#21463A] focus:outline-none text-xs sm:text-sm text-[#1D3B31] leading-relaxed"
                        />
                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              updateActiveDifficulty((cfg) => {
                                const arr = [...cfg.clues];
                                const [m] = arr.splice(idx, 1);
                                arr.splice(idx - 1, 0, m);
                                return { ...cfg, clues: arr };
                              })
                            }
                            className="p-1 rounded-lg bg-white border border-[#D4E0DC] text-[#1D3B31] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeDiff.clues.length - 1}
                            onClick={() =>
                              updateActiveDifficulty((cfg) => {
                                const arr = [...cfg.clues];
                                const [m] = arr.splice(idx, 1);
                                arr.splice(idx + 1, 0, m);
                                return { ...cfg, clues: arr };
                              })
                            }
                            className="p-1 rounded-lg bg-white border border-[#D4E0DC] text-[#1D3B31] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveDifficulty((cfg) => ({
                                ...cfg,
                                clues: cfg.clues.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1 rounded-lg bg-white border border-[#D4E0DC] text-[#5B7269] hover:text-[#B82E3D] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Structured Logical Constraint Selector */}
                      <div className="pl-8 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-bold text-[#21463A]">
                              Contrainte logique :
                            </span>
                            <select
                              value={cType}
                              onChange={(e) => {
                                const nextC = createDefaultConstraintOfType(e.target.value);
                                setClueConstraint(nextC);
                                if (
                                  ['implies', 'exact_true_count', 'and', 'xor'].includes(
                                    e.target.value
                                  )
                                ) {
                                  setJsonEditClueId(clue.id);
                                  setJsonDraft(JSON.stringify(nextC, null, 2));
                                  setJsonError(null);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs font-medium text-[#1D3B31]"
                            >
                              {CONSTRAINT_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingJson) {
                                setJsonEditClueId(null);
                                setJsonError(null);
                              } else {
                                setJsonEditClueId(clue.id);
                                setJsonDraft(
                                  clue.constraint
                                    ? JSON.stringify(clue.constraint, null, 2)
                                    : ''
                                );
                                setJsonError(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#D4E0DC] text-[11px] font-semibold text-[#4B6158] hover:text-[#1D3B31] cursor-pointer"
                          >
                            <Code2 className="w-3.5 h-3.5" />
                            <span>{isEditingJson ? 'Fermer JSON' : 'JSON avancé'}</span>
                          </button>
                        </div>

                        {/* Visual Constraint Fields for common types */}
                        {!isEditingJson && clue.constraint && (
                          <div className="flex flex-wrap items-end gap-3 p-2.5 rounded-xl bg-white border border-[#E3ECE8]">
                            {(clue.constraint.type === 'equals' ||
                              clue.constraint.type === 'not_equals') && (
                              <>
                                {renderEntityPicker(
                                  clue.constraint.a,
                                  (a) =>
                                    setClueConstraint({
                                      ...(clue.constraint as any),
                                      a,
                                    }),
                                  'Entité A'
                                )}
                                <span className="pb-1.5 text-xs font-bold text-[#21463A]">
                                  {clue.constraint.type === 'equals' ? '=' : '≠'}
                                </span>
                                {renderEntityPicker(
                                  clue.constraint.b,
                                  (b) =>
                                    setClueConstraint({
                                      ...(clue.constraint as any),
                                      b,
                                    }),
                                  'Entité B'
                                )}
                              </>
                            )}

                            {(clue.constraint.type === 'before' ||
                              clue.constraint.type === 'after' ||
                              clue.constraint.type === 'immediately_before' ||
                              clue.constraint.type === 'immediately_after' ||
                              clue.constraint.type === 'exact_offset') && (
                              <>
                                {renderEntityPicker(
                                  clue.constraint.a,
                                  (a) =>
                                    setClueConstraint({
                                      ...(clue.constraint as any),
                                      a,
                                    }),
                                  'Entité A'
                                )}
                                {renderEntityPicker(
                                  clue.constraint.b,
                                  (b) =>
                                    setClueConstraint({
                                      ...(clue.constraint as any),
                                      b,
                                    }),
                                  'Entité B'
                                )}
                                {renderOrderCategoryPicker(
                                  clue.constraint.orderCategory,
                                  (orderCategory) =>
                                    setClueConstraint({
                                      ...(clue.constraint as any),
                                      orderCategory,
                                    })
                                )}
                                {clue.constraint.type === 'exact_offset' && (
                                  <div className="flex flex-col gap-1">
                                    <span className="text-[10px] font-semibold uppercase text-[#5B7269]">
                                      Écart (A − B)
                                    </span>
                                    <input
                                      type="number"
                                      value={clue.constraint.offset}
                                      onChange={(e) =>
                                        setClueConstraint({
                                          ...(clue.constraint as any),
                                          offset: parseInt(e.target.value || '0', 10),
                                        })
                                      }
                                      className="w-16 px-2 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs font-bold text-[#1D3B31]"
                                    />
                                  </div>
                                )}
                              </>
                            )}

                            {clue.constraint.type === 'between' && (
                              <>
                                {renderEntityPicker(
                                  clue.constraint.first,
                                  (first) =>
                                    setClueConstraint({
                                      ...(clue.constraint as any),
                                      first,
                                    }),
                                  'Avant (1er)'
                                )}
                                {renderEntityPicker(
                                  clue.constraint.target,
                                  (target) =>
                                    setClueConstraint({
                                      ...(clue.constraint as any),
                                      target,
                                    }),
                                  'Cible (milieu)'
                                )}
                                {renderEntityPicker(
                                  clue.constraint.second,
                                  (second) =>
                                    setClueConstraint({
                                      ...(clue.constraint as any),
                                      second,
                                    }),
                                  'Après (dernier)'
                                )}
                                {renderOrderCategoryPicker(
                                  clue.constraint.orderCategory,
                                  (orderCategory) =>
                                    setClueConstraint({
                                      ...(clue.constraint as any),
                                      orderCategory,
                                    })
                                )}
                              </>
                            )}

                            {clue.constraint.type === 'either_or_pair' && (
                              <>
                                {renderEntityPicker(
                                  clue.constraint.left[0],
                                  (v) =>
                                    setClueConstraint({
                                      ...clue.constraint,
                                      type: 'either_or_pair',
                                      left: [v, (clue.constraint as any).left[1]],
                                      right: (clue.constraint as any).right,
                                    }),
                                  'Entre A'
                                )}
                                {renderEntityPicker(
                                  clue.constraint.left[1],
                                  (v) =>
                                    setClueConstraint({
                                      ...clue.constraint,
                                      type: 'either_or_pair',
                                      left: [(clue.constraint as any).left[0], v],
                                      right: (clue.constraint as any).right,
                                    }),
                                  'Et B'
                                )}
                                {renderEntityPicker(
                                  clue.constraint.right[0],
                                  (v) =>
                                    setClueConstraint({
                                      ...clue.constraint,
                                      type: 'either_or_pair',
                                      left: (clue.constraint as any).left,
                                      right: [v, (clue.constraint as any).right[1]],
                                    }),
                                  'L’un = C'
                                )}
                                {renderEntityPicker(
                                  clue.constraint.right[1],
                                  (v) =>
                                    setClueConstraint({
                                      ...clue.constraint,
                                      type: 'either_or_pair',
                                      left: (clue.constraint as any).left,
                                      right: [(clue.constraint as any).right[0], v],
                                    }),
                                  'L’autre = D'
                                )}
                              </>
                            )}

                            {['implies', 'exact_true_count', 'and', 'or', 'xor', 'not', 'all_different'].includes(
                              clue.constraint.type
                            ) && (
                              <span className="text-[11px] text-[#4B6158]">
                                Contrainte composée active ({clue.constraint.type}). Clique sur « JSON avancé » pour éditer ses sous-expressions.
                              </span>
                            )}
                          </div>
                        )}

                        {/* Advanced JSON Editor for nested constraints */}
                        {isEditingJson && (
                          <div className="space-y-2 p-3 rounded-xl bg-white border border-[#21463A]/35">
                            <textarea
                              rows={6}
                              value={jsonDraft}
                              onChange={(e) => setJsonDraft(e.target.value)}
                              className="w-full font-mono text-xs p-2.5 rounded-lg bg-[#FAF6EE] border border-[#D4E0DC] text-[#1D3B31]"
                            />
                            {jsonError && (
                              <p className="text-xs text-[#B82E3D] font-medium">
                                {jsonError}
                              </p>
                            )}
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setJsonEditClueId(null)}
                                className="px-3 py-1 rounded-lg bg-[#EEF6F3] text-xs font-semibold text-[#1D3B31] cursor-pointer"
                              >
                                Annuler
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!jsonDraft.trim()) {
                                    setClueConstraint(null);
                                    setJsonEditClueId(null);
                                    return;
                                  }
                                  try {
                                    const parsed = JSON.parse(jsonDraft);
                                    setClueConstraint(parsed);
                                    setJsonError(null);
                                    setJsonEditClueId(null);
                                  } catch {
                                    setJsonError('JSON invalide : vérifie la syntaxe.');
                                  }
                                }}
                                className="px-3 py-1 rounded-lg bg-[#21463A] text-white text-xs font-semibold cursor-pointer"
                              >
                                Appliquer la contrainte
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Level-specific optional hints */}
                <div className="pt-3 border-t border-[#EEF6F3] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1D3B31]">
                      Aides facultatives ({activeDiff.hints.length})
                      {activeDiffTab === 'expert' && (
                        <span className="ml-2 text-[11px] font-normal text-[#7A8F86]">
                          (désactivées en mode Expert)
                        </span>
                      )}
                    </span>
                    {activeDiffTab !== 'expert' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveDifficulty((cfg) => ({
                            ...cfg,
                            hints: [...cfg.hints, ''],
                          }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF6EE] hover:bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-semibold text-[#1D3B31] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Ajouter une aide</span>
                      </button>
                    )}
                  </div>

                  {activeDiffTab !== 'expert' &&
                    activeDiff.hints.map((hint, hIdx) => (
                      <div key={hIdx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={hint}
                          onChange={(e) =>
                            updateActiveDifficulty((cfg) => ({
                              ...cfg,
                              hints: cfg.hints.map((h, i) =>
                                i === hIdx ? e.target.value : h
                              ),
                            }))
                          }
                          placeholder={`Aide n°${hIdx + 1}…`}
                          className="flex-1 px-3 py-2 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] text-xs text-[#1D3B31]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveDifficulty((cfg) => ({
                              ...cfg,
                              hints: cfg.hints.filter((_, i) => i !== hIdx),
                            }))
                          }
                          className="p-2 text-[#5B7269] hover:text-[#B82E3D] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </section>

          {/* 5. CONCLUSION & ILLUSTRATION FACULTATIVE */}
          <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-4">
            <h5 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
              5. Conclusion narrative & illustration de fin
            </h5>

            <div>
              <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                Texte de conclusion personnalisé (affiché après résolution)
              </label>
              <textarea
                rows={3}
                value={form.conclusion}
                onChange={(e) =>
                  updateForm((prev) => ({ ...prev, conclusion: e.target.value }))
                }
                placeholder="Raconte le dénouement de l’enquête lorsque le joueur résout le logigramme…"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31] leading-relaxed"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1D3B31]">
                <ImageIcon className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Illustration facultative de fin (URL ou fichier)</span>
              </label>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={form.revealImageUrl}
                  onChange={(e) =>
                    updateForm((prev) => ({ ...prev, revealImageUrl: e.target.value }))
                  }
                  placeholder="https://… (facultatif)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31]"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#EEF6F3] hover:bg-[#D4E0DC]/70 text-[#21463A] border border-[#D4E0DC] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploadingImage ? 'Chargement…' : 'Importer'}</span>
                </button>
                {form.revealImageUrl.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      updateForm((prev) => ({ ...prev, revealImageUrl: '' }))
                    }
                    className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-white border border-[#D4E0DC] text-xs font-semibold text-[#5B7269] hover:text-[#B82E3D] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Retirer</span>
                  </button>
                )}
              </div>

              {uploadError && (
                <p className="text-xs text-[#B82E3D] font-medium">{uploadError}</p>
              )}

              {form.revealImageUrl.trim() && (
                <div className="rounded-xl overflow-hidden border border-[#D4E0DC] max-w-xs">
                  <img
                    src={form.revealImageUrl}
                    alt="Aperçu de l’illustration de fin"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-40 object-cover block"
                  />
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
