import React, { useMemo, useState } from 'react';
import { Backpack, Clock, Eye, KeyRound, Lock, Plus, ShieldAlert, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_DIGITAL_LOCK_ERROR,
  DEFAULT_DIGITAL_LOCK_SUCCESS,
  DigitalLockPlayer,
  resolveDigitalLockConfig,
} from '../players/DigitalLockPlayer';

interface DigitalLockEditorProps {
  data: any;
  setData: (d: any) => void;
  title?: string;
  description?: string;
}

export const DigitalLockEditor: React.FC<DigitalLockEditorProps> = ({
  data,
  setData,
  title,
  description,
}) => {
  const [newItemLabel, setNewItemLabel] = useState('');
  const [showLivePreview, setShowLivePreview] = useState(true);

  const normalized = useMemo(() => resolveDigitalLockConfig(data), [data]);
  const isUnlimitedAttempts = normalized.maxAttempts === null;

  const commitUpdate = (patch: Record<string, any>) => {
    const merged = {
      ...(data || {}),
      codeMode: 'fixed',
      ...patch,
    };
    setData(merged);
  };

  const handleCodeLengthChange = (nextLength: number) => {
    const clamped = Math.max(2, Math.min(8, Math.trunc(nextLength)));
    const currentCode = normalized.targetCode;
    const adjustedCode =
      currentCode.length >= clamped
        ? currentCode.slice(0, clamped)
        : currentCode.padStart(clamped, '0');

    commitUpdate({
      codeLength: clamped,
      code: adjustedCode,
      secretCode: adjustedCode.split(''),
    });
  };

  const handleSecretCodeInput = (rawValue: string) => {
    // Allow only numeric digits, strictly preserving leading zeros
    const digitsOnly = rawValue.replace(/\D/g, '').slice(0, 8);
    const nextLength = Math.max(normalized.codeLength, digitsOnly.length || normalized.codeLength);
    commitUpdate({
      code: digitsOnly,
      secretCode: digitsOnly.split(''),
      codeLength: Math.min(8, Math.max(2, digitsOnly.length > 0 ? digitsOnly.length : nextLength)),
    });
  };

  const handleToggleUnlimited = (unlimited: boolean) => {
    if (unlimited) {
      commitUpdate({
        unlimitedAttempts: true,
        maxAttempts: 0,
      });
    } else {
      commitUpdate({
        unlimitedAttempts: false,
        maxAttempts: normalized.maxAttempts ?? 5,
      });
    }
  };

  const handleAddAssociatedItem = () => {
    const trimmed = newItemLabel.trim();
    if (!trimmed) return;
    if (normalized.associatedItems.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setNewItemLabel('');
      return;
    }
    commitUpdate({
      associatedItems: [...normalized.associatedItems, trimmed],
    });
    setNewItemLabel('');
  };

  const handleRemoveAssociatedItem = (index: number) => {
    const next = normalized.associatedItems.filter((_, idx) => idx !== index);
    commitUpdate({
      associatedItems: next,
    });
  };

  // Preserve leading zeros visibly in the editor input
  const rawInputCode =
    typeof data?.code === 'string'
      ? data.code.replace(/\D/g, '')
      : normalized.targetCode;

  return (
    <div className="space-y-5">
      {/* Header info banner */}
      <div className="rounded-2xl bg-[#FAF6EE] border border-[#C99A3B]/45 p-4 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#21463A] text-[#F3D27A] flex items-center justify-center shrink-0 shadow-xs">
          <Lock className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h4 className="text-sm font-extrabold text-[#1D3B31]">
            Cadenas numérique à molettes (Valbrume)
          </h4>
          <p className="text-xs text-[#55645E] mt-0.5 leading-relaxed">
            Configure un véritable cadenas à combinaison chiffrée (les zéros en début de code sont
            conservés). Aucun indice de type Mastermind n’est révélé au joueur.
          </p>
        </div>
      </div>

      {/* Main settings grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Secret code */}
        <div className="rounded-2xl bg-white border border-[#D4E0DC] p-4 space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#1D3B31] uppercase tracking-wider">
            <KeyRound className="w-3.5 h-3.5 text-[#8C641D]" />
            <span>Code secret à trouver</span>
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={rawInputCode}
            onChange={(e) => handleSecretCodeInput(e.target.value)}
            placeholder="Ex : 0427"
            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#C99A3B]/45 bg-[#FAF6EE] font-postal-mono text-lg font-extrabold tracking-[0.28em] text-[#1D3B31] focus:outline-none focus:border-[#21463A]"
          />
          <p className="text-[11px] text-[#55645E]">
            Chiffres uniquement (2 à 8 chiffres). Les zéros initiaux (ex. <span className="font-postal-mono font-bold">0427</span>) sont conservés tels quels.
          </p>
        </div>

        {/* Number of digits */}
        <div className="rounded-2xl bg-white border border-[#D4E0DC] p-4 space-y-2">
          <label className="block text-xs font-extrabold text-[#1D3B31] uppercase tracking-wider">
            Nombre de molettes ({normalized.codeLength})
          </label>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[2, 3, 4, 5, 6, 7, 8].map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => handleCodeLengthChange(len)}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                  normalized.codeLength === len
                    ? 'bg-[#21463A] text-[#FAF6EE] border-[#21463A] shadow-xs'
                    : 'bg-[#FAF6EE] text-[#1D3B31] border-[#D4E0DC] hover:border-[#C99A3B]'
                }`}
              >
                {len}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#55645E]">
            Le cadenas ajuste automatiquement son nombre de molettes à cette longueur.
          </p>
        </div>

        {/* Attempts policy */}
        <div className="rounded-2xl bg-white border border-[#D4E0DC] p-4 space-y-3">
          <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#1D3B31] uppercase tracking-wider">
            <ShieldAlert className="w-3.5 h-3.5 text-[#8C641D]" />
            <span>Nombre de tentatives</span>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleToggleUnlimited(true)}
              className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                isUnlimitedAttempts
                  ? 'bg-[#21463A] text-[#FAF6EE] border-[#21463A]'
                  : 'bg-[#FAF6EE] text-[#1D3B31] border-[#D4E0DC]'
              }`}
            >
              Illimitées
            </button>
            <button
              type="button"
              onClick={() => handleToggleUnlimited(false)}
              className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                !isUnlimitedAttempts
                  ? 'bg-[#21463A] text-[#FAF6EE] border-[#21463A]'
                  : 'bg-[#FAF6EE] text-[#1D3B31] border-[#D4E0DC]'
              }`}
            >
              Limitées
            </button>
          </div>
          {!isUnlimitedAttempts && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#37433E]">Maximum :</span>
              <input
                type="number"
                min={1}
                max={99}
                value={normalized.maxAttempts ?? 5}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(99, Number(e.target.value) || 1));
                  commitUpdate({ unlimitedAttempts: false, maxAttempts: val });
                }}
                className="w-20 px-3 py-1.5 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE] text-sm font-bold text-[#1D3B31]"
              />
              <span className="text-xs text-[#55645E]">tentatives</span>
            </div>
          )}
        </div>

        {/* Optional timer */}
        <div className="rounded-2xl bg-white border border-[#D4E0DC] p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#8C641D]" />
              <span className="text-xs font-extrabold text-[#1D3B31] uppercase tracking-wider">
                Chronomètre optionnel
              </span>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={normalized.showTimer}
                onChange={(e) => commitUpdate({ showTimer: e.target.checked })}
                className="w-4 h-4 accent-[#21463A] rounded cursor-pointer"
              />
              <span className="text-xs font-bold text-[#1D3B31]">
                {normalized.showTimer ? 'Affiché' : 'Masqué'}
              </span>
            </label>
          </div>
          <p className="text-[11px] text-[#55645E] leading-relaxed">
            Affiche un petit chronomètre discret au-dessus du cadenas. Le temps de jeu est toujours
            enregistré automatiquement pour les statistiques de l’aventure.
          </p>
        </div>
      </div>

      {/* Custom feedback messages */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-[#D4E0DC] p-4 space-y-2">
          <label className="block text-xs font-extrabold text-[#1D3B31] uppercase tracking-wider">
            Message en cas d’erreur
          </label>
          <input
            type="text"
            value={data?.errorMessage ?? ''}
            onChange={(e) => commitUpdate({ errorMessage: e.target.value })}
            placeholder={DEFAULT_DIGITAL_LOCK_ERROR}
            className="w-full px-3.5 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/60 text-sm text-[#1D3B31] focus:outline-none focus:border-[#21463A]"
          />
        </div>

        <div className="rounded-2xl bg-white border border-[#D4E0DC] p-4 space-y-2">
          <label className="block text-xs font-extrabold text-[#1D3B31] uppercase tracking-wider">
            Message en cas de réussite
          </label>
          <input
            type="text"
            value={data?.successMessage ?? ''}
            onChange={(e) => commitUpdate({ successMessage: e.target.value })}
            placeholder={DEFAULT_DIGITAL_LOCK_SUCCESS}
            className="w-full px-3.5 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/60 text-sm text-[#1D3B31] focus:outline-none focus:border-[#21463A]"
          />
        </div>
      </div>

      {/* Useful inventory items association */}
      <div className="rounded-2xl bg-white border border-[#D4E0DC] p-4 space-y-3">
        <label className="flex items-center gap-1.5 text-xs font-extrabold text-[#1D3B31] uppercase tracking-wider">
          <Backpack className="w-3.5 h-3.5 text-[#8C641D]" />
          <span>Objets d’inventaire utiles à associer (optionnel)</span>
        </label>
        <p className="text-[11px] text-[#55645E]">
          Indique les noms des indices ou documents de l’inventaire que le joueur peut consulter
          pour trouver la combinaison (sans révéler le code).
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={newItemLabel}
            onChange={(e) => setNewItemLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddAssociatedItem();
              }
            }}
            placeholder="Ex : Plaque de laiton, Ticket de quai…"
            className="flex-1 px-3.5 py-2 rounded-xl border border-[#D4E0DC] bg-[#FAF6EE]/60 text-sm text-[#1D3B31] focus:outline-none focus:border-[#21463A]"
          />
          <button
            type="button"
            onClick={handleAddAssociatedItem}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-[#FAF6EE] text-xs font-bold cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter</span>
          </button>
        </div>

        {normalized.associatedItems.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {normalized.associatedItems.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FAF6EE] border border-[#C99A3B]/45 text-xs font-bold text-[#1D3B31]"
              >
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveAssociatedItem(idx)}
                  aria-label={`Retirer ${item}`}
                  className="text-[#8F2432] hover:text-[#B82E3D] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Live interactive padlock preview */}
      <div className="rounded-2xl border-2 border-[#C99A3B]/40 bg-[#FFFDF8] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#8C641D]" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#1D3B31]">
              Aperçu interactif du cadenas
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowLivePreview((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EEF6F3] border border-[#D4E0DC] text-xs font-bold text-[#1D3B31] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showLivePreview ? 'Masquer l’aperçu' : 'Afficher l’aperçu'}</span>
          </button>
        </div>

        {showLivePreview && (
          <DigitalLockPlayer
            gameData={{
              ...(data || {}),
              code: normalized.targetCode,
              codeLength: normalized.codeLength,
            }}
            title={title || 'Aperçu du cadenas numérique'}
            description={description}
            onComplete={() => {}}
            isPreview={true}
          />
        )}
      </div>
    </div>
  );
};
