import React, { useState, useMemo } from 'react';
import { X, Upload, Download, CheckCircle2, AlertCircle, FileJson, Loader2, Copy, Check, Sparkles } from 'lucide-react';
import { GameItem, GameType } from '../../types';

interface GameJsonImportExportModalProps {
  mode: 'import' | 'export';
  currentGame: {
    gameType: GameType;
    title: string;
    description: string;
    shortCode: string;
    accessType: 'public' | 'subscribers';
    isClubGame: boolean;
    releaseDate: string;
    isDraft: boolean;
    featuredInHome: boolean;
    settings: any;
    data: any;
  };
  onImport: (importedGame: Partial<GameItem>) => void;
  onClose: () => void;
}

export const GameJsonImportExportModal: React.FC<GameJsonImportExportModalProps> = ({
  mode: initialMode,
  currentGame,
  onImport,
  onClose,
}) => {
  const [mode, setMode] = useState<'import' | 'export'>(initialMode);
  const [rawJson, setRawJson] = useState(() => {
    return JSON.stringify(currentGame, null, 2);
  });
  const [fileName, setFileName] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsedResult = useMemo(() => {
    if (mode === 'export') return { data: currentGame, error: null };
    if (!rawJson.trim()) return { data: null, error: null };
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Le JSON doit être un objet valide.');
      }
      if (!parsed.gameType && !parsed.title && !parsed.data) {
        throw new Error('Le JSON ne contient pas de structure de jeu valide (gameType, title, data).');
      }
      return { data: parsed, error: null };
    } catch (err: any) {
      return {
        data: null,
        error: err?.message || 'Impossible d’analyser ce JSON.',
      };
    }
  }, [rawJson, mode, currentGame]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      setRawJson(text);
      setMode('import');
    } catch {
      setSubmitError('Impossible de lire ce fichier JSON.');
    }
  };

  const handleCopyClipboard = async () => {
    try {
      await navigator.clipboard.writeText(rawJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setSubmitError('Impossible de copier dans le presse-papier.');
    }
  };

  const handleDownloadJson = () => {
    try {
      const blob = new Blob([rawJson], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jeu-${currentGame.shortCode || 'export'}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setSubmitError(err?.message || 'Erreur lors du téléchargement.');
    }
  };

  const handleConfirmImport = () => {
    if (!parsedResult.data) return;
    setSubmitError(null);
    try {
      onImport(parsedResult.data);
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || 'Erreur lors de l’importation du jeu.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-2 border-[#C99A3B]/45 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden font-postal-sans"
      >
        {/* Header */}
        <div className="bg-[#FAF6EE] border-b border-[#C99A3B]/30 px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white border-2 border-dashed border-[#C99A3B]/60 flex items-center justify-center text-[#21463A] shrink-0">
              <FileJson className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-editorial text-base sm:text-lg font-bold text-[#1E1B18] leading-snug">
                {mode === 'export' ? 'Exporter le jeu en JSON' : 'Importer un jeu en JSON'}
              </h3>
              <p className="text-xs text-[#5C534A]">
                {mode === 'export'
                  ? 'Sauvegardez ou partagez ce jeu sous format JSON.'
                  : 'Collez le code JSON ou importez un fichier .json pour charger le jeu.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-[#FAF6EE] p-1 rounded-xl border border-[#C99A3B]/30 text-xs font-bold">
              <button
                type="button"
                onClick={() => setMode('import')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  mode === 'import' ? 'bg-[#21463A] text-white' : 'text-[#5C534A]'
                }`}
              >
                Importer
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('export');
                  setRawJson(JSON.stringify(currentGame, null, 2));
                }}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  mode === 'export' ? 'bg-[#21463A] text-white' : 'text-[#5C534A]'
                }`}
              >
                Exporter
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-[#C99A3B]/30 bg-white hover:bg-[#FAF6EE] text-[#1E1B18] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {mode === 'import' && (
            <div className="bg-[#FAF6EE]/60 border border-[#C99A3B]/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <label className="px-4 py-2.5 bg-[#21463A] hover:bg-[#1D3B31] text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors shadow-2xs">
                <Upload className="w-3.5 h-3.5" />
                <span>{fileName ? `Fichier : ${fileName}` : 'Choisir un fichier .json'}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-[#5C534A]">
                Compatible avec tous les types de jeux créés dans le Salon.
              </p>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#1E1B18]">
                {mode === 'export' ? 'Code JSON du jeu :' : 'Coller le contenu JSON :'}
              </label>
              {mode === 'export' && (
                <button
                  type="button"
                  onClick={handleCopyClipboard}
                  className="text-xs font-bold text-[#21463A] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copié !' : 'Copier'}</span>
                </button>
              )}
            </div>
            <textarea
              rows={12}
              value={rawJson}
              readOnly={mode === 'export'}
              onChange={(e) => {
                setRawJson(e.target.value);
                setSubmitError(null);
              }}
              placeholder="Collez votre JSON de jeu ici..."
              className="w-full px-3.5 py-2.5 bg-white border border-[#C99A3B]/45 rounded-2xl text-xs font-postal-mono text-[#1E1B18] focus:outline-none focus:border-[#21463A]"
            />
          </div>

          {(submitError || parsedResult.error) && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-bold text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{submitError || parsedResult.error}</span>
            </div>
          )}

          {mode === 'import' && parsedResult.data && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-bold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>JSON valide : « {parsedResult.data.title || 'Jeu sans titre'} » ({parsedResult.data.gameType || 'type inconnu'})</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#FAF6EE] border-t border-[#C99A3B]/30 px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#C99A3B]/45 bg-white hover:bg-[#FAF6EE] text-xs font-bold text-[#1E1B18] cursor-pointer"
          >
            Fermer
          </button>

          {mode === 'export' ? (
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-5 py-2 rounded-xl bg-[#21463A] hover:bg-[#1D3B31] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Télécharger le fichier .json</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!parsedResult.data}
              onClick={handleConfirmImport}
              className="px-5 py-2 rounded-xl bg-[#21463A] hover:bg-[#1D3B31] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importer ce jeu</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
