import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Backpack,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  Edit3,
  Eye,
  FileJson,
  GitBranch,
  GripVertical,
  KeyRound,
  Lock,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import {
  AdventureBranchChoice,
  AdventureDifficulty,
  AdventureEnding,
  AdventureItem,
  AdventureStep,
  AdventureUnlockConditionType,
  AdventureValidationReport,
  GameItem,
} from '../types';
import {
  exportAdventureBundleJson,
  validateAndPrepareAdventureImport,
} from '../utils/adventureEngine';
import { MAZE_SVG_LIBRARY as MAZE_SVG_ASSETS } from '../utils/mazeAssets';

interface AdventureManagerProps {
  adventures: AdventureItem[];
  allGames: GameItem[];
  onSaveAdventure: (adventure: AdventureItem) => void;
  onDeleteAdventure: (adventureId: string) => void;
  onImportAdventureBundle: (adventure: AdventureItem, games: GameItem[]) => void;
  onOpenAdventurePreview: (adventureId: string) => void;
  onExportAdventureSpecs: () => void;
}

const UNLOCK_TYPE_OPTIONS: Array<{ value: AdventureUnlockConditionType; label: string }> = [
  { value: 'free', label: 'Accès libre' },
  { value: 'previous_game_won', label: 'Après réussite du jeu précédent' },
  { value: 'required_games_won', label: 'Après réussite d’un ou plusieurs jeux précis' },
  { value: 'unlock_date', label: 'À partir d’une date et heure précises' },
  { value: 'password', label: 'Avec un mot de passe / code secret' },
  { value: 'required_item', label: 'Avec un objet / indice virtuel obtenu avant' },
  { value: 'members_only', label: 'Réservé aux comptes connectés' },
  { value: 'club_subscribers_only', label: 'Réservé aux abonnés du Mail Club Sticky' },
  { value: 'club_formula', label: 'Réservé à une formule précise du Club' },
];

function createBlankAdventure(): AdventureItem {
  return {
    id: `adv-${Date.now()}`,
    shortCode: `ADV${Math.floor(1000 + Math.random() * 9000)}`,
    title: '',
    coverImageUrl: '',
    description: '',
    prologue: '',
    estimatedDuration: '15 à 20 min',
    difficulty: 'intermediaire',
    accessType: 'public',
    clubFormula: '',
    isDraft: false,
    hideFutureStepTitles: false,
    steps: [],
    endings: [],
    epilogue: '',
    endingImageUrl: '',
    virtualRewardTitle: '',
    virtualRewardDescription: '',
    virtualRewardImageUrl: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export const AdventureManager: React.FC<AdventureManagerProps> = ({
  adventures,
  allGames,
  onSaveAdventure,
  onDeleteAdventure,
  onImportAdventureBundle,
  onOpenAdventurePreview,
  onExportAdventureSpecs,
}) => {
  const [editing, setEditing] = useState<AdventureItem | null>(null);
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [gameSearch, setGameSearch] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Import JSON Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importRawText, setImportRawText] = useState('');
  const [importValidation, setImportValidation] = useState<{
    report: AdventureValidationReport;
    preparedAdventure?: AdventureItem;
    preparedGames?: GameItem[];
  } | null>(null);

  const gameById = useMemo(
    () => new Map(allGames.map((g) => [g.id, g])),
    [allGames]
  );

  const filteredGamesToAdd = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    return allGames.filter((g) => {
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.gameType.toLowerCase().includes(q) ||
        (g.shortCode || '').toLowerCase().includes(q) ||
        g.id.toLowerCase().includes(q)
      );
    });
  }, [allGames, gameSearch]);

  const triggerToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 3200);
  };

  const handleImageUpload = (file: File | undefined, onDone: (url: string) => void) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onDone(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadAdventureBundle = (adv: AdventureItem) => {
    const bundle = exportAdventureBundleJson(adv, allGames);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (adv.title || 'aventure')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `aventure-${slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAnalyzeImportJson = (raw: string) => {
    setImportRawText(raw);
    if (!raw.trim()) {
      setImportValidation(null);
      return;
    }
    const result = validateAndPrepareAdventureImport(raw, allGames, adventures);
    setImportValidation(result);
  };

  const handleConfirmImport = () => {
    if (
      !importValidation?.report.valid ||
      !importValidation.preparedAdventure ||
      !importValidation.preparedGames
    ) {
      return;
    }
    onImportAdventureBundle(
      importValidation.preparedAdventure,
      importValidation.preparedGames
    );
    setShowImportModal(false);
    setImportRawText('');
    setImportValidation(null);
    triggerToast(
      `Aventure « ${importValidation.preparedAdventure.title} » importée avec ${importValidation.preparedGames.length} jeu(x) !`
    );
  };

  const updateStep = (stepId: string, patch: Partial<AdventureStep>) => {
    if (!editing) return;
    setEditing({
      ...editing,
      steps: editing.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
    });
  };

  const addExistingGameStep = (gameId: string) => {
    if (!editing || !gameId) return;
    const g = gameById.get(gameId);
    const stepId = `step-${editing.steps.length + 1}-${Math.random().toString(36).slice(2, 6)}`;
    const newStep: AdventureStep = {
      id: stepId,
      gameId,
      titleOverride: g?.title || '',
      transitionText: '',
      continueButtonLabel: 'Poursuivre l’aventure',
      unlockCondition: {
        type: editing.steps.length === 0 ? 'free' : 'previous_game_won',
      },
    };
    setEditing({
      ...editing,
      startStepId: editing.startStepId || stepId,
      steps: [...editing.steps, newStep],
    });
    setSelectedStepId(stepId);
  };

  const moveStep = (fromIdx: number, toIdx: number) => {
    if (!editing || toIdx < 0 || toIdx >= editing.steps.length) return;
    const next = [...editing.steps];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setEditing({ ...editing, steps: next });
  };

  const removeStep = (stepId: string) => {
    if (!editing) return;
    const remaining = editing.steps.filter((s) => s.id !== stepId);
    setEditing({
      ...editing,
      startStepId:
        editing.startStepId === stepId ? remaining[0]?.id : editing.startStepId,
      steps: remaining,
    });
    if (selectedStepId === stepId) setSelectedStepId(null);
  };

  const allItemsDefinedInEditing = useMemo(() => {
    if (!editing) return [];
    return editing.steps
      .filter((s) => s.rewardItem?.id)
      .map((s) => ({ stepId: s.id, item: s.rewardItem! }));
  }, [editing]);

  // -------------------------------------------------------------------------
  // LIST VIEW
  // -------------------------------------------------------------------------
  if (!editing) {
    return (
      <div className="space-y-6">
        {saveToast && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-black flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveToast}</span>
          </div>
        )}

        {/* Header bar */}
        <div className="bg-[#FAF6EE] border-2 border-[#C99A3B]/45 rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#B82E3D]">
              <Compass className="w-4 h-4" />
              <span>Studio Aventures · Parcours & Enquêtes interactives</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#1D3B31]">
              Aventures ({adventures.length})
            </h2>
            <p className="text-xs text-[#5C534A] font-medium">
              Ici, découvre toutes les aventures que j’ai créées. Ce sont des jeux qui suivent une suite pour mener à une ou plusieurs solutions, et qui suivent une histoire.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportAdventureSpecs}
              className="px-4 py-2.5 rounded-2xl bg-[#8E202C] hover:bg-[#751822] text-white text-xs font-black cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
            >
              <FileJson className="w-4 h-4" />
              <span>Exporter les spécifications des aventures</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setImportRawText('');
                setImportValidation(null);
                setShowImportModal(true);
              }}
              className="px-4 py-2.5 rounded-2xl bg-white hover:bg-[#EEF6F3] border-2 border-[#21463A]/30 text-[#1D3B31] text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
            >
              <Upload className="w-4 h-4 text-[#21463A]" />
              <span>Importer une aventure (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditing(createBlankAdventure());
                setSelectedStepId(null);
              }}
              className="px-5 py-2.5 rounded-2xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-black cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Créer une aventure</span>
            </button>
          </div>
        </div>

        {/* Adventures Grid */}
        {adventures.length === 0 ? (
          <div className="bg-white border-2 border-dashed border-[#C99A3B]/50 rounded-3xl p-10 text-center space-y-3">
            <Compass className="w-10 h-10 text-[#C99A3B] mx-auto" />
            <h3 className="text-base font-black text-[#1D3B31]">
              Aucune aventure créée pour le moment
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Crée ta première aventure depuis tes jeux existants ou importe un fichier JSON complet généré à partir des spécifications.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {adventures.map((adv) => {
              const branchesCount = adv.steps.reduce(
                (acc, s) => acc + (s.branches?.length || 0),
                0
              );
              return (
                <div
                  key={adv.id}
                  className="bg-white border-2 border-[#C99A3B]/35 rounded-3xl p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="flex gap-4">
                    {adv.coverImageUrl ? (
                      <img
                        src={adv.coverImageUrl}
                        alt={adv.title}
                        className="w-24 h-24 rounded-2xl object-cover border border-stone-200 shrink-0"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-2xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shrink-0">
                        <Compass className="w-9 h-9" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {adv.isDraft ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">
                            Brouillon
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                            Publiée
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-stone-100 text-slate-700 text-[10px] font-bold">
                          {adv.steps.length} étape{adv.steps.length > 1 ? 's' : ''}
                        </span>
                        {branchesCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold">
                            {branchesCount} choix
                          </span>
                        )}
                        {adv.endings && adv.endings.length > 1 && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                            {adv.endings.length} fins
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-black text-[#1D3B31] truncate">
                        {adv.title}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-2">
                        {adv.description || 'Sans description.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(JSON.parse(JSON.stringify(adv)));
                        setSelectedStepId(adv.steps[0]?.id || null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#17332A] text-white text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Modifier</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAdventurePreview(adv.id)}
                      className="px-3.5 py-2 rounded-xl bg-[#EEF6F3] hover:bg-[#DFECE7] text-[#1D3B31] text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Voir / Tester</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadAdventureBundle(adv)}
                      className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
                      title="Exporter l’aventure + tous ses jeux en un seul JSON"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const copy: AdventureItem = {
                          ...JSON.parse(JSON.stringify(adv)),
                          id: `adv-${Date.now()}`,
                          shortCode: `ADV${Math.floor(1000 + Math.random() * 9000)}`,
                          title: `${adv.title} (Copie)`,
                          isDraft: true,
                          createdAt: Date.now(),
                          updatedAt: Date.now(),
                        };
                        onSaveAdventure(copy);
                        triggerToast('Aventure dupliquée en brouillon.');
                      }}
                      className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-700 text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                      title="Dupliquer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(adv.id)}
                      className="ml-auto px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                      title="Supprimer l’aventure (ne supprime pas les jeux)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Delete confirmation modal */}
        {deleteConfirmId && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
            onClick={() => setDeleteConfirmId(null)}
          >
            <div
              className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-black text-slate-900">
                Supprimer cette aventure ?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Les jeux individuels qui la composent ne seront pas supprimés et resteront disponibles dans ton catalogue.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmId(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAdventure(deleteConfirmId);
                    setDeleteConfirmId(null);
                    triggerToast('Aventure supprimée.');
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-black cursor-pointer"
                >
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Single-File JSON Import + Validation Report Modal */}
        {showImportModal && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowImportModal(false)}
          >
            <div
              className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border-2 border-[#C99A3B]/50"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 bg-[#21463A] text-[#FAF6EE] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black">
                    Importer une aventure complète (1 fichier JSON)
                  </h3>
                  <p className="text-[11px] text-[#FAF6EE]/80">
                    Validation stricte des jeux, liaisons, conditions de déblocage, objets, embranchements et fins avant import.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="px-4 py-2.5 rounded-xl bg-[#EEF6F3] hover:bg-[#DFECE7] border border-[#21463A]/30 text-[#1D3B31] text-xs font-black cursor-pointer inline-flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    <span>Charger un fichier .json</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            handleAnalyzeImportJson(reader.result);
                          }
                        };
                        reader.readAsText(file);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleAnalyzeImportJson(importRawText)}
                    className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-black cursor-pointer"
                  >
                    Vérifier le JSON
                  </button>
                </div>

                <textarea
                  rows={7}
                  value={importRawText}
                  onChange={(e) => handleAnalyzeImportJson(e.target.value)}
                  placeholder='Colle ici le contenu JSON complet { "adventure": { ... }, "games": [ ... ] }'
                  className="w-full p-3.5 bg-stone-50 border border-stone-300 rounded-2xl text-xs font-mono text-slate-800"
                />

                {/* Validation Report */}
                {importValidation && (
                  <div className="space-y-3">
                    <div
                      className={`p-4 rounded-2xl border-2 flex items-start gap-3 ${
                        importValidation.report.valid
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                          : 'bg-rose-50 border-rose-300 text-rose-950'
                      }`}
                    >
                      {importValidation.report.valid ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-1 flex-1">
                        <div className="text-sm font-black">
                          {importValidation.report.valid
                            ? `Prêt à importer : « ${importValidation.report.summary.adventureTitle} »`
                            : `Import bloqué : ${importValidation.report.errors.length} erreur(s) détectée(s)`}
                        </div>
                        <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                          <span>{importValidation.report.summary.stepsCount} étapes</span>
                          <span>·</span>
                          <span>{importValidation.report.summary.embeddedGamesCount} jeux inclus</span>
                          <span>·</span>
                          <span>{importValidation.report.summary.branchesCount} choix</span>
                          <span>·</span>
                          <span>{importValidation.report.summary.virtualItemsCount} objets</span>
                          <span>·</span>
                          <span>{importValidation.report.summary.reachableEndingsCount} fin(s) atteignable(s)</span>
                        </div>
                      </div>
                    </div>

                    {importValidation.report.errors.length > 0 && (
                      <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-4 space-y-1.5">
                        <p className="text-xs font-black text-rose-900 uppercase">
                          Erreurs bloquantes
                        </p>
                        <ul className="space-y-1 text-xs text-rose-800 list-disc pl-4">
                          {importValidation.report.errors.map((err, i) => (
                            <li key={i}>{err.message}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {importValidation.report.warnings.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-1.5">
                        <p className="text-xs font-black text-amber-900 uppercase flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Avertissements</span>
                        </p>
                        <ul className="space-y-1 text-xs text-amber-900 list-disc pl-4">
                          {importValidation.report.warnings.map((w, i) => (
                            <li key={i}>{w.message}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {importValidation.report.conflicts.length > 0 && (
                      <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 space-y-1.5">
                        <p className="text-xs font-black text-sky-900 uppercase">
                          Conflits d’identifiants résolus automatiquement
                        </p>
                        <ul className="space-y-1 text-xs text-sky-900 list-disc pl-4">
                          {importValidation.report.conflicts.map((c, i) => (
                            <li key={i}>
                              « {c.incomingTitle} » ({c.incomingId}) sera remappé vers{' '}
                              <code className="font-mono font-bold">{c.remappedId}</code> et toutes ses liaisons seront mises à jour.
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-white border border-stone-300 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={!importValidation?.report.valid}
                  onClick={handleConfirmImport}
                  className="px-5 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#17332A] disabled:bg-stone-300 disabled:cursor-not-allowed text-white text-xs font-black cursor-pointer inline-flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Importer l’aventure et tous ses jeux</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // ADVENTURE EDITOR VIEW
  // -------------------------------------------------------------------------
  const selectedStep = editing.steps.find((s) => s.id === selectedStepId) || null;

  return (
    <div className="space-y-6">
      {/* Top sticky save bar */}
      <div className="bg-[#21463A] text-[#FAF6EE] rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3 min-w-0">
          <Compass className="w-6 h-6 text-[#F3D27A] shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#F3D27A]">
              Éditeur d’Aventure
            </p>
            <h2 className="text-base sm:text-lg font-black truncate">
              {editing.title || 'Nouvelle aventure sans titre'}
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
          >
            Fermer
          </button>
          <button
            type="button"
            onClick={() => {
              if (!editing.title.trim()) {
                triggerToast('Ajoute un titre à ton aventure avant d’enregistrer.');
                return;
              }
              const toSave: AdventureItem = {
                ...editing,
                updatedAt: Date.now(),
                startStepId: editing.startStepId || editing.steps[0]?.id,
              };
              onSaveAdventure(toSave);
              setEditing(null);
              triggerToast(`Aventure « ${toSave.title} » enregistrée !`);
            }}
            className="px-5 py-2.5 rounded-xl bg-[#F3D27A] hover:bg-[#E7C261] text-[#1D3B31] text-xs font-black cursor-pointer inline-flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>Enregistrer l’aventure</span>
          </button>
        </div>
      </div>

      {/* 1. METADATA */}
      <div className="bg-white border-2 border-stone-200 rounded-3xl p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-black uppercase tracking-wider text-[#1D3B31]">
          1. Informations générales & Prologue
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
              Titre de l’aventure
            </label>
            <input
              type="text"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              placeholder="Ex : Le Mystère de Valbrume"
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-bold text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
              Durée estimée
            </label>
            <input
              type="text"
              value={editing.estimatedDuration || ''}
              onChange={(e) =>
                setEditing({ ...editing, estimatedDuration: e.target.value })
              }
              placeholder="Ex : 20 à 30 min"
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
              Difficulté
            </label>
            <select
              value={editing.difficulty || 'intermediaire'}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  difficulty: e.target.value as AdventureDifficulty,
                })
              }
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-slate-900"
            >
              <option value="facile">Facile</option>
              <option value="intermediaire">Intermédiaire</option>
              <option value="difficile">Difficile</option>
              <option value="expert">Expert</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
              Accès global
            </label>
            <select
              value={editing.accessType || 'public'}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  accessType: e.target.value as 'public' | 'members' | 'subscribers',
                })
              }
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold text-slate-900"
            >
              <option value="public">Public (Gratuit)</option>
              <option value="members">Membres connectés</option>
              <option value="subscribers">Abonnés Mail Club Sticky</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
              Formule Club (optionnel)
            </label>
            <input
              type="text"
              value={editing.clubFormula || ''}
              onChange={(e) => setEditing({ ...editing, clubFormula: e.target.value })}
              placeholder="Laisse vide si toutes formules"
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs font-medium text-slate-900"
            />
          </div>
        </div>

        {/* Cover */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-black uppercase text-slate-600">
            Illustration de couverture
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={editing.coverImageUrl || ''}
              onChange={(e) => setEditing({ ...editing, coverImageUrl: e.target.value })}
              placeholder="URL ou importe une image..."
              className="flex-1 px-3.5 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs"
            />
            <label className="px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-black cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Importer</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleImageUpload(e.target.files?.[0], (url) =>
                    setEditing({ ...editing, coverImageUrl: url })
                  )
                }
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
              Description courte (carte du Salon)
            </label>
            <textarea
              rows={3}
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              placeholder="Présentation accrocheuse de l’aventure..."
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs leading-relaxed"
            />
          </div>
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
              Prologue narratif (affiché avant la 1re étape)
            </label>
            <textarea
              rows={3}
              value={editing.prologue || ''}
              onChange={(e) => setEditing({ ...editing, prologue: e.target.value })}
              placeholder="Il était une fois à Valbrume..."
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs leading-relaxed"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(editing.hideFutureStepTitles)}
              onChange={(e) =>
                setEditing({ ...editing, hideFutureStepTitles: e.target.checked })
              }
              className="w-4 h-4 rounded"
            />
            <span>Masquer les titres des étapes futures verrouillées (anti-spoiler)</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(editing.isDraft)}
              onChange={(e) => setEditing({ ...editing, isDraft: e.target.checked })}
              className="w-4 h-4 rounded"
            />
            <span>Enregistrer en brouillon (masquée aux joueurs)</span>
          </label>
        </div>

        {/* MAP THEME CUSTOMIZATION */}
        <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#C99A3B]/45 space-y-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase text-[#1D3B31]">
            <Compass className="w-4 h-4 text-[#8C641D]" />
            <span>Thème et apparence de la carte d’enquête</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-black uppercase text-slate-600 mb-1">
                Couleur de fond de la carte
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={editing.mapTheme?.backgroundColor || editing.mapBackgroundColor || '#FAF6EE'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      mapBackgroundColor: e.target.value,
                      mapTheme: {
                        ...(editing.mapTheme || {}),
                        backgroundColor: e.target.value,
                      },
                    })
                  }
                  className="w-8 h-8 rounded-lg cursor-pointer border border-stone-300 p-0.5"
                />
                <input
                  type="text"
                  value={editing.mapTheme?.backgroundColor || editing.mapBackgroundColor || '#FAF6EE'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      mapBackgroundColor: e.target.value,
                      mapTheme: {
                        ...(editing.mapTheme || {}),
                        backgroundColor: e.target.value,
                      },
                    })
                  }
                  className="flex-1 px-2.5 py-1.5 bg-white border border-stone-300 rounded-xl text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-slate-600 mb-1">
                Couleur principale (Titres & médaillons)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={editing.mapTheme?.primaryColor || '#1D3B31'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      mapTheme: {
                        ...(editing.mapTheme || {}),
                        primaryColor: e.target.value,
                      },
                    })
                  }
                  className="w-8 h-8 rounded-lg cursor-pointer border border-stone-300 p-0.5"
                />
                <input
                  type="text"
                  value={editing.mapTheme?.primaryColor || '#1D3B31'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      mapTheme: {
                        ...(editing.mapTheme || {}),
                        primaryColor: e.target.value,
                      },
                    })
                  }
                  className="flex-1 px-2.5 py-1.5 bg-white border border-stone-300 rounded-xl text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase text-slate-600 mb-1">
                Couleur d’accent (Chemin sinueux & sceaux)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={editing.mapTheme?.accentColor || '#C99A3B'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      mapTheme: {
                        ...(editing.mapTheme || {}),
                        accentColor: e.target.value,
                      },
                    })
                  }
                  className="w-8 h-8 rounded-lg cursor-pointer border border-stone-300 p-0.5"
                />
                <input
                  type="text"
                  value={editing.mapTheme?.accentColor || '#C99A3B'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      mapTheme: {
                        ...(editing.mapTheme || {}),
                        accentColor: e.target.value,
                      },
                    })
                  }
                  className="flex-1 px-2.5 py-1.5 bg-white border border-stone-300 rounded-xl text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase text-slate-600 mb-1">
              URL de l’image de fond personnalisée pour la carte (facultative)
            </label>
            <input
              type="text"
              value={editing.mapTheme?.mapBackgroundImageUrl || editing.mapBackgroundImageUrl || ''}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  mapBackgroundImageUrl: e.target.value,
                  mapTheme: {
                    ...(editing.mapTheme || {}),
                    mapBackgroundImageUrl: e.target.value,
                  },
                })
              }
              placeholder="https://... ou chemin local d'illustration de carte"
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs"
            />
          </div>
        </div>
      </div>

      {/* 2. VISUAL FLOWCHART / GRAPH PREVIEW */}
      <div className="bg-[#FAF6EE] border-2 border-[#C99A3B]/45 rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#B82E3D]" />
            <h3 className="text-sm font-black uppercase tracking-wider text-[#1D3B31]">
              2. Carte visuelle du parcours ({editing.steps.length} étapes)
            </h3>
          </div>
          <span className="text-[11px] text-[#5C534A] font-medium">
            Clique sur une étape pour configurer son déblocage, ses objets ou ses choix
          </span>
        </div>

        {editing.steps.length === 0 ? (
          <p className="text-xs text-[#5C534A] italic py-4 text-center">
            Ajoute des jeux existants ci-dessous pour visualiser le graphe de l’aventure.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3 py-2">
            {editing.steps.map((s, idx) => {
              const g = gameById.get(s.gameId);
              const isSelected = selectedStepId === s.id;
              return (
                <React.Fragment key={s.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedStepId(s.id)}
                    className={`text-left px-3.5 py-2.5 rounded-2xl border-2 transition-all cursor-pointer max-w-[230px] ${
                      isSelected
                        ? 'bg-[#21463A] text-[#FAF6EE] border-[#C99A3B] shadow-md'
                        : 'bg-white hover:bg-[#EEF6F3] text-[#1D3B31] border-[#C99A3B]/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase opacity-80">
                      <span>#{idx + 1}</span>
                      {s.unlockCondition && s.unlockCondition.type !== 'free' && (
                        <Lock className="w-3 h-3" />
                      )}
                      {s.rewardItem && <Backpack className="w-3 h-3" />}
                      {s.branches && s.branches.length > 0 && (
                        <GitBranch className="w-3 h-3" />
                      )}
                    </div>
                    <div className="text-xs font-black truncate mt-0.5">
                      {s.titleOverride || g?.title || s.gameId}
                    </div>
                    {s.branches && s.branches.length > 0 && (
                      <div className="text-[10px] opacity-80 mt-0.5">
                        → {s.branches.length} embranchement(s)
                      </div>
                    )}
                    {s.nextStepId && (
                      <div className="text-[10px] opacity-80 mt-0.5">
                        → converge vers #{editing.steps.findIndex((st) => st.id === s.nextStepId) + 1}
                      </div>
                    )}
                  </button>
                  {idx < editing.steps.length - 1 && (
                    <ArrowRight className="w-4 h-4 text-[#C99A3B] shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. STEPS ORDER + STEP EDITOR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Add game + draggable step list */}
        <div className="lg:col-span-5 bg-white border-2 border-stone-200 rounded-3xl p-5 space-y-4">
          <h3 className="text-sm font-black uppercase tracking-wider text-[#1D3B31]">
            3. Étapes (glisser-déposer)
          </h3>

          {/* Add existing game */}
          <div className="space-y-2 p-3 bg-[#EEF6F3] rounded-2xl border border-[#21463A]/20">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={gameSearch}
                onChange={(e) => setGameSearch(e.target.value)}
                placeholder="Rechercher un jeu à ajouter..."
                className="w-full pl-8 pr-3 py-2 bg-white border border-stone-200 rounded-xl text-xs"
              />
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {filteredGamesToAdd.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => addExistingGameStep(g.id)}
                  className="w-full text-left px-3 py-1.5 rounded-lg bg-white hover:bg-amber-50 border border-stone-200 text-xs font-bold text-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate">{g.title}</span>
                  <span className="text-[10px] text-slate-500 shrink-0 flex items-center gap-1">
                    {g.gameType} <Plus className="w-3.5 h-3.5 text-[#B82E3D]" />
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Draggable steps */}
          <div className="space-y-2">
            {editing.steps.map((s, idx) => {
              const g = gameById.get(s.gameId);
              const active = selectedStepId === s.id;
              return (
                <div
                  key={s.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      moveStep(dragIndex, idx);
                    }
                    setDragIndex(null);
                  }}
                  onClick={() => setSelectedStepId(s.id)}
                  className={`p-3 rounded-2xl border-2 flex items-center gap-2.5 cursor-pointer transition-all ${
                    active
                      ? 'bg-[#FAF6EE] border-[#21463A] shadow-xs'
                      : 'bg-stone-50 border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <GripVertical className="w-4 h-4 text-slate-400 shrink-0 cursor-grab" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-black text-[#8C641D]">
                      Étape {idx + 1} · {g?.gameType || 'Jeu'}
                    </div>
                    <div className="text-xs font-black text-[#1D3B31] truncate">
                      {s.titleOverride || g?.title || s.gameId}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveStep(idx, idx - 1);
                      }}
                      disabled={idx === 0}
                      className="p-1 rounded-lg hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveStep(idx, idx + 1);
                      }}
                      disabled={idx === editing.steps.length - 1}
                      className="p-1 rounded-lg hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeStep(s.id);
                      }}
                      className="p-1 rounded-lg hover:bg-rose-100 text-rose-600 cursor-pointer"
                      title="Retirer de l’aventure (ne supprime pas le jeu)"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected step configuration */}
        <div className="lg:col-span-7 bg-white border-2 border-stone-200 rounded-3xl p-5 space-y-5">
          {!selectedStep ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Sélectionne une étape à gauche pour configurer sa transition, son déblocage, ses objets virtuels et ses choix narratifs.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-100">
                <div>
                  <span className="text-[10px] font-black uppercase text-[#B82E3D]">
                    Configuration de l’étape
                  </span>
                  <h4 className="text-base font-black text-[#1D3B31]">
                    {selectedStep.titleOverride || gameById.get(selectedStep.gameId)?.title || selectedStep.id}
                  </h4>
                </div>
                <span className="text-[10px] font-mono bg-stone-100 px-2.5 py-1 rounded-lg text-slate-600">
                  {selectedStep.id}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Titre affiché dans cette aventure
                  </label>
                  <input
                    type="text"
                    value={selectedStep.titleOverride || ''}
                    onChange={(e) =>
                      updateStep(selectedStep.id, { titleOverride: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                    Libellé du bouton « Continuer »
                  </label>
                  <input
                    type="text"
                    value={selectedStep.continueButtonLabel || ''}
                    onChange={(e) =>
                      updateStep(selectedStep.id, { continueButtonLabel: e.target.value })
                    }
                    placeholder="Ex : Poursuivre l’enquête"
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Description narrative de cette étape (affichée sous le titre du jeu)
                </label>
                <textarea
                  rows={2}
                  value={selectedStep.introText || selectedStep.description || ''}
                  onChange={(e) =>
                    updateStep(selectedStep.id, {
                      introText: e.target.value,
                      description: e.target.value,
                    })
                  }
                  placeholder="Ex : Retrouve ton chemin à travers les ruelles enneigées de Valbrume jusqu’au pied du beffroi..."
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs whitespace-pre-line"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                  Texte de transition après réussite (propre à cette aventure)
                </label>
                <textarea
                  rows={2}
                  value={selectedStep.transitionText || ''}
                  onChange={(e) =>
                    updateStep(selectedStep.id, { transitionText: e.target.value })
                  }
                  placeholder="Récit de liaison vers l’étape suivante..."
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs"
                />
              </div>

              {/* UNLOCK CONDITION */}
              <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#C99A3B]/45 space-y-3">
                <div className="flex items-center gap-2 text-xs font-black uppercase text-[#1D3B31]">
                  <Lock className="w-4 h-4 text-[#B82E3D]" />
                  <span>Condition de déblocage de cette étape</span>
                </div>

                <select
                  value={selectedStep.unlockCondition?.type || 'free'}
                  onChange={(e) =>
                    updateStep(selectedStep.id, {
                      unlockCondition: {
                        ...(selectedStep.unlockCondition || {}),
                        type: e.target.value as AdventureUnlockConditionType,
                      },
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-bold"
                >
                  {UNLOCK_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                {selectedStep.unlockCondition?.type === 'unlock_date' && (
                  <input
                    type="datetime-local"
                    value={selectedStep.unlockCondition.unlockDate || ''}
                    onChange={(e) =>
                      updateStep(selectedStep.id, {
                        unlockCondition: {
                          ...selectedStep.unlockCondition!,
                          unlockDate: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-mono"
                  />
                )}

                {selectedStep.unlockCondition?.type === 'password' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={selectedStep.unlockCondition.password || ''}
                      onChange={(e) =>
                        updateStep(selectedStep.id, {
                          unlockCondition: {
                            ...selectedStep.unlockCondition!,
                            password: e.target.value,
                          },
                        })
                      }
                      placeholder="Mot de passe secret (ex: VALBRUME)"
                      className="px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={selectedStep.unlockCondition.passwordHint || ''}
                      onChange={(e) =>
                        updateStep(selectedStep.id, {
                          unlockCondition: {
                            ...selectedStep.unlockCondition!,
                            passwordHint: e.target.value,
                          },
                        })
                      }
                      placeholder="Indice facultatif pour le joueur"
                      className="px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs"
                    />
                  </div>
                )}

                {selectedStep.unlockCondition?.type === 'required_item' && (
                  <select
                    value={selectedStep.unlockCondition.requiredItemId || ''}
                    onChange={(e) =>
                      updateStep(selectedStep.id, {
                        unlockCondition: {
                          ...selectedStep.unlockCondition!,
                          requiredItemId: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-bold"
                  >
                    <option value="">— Choisir un objet offert par une étape —</option>
                    {allItemsDefinedInEditing.map(({ item }) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.id})
                      </option>
                    ))}
                  </select>
                )}

                {selectedStep.unlockCondition?.type === 'required_games_won' && (
                  <div className="space-y-1.5 max-h-32 overflow-y-auto bg-white p-2.5 rounded-xl border border-stone-200">
                    {editing.steps
                      .filter((st) => st.id !== selectedStep.id)
                      .map((st) => {
                        const checked = (
                          selectedStep.unlockCondition?.requiredGameIds || []
                        ).includes(st.gameId);
                        return (
                          <label
                            key={st.id}
                            className="flex items-center gap-2 text-xs font-medium cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const current = new Set(
                                  selectedStep.unlockCondition?.requiredGameIds || []
                                );
                                if (e.target.checked) current.add(st.gameId);
                                else current.delete(st.gameId);
                                updateStep(selectedStep.id, {
                                  unlockCondition: {
                                    ...selectedStep.unlockCondition!,
                                    requiredGameIds: Array.from(current),
                                  },
                                });
                              }}
                            />
                            <span>
                              {st.titleOverride || gameById.get(st.gameId)?.title || st.gameId}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                )}

                {selectedStep.unlockCondition?.type === 'club_formula' && (
                  <input
                    type="text"
                    value={selectedStep.unlockCondition.clubFormula || ''}
                    onChange={(e) =>
                      updateStep(selectedStep.id, {
                        unlockCondition: {
                          ...selectedStep.unlockCondition!,
                          clubFormula: e.target.value,
                        },
                      })
                    }
                    placeholder="Nom de la formule Club requise"
                    className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs"
                  />
                )}
              </div>

              {/* VIRTUAL ITEM REWARD */}
              <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#21463A]/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-black uppercase text-[#1D3B31]">
                    <Backpack className="w-4 h-4 text-[#21463A]" />
                    <span>Objet / Indice virtuel gagné à cette étape</span>
                  </div>
                  {selectedStep.rewardItem ? (
                    <button
                      type="button"
                      onClick={() => updateStep(selectedStep.id, { rewardItem: undefined })}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Retirer l’objet
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        updateStep(selectedStep.id, {
                          rewardItem: {
                            id: `item-${Math.random().toString(36).slice(2, 7)}`,
                            name: 'Clé du beffroi',
                            iconSvgId: 'key',
                            description: 'Une clé gravée découverte après ce défi.',
                            readableContent: '',
                            secretValue: '',
                          },
                        })
                      }
                      className="px-3 py-1 rounded-lg bg-[#21463A] text-white text-[11px] font-black cursor-pointer"
                    >
                      + Ajouter un objet
                    </button>
                  )}
                </div>

                {selectedStep.rewardItem && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={selectedStep.rewardItem.name}
                        onChange={(e) =>
                          updateStep(selectedStep.id, {
                            rewardItem: { ...selectedStep.rewardItem!, name: e.target.value },
                          })
                        }
                        placeholder="Nom de l’objet (ex : Enveloppe scellée)"
                        className="px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-bold"
                      />
                      <select
                        value={selectedStep.rewardItem.iconSvgId || 'key'}
                        onChange={(e) =>
                          updateStep(selectedStep.id, {
                            rewardItem: {
                              ...selectedStep.rewardItem!,
                              iconSvgId: e.target.value,
                            },
                          })
                        }
                        className="px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-bold"
                      >
                        {MAZE_SVG_ASSETS.map((a) => (
                          <option key={a.id} value={a.id}>
                            Illustration : {a.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={selectedStep.rewardItem.description}
                      onChange={(e) =>
                        updateStep(selectedStep.id, {
                          rewardItem: {
                            ...selectedStep.rewardItem!,
                            description: e.target.value,
                          },
                        })
                      }
                      placeholder="Description courte de l’objet..."
                      className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={selectedStep.rewardItem.readableContent || ''}
                        onChange={(e) =>
                          updateStep(selectedStep.id, {
                            rewardItem: {
                              ...selectedStep.rewardItem!,
                              readableContent: e.target.value,
                            },
                          })
                        }
                        placeholder="Contenu lisible / note secrète"
                        className="px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs"
                      />
                      <input
                        type="text"
                        value={selectedStep.rewardItem.secretValue || ''}
                        onChange={(e) =>
                          updateStep(selectedStep.id, {
                            rewardItem: {
                              ...selectedStep.rewardItem!,
                              secretValue: e.target.value,
                            },
                          })
                        }
                        placeholder="Mot de passe / code révélé (optionnel)"
                        className="px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* BRANCHING & CONVERGENCE */}
              <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-black uppercase text-purple-950">
                    <GitBranch className="w-4 h-4 text-purple-700" />
                    <span>Embranchements, convergence & fin</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const newChoice: AdventureBranchChoice = {
                        id: `choice-${Math.random().toString(36).slice(2, 6)}`,
                        label: 'Nouveau choix',
                        description: '',
                      };
                      updateStep(selectedStep.id, {
                        branches: [...(selectedStep.branches || []), newChoice],
                      });
                    }}
                    className="px-3 py-1 rounded-lg bg-purple-700 text-white text-[11px] font-black cursor-pointer"
                  >
                    + Ajouter un choix
                  </button>
                </div>

                {/* Convergence / Direct next step */}
                {(!selectedStep.branches || selectedStep.branches.length === 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-purple-900 mb-1">
                        Étape suivante explicite (convergence)
                      </label>
                      <select
                        value={selectedStep.nextStepId || ''}
                        onChange={(e) =>
                          updateStep(selectedStep.id, {
                            nextStepId: e.target.value || undefined,
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs font-bold"
                      >
                        <option value="">Ordre normal de la liste</option>
                        {editing.steps
                          .filter((st) => st.id !== selectedStep.id)
                          .map((st, i) => (
                            <option key={st.id} value={st.id}>
                              Aller vers : {st.titleOverride || gameById.get(st.gameId)?.title || `Étape ${i + 1}`}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-purple-900 mb-1">
                        Ou déclencher une fin précise
                      </label>
                      <select
                        value={selectedStep.endingId || ''}
                        onChange={(e) =>
                          updateStep(selectedStep.id, {
                            endingId: e.target.value || undefined,
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs font-bold"
                      >
                        <option value="">Aucune fin spécifique</option>
                        {(editing.endings || []).map((end) => (
                          <option key={end.id} value={end.id}>
                            Fin : {end.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {selectedStep.branches && selectedStep.branches.length > 0 && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={selectedStep.branchPrompt || ''}
                      onChange={(e) =>
                        updateStep(selectedStep.id, { branchPrompt: e.target.value })
                      }
                      placeholder="Question posée au joueur (ex : Quel chemin choisis-tu ?)"
                      className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs font-bold"
                    />
                    {selectedStep.branches.map((choice, cIdx) => (
                      <div
                        key={choice.id}
                        className="p-3 bg-white rounded-xl border border-purple-200 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={choice.label}
                            onChange={(e) => {
                              const next = [...selectedStep.branches!];
                              next[cIdx] = { ...choice, label: e.target.value };
                              updateStep(selectedStep.id, { branches: next });
                            }}
                            placeholder="Libellé du choix"
                            className="flex-1 px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = selectedStep.branches!.filter(
                                (b) => b.id !== choice.id
                              );
                              updateStep(selectedStep.id, { branches: next });
                            }}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={choice.targetStepId || ''}
                            onChange={(e) => {
                              const next = [...selectedStep.branches!];
                              next[cIdx] = {
                                ...choice,
                                targetStepId: e.target.value || undefined,
                                targetEndingId: e.target.value ? undefined : choice.targetEndingId,
                              };
                              updateStep(selectedStep.id, { branches: next });
                            }}
                            className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                          >
                            <option value="">→ Étape cible...</option>
                            {editing.steps
                              .filter((st) => st.id !== selectedStep.id)
                              .map((st) => (
                                <option key={st.id} value={st.id}>
                                  Étape : {st.titleOverride || gameById.get(st.gameId)?.title || st.id}
                                </option>
                              ))}
                          </select>
                          <select
                            value={choice.targetEndingId || ''}
                            onChange={(e) => {
                              const next = [...selectedStep.branches!];
                              next[cIdx] = {
                                ...choice,
                                targetEndingId: e.target.value || undefined,
                                targetStepId: e.target.value ? undefined : choice.targetStepId,
                              };
                              updateStep(selectedStep.id, { branches: next });
                            }}
                            className="px-2.5 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                          >
                            <option value="">→ Ou Fin cible...</option>
                            {(editing.endings || []).map((end) => (
                              <option key={end.id} value={end.id}>
                                Fin : {end.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 4. EPILOGUE & MULTIPLE ENDINGS */}
      <div className="bg-white border-2 border-stone-200 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#C99A3B]" />
            <h3 className="text-sm font-black uppercase tracking-wider text-[#1D3B31]">
              4. Épilogue, Récompense & Fins multiples
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              const newEnd: AdventureEnding = {
                id: `ending-${(editing.endings?.length || 0) + 1}`,
                title: `Fin #${(editing.endings?.length || 0) + 1}`,
                epilogue: '',
                rewardTitle: '',
              };
              setEditing({
                ...editing,
                endings: [...(editing.endings || []), newEnd],
              });
            }}
            className="px-3.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-black cursor-pointer"
          >
            + Ajouter une fin alternative
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
              Épilogue principal (par défaut)
            </label>
            <textarea
              rows={3}
              value={editing.epilogue || ''}
              onChange={(e) => setEditing({ ...editing, epilogue: e.target.value })}
              placeholder="Texte de conclusion générale de l’aventure..."
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs leading-relaxed"
            />
          </div>
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Titre de la récompense virtuelle (facultatif)
              </label>
              <input
                type="text"
                value={editing.virtualRewardTitle || ''}
                onChange={(e) =>
                  setEditing({ ...editing, virtualRewardTitle: e.target.value })
                }
                placeholder="Ex : Badge Détective de Valbrume"
                className="w-full px-3.5 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-black uppercase text-slate-600 mb-1">
                Description de la récompense
              </label>
              <input
                type="text"
                value={editing.virtualRewardDescription || ''}
                onChange={(e) =>
                  setEditing({ ...editing, virtualRewardDescription: e.target.value })
                }
                placeholder="Détails de la récompense finale..."
                className="w-full px-3.5 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs"
              />
            </div>
          </div>
        </div>

        {(editing.endings || []).length > 0 && (
          <div className="space-y-3 pt-2 border-t border-stone-100">
            {(editing.endings || []).map((end, eIdx) => (
              <div
                key={end.id}
                className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#C99A3B]/45 space-y-2.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={end.title}
                    onChange={(e) => {
                      const next = [...(editing.endings || [])];
                      next[eIdx] = { ...end, title: e.target.value };
                      setEditing({ ...editing, endings: next });
                    }}
                    placeholder="Titre de cette fin"
                    className="flex-1 px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-black"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        endings: (editing.endings || []).filter((x) => x.id !== end.id),
                      })
                    }
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={end.epilogue}
                  onChange={(e) => {
                    const next = [...(editing.endings || [])];
                    next[eIdx] = { ...end, epilogue: e.target.value };
                    setEditing({ ...editing, endings: next });
                  }}
                  placeholder="Texte complet de cet épilogue..."
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={end.rewardTitle || ''}
                    onChange={(e) => {
                      const next = [...(editing.endings || [])];
                      next[eIdx] = { ...end, rewardTitle: e.target.value };
                      setEditing({ ...editing, endings: next });
                    }}
                    placeholder="Récompense de cette fin (optionnel)"
                    className="px-3 py-1.5 bg-white border border-stone-300 rounded-xl text-xs"
                  />
                  <input
                    type="text"
                    value={end.rewardCode || ''}
                    onChange={(e) => {
                      const next = [...(editing.endings || [])];
                      next[eIdx] = { ...end, rewardCode: e.target.value };
                      setEditing({ ...editing, endings: next });
                    }}
                    placeholder="Code secret / promo de fin (optionnel)"
                    className="px-3 py-1.5 bg-white border border-stone-300 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
