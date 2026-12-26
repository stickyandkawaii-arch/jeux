import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Download,
  FileJson,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Stamp,
  Upload,
  X,
} from 'lucide-react';
import type { PostChristmasCalendarConfig, ShopProduct } from '../../types';
import { normalizePostChristmasConfig } from '../../data/defaultPostChristmasDays';
import { VALBRUME_15_CACHETS_SEED } from '../../data/valbrume15CachetsSeed';
import {
  exportPostChristmasV3Json,
  validateAndParsePostChristmasV3Json,
} from '../../utils/cachetsChallengeUtils';

interface TreasureHuntAdminModalProps {
  open: boolean;
  publicConfig: PostChristmasCalendarConfig;
  catalogProducts: ShopProduct[];
  onClose: () => void;
  onSavePublicConfig: (next: PostChristmasCalendarConfig) => Promise<void> | void;
  onResetTestProgress?: () => void;
  onRequestVisitorReset?: () => void;
}

type AdminTab = 'general' | 'days' | 'json';

export const TreasureHuntAdminModal: React.FC<TreasureHuntAdminModalProps> = ({
  open,
  publicConfig,
  onClose,
  onSavePublicConfig,
  onResetTestProgress,
  onRequestVisitorReset,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('general');
  const [draft, setDraft] = useState<PostChristmasCalendarConfig>(() =>
    normalizePostChristmasConfig(publicConfig)
  );
  const [jsonText, setJsonText] = useState<string>(() =>
    exportPostChristmasV3Json(publicConfig)
  );
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      const normalized = normalizePostChristmasConfig(publicConfig);
      setDraft(normalized);
      setJsonText(exportPostChristmasV3Json(normalized));
      setStatusMsg(null);
      setErrorMsg(null);
    }
  }, [open, publicConfig]);

  if (!open) return null;

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const normalized = normalizePostChristmasConfig({
        ...draft,
        updatedAt: Date.now(),
      });
      await onSavePublicConfig(normalized);
      setJsonText(exportPostChristmasV3Json(normalized));
      setStatusMsg('Réglages du registre enregistrés !');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportJson = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    const validation = validateAndParsePostChristmasV3Json(jsonText);
    if (validation.ok === false) {
      // Keep current config completely untouched on error!
      setErrorMsg(validation.error);
      return;
    }

    setSaving(true);
    try {
      await onSavePublicConfig(validation.config);
      setDraft(validation.config);
      setJsonText(exportPostChristmasV3Json(validation.config));
      setStatusMsg('JSON v3 validé et importé avec succès !');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de l’enregistrement du JSON.');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadOfficialSeed = () => {
    const formatted = exportPostChristmasV3Json(VALBRUME_15_CACHETS_SEED);
    setJsonText(formatted);
    setErrorMsg(null);
    setStatusMsg(
      'Source officielle « Les quinze cachets de Valbrume » chargée dans l’éditeur JSON. Clique sur « Valider et importer ce JSON » pour l’appliquer.'
    );
  };

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const downloadJson = () => {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.id || 'valbrume-15-cachets-2026-2027'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[85] bg-[#1E1B18]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-white border border-[#D4E0DC] rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]"
      >
        {/* Top bar */}
        <div className="px-5 sm:px-6 py-4 bg-[#FAF6EE] border-b border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#21463A]">
              <ShieldCheck className="w-4 h-4 text-[#B82E3D]" />
              <span>Administration du registre · Schéma v3</span>
            </div>
            <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
              Gestion « Les quinze cachets de Valbrume »
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onResetTestProgress && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  onResetTestProgress();
                  setStatusMsg('Progression du mode Test réinitialisée à 0/15.');
                }}
                className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#5C534A] cursor-pointer inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Test</span>
              </button>
            )}
            {onRequestVisitorReset && (
              <button
                type="button"
                disabled={saving}
                onClick={onRequestVisitorReset}
                className="px-3 py-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-700 cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Visiteur…</span>
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="p-2 rounded-xl text-[#6E655B] hover:text-[#1E1B18] hover:bg-white cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 sm:px-6 pt-3 pb-2 border-b border-[#EFEAE1] flex flex-wrap items-center gap-1.5 bg-white">
          {(
            [
              { id: 'general', label: 'Horaires, Paliers & Final', icon: Settings },
              { id: 'days', label: 'Les 15 jours & Cachets', icon: Stamp },
              { id: 'json', label: 'Import / Export JSON v3', icon: FileJson },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setStatusMsg(null);
                  setErrorMsg(null);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#21463A] text-white'
                    : 'bg-[#FAF6EE] text-[#4E463E] hover:bg-[#EEF6F3]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Feedback */}
        {(statusMsg || errorMsg) && (
          <div className="px-5 sm:px-6 pt-3">
            {statusMsg && (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-900">
                {errorMsg}
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {activeTab === 'general' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    Heure d’ouverture quotidienne (Europe/Paris)
                  </span>
                  <input
                    type="time"
                    value={draft.rules?.dailyUnlockAt || draft.unlockAt || '00:00'}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        unlockAt: e.target.value,
                        rules: { ...p.rules, dailyUnlockAt: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    Date de fermeture administrative (facultative)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={draft.rules?.closeDate || ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          rules: {
                            ...p.rules,
                            closeDate: e.target.value ? e.target.value : null,
                          },
                        }))
                      }
                      className="flex-1 px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm"
                    />
                    {draft.rules?.closeDate && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            rules: { ...p.rules, closeDate: null },
                          }))
                        }
                        className="px-2.5 py-2 rounded-xl border border-[#D6CEC2] text-xs font-semibold text-[#5C534A] cursor-pointer"
                      >
                        Aucune
                      </button>
                    )}
                  </div>
                </label>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.rules?.catchUp !== false}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      rules: { ...p.rules, catchUp: e.target.checked },
                    }))
                  }
                />
                <span>
                  Permettre le rattrapage des enveloppes précédentes à tout moment
                </span>
              </label>

              {/* Finale texts */}
              {draft.finale && (
                <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] space-y-3">
                  <p className="text-xs font-bold text-[#21463A]">
                    Courrier final (débloqué après 15 cachets + phrase secrète)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-bold text-[#1E1B18]">
                        Titre final
                      </span>
                      <input
                        type="text"
                        value={draft.finale.title}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            finale: p.finale
                              ? { ...p.finale, title: e.target.value }
                              : p.finale,
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-[#D4E0DC] bg-white text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-bold text-[#1E1B18]">
                        Badge du certificat CSS
                      </span>
                      <input
                        type="text"
                        value={draft.finale.badge}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            finale: p.finale
                              ? {
                                  ...p.finale,
                                  badge: e.target.value,
                                  successTitle: e.target.value,
                                }
                              : p.finale,
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-[#D4E0DC] bg-white text-xs"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#1E1B18]">
                      Message final
                    </span>
                    <textarea
                      rows={3}
                      value={draft.finale.message}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          finale: p.finale
                            ? { ...p.finale, message: e.target.value }
                            : p.finale,
                        }))
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-[#D4E0DC] bg-white text-xs"
                    />
                  </label>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#E5DDD0] text-xs text-[#5C534A]">
                Les offres promotionnelles facultatives restent désactivées par défaut et n’affichent aucun code promo aux joueurs tant qu’une récompense n’est pas activée.
              </div>
            </div>
          )}

          {activeTab === 'days' && (
            <div className="space-y-3">
              {draft.days.map((d) => (
                <div
                  key={d.day}
                  className="p-3.5 rounded-2xl border border-[#E5DDD0] bg-[#FAF8F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#21463A] text-white text-sm font-bold flex items-center justify-center shrink-0">
                      {d.stamp?.emoji || d.stampEmoji || d.day}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1E1B18] truncate">
                        Jour {String(d.day).padStart(2, '0')} ({d.dateISO || d.date}) — {d.title}
                      </p>
                      <p className="text-[11px] text-[#5C534A]">
                        Défi : <strong className="font-mono">{d.challenge?.type || '—'}</strong> ·
                        Cachet : <strong>{d.stamp?.label || '—'}</strong> · Lettre :{' '}
                        <span className="inline-block px-1.5 py-0.2 rounded bg-[#21463A] text-white font-mono text-[10px] font-bold">
                          {d.stamp?.letter || '?'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Calendar className="w-3.5 h-3.5 text-[#6E655B]" />
                    <input
                      type="date"
                      value={d.dateISO || ''}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          days: p.days.map((item) =>
                            item.day === d.day
                              ? { ...item, dateISO: e.target.value }
                              : item
                          ),
                        }))
                      }
                      className="px-2 py-1 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'json' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#4E463E]">
                  Importe ou exporte le JSON complet (schéma v3). La validation vérifie les 15 jours, les dates consécutives, les identifiants uniques, les défis et le mot de passe final sans écraser la configuration actuelle en cas d’erreur.
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleLoadOfficialSeed}
                    className="px-2.5 py-1.5 rounded-lg border border-[#C99A3B] bg-[#FFFDF4] hover:bg-[#FFF6DE] text-[#7A5208] text-xs font-semibold cursor-pointer"
                  >
                    Charger la source officielle
                  </button>
                  <button
                    type="button"
                    onClick={copyJson}
                    className="p-2 rounded-lg bg-[#FAF6EE] border border-[#D4E0DC] text-[#21463A] cursor-pointer"
                    title="Copier le JSON"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={downloadJson}
                    className="p-2 rounded-lg bg-[#FAF6EE] border border-[#D4E0DC] text-[#21463A] cursor-pointer"
                    title="Télécharger le JSON"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <label
                    className="p-2 rounded-lg bg-[#FAF6EE] border border-[#D4E0DC] text-[#21463A] cursor-pointer"
                    title="Charger un fichier .json"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setJsonText(await f.text());
                          setErrorMsg(null);
                          setStatusMsg(null);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <textarea
                rows={16}
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                className="w-full p-3 rounded-2xl border border-[#D6CEC2] bg-[#FAF8F5] font-mono text-[11px] leading-relaxed"
              />

              <button
                type="button"
                disabled={saving}
                onClick={handleImportJson}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Importation…' : 'Valider et importer ce JSON'}
              </button>
            </div>
          )}
        </div>

        {/* Footer for tabs 1 & 2 */}
        {activeTab !== 'json' && (
          <div className="px-5 sm:px-6 py-3.5 border-t border-[#EFEAE1] bg-[#FAF7F2] flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#37322D] cursor-pointer"
            >
              Fermer
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveSettings()}
              className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Enregistrement…' : 'Enregistrer les réglages'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
