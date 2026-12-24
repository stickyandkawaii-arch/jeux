import React, { useMemo, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Monitor,
  Palette,
  RotateCcw,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AdventureItem,
  AdventureMapTheme,
  GameItem,
  MapBackgroundDisplayMode,
  MapDestinationStyle,
  MapHeaderIllustrationStyle,
  MapMedallionSize,
  MapVerticalSpacing,
} from '../../types';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { AdventureInvestigationMap } from './AdventureInvestigationMap';
import {
  DEFAULT_MAP_APPEARANCE,
  resolveMapAppearance,
} from './adventureMapGraph';

interface AdventureMapAppearanceEditorProps {
  adventure: AdventureItem;
  allGames: GameItem[];
  onChange: (nextAdventure: AdventureItem) => void;
}

const HEADER_OPTIONS: Array<{ value: MapHeaderIllustrationStyle; label: string }> = [
  { value: 'postal_valbrume', label: 'Enveloppe & cachet postal (maquette)' },
  { value: 'envelope_only', label: 'Enveloppe cachetée centrée' },
  { value: 'compass', label: 'Rose des vents ancienne' },
  { value: 'ornate_line', label: 'Filet doré & étoile' },
  { value: 'none', label: 'Aucune illustration' },
];

const DESTINATION_OPTIONS: Array<{ value: MapDestinationStyle; label: string }> = [
  { value: 'wax_envelope_holly', label: 'Enveloppes cachetées & rameaux (maquette)' },
  { value: 'wax_envelope', label: 'Enveloppes cachetées épurées' },
  { value: 'vintage_seal', label: 'Sceaux de cire dorés' },
  { value: 'flag_medallion', label: 'Médaillons avec drapeau' },
];

const DISPLAY_MODE_OPTIONS: Array<{ value: MapBackgroundDisplayMode; label: string }> = [
  { value: 'cover', label: 'Remplir (Cover)' },
  { value: 'contain', label: 'Ajuster sans rogner (Contain)' },
  { value: 'fill', label: 'Étirer au cadre (Fill)' },
];

const MEDALLION_SIZE_OPTIONS: Array<{ value: MapMedallionSize; label: string }> = [
  { value: 'compact', label: 'Compact' },
  { value: 'normal', label: 'Intermédiaire' },
  { value: 'large', label: 'Grand (maquette)' },
];

const VERTICAL_SPACING_OPTIONS: Array<{ value: MapVerticalSpacing; label: string }> = [
  { value: 'compact', label: 'Serré' },
  { value: 'normal', label: 'Équilibré (maquette)' },
  { value: 'spacious', label: 'Aéré' },
];

/**
 * Fallback preview adventure shown ONLY in the live preview when a newly created adventure has 0 steps yet,
 * so the creator can immediately preview colors, medallions, paths, and background images.
 */
function buildPreviewDemoAdventure(base: AdventureItem): {
  previewAdventure: AdventureItem;
  previewStatuses: Array<{
    step: any;
    game: GameItem | null;
    completed: boolean;
    unlock: { unlocked: boolean; reason?: string };
  }>;
} {
  const demoSteps = [
    { id: 'prev-1', gameId: 'pg1', titleOverride: 'Les ruelles sous la neige', nextStepId: 'prev-2', gameType: 'maze' },
    { id: 'prev-2', gameId: 'pg2', titleOverride: 'La boussole d’Auguste', nextStepId: 'prev-3', gameType: 'treasure_hunt' },
    {
      id: 'prev-3',
      gameId: 'pg3',
      titleOverride: 'La croisée des sentiers',
      gameType: 'branch_signpost',
      branches: [
        { id: 'br-a', label: 'Voie A', targetStepId: 'prev-4' },
        { id: 'br-b', label: 'Voie B', targetStepId: 'prev-5' },
      ],
    },
    { id: 'prev-4', gameId: 'pg4', titleOverride: 'La lettre oubliée', nextStepId: 'prev-6', gameType: 'coded_phrase' },
    { id: 'prev-5', gameId: 'pg5', titleOverride: 'La balance du clocher', nextStepId: 'prev-6', gameType: 'true_false' },
    { id: 'prev-6', gameId: 'pg6', titleOverride: 'Le salon des cartes', nextStepId: 'prev-7', gameType: 'association' },
    { id: 'prev-7', gameId: 'pg7', titleOverride: 'Le registre de la gare', nextStepId: 'prev-8', gameType: 'logigramme' },
    { id: 'prev-8', gameId: 'pg8', titleOverride: 'L’indice caché', nextStepId: 'prev-9', gameType: 'hidden_objects' },
    {
      id: 'prev-9',
      gameId: 'pg9',
      titleOverride: 'Le coffre scellé',
      gameType: 'secret_code',
      branches: [
        { id: 'end-a', label: 'Fin I', targetEndingId: 'prev-end-1' },
        { id: 'end-b', label: 'Fin II', targetEndingId: 'prev-end-2' },
        { id: 'end-c', label: 'Fin III', targetEndingId: 'prev-end-3' },
      ],
    },
  ];

  const previewAdventure: AdventureItem = {
    ...base,
    title: base.title?.trim() || 'L’enveloppe argentée',
    hideFutureStepTitles: base.hideFutureStepTitles ?? true,
    startStepId: 'prev-1',
    steps: demoSteps.map(({ gameType: _gt, ...step }) => step),
    endings: [
      { id: 'prev-end-1', title: 'Destination I', epilogue: '' },
      { id: 'prev-end-2', title: 'Destination II', epilogue: '' },
      { id: 'prev-end-3', title: 'Destination III', epilogue: '' },
    ],
  };

  const previewStatuses = demoSteps.map((s, idx) => ({
    step: s,
    game: {
      id: s.gameId,
      title: s.titleOverride,
      gameType: s.gameType as any,
    } as GameItem,
    completed: false,
    unlock: {
      unlocked: idx === 0,
      reason: idx === 0 ? undefined : 'Termine l’étape précédente pour débloquer celle-ci.',
    },
  }));

  return { previewAdventure, previewStatuses };
}

export const AdventureMapAppearanceEditor: React.FC<AdventureMapAppearanceEditorProps> = ({
  adventure,
  allGames,
  onChange,
}) => {
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [uploadingTarget, setUploadingTarget] = useState<'desktop' | 'mobile' | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const desktopFileRef = useRef<HTMLInputElement | null>(null);
  const mobileFileRef = useRef<HTMLInputElement | null>(null);

  const resolved = useMemo(() => resolveMapAppearance(adventure), [adventure]);

  const updateTheme = (patch: Partial<AdventureMapTheme>) => {
    const nextTheme: AdventureMapTheme = {
      ...(adventure.mapTheme || {}),
      ...patch,
    };

    // Keep legacy top-level fields synchronized for 100% backward compatibility
    const nextAdventure: AdventureItem = {
      ...adventure,
      mapTheme: nextTheme,
      ...(patch.paperColor !== undefined
        ? { mapBackgroundColor: patch.paperColor }
        : patch.backgroundColor !== undefined
          ? { mapBackgroundColor: patch.backgroundColor }
          : {}),
      ...(patch.mapBackgroundImageUrl !== undefined
        ? { mapBackgroundImageUrl: patch.mapBackgroundImageUrl }
        : {}),
    };

    if (patch.paperColor !== undefined) {
      nextTheme.backgroundColor = patch.paperColor;
    }
    if (patch.pathColor !== undefined) {
      nextTheme.accentColor = patch.pathColor;
    }

    onChange(nextAdventure);
  };

  const handleResetDefaults = () => {
    setUploadError(null);
    onChange({
      ...adventure,
      mapBackgroundColor: DEFAULT_MAP_APPEARANCE.paperColor,
      mapBackgroundImageUrl: '',
      mapTheme: {
        backgroundColor: DEFAULT_MAP_APPEARANCE.paperColor,
        paperColor: DEFAULT_MAP_APPEARANCE.paperColor,
        primaryColor: DEFAULT_MAP_APPEARANCE.primaryColor,
        secondaryColor: DEFAULT_MAP_APPEARANCE.secondaryColor,
        accentColor: DEFAULT_MAP_APPEARANCE.pathColor,
        pathColor: DEFAULT_MAP_APPEARANCE.pathColor,
        borderColor: DEFAULT_MAP_APPEARANCE.borderColor,
        medallionColor: DEFAULT_MAP_APPEARANCE.medallionColor,
        mapBackgroundImageUrl: '',
        mobileBackgroundImageUrl: '',
        backgroundOpacity: DEFAULT_MAP_APPEARANCE.backgroundOpacity,
        backgroundPosX: DEFAULT_MAP_APPEARANCE.backgroundPosX,
        backgroundPosY: DEFAULT_MAP_APPEARANCE.backgroundPosY,
        backgroundScale: DEFAULT_MAP_APPEARANCE.backgroundScale,
        backgroundMode: DEFAULT_MAP_APPEARANCE.backgroundMode,
        headerIllustration: DEFAULT_MAP_APPEARANCE.headerIllustration,
        headerStampText: DEFAULT_MAP_APPEARANCE.headerStampText,
        destinationStyle: DEFAULT_MAP_APPEARANCE.destinationStyle,
        animationsEnabled: DEFAULT_MAP_APPEARANCE.animationsEnabled,
        medallionSize: DEFAULT_MAP_APPEARANCE.medallionSize,
        verticalSpacing: DEFAULT_MAP_APPEARANCE.verticalSpacing,
      },
    });
  };

  const handleImageFileSelected = async (
    target: 'desktop' | 'mobile',
    file: File | undefined
  ) => {
    if (!file) return;
    setUploadError(null);
    setUploadingTarget(target);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxDimension: target === 'mobile' ? 960 : 1400,
        quality: 0.84,
      });
      if (target === 'desktop') {
        updateTheme({ mapBackgroundImageUrl: dataUrl });
      } else {
        updateTheme({ mobileBackgroundImageUrl: dataUrl });
      }
    } catch (err: any) {
      setUploadError(
        err?.message || 'Impossible de charger cette image. Essaie un fichier JPG, PNG ou WebP.'
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  // Build real live preview statuses from the adventure's own steps (or demo preview if 0 steps)
  const gameById = useMemo(
    () => new Map(allGames.map((g) => [g.id, g])),
    [allGames]
  );

  const livePreviewData = useMemo(() => {
    if (!adventure.steps || adventure.steps.length === 0) {
      return buildPreviewDemoAdventure(adventure);
    }
    const statuses = adventure.steps.map((step, idx) => ({
      step,
      game: gameById.get(step.gameId) || null,
      completed: false,
      unlock: {
        unlocked: idx === 0,
        reason: idx === 0 ? undefined : 'Termine l’étape précédente pour débloquer celle-ci.',
      },
    }));
    return {
      previewAdventure: adventure,
      previewStatuses: statuses,
    };
  }, [adventure, gameById]);

  const colorFields: Array<{
    key: keyof AdventureMapTheme;
    label: string;
    value: string;
  }> = [
    { key: 'primaryColor', label: 'Couleur principale (sapin)', value: resolved.primaryColor },
    { key: 'secondaryColor', label: 'Couleur secondaire (bordeaux)', value: resolved.secondaryColor },
    { key: 'pathColor', label: 'Couleur des chemins', value: resolved.pathColor },
    { key: 'borderColor', label: 'Couleur des bordures', value: resolved.borderColor },
    { key: 'medallionColor', label: 'Couleur des médaillons', value: resolved.medallionColor },
    { key: 'paperColor', label: 'Couleur du papier', value: resolved.paperColor },
  ];

  return (
    <div className="p-4 sm:p-5 rounded-3xl bg-[#FAF6EE] border-2 border-[#C99A3B]/50 space-y-5">
      {/* Header + Reset button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#8B232B]" />
          <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#234232]">
            Apparence de la carte
          </h3>
        </div>

        <button
          type="button"
          onClick={handleResetDefaults}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-[#C99A3B]/50 text-[#234232] hover:text-[#8B232B] text-[11px] font-black cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Réinitialiser par défaut</span>
        </button>
      </div>

      {/* ===================================================================
          A. FOND ILLUSTRÉ PERSONNALISABLE (DESKTOP + MOBILE)
          =================================================================== */}
      <div className="bg-white/90 border border-[#DFC799] rounded-2xl p-4 space-y-4">
        <div className="flex items-center gap-2 text-xs font-black text-[#234232]">
          <ImageIcon className="w-4 h-4 text-[#8B232B]" />
          <span>Fond illustré personnalisable</span>
        </div>

        <p className="text-[11px] text-[#5C534A] leading-relaxed">
          Importe un paysage illustré (montagnes, sapins, gare, village…) indépendant des médaillons et des chemins. Sans image, la carte utilise le papier ivoire texturé par défaut.
        </p>

        {uploadError && (
          <p className="text-xs font-bold text-[#8B232B] bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {uploadError}
          </p>
        )}

        {/* Desktop & Mobile background image pickers */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Desktop Image */}
          <div className="space-y-2 p-3 rounded-xl bg-[#FAF6EE]/70 border border-[#E5D7BC]">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-black text-[#234232] flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-[#8C641D]" />
                <span>Image de fond principale</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  ref={desktopFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleImageFileSelected('desktop', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => desktopFileRef.current?.click()}
                  disabled={uploadingTarget !== null}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#234232] hover:bg-[#193024] text-[#FAF3E6] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3 h-3" />
                  <span>
                    {uploadingTarget === 'desktop'
                      ? 'Chargement…'
                      : resolved.backgroundImageUrl
                        ? 'Remplacer'
                        : 'Importer'}
                  </span>
                </button>
                {resolved.backgroundImageUrl && (
                  <button
                    type="button"
                    onClick={() => updateTheme({ mapBackgroundImageUrl: '' })}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#8B232B] text-[11px] font-bold cursor-pointer"
                    title="Supprimer l’image de fond"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Supprimer</span>
                  </button>
                )}
              </div>
            </div>

            <input
              type="text"
              value={resolved.backgroundImageUrl}
              onChange={(e) => updateTheme({ mapBackgroundImageUrl: e.target.value })}
              placeholder="Ou coller une URL d’image (https://...)"
              className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-[11px]"
            />

            {resolved.backgroundImageUrl && (
              <div className="relative h-20 rounded-lg overflow-hidden border border-[#C99A3B]/45 bg-[#FAF3E6]">
                <img
                  src={resolved.backgroundImageUrl}
                  alt="Aperçu fond carte"
                  className="w-full h-full object-cover"
                  style={{ opacity: resolved.backgroundOpacity / 100 }}
                />
              </div>
            )}
          </div>

          {/* Optional Mobile Image */}
          <div className="space-y-2 p-3 rounded-xl bg-[#FAF6EE]/70 border border-[#E5D7BC]">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-black text-[#234232] flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#8C641D]" />
                <span>Fond dédié mobile (optionnel)</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  ref={mobileFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleImageFileSelected('mobile', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => mobileFileRef.current?.click()}
                  disabled={uploadingTarget !== null}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#234232] hover:bg-[#193024] text-[#FAF3E6] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3 h-3" />
                  <span>
                    {uploadingTarget === 'mobile'
                      ? 'Chargement…'
                      : resolved.mobileBackgroundImageUrl
                        ? 'Remplacer'
                        : 'Importer'}
                  </span>
                </button>
                {resolved.mobileBackgroundImageUrl && (
                  <button
                    type="button"
                    onClick={() => updateTheme({ mobileBackgroundImageUrl: '' })}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#8B232B] text-[11px] font-bold cursor-pointer"
                    title="Supprimer le fond mobile"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Supprimer</span>
                  </button>
                )}
              </div>
            </div>

            <input
              type="text"
              value={resolved.mobileBackgroundImageUrl}
              onChange={(e) => updateTheme({ mobileBackgroundImageUrl: e.target.value })}
              placeholder="Laisser vide pour réutiliser le fond principal"
              className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-[11px]"
            />

            {resolved.mobileBackgroundImageUrl && (
              <div className="relative h-20 rounded-lg overflow-hidden border border-[#C99A3B]/45 bg-[#FAF3E6]">
                <img
                  src={resolved.mobileBackgroundImageUrl}
                  alt="Aperçu fond mobile"
                  className="w-full h-full object-cover"
                  style={{ opacity: resolved.backgroundOpacity / 100 }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Fine Background Adjustments: Opacity, Pos X, Pos Y, Scale, Display Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-black uppercase text-slate-600">
              <span>Opacité</span>
              <span className="tabular-nums text-[#234232]">{resolved.backgroundOpacity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={resolved.backgroundOpacity}
              onChange={(e) => updateTheme({ backgroundOpacity: Number(e.target.value) })}
              className="w-full accent-[#234232] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-black uppercase text-slate-600">
              <span>Position X</span>
              <span className="tabular-nums text-[#234232]">{resolved.backgroundPosX}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={resolved.backgroundPosX}
              onChange={(e) => updateTheme({ backgroundPosX: Number(e.target.value) })}
              className="w-full accent-[#234232] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-black uppercase text-slate-600">
              <span>Position Y</span>
              <span className="tabular-nums text-[#234232]">{resolved.backgroundPosY}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={resolved.backgroundPosY}
              onChange={(e) => updateTheme({ backgroundPosY: Number(e.target.value) })}
              className="w-full accent-[#234232] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-black uppercase text-slate-600">
              <span>Échelle</span>
              <span className="tabular-nums text-[#234232]">{resolved.backgroundScale}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={200}
              value={resolved.backgroundScale}
              onChange={(e) => updateTheme({ backgroundScale: Number(e.target.value) })}
              className="w-full accent-[#234232] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-black uppercase text-slate-600">
              Mode d’affichage
            </label>
            <select
              value={resolved.backgroundMode}
              onChange={(e) =>
                updateTheme({ backgroundMode: e.target.value as MapBackgroundDisplayMode })
              }
              className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-bold text-[#234232]"
            >
              {DISPLAY_MODE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ===================================================================
          B. PALETTE DE COULEURS (6 COULEURS)
          =================================================================== */}
      <div className="bg-white/90 border border-[#DFC799] rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-black text-[#234232]">
          <Palette className="w-4 h-4 text-[#8B232B]" />
          <span>Couleurs de la carte</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {colorFields.map((field) => (
            <div key={field.key} className="space-y-1">
              <label className="block text-[10px] font-black uppercase text-slate-600">
                {field.label}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={field.value}
                  onChange={(e) => updateTheme({ [field.key]: e.target.value })}
                  className="w-8 h-8 rounded-lg cursor-pointer border border-stone-300 p-0.5 bg-white shrink-0"
                />
                <input
                  type="text"
                  value={field.value}
                  onChange={(e) => updateTheme({ [field.key]: e.target.value })}
                  className="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-mono text-[#234232]"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ===================================================================
          C. EN-TÊTE, DESTINATIONS, PROPORTIONS & ANIMATIONS
          =================================================================== */}
      <div className="bg-white/90 border border-[#DFC799] rounded-2xl p-4 space-y-3.5">
        <div className="flex items-center gap-2 text-xs font-black text-[#234232]">
          <Sliders className="w-4 h-4 text-[#8B232B]" />
          <span>Style, proportions et animations</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="block text-[10px] font-black uppercase text-slate-600">
              Illustration d’en-tête
            </label>
            <select
              value={resolved.headerIllustration}
              onChange={(e) =>
                updateTheme({
                  headerIllustration: e.target.value as MapHeaderIllustrationStyle,
                })
              }
              className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-bold text-[#234232]"
            >
              {HEADER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-black uppercase text-slate-600">
              Texte du cachet postal
            </label>
            <input
              type="text"
              maxLength={16}
              value={resolved.headerStampText}
              onChange={(e) => updateTheme({ headerStampText: e.target.value })}
              placeholder="VALBRUME"
              className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-bold uppercase text-[#234232]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-black uppercase text-slate-600">
              Destinations finales
            </label>
            <select
              value={resolved.destinationStyle}
              onChange={(e) =>
                updateTheme({ destinationStyle: e.target.value as MapDestinationStyle })
              }
              className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-bold text-[#234232]"
            >
              {DESTINATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-black uppercase text-slate-600">
              Taille des médaillons
            </label>
            <select
              value={resolved.medallionSize}
              onChange={(e) =>
                updateTheme({ medallionSize: e.target.value as MapMedallionSize })
              }
              className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-bold text-[#234232]"
            >
              {MEDALLION_SIZE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] font-black uppercase text-slate-600">
              Espacement vertical
            </label>
            <select
              value={resolved.verticalSpacing}
              onChange={(e) =>
                updateTheme({ verticalSpacing: e.target.value as MapVerticalSpacing })
              }
              className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-bold text-[#234232]"
            >
              {VERTICAL_SPACING_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#234232] cursor-pointer">
              <input
                type="checkbox"
                checked={resolved.animationsEnabled}
                onChange={(e) => updateTheme({ animationsEnabled: e.target.checked })}
                className="w-4 h-4 rounded accent-[#234232]"
              />
              <Sparkles className="w-3.5 h-3.5 text-[#8C641D]" />
              <span>Activer les animations discrètes (pulsation, enveloppe voyageuse, ouverture des fins)</span>
            </label>
          </div>
        </div>
      </div>

      {/* ===================================================================
          D. PRÉVISUALISATION EN TEMPS RÉEL (ORDINATEUR & MOBILE)
          =================================================================== */}
      <div className="bg-white/90 border border-[#DFC799] rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-black text-[#234232]">
              Prévisualisation en temps réel
            </p>
            <p className="text-[11px] text-[#5C534A]">
              {adventure.steps.length === 0
                ? 'Aperçu d’exemple (ajoute tes étapes ci-dessous pour prévisualiser ton propre scénario).'
                : `Rendu réel de ton aventure (${adventure.steps.length} étape${adventure.steps.length > 1 ? 's' : ''}).`}
            </p>
          </div>

          <div className="inline-flex items-center rounded-xl border border-[#C99A3B]/50 bg-[#FAF6EE] p-1">
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-colors ${
                previewDevice === 'desktop'
                  ? 'bg-[#234232] text-[#FAF3E6]'
                  : 'text-[#234232] hover:bg-white/70'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Ordinateur</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-colors ${
                previewDevice === 'mobile'
                  ? 'bg-[#234232] text-[#FAF3E6]'
                  : 'text-[#234232] hover:bg-white/70'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-[#F3ECE0] border border-[#E2D4BA] overflow-x-auto">
          <AdventureInvestigationMap
            adventure={livePreviewData.previewAdventure}
            stepStatuses={livePreviewData.previewStatuses}
            progress={null}
            collectedItemsCount={0}
            onPlayStep={() => {}}
            onUnlockStepPassword={() => false}
            onOpenInventory={() => {}}
            previewMode={previewDevice}
            compactPreview
          />
        </div>
      </div>
    </div>
  );
};
