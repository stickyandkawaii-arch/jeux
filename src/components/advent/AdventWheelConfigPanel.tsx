import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Sliders,
  Gift,
  Copy,
  RotateCcw,
} from 'lucide-react';
import { GameItem, WheelGameData, WheelSegment } from '../../types';
import { createDefaultAdventWheelData } from '../../data/defaultAdventDays';
import { FortuneWheelPlayer } from '../players/FortuneWheelPlayer';

interface AdventWheelConfigPanelProps {
  dayNumber: number;
  wheelTitle: string;
  wheelDescription: string;
  wheelData: WheelGameData;
  games: GameItem[];
  onChangeTitle: (val: string) => void;
  onChangeDescription: (val: string) => void;
  onChangeWheelData: (next: WheelGameData) => void;
}

const SEGMENT_PALETTE = [
  '#F472B6',
  '#34D399',
  '#FBBF24',
  '#60A5FA',
  '#FB7185',
  '#A78BFA',
  '#FF758F',
  '#38B000',
];

export const AdventWheelConfigPanel: React.FC<AdventWheelConfigPanelProps> = ({
  dayNumber,
  wheelTitle,
  wheelDescription,
  wheelData,
  games,
  onChangeTitle,
  onChangeDescription,
  onChangeWheelData,
}) => {
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);

  const existingWheelGames = games.filter((g) => g.gameType === 'fortune_wheel');
  const segments = wheelData.segments && wheelData.segments.length >= 2
    ? wheelData.segments
    : createDefaultAdventWheelData().segments;

  const participationMode:
    | '100_percent_anonymous'
    | 'require_email_after'
    | 'require_email_before' =
    wheelData.requireEmailTiming === 'before'
      ? 'require_email_before'
      : wheelData.anonymousMode === 'require_email_after' ||
          wheelData.requireEmailTiming === 'after'
        ? 'require_email_after'
        : '100_percent_anonymous';

  const updateWheel = (patch: Partial<WheelGameData>) => {
    onChangeWheelData({
      ...wheelData,
      ...patch,
    });
  };

  const handleParticipationModeChange = (
    mode: '100_percent_anonymous' | 'require_email_after' | 'require_email_before'
  ) => {
    if (mode === '100_percent_anonymous') {
      updateWheel({
        allowAnonymousPlay: true,
        anonymousMode: '100_percent_anonymous',
        requireEmailTiming: 'optional',
      });
    } else if (mode === 'require_email_after') {
      updateWheel({
        allowAnonymousPlay: true,
        anonymousMode: 'require_email_after',
        requireEmailTiming: 'after',
      });
    } else {
      updateWheel({
        allowAnonymousPlay: false,
        anonymousMode: 'require_email_after',
        requireEmailTiming: 'before',
      });
    }
  };

  const handleImportFromGameWheel = (gameId: string) => {
    if (!gameId) return;
    const found = existingWheelGames.find((g) => g.id === gameId);
    if (!found || !found.data) return;
    const importedData = found.data as WheelGameData;
    onChangeTitle(found.title || wheelTitle);
    onChangeDescription(found.description || wheelDescription);
    onChangeWheelData({
      ...createDefaultAdventWheelData(),
      ...importedData,
      segments:
        Array.isArray(importedData.segments) && importedData.segments.length >= 2
          ? importedData.segments.map((s) => ({
              ...s,
              deliveryMode: s.deliveryMode || 'screen_and_email',
            }))
          : createDefaultAdventWheelData().segments,
    });
    setPreviewNonce((n) => n + 1);
  };

  const handleAddSegment = () => {
    const idx = segments.length;
    const nextSeg: WheelSegment = {
      id: `adv-seg-${Date.now().toString(36)}-${idx}`,
      label: `Lot #${idx + 1}`,
      color: SEGMENT_PALETTE[idx % SEGMENT_PALETTE.length],
      textColor: '#FFFFFF',
      probability: 15,
      isWin: true,
      prizeCode: `AVENT${idx + 1}`,
      prizeDetails: 'Valable sur la boutique Sticky & Kawaii',
      deliveryMode: 'screen_and_email',
    };
    updateWheel({ segments: [...segments, nextSeg] });
  };

  const handleUpdateSegment = (idx: number, patch: Partial<WheelSegment>) => {
    const next = segments.map((seg, i) => (i === idx ? { ...seg, ...patch } : seg));
    updateWheel({ segments: next });
  };

  const handleRemoveSegment = (idx: number) => {
    if (segments.length <= 2) return;
    updateWheel({ segments: segments.filter((_, i) => i !== idx) });
  };

  const spinDuration = wheelData.spinDurationSeconds || 6;

  return (
    <div className="bg-[#FFF5F8] border-2 border-[#F9A8D4] rounded-2xl p-4 sm:p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F5D0DC]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#DB2777] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#4A2E35]">
              Configuration de la Roue de la Fortune (Case {String(dayNumber).padStart(2, '0')})
            </h4>
            <p className="text-[11px] text-[#7D5A63]">
              Même moteur animé que dans vos jeux : paramétrez les lots, les probabilités, les codes et les animations.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeWheelData(createDefaultAdventWheelData());
              setPreviewNonce((n) => n + 1);
            }}
            className="px-3 py-1.5 rounded-lg border border-[#E5BAC8] bg-white hover:bg-[#FFF0F6] text-[11px] font-semibold text-[#4A2E35] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Réinitialiser</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowLivePreview((prev) => !prev);
              setPreviewNonce((n) => n + 1);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#4A2E35] hover:bg-[#372026] text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {showLivePreview ? (
              <>
                <EyeOff className="w-3 h-3" />
                <span>Masquer l’aperçu</span>
              </>
            ) : (
              <>
                <Eye className="w-3 h-3" />
                <span>Tester la roue</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Optional shortcut: copy settings from an existing Wheel game */}
      {existingWheelGames.length > 0 && (
        <div className="bg-white border border-[#F5D0DC] rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#4A2E35]">
            <Copy className="w-3.5 h-3.5 text-[#DB2777] shrink-0" />
            <span>Copier les réglages d’une roue existante (optionnel) :</span>
          </div>
          <select
            defaultValue=""
            onChange={(e) => {
              handleImportFromGameWheel(e.target.value);
              e.target.value = '';
            }}
            className="px-3 py-1.5 bg-[#FFF9FB] border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35]"
          >
            <option value="">Choisir une roue existante…</option>
            {existingWheelGames.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Live Preview Panel */}
      {showLivePreview && (
        <div className="bg-white border-2 border-dashed border-[#F472B6] rounded-2xl p-3 sm:p-4">
          <FortuneWheelPlayer
            key={`preview-${dayNumber}-${previewNonce}`}
            embedded
            previewMode
            gameId={`preview-advent-${dayNumber}`}
            title={wheelTitle || `Tirage au sort · Case ${String(dayNumber).padStart(2, '0')}`}
            description={wheelDescription}
            gameData={wheelData}
          />
        </div>
      )}

      {/* Texts & Button */}
      <div className="bg-white border border-[#F5D0DC] rounded-xl p-4 space-y-3">
        <p className="text-xs font-bold text-[#4A2E35] uppercase tracking-wider">
          Textes de la roue
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
              Titre au-dessus de la roue (optionnel)
            </label>
            <input
              type="text"
              value={wheelTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Ex : Roue magique du jour !"
              className="w-full px-3 py-2 bg-[#FFF9FB] border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
              Texte du bouton de lancement
            </label>
            <input
              type="text"
              value={wheelData.spinButtonLabel || ''}
              onChange={(e) => updateWheel({ spinButtonLabel: e.target.value })}
              placeholder="Tourner la roue !"
              className="w-full px-3 py-2 bg-[#FFF9FB] border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
              Consigne / sous-titre de la roue (optionnel)
            </label>
            <input
              type="text"
              value={wheelDescription}
              onChange={(e) => onChangeDescription(e.target.value)}
              placeholder="Ex : Un tour offert pour découvrir votre gain immédiat"
              className="w-full px-3 py-2 bg-[#FFF9FB] border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
              Message juste avant de lancer (optionnel)
            </label>
            <input
              type="text"
              value={wheelData.preLaunchMessage || ''}
              onChange={(e) => updateWheel({ preLaunchMessage: e.target.value })}
              placeholder="Ex : Cliquez sur la roue pour tenter votre chance !"
              className="w-full px-3 py-2 bg-[#FFF9FB] border border-[#E5BAC8] rounded-xl text-xs text-[#4A2E35]"
            />
          </div>
        </div>
      </div>

      {/* Animations, Frequency & Participation */}
      <div className="bg-white border border-[#F5D0DC] rounded-xl p-4 space-y-4">
        <p className="text-xs font-bold text-[#4A2E35] uppercase tracking-wider flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5 text-[#DB2777]" />
          <span>Animations, tentatives et collecte d’e-mail</span>
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
              Collecte de l’adresse e-mail
            </label>
            <select
              value={participationMode}
              onChange={(e) =>
                handleParticipationModeChange(
                  e.target.value as
                    | '100_percent_anonymous'
                    | 'require_email_after'
                    | 'require_email_before'
                )
              }
              className="w-full px-3 py-2 bg-[#FFF9FB] border border-[#E5BAC8] rounded-xl text-xs font-semibold text-[#4A2E35]"
            >
              <option value="require_email_after">
                Demander l’e-mail APRÈS le gain (recommandé)
              </option>
              <option value="100_percent_anonymous">
                100% Anonyme (affichage écran sans e-mail)
              </option>
              <option value="require_email_before">
                Demander l’e-mail AVANT de lancer la roue
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A2E35] mb-1">
              Fréquence de tirage autorisée
            </label>
            <select
              value={wheelData.frequencyLimit || 'once_per_account'}
              onChange={(e) =>
                updateWheel({
                  frequencyLimit: e.target.value as WheelGameData['frequencyLimit'],
                })
              }
              className="w-full px-3 py-2 bg-[#FFF9FB] border border-[#E5BAC8] rounded-xl text-xs font-semibold text-[#4A2E35]"
            >
              <option value="once_per_account">1 seul tour par participant</option>
              <option value="once_per_day">1 tour par jour</option>
              <option value="once_per_week">1 tour par semaine</option>
              <option value="once_per_month">1 tour par mois</option>
              <option value="unlimited">Tours illimités (test / rejouable)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FFF9FB] border border-[#F5D0DC] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(wheelData.isSurpriseMode ?? true)}
              onChange={(e) => updateWheel({ isSurpriseMode: e.target.checked })}
              className="mt-0.5 rounded border-[#E5BAC8] text-[#DB2777]"
            />
            <span className="text-xs text-[#4A2E35]">
              <strong className="block">Mode Surprise / Mystère</strong>
              <span className="text-[11px] text-[#7D5A63]">
                Cache les noms des lots sur la roue jusqu’à l’arrêt.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FFF9FB] border border-[#F5D0DC] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(wheelData.manualStop)}
              onChange={(e) => updateWheel({ manualStop: e.target.checked })}
              className="mt-0.5 rounded border-[#E5BAC8] text-[#DB2777]"
            />
            <span className="text-xs text-[#4A2E35]">
              <strong className="block">Arrêt manuel par le joueur</strong>
              <span className="text-[11px] text-[#7D5A63]">
                La roue tourne jusqu’au clic sur « Arrêter ».
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FFF9FB] border border-[#F5D0DC] cursor-pointer">
            <input
              type="checkbox"
              checked={wheelData.playTickSound !== false}
              onChange={(e) => updateWheel({ playTickSound: e.target.checked })}
              className="mt-0.5 rounded border-[#E5BAC8] text-[#DB2777]"
            />
            <span className="text-xs text-[#4A2E35]">
              <strong className="block">Cliquetis sonore</strong>
              <span className="text-[11px] text-[#7D5A63]">
                Petit son réaliste pendant la rotation.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FFF9FB] border border-[#F5D0DC] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(wheelData.fairDistribution ?? true)}
              onChange={(e) => updateWheel({ fairDistribution: e.target.checked })}
              className="mt-0.5 rounded border-[#E5BAC8] text-[#DB2777]"
            />
            <span className="text-xs text-[#4A2E35]">
              <strong className="block">Distribution équitable</strong>
              <span className="text-[11px] text-[#7D5A63]">
                Parcourt les lots les moins sortis en priorité.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FFF9FB] border border-[#F5D0DC] cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(wheelData.singleAttemptOnly ?? true)}
              onChange={(e) =>
                updateWheel({
                  singleAttemptOnly: e.target.checked,
                  singleSpinOnly: e.target.checked,
                })
              }
              className="mt-0.5 rounded border-[#E5BAC8] text-[#DB2777]"
            />
            <span className="text-xs text-[#4A2E35]">
              <strong className="block">Tirage unique par visiteur</strong>
              <span className="text-[11px] text-[#7D5A63]">
                Empêche de relancer la roue plusieurs fois sur cette case.
              </span>
            </span>
          </label>

          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FFF9FB] border border-[#F5D0DC]">
            <div className="text-xs text-[#4A2E35] pr-2">
              <strong className="block">Durée de rotation</strong>
              <span className="text-[11px] text-[#7D5A63]">1 à 60 secondes</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  updateWheel({ spinDurationSeconds: Math.max(1, spinDuration - 1) })
                }
                className="w-7 h-7 rounded-lg bg-white border border-[#E5BAC8] font-bold text-xs text-[#4A2E35] cursor-pointer"
              >
                -
              </button>
              <span className="w-8 text-center text-xs font-postal-mono font-bold text-[#4A2E35]">
                {spinDuration}s
              </span>
              <button
                type="button"
                onClick={() =>
                  updateWheel({ spinDurationSeconds: Math.min(60, spinDuration + 1) })
                }
                className="w-7 h-7 rounded-lg bg-white border border-[#E5BAC8] font-bold text-xs text-[#4A2E35] cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Lots & Segments */}
      <div className="bg-white border border-[#F5D0DC] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F5D0DC]/70">
          <div>
            <p className="text-xs font-bold text-[#4A2E35] uppercase tracking-wider flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-[#DB2777]" />
              <span>Lots & portions de la roue ({segments.length})</span>
            </p>
            <p className="text-[11px] text-[#7D5A63]">
              Configurez chaque part (intitulé, couleur, poids de probabilité, code promo et remise).
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddSegment}
            className="px-3 py-1.5 rounded-xl bg-[#FFF0F6] hover:bg-[#FFE4EF] border border-[#F9A8D4] text-[#BE185D] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter un lot</span>
          </button>
        </div>

        <div className="space-y-3">
          {segments.map((seg, idx) => (
            <div
              key={seg.id || idx}
              className="p-3 bg-[#FFF9FB] border border-[#F5D0DC] rounded-xl space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-6 h-6 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: seg.color }}
                >
                  {idx + 1}
                </span>
                <input
                  type="text"
                  value={seg.label}
                  onChange={(e) => handleUpdateSegment(idx, { label: e.target.value })}
                  placeholder="Intitulé du lot (ex : -15% sur la boutique)"
                  className="flex-1 min-w-0 px-3 py-1.5 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35]"
                />
                <input
                  type="color"
                  value={seg.color}
                  onChange={(e) => handleUpdateSegment(idx, { color: e.target.value })}
                  title="Couleur de la portion"
                  className="w-7 h-7 rounded-lg border border-[#E5BAC8] bg-white p-0.5 cursor-pointer shrink-0"
                />
                <button
                  type="button"
                  disabled={segments.length <= 2}
                  onClick={() => handleRemoveSegment(idx)}
                  title="Supprimer ce lot"
                  className="p-1.5 rounded-lg text-[#9D7B84] hover:text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-30 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1.5 border-t border-[#F5D0DC]/60">
                <div>
                  <label className="block text-[10px] font-bold text-[#7D5A63] uppercase mb-0.5">
                    Statut
                  </label>
                  <select
                    value={seg.isWin ? 'win' : 'lose'}
                    onChange={(e) =>
                      handleUpdateSegment(idx, { isWin: e.target.value === 'win' })
                    }
                    className="w-full px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35]"
                  >
                    <option value="win">Lot Gagnant</option>
                    <option value="lose">Lot Perdant</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-[#7D5A63] uppercase mb-0.5">
                    Affichage du gain
                  </label>
                  <select
                    value={seg.deliveryMode || 'screen_and_email'}
                    onChange={(e) =>
                      handleUpdateSegment(idx, {
                        deliveryMode: e.target.value as WheelSegment['deliveryMode'],
                      })
                    }
                    className="w-full px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35]"
                  >
                    <option value="screen_and_email">Écran & E-mail</option>
                    <option value="email_only">E-mail secret uniquement</option>
                    <option value="screen_only">Écran uniquement</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-[#7D5A63] uppercase mb-0.5">
                    Poids / Proba
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={seg.probability}
                    onChange={(e) =>
                      handleUpdateSegment(idx, {
                        probability: Math.max(1, parseInt(e.target.value, 10) || 1),
                      })
                    }
                    className="w-full px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-[#7D5A63] uppercase mb-0.5">
                    Gagnants max
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!seg.isWin}
                    value={seg.isWin ? (seg.maxWinners ?? '') : ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      if (!raw) {
                        handleUpdateSegment(idx, { maxWinners: undefined });
                      } else {
                        const parsed = Math.max(0, parseInt(raw, 10) || 0);
                        handleUpdateSegment(idx, { maxWinners: parsed > 0 ? parsed : undefined });
                      }
                    }}
                    placeholder={seg.isWin ? 'Illimité' : '—'}
                    title="Nombre maximal de gagnants possibles pour ce lot (laisser vide ou 0 pour illimité)"
                    className="w-full px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-semibold text-[#4A2E35] disabled:bg-stone-100 disabled:text-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-[#7D5A63] uppercase mb-0.5">
                    Code promo
                  </label>
                  <input
                    type="text"
                    value={seg.prizeCode || ''}
                    onChange={(e) =>
                      handleUpdateSegment(idx, {
                        prizeCode: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="EX : NOEL15"
                    className="w-full px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-xs font-postal-mono font-bold text-[#4A2E35]"
                  />
                </div>
              </div>

              <div>
                <input
                  type="text"
                  value={seg.prizeDetails || ''}
                  onChange={(e) =>
                    handleUpdateSegment(idx, { prizeDetails: e.target.value })
                  }
                  placeholder="Conditions / message affiché avec ce lot (ex : Valable dès 20€ d’achat)"
                  className="w-full px-2.5 py-1 bg-white border border-[#E5BAC8] rounded-lg text-[11px] text-[#6B4A53]"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
