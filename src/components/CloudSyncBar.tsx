import React, { useState, useRef } from 'react';
import { Cloud, UploadCloud, DownloadCloud, RefreshCw, Clock, AlertTriangle, FileDown, FileUp, Database, FileText } from 'lucide-react';
import { formatLastSyncTime } from '../services/cloudSync';

interface CloudSyncBarProps {
  lastSyncTime: number | null;
  isSyncing: boolean;
  isRestoring: boolean;
  onBackup: () => Promise<void>;
  onRestore: () => Promise<void>;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<void>;
  onOpenChangelog?: () => void;
}

export const CloudSyncBar: React.FC<CloudSyncBarProps> = ({
  lastSyncTime,
  isSyncing,
  isRestoring,
  onBackup,
  onRestore,
  onExportJson,
  onImportJson,
  onOpenChangelog
}) => {
  const [showConfirmRestore, setShowConfirmRestore] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleConfirmRestore = async () => {
    setShowConfirmRestore(false);
    await onRestore();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      alert("Veuillez sélectionner un fichier au format .json");
      return;
    }

    setIsImporting(true);
    try {
      await onImportJson(file);
    } catch (err: any) {
      alert("Erreur lors de l'importation : " + (err.message || "Fichier invalide"));
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <>
      {/* HIDDEN FILE INPUT FOR JSON IMPORT */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".json,application/json"
        className="hidden"
      />

      {/* CONFIRMATION RESTORE MODAL */}
      {showConfirmRestore && (
        <div 
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in cursor-pointer"
          onClick={() => setShowConfirmRestore(false)}
        >
          <div 
            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-purple-100 space-y-4 cursor-default"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-amber-600">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="font-black text-slate-800 text-base">
                Restaurer depuis le Cloud ?
              </h3>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Cette action va récupérer la dernière version de vos jeux et scores sauvegardés sur le serveur/cloud pour synchroniser vos données locales.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowConfirmRestore(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={handleConfirmRestore}
                className="px-4 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <DownloadCloud className="w-4 h-4" />
                <span>Confirmer la restauration</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM CLOUD BAR (RESERVED STRICTLY FOR ADMIN) */}
      <div className="w-full bg-gradient-to-r from-purple-50/90 via-white to-pink-50/90 border-t-2 border-purple-200 py-3 px-4 sm:px-8 shadow-md select-none">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-3 text-xs">
          
          {/* LEFT: LAST SYNC TIME & SCHEDULE INFO */}
          <div className="flex items-center gap-3 flex-wrap justify-center lg:justify-start">
            <div className="flex items-center gap-2 text-purple-950 font-black bg-white px-3.5 py-1.5 rounded-full border border-purple-200 shadow-2xs">
              <Database className="w-4 h-4 text-purple-600 shrink-0" />
              <span>Dernière sauvegarde Cloud :</span>
              <span className="text-purple-700">
                {formatLastSyncTime(lastSyncTime)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-purple-900/80 font-bold bg-purple-100/60 px-3 py-1 rounded-full border border-purple-200/50">
              <Clock className="w-3.5 h-3.5 text-purple-600" />
              <span>Sauvegardes auto quotidiennes à 12h00 & 00h00</span>
            </div>
          </div>

          {/* RIGHT: BACKUP, RESTORE, JSON EXPORT & JSON IMPORT BUTTONS */}
          <div className="flex items-center gap-2 flex-wrap justify-center">
            
            {/* 1. CLOUD BACKUP BUTTON */}
            <button
              onClick={onBackup}
              disabled={isSyncing || isRestoring || isImporting}
              className="px-3.5 py-1.5 rounded-xl font-extrabold text-xs bg-purple-600 hover:bg-purple-700 active:scale-95 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Sauvegarder immédiatement tous les jeux et les scores sur le Cloud"
            >
              {isSyncing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UploadCloud className="w-3.5 h-3.5" />
              )}
              <span>{isSyncing ? 'Sauvegarde...' : 'Sauvegarder Cloud'}</span>
            </button>

            {/* 2. CLOUD RESTORE BUTTON */}
            <button
              onClick={() => setShowConfirmRestore(true)}
              disabled={isSyncing || isRestoring || isImporting}
              className="px-3.5 py-1.5 rounded-xl font-extrabold text-xs bg-white hover:bg-purple-50 active:scale-95 text-purple-700 border border-purple-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Restaurer la dernière version depuis le Cloud"
            >
              {isRestoring ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-purple-600" />
              ) : (
                <DownloadCloud className="w-3.5 h-3.5 text-purple-600" />
              )}
              <span>{isRestoring ? 'Restauration...' : 'Restaurer Cloud'}</span>
            </button>

            {/* DIVIDER */}
            <div className="h-5 w-px bg-purple-200 hidden sm:block mx-1" />

            {/* 3. EXPORT JSON FILE BUTTON */}
            <button
              onClick={onExportJson}
              disabled={isSyncing || isRestoring || isImporting}
              className="px-3.5 py-1.5 rounded-xl font-extrabold text-xs bg-pink-50 hover:bg-pink-100 active:scale-95 text-[#BE123C] border border-pink-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Télécharger une copie complète de tous les jeux et scores au format .json"
            >
              <FileDown className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>Exporter JSON</span>
            </button>

            {/* 4. IMPORT JSON FILE BUTTON */}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isSyncing || isRestoring || isImporting}
              className="px-3.5 py-1.5 rounded-xl font-extrabold text-xs bg-amber-50 hover:bg-amber-100 active:scale-95 text-amber-900 border border-amber-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Importer et restaurer un fichier de sauvegarde .json"
            >
              {isImporting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
              ) : (
                <FileUp className="w-3.5 h-3.5 text-amber-600" />
              )}
              <span>{isImporting ? 'Importation...' : 'Importer JSON'}</span>
            </button>

            {onOpenChangelog && (
              <button
                onClick={onOpenChangelog}
                className="px-3.5 py-1.5 rounded-xl font-extrabold text-xs bg-white hover:bg-purple-50 active:scale-95 text-purple-800 border border-purple-200 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                title="Voir, compléter et exporter tous les changements depuis le Bureau de Poste"
              >
                <FileText className="w-3.5 h-3.5 text-purple-600" />
                <span>Journal & Export</span>
              </button>
            )}

          </div>

        </div>
      </div>
    </>
  );
};
