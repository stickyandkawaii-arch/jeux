import React, { useEffect, useState } from 'react';
import { X, Save, Upload, Trash2, ImagePlus, Loader2, ChevronLeft, ChevronRight, Gift, Sparkles } from 'lucide-react';
import { AdventDay, AdventDoorTheme, GameItem, WheelGameData } from '../../types';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { inferMimeType, saveRewardFileToFirestore } from '../../utils/rewardFiles';
import { createDefaultAdventWheelData } from '../../data/defaultAdventDays';
import { AdventWheelConfigPanel } from './AdventWheelConfigPanel';

interface AdventDayEditorProps {
  dayItem: AdventDay;
  allDays?: AdventDay[];
  games: GameItem[];
  onSave: (updated: AdventDay, options?: { keepOpenAndGoToDay?: number }) => Promise<void> | void;
  onSelectDayToEdit?: (dayNum: number) => void;
  onCancel: () => void;
}

const DOOR_THEME_LABELS: { id: AdventDoorTheme; label: string; swatch: string }[] = [
  { id: 'rose', label: 'Fraise Chantilly', swatch: '#F472B6' },
  { id: 'crimson', label: 'Sucre d’Orge', swatch: '#FB7185' },
  { id: 'forest', label: 'Matcha Sapin', swatch: '#4ADE80' },
  { id: 'gold', label: 'Miel & Biscuit', swatch: '#FBBF24' },
  { id: 'navy', label: 'Nuit Étoilée', swatch: '#60A5FA' },
];

export const AdventDayEditor: React.FC<AdventDayEditorProps> = ({
  dayItem,
  allDays = [],
  games,
  onSave,
  onSelectDayToEdit,
  onCancel,
}) => {
  const [form, setForm] = useState<AdventDay>({ ...dayItem });
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm({ ...dayItem });
    setError(null);
  }, [dayItem.day, dayItem.id]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1200, 0.85);
      setForm((prev) => ({ ...prev, imageUrl: dataUrl }));
    } catch (err: any) {
      setError(err?.message || 'Impossible de charger cette image.');
    }
  };

  const handleRewardFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setError('Le fichier ne doit pas dépasser 20 Mo.');
      return;
    }
    setError(null);
    setIsUploadingFile(true);
    try {
      const mimeType = inferMimeType(file.name, file.type);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Impossible de lire ce fichier.'));
        reader.readAsDataURL(file);
      });

      let serverUrl: string | undefined;
      let serverFileName = file.name;

      try {
        const res = await fetch('/api/upload-reward-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, dataUrl }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data.url) {
            serverUrl = data.url;
            serverFileName = data.fileName || file.name;
          }
        }
      } catch {}

      let firestoreFileId: string | undefined;
      try {
        firestoreFileId = await saveRewardFileToFirestore(
          serverFileName,
          mimeType,
          dataUrl,
          file.size
        );
      } catch {}

      if (serverUrl || firestoreFileId) {
        setForm((prev) => ({
          ...prev,
          rewardFileUrl: serverUrl || (file.size <= 450 * 1024 ? dataUrl : ''),
          rewardFileName: serverFileName,
          rewardFileLabel: prev.rewardFileLabel || `Télécharger ${serverFileName}`,
          rewardFileId: firestoreFileId,
          rewardFileMimeType: mimeType,
        }));
      } else if (file.size <= 450 * 1024) {
        setForm((prev) => ({
          ...prev,
          rewardFileUrl: dataUrl,
          rewardFileName: file.name,
          rewardFileLabel: prev.rewardFileLabel || `Télécharger ${file.name}`,
          rewardFileId: undefined,
          rewardFileMimeType: mimeType,
        }));
      } else {
        throw new Error('Échec de l’envoi du fichier.');
      }
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l’envoi du fichier.');
    } finally {
      setIsUploadingFile(false);
    }
  };

  const isWheelEnabled = Boolean(form.wheelEnabled || form.rewardType === 'fortune_wheel');

  const handleSelectRewardType = (nextType: 'standard' | 'fortune_wheel') => {
    if (nextType === 'fortune_wheel') {
      setForm((prev) => ({
        ...prev,
        rewardType: 'fortune_wheel',
        wheelEnabled: true,
        wheelData:
          prev.wheelData && Array.isArray(prev.wheelData.segments) && prev.wheelData.segments.length >= 2
            ? prev.wheelData
            : createDefaultAdventWheelData(),
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        rewardType: 'standard',
        wheelEnabled: false,
      }));
    }
  };

  const buildPayload = (): AdventDay => {
    const wheelActive = Boolean(form.wheelEnabled || form.rewardType === 'fortune_wheel');
    return {
      ...form,
      id: form.id || `day-${form.day}`,
      title: form.title.trim(),
      subtitle: form.subtitle?.trim() || '',
      message: form.message || '',
      rewardType: wheelActive ? 'fortune_wheel' : 'standard',
      wheelEnabled: wheelActive,
      wheelTitle: wheelActive ? form.wheelTitle?.trim() || '' : undefined,
      wheelDescription: wheelActive ? form.wheelDescription?.trim() || '' : undefined,
      wheelData: wheelActive
        ? form.wheelData && form.wheelData.segments?.length >= 2
          ? form.wheelData
          : createDefaultAdventWheelData()
        : undefined,
      rewardCode: form.rewardCode?.trim() || '',
      rewardLabel: form.rewardLabel?.trim() || '',
      ctaLabel: form.ctaLabel?.trim() || '',
      ctaUrl: form.ctaUrl?.trim() || '',
      updatedAt: Date.now(),
    };
  };

  const submitWithNextDay = async (nextDayNum?: number) => {
    if (!form.title.trim()) {
      setError('Veuillez saisir un titre pour cette case.');
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onSave(
        buildPayload(),
        nextDayNum ? { keepOpenAndGoToDay: nextDayNum } : undefined
      );
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la sauvegarde.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 font-postal-sans"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#FFF9FB] border-2 border-[#F5D0DC] rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="bg-white border-b border-[#F5D0DC] px-5 sm:px-6 py-4 flex items-center justify-between shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF0F5] border-2 border-dashed border-[#F9A8D4] flex items-center justify-center font-postal-mono text-base font-bold text-[#BE185D] shrink-0">
              {String(form.day).padStart(2, '0')}
            </div>
            <div className="min-w-0">
              <h3 className="font-editorial text-base sm:text-lg font-semibold text-[#4A2E35] leading-snug">
                Configurer la case {String(form.day).padStart(2, '0')} · {form.day === 1 ? '1er' : form.day} décembre
              </h3>
              <p className="text-xs text-[#7D5A63] hidden sm:block">
                Personnalisez le message, l’illustration, le code ou le cadeau téléchargeable.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-xl border border-[#F5D0DC] bg-white hover:bg-[#FFF0F5] text-[#4A2E35] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {onSelectDayToEdit && (
          <div className="bg-[#FFF5F8] border-b border-[#F5D0DC] px-4 sm:px-6 py-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <span className="text-[11px] font-semibold text-[#7D5A63] whitespace-nowrap mr-1">
              Cases :
            </span>
            {Array.from({ length: 24 }, (_, idx) => idx + 1).map((n) => {
              const target = allDays.find((d) => d.day === n);
              const isCurrent = n === form.day;
              const isDraft = target?.isDraft;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => onSelectDayToEdit(n)}
                  className={`w-7 h-7 rounded-lg font-postal-mono text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#DB2777] text-white shadow-xs'
                      : isDraft
                        ? 'bg-white/70 text-[#9D7B84] border border-dashed border-[#E5BAC8] hover:bg-white'
                        : 'bg-white text-[#4A2E35] border border-[#F2C6D4] hover:border-[#DB2777]'
                  }`}
                  title={`Configurer la case ${n}`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-semibold rounded-xl">
              {error}
            </div>
          )}

          {/* Title & Subtitle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
                Titre de la surprise
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18] focus:outline-none focus:border-[#B91C1C]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
                Sous-titre (optionnel)
              </label>
              <input
                type="text"
                value={form.subtitle || ''}
                onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                placeholder="Ex : 2 décembre · Surprise d’hiver"
                className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18] focus:outline-none focus:border-[#B91C1C]"
              />
            </div>
          </div>

          {/* Message */}
          <div>
            <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
              Message découvert à l’ouverture
            </label>
            <textarea
              rows={4}
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18] focus:outline-none focus:border-[#B91C1C]"
            />
          </div>

          {/* Visual & Access Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white border border-[#E5DDD0] rounded-xl p-4">
            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
                Couleur de la case
              </label>
              <select
                value={form.doorTheme || 'crimson'}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    doorTheme: e.target.value as AdventDoorTheme,
                  }))
                }
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
              >
                {DOOR_THEME_LABELS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
                Accès visiteurs
              </label>
              <select
                value={form.accessType}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    accessType: e.target.value as 'public' | 'subscribers',
                  }))
                }
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
              >
                <option value="public">Ouvert à tous (Gratuit)</option>
                <option value="subscribers">Réservé abonnés Club</option>
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isDraft}
                  onChange={(e) => setForm((p) => ({ ...p, isDraft: e.target.checked }))}
                  className="rounded border-[#D6CEC2] text-[#B91C1C]"
                />
                <span>Masquer (brouillon)</span>
              </label>
            </div>
          </div>

          {/* Type de gain */}
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-4 space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#37322D]">
                Type de gain de la case
              </p>
              <p className="text-[11px] text-[#7D5A63]">
                Choisissez un gain classique (code, fichier, jeu, lien) ou un tirage au sort immédiat via la Roue de la Fortune animée.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSelectRewardType('standard')}
                className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                  !isWheelEnabled
                    ? 'border-[#DB2777] bg-[#FFF0F6]'
                    : 'border-[#E5DDD0] bg-[#FAF7F2] hover:bg-white'
                }`}
              >
                <Gift className={`w-4 h-4 mt-0.5 shrink-0 ${!isWheelEnabled ? 'text-[#DB2777]' : 'text-[#6B4A53]'}`} />
                <div>
                  <span className="text-xs font-bold text-[#4A2E35] block">
                    Gain classique
                  </span>
                  <span className="text-[11px] text-[#7D5A63]">
                    Code promo fixe, fichier cadeau, jeu lié ou bouton lien.
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectRewardType('fortune_wheel')}
                className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                  isWheelEnabled
                    ? 'border-[#DB2777] bg-[#FFF0F6]'
                    : 'border-[#E5DDD0] bg-[#FAF7F2] hover:bg-white'
                }`}
              >
                <Sparkles className={`w-4 h-4 mt-0.5 shrink-0 ${isWheelEnabled ? 'text-[#DB2777]' : 'text-[#6B4A53]'}`} />
                <div>
                  <span className="text-xs font-bold text-[#4A2E35] block">
                    Tirage au sort immédiat (Roue de la fortune)
                  </span>
                  <span className="text-[11px] text-[#7D5A63]">
                    Roue animée interactive directement dans la case pour gagner un lot.
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Fortune Wheel Config Panel when enabled */}
          {isWheelEnabled && (
            <AdventWheelConfigPanel
              dayNumber={form.day}
              wheelTitle={form.wheelTitle || ''}
              wheelDescription={form.wheelDescription || ''}
              wheelData={
                form.wheelData && form.wheelData.segments?.length >= 2
                  ? form.wheelData
                  : createDefaultAdventWheelData()
              }
              games={games}
              onChangeTitle={(val) => setForm((p) => ({ ...p, wheelTitle: val }))}
              onChangeDescription={(val) => setForm((p) => ({ ...p, wheelDescription: val }))}
              onChangeWheelData={(nextWheel: WheelGameData) =>
                setForm((p) => ({
                  ...p,
                  rewardType: 'fortune_wheel',
                  wheelEnabled: true,
                  wheelData: nextWheel,
                }))
              }
            />
          )}

          {/* Illustration */}
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-[#37322D]">
                Image / Illustration de la surprise (optionnel)
              </label>
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5">
                  <ImagePlus className="w-3.5 h-3.5 text-[#B91C1C]" />
                  <span>Importer une image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                {form.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, imageUrl: '' }))}
                    className="p-1.5 rounded-lg border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                    title="Retirer l’image"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            {form.imageUrl && (
              <img
                src={form.imageUrl}
                alt="Aperçu"
                className="w-full max-h-44 object-cover rounded-xl border border-[#E5DDD0]"
              />
            )}
          </div>

          {/* Downloadable Gift File */}
          <div className="bg-white border border-[#E5DDD0] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#37322D]">
                  Fichier cadeau à consulter / télécharger (PDF, image, ZIP…)
                </p>
                {form.rewardFileName && (
                  <p className="text-xs font-postal-mono text-[#1B4332] mt-0.5">
                    Fichier joint : {form.rewardFileName}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 bg-[#1B4332] hover:bg-[#143325] text-white rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                  {isUploadingFile ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{isUploadingFile ? 'Envoi…' : 'Choisir un fichier'}</span>
                  <input
                    type="file"
                    onChange={handleRewardFileUpload}
                    className="hidden"
                    disabled={isUploadingFile}
                  />
                </label>
                {(form.rewardFileUrl || form.rewardFileId) && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        rewardFileUrl: '',
                        rewardFileName: '',
                        rewardFileLabel: '',
                        rewardFileId: '',
                        rewardFileMimeType: '',
                      }))
                    }
                    className="p-1.5 rounded-lg border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                    title="Retirer le fichier"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            {(form.rewardFileUrl || form.rewardFileId) && (
              <input
                type="text"
                value={form.rewardFileLabel || ''}
                onChange={(e) => setForm((p) => ({ ...p, rewardFileLabel: e.target.value }))}
                placeholder="Libellé du cadeau (ex : Coloriage d’hiver à imprimer)"
                className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-lg text-xs text-[#1E1B18]"
              />
            )}
          </div>

          {/* Optional Promo Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
                Code promo / secret (optionnel)
              </label>
              <input
                type="text"
                value={form.rewardCode || ''}
                onChange={(e) => setForm((p) => ({ ...p, rewardCode: e.target.value }))}
                placeholder="Ex : NOEL15"
                className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-sm font-postal-mono text-[#1E1B18]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
                Libellé du code (optionnel)
              </label>
              <input
                type="text"
                value={form.rewardLabel || ''}
                onChange={(e) => setForm((p) => ({ ...p, rewardLabel: e.target.value }))}
                placeholder="Ex : -15% sur la boutique aujourd’hui"
                className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-sm text-[#1E1B18]"
              />
            </div>
          </div>

          {/* Optional Linked Game & CTA */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
                Jeu associé (optionnel)
              </label>
              <select
                value={form.linkedGameId || ''}
                onChange={(e) => setForm((p) => ({ ...p, linkedGameId: e.target.value }))}
                className="w-full px-3 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
              >
                <option value="">Aucun jeu lié</option>
                {games
                  .filter((g) => !g.isDraft)
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
                Texte du bouton lien (optionnel)
              </label>
              <input
                type="text"
                value={form.ctaLabel || ''}
                onChange={(e) => setForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                placeholder="Ex : Voir la boutique"
                className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#37322D] mb-1.5">
                URL du bouton lien (optionnel)
              </label>
              <input
                type="url"
                value={form.ctaUrl || ''}
                onChange={(e) => setForm((p) => ({ ...p, ctaUrl: e.target.value }))}
                placeholder="https://stickyandkawaii.eu"
                className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18]"
              />
            </div>
          </div>
        </div>

        <div className="bg-white border-t border-[#F5D0DC] px-4 sm:px-6 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {onSelectDayToEdit && (
              <>
                <button
                  type="button"
                  disabled={form.day <= 1 || isSaving}
                  onClick={() => onSelectDayToEdit(form.day - 1)}
                  className="px-2.5 sm:px-3 py-2 rounded-xl border border-[#E5BAC8] bg-white hover:bg-[#FFF5F8] disabled:opacity-40 text-xs font-semibold text-[#4A2E35] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Préc.</span>
                </button>
                <button
                  type="button"
                  disabled={form.day >= 24 || isSaving}
                  onClick={() => onSelectDayToEdit(form.day + 1)}
                  className="px-2.5 sm:px-3 py-2 rounded-xl border border-[#E5BAC8] bg-white hover:bg-[#FFF5F8] disabled:opacity-40 text-xs font-semibold text-[#4A2E35] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>Suiv.</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-2 rounded-xl border border-[#E5BAC8] bg-white hover:bg-[#FFF5F8] text-xs font-semibold text-[#4A2E35] cursor-pointer whitespace-nowrap"
            >
              Annuler
            </button>

            {form.day < 24 && onSelectDayToEdit && (
              <button
                type="button"
                disabled={isSaving || isUploadingFile}
                onClick={() => submitWithNextDay(form.day + 1)}
                className="px-3.5 py-2 rounded-xl bg-[#1B4332] hover:bg-[#143325] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Enregistrer & case {form.day + 1}</span>
              </button>
            )}

            <button
              type="button"
              disabled={isSaving || isUploadingFile}
              onClick={() => submitWithNextDay()}
              className="px-4 sm:px-5 py-2 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Enregistrer</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
