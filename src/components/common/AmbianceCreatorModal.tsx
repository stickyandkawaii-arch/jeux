import React, { useEffect, useState } from 'react';
import { Check, Palette, Sparkles, Trash2, X } from 'lucide-react';
import { CustomSiteAmbiance, SiteThemeMode } from '../../types';
import {
  AMBIANCE_PALETTE_PRESETS,
  AmbiancePalettePreset,
  SITE_THEMES_META,
  sanitizeHexColor,
} from '../../utils/siteTheme';

interface AmbianceCreatorModalProps {
  isOpen: boolean;
  initialAmbiance?: CustomSiteAmbiance | null;
  contextHint?: string;
  onClose: () => void;
  onSave: (ambiance: CustomSiteAmbiance) => Promise<void> | void;
  onDelete?: (ambianceId: string) => Promise<void> | void;
}

const EMOJI_CHOICES = [
  '🌷',
  '🌸',
  '🍂',
  '☀️',
  '💌',
  '🪻',
  '🌲',
  '✨',
  '🎀',
  '🍓',
  '🍋',
  '🦋',
  '🌙',
  '🎨',
  '❄️',
  '🎄',
];

const BASE_DECOR_OPTIONS: Array<{
  id: SiteThemeMode;
  label: string;
  helper: string;
  emoji: string;
}> = [
  {
    id: 'classique',
    label: 'Épuré (toute l’année)',
    helper: 'Sans neige ni décor de Noël — idéal printemps, été, automne.',
    emoji: '🌸',
  },
  {
    id: 'hiver',
    label: 'Hiver doux (sans Noël)',
    helper: 'Touche hivernale douce sans sapins ni rubans de Noël.',
    emoji: '❄️',
  },
  {
    id: 'noel',
    label: 'Festif Noël',
    helper: 'Guirlandes, auvent festif et décorations de fin d’année.',
    emoji: '🎄',
  },
];

export const AmbianceCreatorModal: React.FC<AmbianceCreatorModalProps> = ({
  isOpen,
  initialAmbiance,
  contextHint,
  onClose,
  onSave,
  onDelete,
}) => {
  const isEditing = Boolean(initialAmbiance?.id);
  const [name, setName] = useState('');
  const [iconEmoji, setIconEmoji] = useState('🌷');
  const [description, setDescription] = useState('');
  const [baseTheme, setBaseTheme] = useState<SiteThemeMode>('classique');
  const [primaryColor, setPrimaryColor] = useState('#3B6B59');
  const [accentColor, setAccentColor] = useState('#C75D7A');
  const [pageBgColor, setPageBgColor] = useState('#FBF7F4');
  const [softSurfaceColor, setSoftSurfaceColor] = useState('#EFF6F2');
  const [borderColor, setBorderColor] = useState('#CFE1D7');
  const [highlightColor, setHighlightColor] = useState('#F5D59B');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setConfirmDelete(false);
    setSaving(false);

    if (initialAmbiance) {
      setName(initialAmbiance.name || '');
      setIconEmoji(initialAmbiance.iconEmoji || '✨');
      setDescription(initialAmbiance.description || '');
      setBaseTheme(initialAmbiance.baseTheme || 'classique');
      setPrimaryColor(sanitizeHexColor(initialAmbiance.primaryColor, '#5D3B82'));
      setAccentColor(sanitizeHexColor(initialAmbiance.accentColor, '#8A5EB0'));
      setPageBgColor(sanitizeHexColor(initialAmbiance.pageBgColor, '#F6F2FB'));
      setSoftSurfaceColor(sanitizeHexColor(initialAmbiance.softSurfaceColor, '#EFE7F8'));
      setBorderColor(sanitizeHexColor(initialAmbiance.borderColor, '#D8C8EC'));
      setHighlightColor(sanitizeHexColor(initialAmbiance.highlightColor, '#E7D4FA'));
    } else {
      const preset = AMBIANCE_PALETTE_PRESETS[0];
      setName('');
      setIconEmoji(preset.iconEmoji);
      setDescription('');
      setBaseTheme(preset.baseTheme);
      setPrimaryColor(preset.primaryColor);
      setAccentColor(preset.accentColor);
      setPageBgColor(preset.pageBgColor);
      setSoftSurfaceColor(preset.softSurfaceColor);
      setBorderColor(preset.borderColor);
      setHighlightColor(preset.highlightColor);
    }
  }, [isOpen, initialAmbiance]);

  if (!isOpen) return null;

  const applyPreset = (preset: AmbiancePalettePreset) => {
    if (!name.trim()) {
      setName(preset.name);
    }
    setIconEmoji(preset.iconEmoji);
    setBaseTheme(preset.baseTheme);
    setPrimaryColor(preset.primaryColor);
    setAccentColor(preset.accentColor);
    setPageBgColor(preset.pageBgColor);
    setSoftSurfaceColor(preset.softSurfaceColor);
    setBorderColor(preset.borderColor);
    setHighlightColor(preset.highlightColor);
    if (!description.trim()) {
      setDescription(preset.description);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg('Donnez un nom à votre ambiance (ex. : Printemps Pastel).');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const now = Date.now();
      const slugBase = cleanName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24);
      const id = initialAmbiance?.id || `ambiance-${slugBase || 'perso'}-${now.toString(36)}`;
      const payload: CustomSiteAmbiance = {
        id,
        name: cleanName.slice(0, 60),
        shortLabel: cleanName.slice(0, 28),
        description:
          description.trim().slice(0, 180) ||
          `Ambiance personnalisée (base ${SITE_THEMES_META[baseTheme].shortLabel}).`,
        iconEmoji: iconEmoji.trim() || '✨',
        baseTheme,
        primaryColor: sanitizeHexColor(primaryColor, '#5D3B82'),
        accentColor: sanitizeHexColor(accentColor, '#8A5EB0'),
        pageBgColor: sanitizeHexColor(pageBgColor, '#F6F2FB'),
        softSurfaceColor: sanitizeHexColor(softSurfaceColor, '#EFE7F8'),
        borderColor: sanitizeHexColor(borderColor, '#D8C8EC'),
        highlightColor: sanitizeHexColor(highlightColor, '#E7D4FA'),
        createdAt: initialAmbiance?.createdAt || now,
        updatedAt: now,
      };
      await onSave(payload);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer cette ambiance pour le moment.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!initialAmbiance?.id || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(initialAmbiance.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const colorFields: Array<{
    key: string;
    label: string;
    value: string;
    onChange: (val: string) => void;
  }> = [
    { key: 'primary', label: 'Principale (titres, boutons)', value: primaryColor, onChange: setPrimaryColor },
    { key: 'accent', label: 'Accent (étiquettes, CTA)', value: accentColor, onChange: setAccentColor },
    { key: 'pageBg', label: 'Fond de page', value: pageBgColor, onChange: setPageBgColor },
    { key: 'soft', label: 'Encarts doux', value: softSurfaceColor, onChange: setSoftSurfaceColor },
    { key: 'border', label: 'Bordures fines', value: borderColor, onChange: setBorderColor },
    { key: 'highlight', label: 'Touche lumineuse', value: highlightColor, onChange: setHighlightColor },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-[#E5DDD0] rounded-2xl shadow-2xl overflow-hidden my-auto"
      >
        <div className="px-5 py-4 border-b border-[#EFEAE1] flex items-start justify-between gap-3 bg-[#FAF7F2]">
          <div className="space-y-0.5">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#5D3B82] shrink-0" />
              <span>
                {isEditing
                  ? `Modifier l’ambiance « ${initialAmbiance?.name} »`
                  : 'Créer une nouvelle ambiance'}
              </span>
            </h3>
            <p className="text-xs text-[#5C534A]">
              {contextHint ||
                'Cette ambiance sera immédiatement disponible dans le nouvel accueil ET dans le BV.'}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6E655B] hover:text-[#1E1B18] hover:bg-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Quick seasonal palettes */}
          <div className="space-y-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6E655B]">
              Partir d’une palette prête à l’emploi (facultatif)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {AMBIANCE_PALETTE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="text-left p-2.5 rounded-xl border border-[#E5DDD0] hover:border-[#8A5EB0] bg-[#FAF8F5] hover:bg-white transition-all cursor-pointer flex items-center gap-2"
                >
                  <span className="inline-flex flex-col gap-0.5 shrink-0" aria-hidden="true">
                    <span
                      className="w-4 h-2 rounded-xs border border-black/10"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <span
                      className="w-4 h-2 rounded-xs border border-black/10"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-[#1E1B18] truncate">
                      {preset.iconEmoji} {preset.name}
                    </span>
                    <span className="block text-[10px] text-[#6E655B] truncate">
                      Base {SITE_THEMES_META[preset.baseTheme].shortLabel}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Name & Emoji */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-bold text-[#1E1B18]">
                Nom de l’ambiance <span className="text-[#B82E3D]">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. : Printemps Pastel, Automne Doux, Rentrée..."
                maxLength={60}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D6CEC2] rounded-xl focus:outline-none focus:border-[#5D3B82]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1E1B18]">Icône</label>
              <input
                type="text"
                value={iconEmoji}
                onChange={(e) => setIconEmoji(e.target.value)}
                maxLength={8}
                className="w-full px-3 py-2 text-sm text-center bg-white border border-[#D6CEC2] rounded-xl focus:outline-none focus:border-[#5D3B82]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 -mt-2">
            {EMOJI_CHOICES.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setIconEmoji(em)}
                className={`w-8 h-8 rounded-lg border text-base flex items-center justify-center cursor-pointer transition-colors ${
                  iconEmoji === em
                    ? 'border-[#5D3B82] bg-[#F4EDFA]'
                    : 'border-[#E5DDD0] bg-white hover:bg-[#FAF7F2]'
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          {/* Base decor style */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#1E1B18]">
              Style de décor de base
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {BASE_DECOR_OPTIONS.map((opt) => {
                const selected = baseTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBaseTheme(opt.id)}
                    className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                      selected
                        ? 'border-[#5D3B82] bg-[#F6F1FC] shadow-2xs'
                        : 'border-[#E5DDD0] bg-white hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#1E1B18] flex items-center gap-1.5">
                      <span>{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </p>
                    <p className="text-[11px] text-[#5C534A] mt-0.5 leading-snug">
                      {opt.helper}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6 Colors + Live Mini Preview */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-start">
            <div className="md:col-span-3 space-y-2">
              <label className="block text-xs font-bold text-[#1E1B18]">
                Palette de couleurs
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {colorFields.map((cf) => (
                  <label
                    key={cf.key}
                    className="flex items-center gap-2.5 p-2 rounded-xl border border-[#E5DDD0] bg-[#FAF8F5] cursor-pointer hover:border-[#8A5EB0]"
                  >
                    <input
                      type="color"
                      value={cf.value}
                      onChange={(e) => cf.onChange(e.target.value.toUpperCase())}
                      className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="block text-[11px] font-semibold text-[#1E1B18] leading-tight">
                        {cf.label}
                      </span>
                      <span className="block text-[10px] font-mono text-[#6E655B]">
                        {cf.value}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Live Miniature Storefront Preview */}
            <div className="md:col-span-2 space-y-2">
              <span className="block text-xs font-bold text-[#1E1B18]">
                Aperçu en direct
              </span>
              <div
                className="rounded-2xl border overflow-hidden shadow-xs"
                style={{
                  backgroundColor: pageBgColor,
                  borderColor,
                }}
              >
                <div
                  className="px-3 py-2 flex items-center justify-between text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  <span className="text-[11px] font-bold truncate">
                    {iconEmoji} {name.trim() || 'Sticky & Kawaii'}
                  </span>
                  <span
                    className="text-[10px] font-bold"
                    style={{ color: highlightColor }}
                  >
                    ★ Boutique
                  </span>
                </div>
                <div className="p-3 space-y-2.5">
                  <div
                    className="rounded-xl p-2.5 border"
                    style={{
                      backgroundColor: softSurfaceColor,
                      borderColor,
                    }}
                  >
                    <p
                      className="text-[11px] font-editorial font-bold"
                      style={{ color: primaryColor }}
                    >
                      Bienvenue à l’atelier
                    </p>
                    <p className="text-[10px] text-[#4E463E] mt-0.5 leading-snug">
                      Papeterie illustrée &amp; créations préparées à la main.
                    </p>
                    <div className="mt-2 flex items-center gap-1.5">
                      <span
                        className="inline-block px-2 py-1 rounded-md text-[10px] font-bold text-white"
                        style={{ backgroundColor: primaryColor }}
                      >
                        Découvrir
                      </span>
                      <span
                        className="inline-block px-2 py-1 rounded-md text-[10px] font-bold text-white"
                        style={{ backgroundColor: accentColor }}
                      >
                        Nouveauté
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Footer actions */}
          <div className="pt-3 border-t border-[#EFEAE1] flex flex-wrap items-center justify-between gap-2">
            <div>
              {isEditing && onDelete && (
                confirmDelete ? (
                  <div className="inline-flex items-center gap-2">
                    <span className="text-xs font-semibold text-rose-700">
                      Supprimer définitivement ?
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleDeleteConfirm}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Oui, supprimer
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs font-semibold text-[#5C534A] cursor-pointer"
                    >
                      Non
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmDelete(true)}
                    className="px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Supprimer</span>
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="px-4 py-2 bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#37322D] text-xs font-semibold rounded-xl cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-[#5D3B82] hover:bg-[#492C68] text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                {isEditing ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>
                  {saving
                    ? 'Enregistrement...'
                    : isEditing
                    ? 'Enregistrer les modifications'
                    : 'Créer et appliquer cette ambiance'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
