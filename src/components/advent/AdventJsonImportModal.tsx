import React, { useMemo, useState } from 'react';
import {
  X,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  FileJson,
  Loader2,
  Tag,
  FileText,
  Gamepad2,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { AdventCalendarSettings, AdventDay } from '../../types';
import {
  buildAdventTemplatePayload,
  buildCompleteExampleAdventBundle,
  downloadAdventJsonFile,
  parseAdventImportJson,
} from '../../utils/adventJson';
import {
  getEffectiveAdventSurpriseType,
  getSurpriseTypeAdminLabel,
  NEW_SURPRISE_TYPES,
} from '../../utils/adventSurpriseHelpers';

interface AdventJsonImportModalProps {
  days: AdventDay[];
  settings: AdventCalendarSettings;
  onImport: (
    importedDays: AdventDay[],
    settingsPatch?: Partial<AdventCalendarSettings>
  ) => Promise<void> | void;
  onClose: () => void;
}

export const AdventJsonImportModal: React.FC<AdventJsonImportModalProps> = ({
  days,
  settings,
  onImport,
  onClose,
}) => {
  const [rawJson, setRawJson] = useState('');
  const [fileName, setFileName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsedResult = useMemo(() => {
    if (!rawJson.trim()) return { data: null, error: null };
    try {
      const data = parseAdventImportJson(rawJson, days);
      return { data, error: null };
    } catch (err: any) {
      return {
        data: null,
        error: err?.message || 'Impossible d’analyser ce JSON.',
      };
    }
  }, [rawJson, days]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      setRawJson(text);
    } catch {
      setSubmitError('Impossible de lire ce fichier JSON.');
    }
  };

  const handleDownloadTemplate = () => {
    const template = buildAdventTemplatePayload(days, settings);
    downloadAdventJsonFile(`modele-calendrier-avent-${settings.year || 2026}.json`, template);
  };

  const handleDownloadCompleteExample = () => {
    const example = buildCompleteExampleAdventBundle(settings);
    downloadAdventJsonFile(`exemple-calendrier-avent-complet.json`, example);
  };

  const handleLoadCurrentIntoEditor = () => {
    const template = buildAdventTemplatePayload(days, settings);
    setRawJson(JSON.stringify(template, null, 2));
    setFileName('contenu-actuel.json');
    setSubmitError(null);
  };

  const handleConfirmImport = async () => {
    if (!parsedResult.data) return;
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      await onImport(parsedResult.data.days, parsedResult.data.settingsPatch);
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || 'Erreur lors de l’importation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 font-postal-sans"
      role="dialog"
      aria-modal="true"
      aria-labelledby="advent-json-import-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#FFF9FB] border-2 border-[#F5D0DC] rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="bg-white border-b border-[#F5D0DC] px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF0F6] border-2 border-dashed border-[#F9A8D4] flex items-center justify-center text-[#BE185D] shrink-0">
              <FileJson className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="advent-json-import-title"
                className="font-editorial text-base sm:text-lg font-semibold text-[#4A2E35] leading-snug"
              >
                Importer toutes les cases en JSON
              </h3>
              <p className="text-xs text-[#7D5A63]">
                Importez vos 24 idées avec tous leurs détails : titre, message, code promo, lien, fichier, jeu et couleur.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-[#F5D0DC] bg-white hover:bg-[#FFF5F8] text-[#4A2E35] cursor-pointer shrink-0"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Quick Actions: Upload file / Download Model / Pre-fill */}
          <div className="bg-white border border-[#F5D0DC] rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <label className="px-4 py-2.5 bg-[#DB2777] hover:bg-[#BE185D] text-white rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {fileName ? `Fichier : ${fileName}` : 'Choisir un fichier .json'}
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleLoadCurrentIntoEditor}
                  className="px-3.5 py-2 rounded-xl border border-[#E5BAC8] bg-[#FFF9FB] hover:bg-[#FFF0F6] text-xs font-semibold text-[#4A2E35] cursor-pointer"
                >
                  Charger le JSON actuel
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-3.5 py-2 rounded-xl border border-[#B6D0C0] bg-[#ECFDF5] hover:bg-[#D1FAE5] text-xs font-semibold text-[#065F46] flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter mon calendrier (v2)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCompleteExample}
                  className="px-3.5 py-2 rounded-xl border border-[#F9A8D4] bg-[#FFF0F6] hover:bg-[#FFE4EF] text-xs font-semibold text-[#BE185D] flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Exemple complet (9 types)</span>
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[#7D5A63] leading-relaxed">
              Types pris en charge (<span className="font-postal-mono text-[#4A2E35]">surpriseType / rewardType</span>) :{' '}
              <span className="font-postal-mono text-[#4A2E35]">
                standard, promo_code, fortune_wheel (wheel), article, recipe, quiz, personality_test, emoji_game, order_gift
              </span>
              . Compatibilité complète conservée avec les anciens fichiers JSON.
            </p>
          </div>

          {/* Textarea to paste or inspect JSON */}
          <div>
            <label className="block text-xs font-semibold text-[#4A2E35] mb-1.5">
              Contenu JSON (fichier importé ou collé directement)
            </label>
            <textarea
              rows={8}
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setSubmitError(null);
              }}
              placeholder={`{\n  "days": [\n    {\n      "day": 1,\n      "title": "Surprise du 1er décembre",\n      "subtitle": "1er décembre · Ouverture",\n      "message": "Profitez de -15% aujourd'hui avec le code ci-dessous !",\n      "rewardCode": "NOEL15",\n      "rewardLabel": "-15% sur toute la boutique",\n      "accessType": "public",\n      "isDraft": false,\n      "doorTheme": "rose"\n    }\n  ]\n}`}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E5BAC8] rounded-2xl text-xs font-postal-mono text-[#4A2E35] focus:outline-none focus:border-[#DB2777]"
            />
          </div>

          {/* Error Display */}
          {(parsedResult.error || submitError) && (
            <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-2xl text-xs font-semibold text-[#991B1B] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError || parsedResult.error}</span>
            </div>
          )}

          {/* Live Validation & Preview */}
          {parsedResult.data && (
            <div className="bg-white border border-[#B6D0C0] rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#065F46] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#047857]" />
                  <span>
                    {parsedResult.data.summary.total} case
                    {parsedResult.data.summary.total > 1 ? 's' : ''} prête
                    {parsedResult.data.summary.total > 1 ? 's' : ''} à être importée
                    {parsedResult.data.summary.total > 1 ? 's' : ''}
                  </span>
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[#6B4A53]">
                  <span>{parsedResult.data.summary.withWheel} roue(s)</span>
                  <span aria-hidden="true">·</span>
                  <span>{parsedResult.data.summary.withCode} code(s)</span>
                  {parsedResult.data.summary.withArticle > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{parsedResult.data.summary.withArticle} article(s)</span>
                    </>
                  )}
                  {parsedResult.data.summary.withRecipe > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{parsedResult.data.summary.withRecipe} recette(s)</span>
                    </>
                  )}
                  {parsedResult.data.summary.withQuiz > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{parsedResult.data.summary.withQuiz} quiz</span>
                    </>
                  )}
                  {parsedResult.data.summary.withPersonalityTest > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{parsedResult.data.summary.withPersonalityTest} test(s) perso</span>
                    </>
                  )}
                  {parsedResult.data.summary.withEmojiGame > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{parsedResult.data.summary.withEmojiGame} émoji(s)</span>
                    </>
                  )}
                  {parsedResult.data.summary.withOrderGift > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{parsedResult.data.summary.withOrderGift} cadeau(x) cmd</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{parsedResult.data.summary.withFile} fichier(s)</span>
                  <span aria-hidden="true">·</span>
                  <span>{parsedResult.data.summary.subscribersOnly} Club</span>
                  <span aria-hidden="true">·</span>
                  <span>{parsedResult.data.summary.drafts} brouillon(s)</span>
                </div>
              </div>

              {parsedResult.data.warnings.length > 0 && (
                <div className="p-2.5 bg-[#FFFBEB] border border-[#FCD34D] rounded-xl text-[11px] text-[#92400E] space-y-1">
                  {parsedResult.data.warnings.map((w, idx) => (
                    <p key={idx}>{w}</p>
                  ))}
                </div>
              )}

              <div className="max-h-52 overflow-y-auto divide-y divide-[#F5D0DC]/60 border border-[#F5D0DC] rounded-xl">
                {parsedResult.data.days.map((d) => {
                  const sType = getEffectiveAdventSurpriseType(d);
                  return (
                  <div
                    key={d.day}
                    className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-postal-mono font-bold text-[#BE185D] shrink-0">
                        #{String(d.day).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-[#4A2E35] truncate">
                        {d.title}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7D5A63]">
                      {NEW_SURPRISE_TYPES.includes(sType) && (
                        <span className="inline-flex items-center gap-1 text-[#BE185D] font-semibold">
                          <Sparkles className="w-3 h-3" />
                          {getSurpriseTypeAdminLabel(sType)}
                        </span>
                      )}
                      {sType === 'fortune_wheel' && (
                        <span className="inline-flex items-center gap-1 text-[#DB2777] font-semibold">
                          <Sparkles className="w-3 h-3" />
                          Roue
                        </span>
                      )}
                      {d.rewardCode && (
                        <span className="inline-flex items-center gap-1 font-postal-mono font-semibold text-[#B45309]">
                          <Tag className="w-3 h-3" />
                          {d.rewardCode}
                        </span>
                      )}
                      {(d.rewardFileUrl || d.rewardFileId) && (
                        <span className="inline-flex items-center gap-1 text-[#047857] font-semibold">
                          <FileText className="w-3 h-3" />
                          Fichier
                        </span>
                      )}
                      {d.linkedGameId && (
                        <span className="inline-flex items-center gap-1 text-[#1D4ED8] font-semibold">
                          <Gamepad2 className="w-3 h-3" />
                          Jeu
                        </span>
                      )}
                      {d.ctaUrl && (
                        <span className="inline-flex items-center gap-1 text-[#6B4A53] font-semibold">
                          <ExternalLink className="w-3 h-3" />
                          Lien
                        </span>
                      )}
                      <span>
                        {d.accessType === 'subscribers' ? 'Club' : 'Public'}
                      </span>
                      {d.isDraft && (
                        <span className="font-semibold text-[#991B1B]">
                          Brouillon
                        </span>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-[#F5D0DC] px-5 sm:px-6 py-3.5 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#E5BAC8] bg-white hover:bg-[#FFF5F8] text-xs font-semibold text-[#4A2E35] cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={!parsedResult.data || isSubmitting}
            onClick={handleConfirmImport}
            className="px-5 py-2 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>Importer et enregistrer</span>
          </button>
        </div>
      </div>
    </div>
  );
};
