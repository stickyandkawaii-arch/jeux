import React, { useState } from 'react';
import { Cloud, UploadCloud, DownloadCloud, RefreshCw, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { formatLastSyncTime } from '../services/cloudSync';

interface CloudSyncBarProps {
  lastSyncTime: number | null;
  isSyncing: boolean;
  isRestoring: boolean;
  onBackup: () => Promise<void>;
  onRestore: () => Promise<void>;
}

export const CloudSyncBar: React.FC<CloudSyncBarProps> = ({
  lastSyncTime,
  isSyncing,
  isRestoring,
  onBackup,
  onRestore
}) => {
  const [showConfirmRestore, setShowConfirmRestore] = useState(false);

  const handleConfirmRestore = async () => {
    setShowConfirmRestore(false);
    await onRestore();
  };

  return (
    <>
      {/* CONFIRMATION RESTORE MODAL */}
      {showConfirmRestore && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-purple-100 space-y-4">
            <div className="flex items-center gap-3 text-amber-600">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="font-black text-slate-800 text-base">
                Restaurer depuis le Cloud Firestore ?
              </h3>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Cette action va récupérer tous les jeux et scores stockés sur le Cloud pour remplacer vos données locales.
              Les jeux ou modifications non sauvegardés seront écrasés par la version du Cloud.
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

      {/* BOTTOM CLOUD BAR (LOCATED DIRECTLY BELOW THE FOOTER) */}
      <div className="w-full bg-white border-t border-purple-200 py-3.5 px-4 sm:px-8 shadow-xs select-none">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          
          {/* LEFT: LAST SYNC TIME & SCHEDULE INFO */}
          <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start">
            <div className="flex items-center gap-2 text-purple-950 font-bold bg-purple-50/80 px-3 py-1.5 rounded-full border border-purple-100">
              <Cloud className="w-4 h-4 text-purple-600 shrink-0" />
              <span>Dernière sauvegarde Cloud :</span>
              <span className="font-extrabold text-purple-700">
                {formatLastSyncTime(lastSyncTime)}
              </span>
            </div>

            <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium hidden md:flex">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Synchro auto à 12h00 et 00h00</span>
            </div>
          </div>

          {/* RIGHT: BACKUP & RESTORE BUTTONS */}
          <div className="flex items-center gap-2.5">
            {/* BACKUP BUTTON */}
            <button
              onClick={onBackup}
              disabled={isSyncing || isRestoring}
              className="px-4 py-2 rounded-full font-black text-xs bg-purple-600 hover:bg-purple-700 active:scale-95 text-white shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Sauvegarder immédiatement les jeux et les scores sur le Cloud Firestore"
            >
              {isSyncing ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UploadCloud className="w-3.5 h-3.5" />
              )}
              <span>{isSyncing ? 'Sauvegarde...' : 'Sauvegarder sur le Cloud'}</span>
            </button>

            {/* RESTORE BUTTON */}
            <button
              onClick={() => setShowConfirmRestore(true)}
              disabled={isSyncing || isRestoring}
              className="px-4 py-2 rounded-full font-black text-xs bg-white hover:bg-purple-50 active:scale-95 text-purple-700 border border-purple-200 shadow-2xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Restaurer les jeux et scores depuis le Cloud Firestore"
            >
              {isRestoring ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-purple-600" />
              ) : (
                <DownloadCloud className="w-3.5 h-3.5 text-purple-600" />
              )}
              <span>{isRestoring ? 'Restauration...' : 'Restaurer du Cloud'}</span>
            </button>
          </div>

        </div>
      </div>
    </>
  );
};
