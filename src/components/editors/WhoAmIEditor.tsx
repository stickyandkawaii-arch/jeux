import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  SlidersHorizontal,
  Sparkles,
  Image as ImageIcon,
  Upload,
  X,
  RotateCcw,
  CheckCircle2,
  Lightbulb,
} from 'lucide-react';
import {
  WhoAmIPlayer,
  WhoAmIData,
  DEFAULT_WHO_AM_I_DATA,
  normalizeWhoAmIData,
} from '../players/WhoAmIPlayer';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';

interface WhoAmIEditorProps {
  data: any;
  setData: (data: any) => void;
  title?: string;
  onTitleChange?: (value: string) => void;
  description?: string;
  onDescriptionChange?: (value: string) => void;
}

export const WhoAmIEditor: React.FC<WhoAmIEditorProps> = ({
  data,
  setData,
  title = '',
  onTitleChange,
  description = '',
  onDescriptionChange,
}) => {
  const [formState, setFormState] = useState<WhoAmIData>(() =>
    normalizeWhoAmIData(data, { preserveEmptyClues: true, fallbackToDefault: true })
  );
  const [altAnswerInput, setAltAnswerInput] = useState<string>('');
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [previewKey, setPreviewKey] = useState<number>(0);
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastEmittedJsonRef = useRef<string>('');

  // Emit normalized structure upward whenever local form changes
  const emitData = (next: WhoAmIData) => {
    const cleanedClues = next.clues.map((c) => c.trim()).filter(Boolean);
    const payload: WhoAmIData = {
      answer: next.answer.trim(),
      acceptedAnswers: next.acceptedAnswers.map((a) => a.trim()).filter(Boolean),
      clues: cleanedClues.length > 0 ? cleanedClues : [],
      successTitle: next.successTitle.trim() || 'Mystère résolu !',
      successMessage: next.successMessage,
      solutionExplanation: next.solutionExplanation,
      wrongAnswerMessage:
        next.wrongAnswerMessage.trim() ||
        'Ce n’est pas encore ça… Observe bien les indices.',
      revealImageUrl: next.revealImageUrl.trim(),
      allowGiveUp: next.allowGiveUp,
    };
    lastEmittedJsonRef.current = JSON.stringify(payload);
    setData(payload);
  };

  // Ensure initial mount populates parent `customGameData` (important for immediate JSON export & save)
  useEffect(() => {
    emitData(formState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync cleanly when `data` changes externally (e.g. JSON import in GameCreator)
  useEffect(() => {
    if (!data || typeof data !== 'object') return;
    const incomingJson = JSON.stringify(data);
    if (incomingJson === lastEmittedJsonRef.current) return;

    const normalized = normalizeWhoAmIData(data, {
      preserveEmptyClues: true,
      fallbackToDefault: true,
    });
    lastEmittedJsonRef.current = JSON.stringify(normalized);
    setFormState(normalized);
  }, [data]);

  const updateField = <K extends keyof WhoAmIData>(field: K, value: WhoAmIData[K]) => {
    setFormState((prev) => {
      const next = { ...prev, [field]: value };
      emitData(next);
      return next;
    });
  };

  // Accepted alternative answers management
  const handleAddAcceptedAnswer = () => {
    const trimmed = altAnswerInput.trim();
    if (!trimmed) return;
    const exists = formState.acceptedAnswers.some(
      (a) => a.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setAltAnswerInput('');
      return;
    }
    updateField('acceptedAnswers', [...formState.acceptedAnswers, trimmed]);
    setAltAnswerInput('');
  };

  const handleRemoveAcceptedAnswer = (index: number) => {
    updateField(
      'acceptedAnswers',
      formState.acceptedAnswers.filter((_, idx) => idx !== index)
    );
  };

  // Progressive clues management (add, edit, remove, reorder)
  const handleClueChange = (index: number, value: string) => {
    const nextClues = [...formState.clues];
    nextClues[index] = value;
    updateField('clues', nextClues);
  };

  const handleAddClue = () => {
    updateField('clues', [...formState.clues, '']);
  };

  const handleRemoveClue = (index: number) => {
    if (formState.clues.length <= 1) return;
    updateField(
      'clues',
      formState.clues.filter((_, idx) => idx !== index)
    );
  };

  const handleMoveClue = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= formState.clues.length) return;
    const nextClues = [...formState.clues];
    const [moved] = nextClues.splice(index, 1);
    nextClues.splice(targetIndex, 0, moved);
    updateField('clues', nextClues);
  };

  const handleLoadExample = () => {
    const example: WhoAmIData = {
      ...DEFAULT_WHO_AM_I_DATA,
      acceptedAnswers: [...DEFAULT_WHO_AM_I_DATA.acceptedAnswers],
      clues: [...DEFAULT_WHO_AM_I_DATA.clues],
    };
    setFormState(example);
    emitData(example);
    if (onTitleChange && !title.trim()) {
      onTitleChange('Le mystérieux artiste de Valbrume');
    }
    if (onDescriptionChange && !description.trim()) {
      onDescriptionChange(
        'Ce matin, les fenêtres de Valbrume se sont réveillées couvertes de délicats dessins glacés. Découvre les indices un à un pour identifier qui est passé durant la nuit.'
      );
    }
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setIsUploadingImage(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimension: 960,
        quality: 0.82,
      });
      updateField('revealImageUrl', dataUrl);
    } catch (err: any) {
      setUploadError(err?.message || 'Impossible de charger cette image.');
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const nonEmptyClueCount = formState.clues.filter((c) => c.trim().length > 0).length;

  return (
    <div className="space-y-5 text-left">
      {/* Header & Mode Switcher (Configuration vs Live Preview) */}
      <div className="bg-[#FAF6EE] border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#1D3B31]">
            <Sparkles className="w-4 h-4 text-[#C99A3B] shrink-0" />
            <h4 className="font-serif text-base sm:text-lg font-bold">
              Qui suis-je ? — Devinette à indices progressifs
            </h4>
          </div>
          <p className="text-xs text-[#4B6158] leading-relaxed">
            Les indices se dévoilent un par un à la demande du joueur, avec saisie libre et fin d’histoire personnalisée.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="inline-flex rounded-xl bg-white border border-[#D4E0DC] p-1">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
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

      {/* =========================================================
          MODE PREVIEW: FULL INTERACTIVE IN-ADMIN PREVIEW
          ========================================================= */}
      {viewMode === 'preview' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#EEF6F3] border border-[#D4E0DC] rounded-2xl px-4 py-3">
            <p className="text-xs text-[#21463A] font-medium">
              Aperçu interactif complet : teste les indices, la saisie des réponses, le bouton « Voir la solution » et l’écran de fin.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF6EE] border border-[#D4E0DC] text-[#1D3B31] text-xs font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser l’aperçu</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Retour à l’édition</span>
              </button>
            </div>
          </div>

          <div className="py-2">
            <WhoAmIPlayer
              key={previewKey}
              gameData={formState}
              title={title || 'Qui suis-je ? (Aperçu)'}
              description={description}
              isPreview={true}
              onBackToPortal={() => setViewMode('edit')}
            />
          </div>
        </div>
      ) : (
        /* =========================================================
           MODE EDIT: COMPLETE CONFIGURATION FORM
           ========================================================= */
        <div className="space-y-5">
          {/* Quick Example Helper */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs font-medium text-[#5B7269]">
              {nonEmptyClueCount} {nonEmptyClueCount > 1 ? 'indices renseignés' : 'indice renseigné'} ·{' '}
              {formState.acceptedAnswers.length + (formState.answer.trim() ? 1 : 0)}{' '}
              {formState.acceptedAnswers.length + (formState.answer.trim() ? 1 : 0) > 1
                ? 'réponses acceptées'
                : 'réponse acceptée'}
            </span>
            <button
              type="button"
              onClick={handleLoadExample}
              className="text-xs font-semibold text-[#21463A] hover:underline cursor-pointer"
            >
              Charger l’exemple « Valbrume / Givre »
            </button>
          </div>

          {/* 1. TITRE & DESCRIPTION IMMERSIVE (synchronisés avec le formulaire général) */}
          {(onTitleChange || onDescriptionChange) && (
            <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-4">
              <h5 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
                1. Présentation de l’énigme
              </h5>

              {onTitleChange && (
                <div>
                  <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                    Titre du jeu
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => onTitleChange(e.target.value)}
                    placeholder="Ex : Le mystérieux artiste de Valbrume"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31]"
                  />
                </div>
              )}

              {onDescriptionChange && (
                <div>
                  <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                    Description immersive
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => onDescriptionChange(e.target.value)}
                    placeholder="Plonge le joueur dans l’ambiance avant le premier indice…"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31] leading-relaxed"
                  />
                </div>
              )}
            </section>
          )}

          {/* 2. RÉPONSE PRINCIPALE & RÉPONSES ALTERNATIVES */}
          <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
                2. Solution & réponses acceptées
              </h5>
              <span className="text-[11px] text-[#5B7269]">
                Majuscules, accents et espaces superflus sont automatiquement ignorés
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                Réponse principale <span className="text-[#B82E3D]">*</span>
              </label>
              <input
                type="text"
                value={formState.answer}
                onChange={(e) => updateField('answer', e.target.value)}
                placeholder="Ex : Givre"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm font-semibold text-[#1D3B31]"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-[#1D3B31]">
                Réponses alternatives acceptées (facultatif)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={altAnswerInput}
                  onChange={(e) => setAltAnswerInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddAcceptedAnswer();
                    }
                  }}
                  placeholder="Ex : Le givre, Du givre…"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31]"
                />
                <button
                  type="button"
                  onClick={handleAddAcceptedAnswer}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EEF6F3] hover:bg-[#D4E0DC]/70 text-[#21463A] border border-[#D4E0DC] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ajouter</span>
                </button>
              </div>

              {formState.acceptedAnswers.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {formState.acceptedAnswers.map((alt, idx) => (
                    <span
                      key={`${alt}-${idx}`}
                      className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-xl bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-medium text-[#1D3B31]"
                    >
                      <span>{alt}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAcceptedAnswer(idx)}
                        aria-label={`Supprimer la réponse alternative ${alt}`}
                        className="p-0.5 rounded-md text-[#5B7269] hover:text-[#B82E3D] hover:bg-white transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 3. INDICES PROGRESSIFS (ORDRE, AJOUT, SUPPRESSION, RÉORGANISATION) */}
          <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-[#C99A3B]" />
                <h5 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
                  3. Indices progressifs (dans l’ordre d’apparition)
                </h5>
              </div>
              <button
                type="button"
                onClick={handleAddClue}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un indice</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {formState.clues.map((clue, index) => (
                <div
                  key={index}
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF6EE]/70 border border-[#D4E0DC]"
                >
                  <div className="shrink-0 w-7 h-7 rounded-lg bg-[#EEF6F3] border border-[#D4E0DC] text-[#21463A] font-serif text-xs font-bold flex items-center justify-center mt-1">
                    {index + 1}
                  </div>

                  <div className="flex-1 min-w-0">
                    <textarea
                      rows={2}
                      value={clue}
                      onChange={(e) => handleClueChange(index, e.target.value)}
                      placeholder={
                        index === 0
                          ? 'Premier indice dévoilé dès le lancement du jeu…'
                          : `Indice n°${index + 1}…`
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#D4E0DC] focus:border-[#21463A] focus:outline-none text-sm text-[#1D3B31] leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMoveClue(index, -1)}
                      disabled={index === 0}
                      title="Monter cet indice"
                      aria-label={`Monter l'indice ${index + 1}`}
                      className="p-1.5 rounded-lg bg-white border border-[#D4E0DC] text-[#21463A] hover:bg-[#EEF6F3] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveClue(index, 1)}
                      disabled={index === formState.clues.length - 1}
                      title="Descendre cet indice"
                      aria-label={`Descendre l'indice ${index + 1}`}
                      className="p-1.5 rounded-lg bg-white border border-[#D4E0DC] text-[#21463A] hover:bg-[#EEF6F3] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveClue(index)}
                      disabled={formState.clues.length <= 1}
                      title="Supprimer cet indice"
                      aria-label={`Supprimer l'indice ${index + 1}`}
                      className="p-1.5 rounded-lg bg-white border border-[#D4E0DC] text-[#5B7269] hover:text-[#B82E3D] hover:border-[#B82E3D]/40 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. FIN DU JEU, HISTOIRE & ILLUSTRATION */}
          <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 space-y-4">
            <h5 className="text-xs font-bold uppercase tracking-[0.14em] text-[#21463A]">
              4. Révélation, épilogue & illustration
            </h5>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                  Titre de réussite
                </label>
                <input
                  type="text"
                  value={formState.successTitle}
                  onChange={(e) => updateField('successTitle', e.target.value)}
                  placeholder="Mystère résolu !"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                  Message en cas de mauvaise réponse
                </label>
                <input
                  type="text"
                  value={formState.wrongAnswerMessage}
                  onChange={(e) => updateField('wrongAnswerMessage', e.target.value)}
                  placeholder="Ce n’est pas encore ça… Observe bien les indices."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                Message de réussite personnalisé (fin de l’histoire)
              </label>
              <textarea
                rows={4}
                value={formState.successMessage}
                onChange={(e) => updateField('successMessage', e.target.value)}
                placeholder="Raconte le dénouement de l’histoire lorsque le joueur découvre la réponse…"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31] leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D3B31] mb-1.5">
                Explication de la solution (affichée en fin de partie ou en cas d’abandon)
              </label>
              <textarea
                rows={3}
                value={formState.solutionExplanation}
                onChange={(e) => updateField('solutionExplanation', e.target.value)}
                placeholder="Explication culturelle, scientifique ou narrative de la réponse…"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31] leading-relaxed"
              />
            </div>

            {/* Illustration facultative révélée à la fin */}
            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#1D3B31]">
                <ImageIcon className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Illustration facultative révélée à la fin (URL ou fichier)</span>
              </label>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={formState.revealImageUrl}
                  onChange={(e) => updateField('revealImageUrl', e.target.value)}
                  placeholder="https://… (laisser vide si aucune illustration)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF6EE]/60 border border-[#D4E0DC] focus:border-[#21463A] focus:bg-white focus:outline-none text-sm text-[#1D3B31]"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#EEF6F3] hover:bg-[#D4E0DC]/70 text-[#21463A] border border-[#D4E0DC] text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploadingImage ? 'Chargement…' : 'Importer une image'}</span>
                </button>
                {formState.revealImageUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => updateField('revealImageUrl', '')}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-white hover:bg-[#FAF6EE] text-[#5B7269] hover:text-[#B82E3D] border border-[#D4E0DC] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Retirer</span>
                  </button>
                )}
              </div>

              {uploadError && (
                <p className="text-xs text-[#B82E3D] font-medium">{uploadError}</p>
              )}

              {formState.revealImageUrl.trim() && (
                <div className="rounded-xl overflow-hidden border border-[#D4E0DC] bg-[#FAF6EE] max-w-xs">
                  <img
                    src={formState.revealImageUrl}
                    alt="Aperçu de l’illustration de fin"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-44 object-cover block"
                  />
                </div>
              )}
            </div>
          </section>

          {/* 5. OPTIONS DE JEU (ABANDON) */}
          <section className="bg-white border border-[#D4E0DC] rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1D3B31]">
                <CheckCircle2 className="w-4 h-4 text-[#21463A]" />
                <span>Autoriser le bouton « Voir la solution »</span>
              </div>
              <p className="text-xs text-[#5B7269]">
                Permet au joueur d’abandonner après une demande de confirmation pour consulter la réponse et son explication.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={formState.allowGiveUp}
              onClick={() => updateField('allowGiveUp', !formState.allowGiveUp)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                formState.allowGiveUp ? 'bg-[#21463A]' : 'bg-[#D4E0DC]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  formState.allowGiveUp ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </section>
        </div>
      )}
    </div>
  );
};
