import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { ShopNewsletterSubscriber, ShopStoreSettings } from '../../../types';

interface ShopBVNewsletterTabProps {
  subscribers: ShopNewsletterSubscriber[];
  settings: ShopStoreSettings;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onToggleSubscriberStatus: (sub: ShopNewsletterSubscriber, subscribed: boolean) => Promise<void> | void;
}

export const ShopBVNewsletterTab: React.FC<ShopBVNewsletterTabProps> = ({
  subscribers,
  settings,
  onSaveSettings,
  onToggleSubscriberStatus,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'subscribed' | 'unsubscribed'>('all');
  const [brevoListIdInput, setBrevoListIdInput] = useState(settings.brevoListId || '');
  const [brevoSyncEnabled, setBrevoSyncEnabled] = useState(Boolean(settings.brevoSyncEnabled));
  const [syncingBrevo, setSyncingBrevo] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers
      .filter((s) => {
        if (statusFilter === 'subscribed' && !s.subscribed) return false;
        if (statusFilter === 'unsubscribed' && s.subscribed) return false;
        if (q) {
          const hay = `${s.email} ${s.firstName || ''} ${s.lastName || ''} ${s.source}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
  }, [subscribers, search, statusFilter]);

  const activeCount = useMemo(() => subscribers.filter((s) => s.subscribed).length, [subscribers]);

  // Brevo-ready CSV Export (; delimiter, UTF-8 BOM)
  const handleExportBrevoCsv = () => {
    const header = 'EMAIL;PRENOM;NOM;STATUT;DATE_CONSENTEMENT;SOURCE';
    const rows = filtered.map((s) =>
      [
        s.email,
        (s.firstName || '').replace(/;/g, ' '),
        (s.lastName || '').replace(/;/g, ' '),
        s.subscribed ? 'ABONNE' : 'DESINSCRIT',
        new Date(s.consentTimestamp || s.createdAt).toISOString(),
        s.source,
      ].join(';')
    );
    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brevo-newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSyncBrevoNow = async () => {
    setSyncingBrevo(true);
    setFeedbackMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/shop/brevo-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listId: brevoListIdInput.trim() || undefined,
          subscribers: subscribers.map((s) => ({
            email: s.email,
            firstName: s.firstName,
            lastName: s.lastName,
            subscribed: s.subscribed,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          data?.error ||
            'Synchronisation Brevo impossible. Vérifiez le secret serveur BREVO_API_KEY ou utilisez l’export CSV Brevo.'
        );
      } else {
        setFeedbackMsg(
          `Synchronisation Brevo terminée : ${data.synced || 0} contacts synchronisés (${data.errors || 0} ignorés/erreurs). Les désinscrits restent strictement exclus.`
        );
      }
    } catch (e: any) {
      setErrorMsg(e?.message || 'Erreur réseau pendant la synchronisation Brevo.');
    } finally {
      setSyncingBrevo(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Brevo Config */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#1E1B18] inline-flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#21463A]" />
              <span>Newsletter &amp; Export / Synchro Brevo ({activeCount} actifs / {subscribers.length} total)</span>
            </h2>
            <p className="text-xs text-[#5C534A] mt-0.5">
              Base RGPD avec preuve horodatée du consentement. Aucune case précochée : seuls les opt-in volontaires apparaissent comme abonnés.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportBrevoCsv}
              className="px-4 py-2 bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] rounded-xl text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exporter CSV pour Brevo</span>
            </button>
            <button
              type="button"
              disabled={syncingBrevo}
              onClick={handleSyncBrevoNow}
              className="px-4 py-2 bg-[#21463A] hover:bg-[#18342B] disabled:opacity-60 text-white rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              {syncingBrevo ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>Synchroniser vers Brevo (API)</span>
            </button>
          </div>
        </div>

        {/* Brevo API Settings Row */}
        <div className="p-4 bg-[#FAF7F2] border border-[#E5DDD0] rounded-2xl flex flex-wrap items-end gap-4 text-xs">
          <label className="block space-y-1 flex-1 min-w-[180px]">
            <span className="font-semibold text-[#1E1B18]">ID Liste Brevo (optionnel)</span>
            <input
              type="text"
              value={brevoListIdInput}
              onChange={(e) => setBrevoListIdInput(e.target.value)}
              placeholder="Ex : 4 (ou BREVO_LIST_ID côté serveur)"
              className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl font-postal-mono"
            />
          </label>
          <label className="flex items-center gap-2 py-2 px-3 bg-white border border-[#D6CEC2] rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={brevoSyncEnabled}
              onChange={(e) => setBrevoSyncEnabled(e.target.checked)}
              className="rounded border-[#D6CEC2] text-[#21463A]"
            />
            <span className="font-semibold">Activer synchro manuelle Brevo (clé API via secret serveur BREVO_API_KEY)</span>
          </label>
          <button
            type="button"
            onClick={async () => {
              await onSaveSettings({
                ...settings,
                brevoListId: brevoListIdInput.trim(),
                brevoSyncEnabled,
              });
              setFeedbackMsg('Paramètres Brevo enregistrés.');
            }}
            className="px-4 py-2 bg-[#1E1B18] text-white rounded-xl font-bold cursor-pointer"
          >
            Sauvegarder config Brevo
          </button>
        </div>

        {feedbackMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-[#21463A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs font-semibold text-amber-950">
            {errorMsg}
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1.5">
            {(
              [
                { id: 'all', label: `Tous (${subscribers.length})` },
                { id: 'subscribed', label: `Abonnés actifs (${activeCount})` },
                { id: 'unsubscribed', label: `Désinscrits (${subscribers.length - activeCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStatusFilter(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                  statusFilter === t.id
                    ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                    : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chercher un e-mail..."
              className="w-full pl-9 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF7F2] border-b border-[#E5DDD0] text-[#5C534A] font-semibold">
              <tr>
                <th className="py-3 px-4">E-mail &amp; Identité</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4">Preuve Consentement RGPD</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DDD0]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#5C534A]">
                    Aucun inscrit enregistré pour le moment.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#1E1B18] select-all">{s.email}</p>
                      {(s.firstName || s.lastName) && (
                        <p className="text-[#5C534A]">
                          {s.firstName} {s.lastName}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {s.subscribed ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#21463A] border border-emerald-200 font-bold text-[10px]">
                          Abonné
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-[#C83E4D] border border-rose-200 font-bold text-[10px]">
                          Désinscrit
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#5C534A]">
                      {new Date(s.consentTimestamp || s.createdAt).toLocaleString('fr-FR')}
                      {!s.subscribed && s.unsubscribedAt && (
                        <span className="block text-[10px] text-[#C83E4D]">
                          Désabonné le {new Date(s.unsubscribedAt).toLocaleDateString('fr-FR')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-postal-mono text-[11px]">{s.source}</td>
                    <td className="py-3 px-4 text-right">
                      {s.subscribed ? (
                        <button
                          type="button"
                          onClick={() => onToggleSubscriberStatus(s, false)}
                          className="px-3 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#C83E4D] rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Ban className="w-3 h-3" />
                          <span>Désinscrire</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleSubscriberStatus(s, true)}
                          className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#21463A] rounded-lg font-semibold cursor-pointer"
                        >
                          Réactiver
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
