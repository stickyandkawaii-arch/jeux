import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Mail,
  MousePointerClick,
  RefreshCw,
  Search,
  UserMinus,
} from 'lucide-react';

export interface NewsletterCampaignStatsItem {
  id: string;
  brevoCampaignId?: number;
  name: string;
  subject: string;
  status: string;
  source: 'brevo_campaign' | 'subscribers_batch';
  sentAt?: string | number;
  stats: {
    sent: number;
    delivered: number;
    deliveryRate: number;
    failed: number;
    hardBounces: number;
    softBounces: number;
    failureRate: number;
    unsubscribed: number;
    unsubscribeRate: number;
    complaints: number;
    uniqueOpens: number;
    totalOpens: number;
    openRate: number;
    uniqueClicks: number;
    totalClicks: number;
    clickRate: number;
  };
}

interface NewsletterStatsSummary {
  totalCampaigns: number;
  sentCampaigns: number;
  totalSent: number;
  totalDelivered: number;
  totalFailed: number;
  totalUnsubscribed: number;
  avgDeliveryRate: number;
  avgFailureRate: number;
  avgOpenRate: number;
  avgClickRate: number;
}

interface NewsletterStatsPanelProps {
  onOpenStudioTab: () => void;
}

type StatusFilter = 'all' | 'sent' | 'scheduled' | 'draft';

const STATUS_DISPLAY: Record<string, { label: string; textClass: string }> = {
  sent: { label: 'Envoyée', textClass: 'text-[#21463A]' },
  scheduled: { label: 'Programmée', textClass: 'text-amber-800' },
  in_process: { label: 'En cours d’envoi', textClass: 'text-amber-800' },
  brevo_draft: { label: 'Brouillon Brevo', textClass: 'text-[#5C534A]' },
  draft: { label: 'Brouillon', textClass: 'text-[#5C534A]' },
  suspended: { label: 'Suspendue', textClass: 'text-[#9E2433]' },
  archive: { label: 'Archivée', textClass: 'text-[#5C534A]' },
};

function formatCampaignDate(raw?: string | number): string {
  if (!raw) return 'Date non définie';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return 'Date non définie';
  return dt.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const NewsletterStatsPanel: React.FC<NewsletterStatsPanelProps> = ({
  onOpenStudioTab,
}) => {
  const [campaigns, setCampaigns] = useState<NewsletterCampaignStatsItem[]>([]);
  const [summary, setSummary] = useState<NewsletterStatsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadStats = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/shop/brevo-campaigns-stats');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Erreur HTTP ${res.status}`);
      }
      setConnected(Boolean(data?.connected ?? true));
      setCampaigns(Array.isArray(data?.campaigns) ? data.campaigns : []);
      setSummary(data?.summary || null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de charger les statistiques Brevo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStats();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter === 'sent' && c.status !== 'sent') return false;
      if (statusFilter === 'scheduled' && c.status !== 'scheduled' && c.status !== 'in_process') {
        return false;
      }
      if (
        statusFilter === 'draft' &&
        c.status !== 'draft' &&
        c.status !== 'brevo_draft'
      ) {
        return false;
      }
      if (q) {
        const hay = `${c.name} ${c.subject} ${c.brevoCampaignId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [campaigns, search, statusFilter]);

  return (
    <div className="space-y-6">
      {/* HEADER BAR */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#21463A]">
              Statistiques des campagnes newsletter
            </h2>
            <p className="text-xs text-[#5C534A] mt-0.5">
              Suivi en direct depuis Brevo : taux de remise, échecs, désinscriptions, ouvertures et clics de chaque campagne.
            </p>
          </div>
          <button
            type="button"
            onClick={loadStats}
            disabled={loading}
            className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Actualisation…' : 'Actualiser'}</span>
          </button>
        </div>

        {/* SUMMARY KPI GRID */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]">
            <p className="text-[11px] font-semibold text-[#5C534A]">Taux de remise moyen</p>
            <p className="text-xl font-bold text-[#21463A] tabular-nums mt-1">
              {loading ? '—' : `${(summary?.avgDeliveryRate ?? 0).toFixed(1)} %`}
            </p>
            <p className="text-[11px] text-[#5C534A] tabular-nums mt-0.5">
              {summary ? `${summary.totalDelivered} / ${summary.totalSent} délivrés` : 'Chargement…'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]">
            <p className="text-[11px] font-semibold text-[#5C534A]">Taux d’ouverture moyen</p>
            <p className="text-xl font-bold text-[#1E1B18] tabular-nums mt-1">
              {loading ? '—' : `${(summary?.avgOpenRate ?? 0).toFixed(1)} %`}
            </p>
            <p className="text-[11px] text-[#5C534A] tabular-nums mt-0.5">
              {summary ? `${summary.sentCampaigns} campagne(s) envoyée(s)` : 'Chargement…'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]">
            <p className="text-[11px] font-semibold text-[#5C534A]">Taux de clic moyen</p>
            <p className="text-xl font-bold text-[#1E1B18] tabular-nums mt-1">
              {loading ? '—' : `${(summary?.avgClickRate ?? 0).toFixed(1)} %`}
            </p>
            <p className="text-[11px] text-[#5C534A] tabular-nums mt-0.5">
              Clics uniques / délivrés
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0]">
            <p className="text-[11px] font-semibold text-[#5C534A]">Taux d’échec moyen</p>
            <p
              className={`text-xl font-bold tabular-nums mt-1 ${
                (summary?.avgFailureRate ?? 0) > 2 ? 'text-[#9E2433]' : 'text-[#1E1B18]'
              }`}
            >
              {loading ? '—' : `${(summary?.avgFailureRate ?? 0).toFixed(1)} %`}
            </p>
            <p className="text-[11px] text-[#5C534A] tabular-nums mt-0.5">
              {summary ? `${summary.totalFailed} rebond(s)` : 'Chargement…'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] col-span-2 lg:col-span-1">
            <p className="text-[11px] font-semibold text-[#5C534A]">Désinscriptions</p>
            <p
              className={`text-xl font-bold tabular-nums mt-1 ${
                (summary?.totalUnsubscribed ?? 0) > 0 ? 'text-amber-800' : 'text-[#21463A]'
              }`}
            >
              {loading ? '—' : summary?.totalUnsubscribed ?? 0}
            </p>
            <p className="text-[11px] text-[#5C534A] mt-0.5">
              {(summary?.totalUnsubscribed ?? 0) > 0
                ? 'Au moins 1 désinscription'
                : 'Aucune désinscription'}
            </p>
          </div>
        </div>

        {/* SEARCH & SEGMENTED FILTERS */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#E5DDD0]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom ou objet…"
              className="w-full pl-8 pr-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
            {(
              [
                { id: 'all', label: 'Toutes' },
                { id: 'sent', label: 'Envoyées' },
                { id: 'scheduled', label: 'Programmées' },
                { id: 'draft', label: 'Brouillons' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#1E1B18] border border-[#E5DDD0]'
                    : 'text-[#5C534A] hover:text-[#1E1B18]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ERROR STATE */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#8F1E2B] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!connected && !loading && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          Connexion directe Brevo inactive : seules les campagnes enregistrées localement sont affichées.
        </div>
      )}

      {/* CAMPAIGNS STATS LIST */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-12 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] mx-auto flex items-center justify-center text-[#5C534A]">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm font-bold text-[#1E1B18]">
                {campaigns.length === 0
                  ? 'Aucune campagne newsletter envoyée pour le moment'
                  : 'Aucune campagne ne correspond à ce filtre'}
              </p>
              <p className="text-xs text-[#5C534A] leading-relaxed">
                {campaigns.length === 0
                  ? 'Les envois de test ne créent pas de statistiques de campagne. Dès votre première campagne envoyée depuis le Studio, vous retrouverez ici le taux de remise, les échecs, les désinscrits, les ouvertures et les clics.'
                  : 'Modifiez votre recherche ou sélectionnez « Toutes » pour afficher l’historique complet.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenStudioTab}
              className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Préparer une campagne dans le Studio</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E5DDD0] text-[#5C534A]">
                  <th className="py-3 px-4 font-bold">Campagne</th>
                  <th className="py-3 px-3 font-bold whitespace-nowrap">Statut</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Envoyés</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Remise</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Échec</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Désinscrits</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Ouverture</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Clics</th>
                  <th className="py-3 px-3 font-bold text-right whitespace-nowrap">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DDD0]">
                {filtered.map((camp) => {
                  const st = STATUS_DISPLAY[camp.status] || {
                    label: camp.status,
                    textClass: 'text-[#5C534A]',
                  };
                  const isExpanded = expandedId === camp.id;
                  const s = camp.stats;

                  return (
                    <React.Fragment key={camp.id}>
                      <tr className="hover:bg-[#FAF7F2]/60 transition-colors">
                        <td className="py-3.5 px-4 max-w-[300px]">
                          <p className="font-bold text-[#1E1B18] truncate" title={camp.name}>
                            {camp.name}
                          </p>
                          <p className="text-[11px] text-[#5C534A] truncate mt-0.5" title={camp.subject}>
                            {camp.subject || 'Sans objet'}
                          </p>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#8E8478] mt-1 tabular-nums">
                            <span>{formatCampaignDate(camp.sentAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {camp.brevoCampaignId
                                ? `Campagne Brevo #${camp.brevoCampaignId}`
                                : 'Envoi direct abonnés'}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className={`font-bold inline-flex items-center gap-1 ${st.textClass}`}>
                            {camp.status === 'sent' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : camp.status === 'scheduled' || camp.status === 'in_process' ? (
                              <Clock className="w-3.5 h-3.5" />
                            ) : null}
                            <span>{st.label}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right font-semibold text-[#1E1B18] tabular-nums whitespace-nowrap">
                          {s.sent}
                        </td>

                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <span className="font-bold text-[#21463A]">
                            {s.sent > 0 ? `${s.deliveryRate.toFixed(1)} %` : '—'}
                          </span>
                          <span className="block text-[11px] text-[#5C534A]">
                            {s.delivered} remis
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              s.failed > 0 ? 'text-[#9E2433]' : 'text-[#5C534A]'
                            }`}
                          >
                            {s.sent > 0 ? `${s.failureRate.toFixed(1)} %` : '—'}
                          </span>
                          <span className="block text-[11px] text-[#5C534A]">
                            {s.failed} échec(s)
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <span
                            className={`font-bold inline-flex items-center gap-1 ${
                              s.unsubscribed > 0 ? 'text-amber-800' : 'text-[#21463A]'
                            }`}
                          >
                            {s.unsubscribed > 0 && <UserMinus className="w-3 h-3" />}
                            <span>{s.unsubscribed > 0 ? `Oui (${s.unsubscribed})` : 'Non (0)'}</span>
                          </span>
                          {s.unsubscribed > 0 && (
                            <span className="block text-[11px] text-[#5C534A]">
                              {s.unsubscribeRate.toFixed(1)} %
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <span className="font-bold text-[#1E1B18] inline-flex items-center gap-1">
                            <Eye className="w-3 h-3 text-[#21463A]" />
                            <span>{s.sent > 0 ? `${s.openRate.toFixed(1)} %` : '—'}</span>
                          </span>
                          <span className="block text-[11px] text-[#5C534A]">
                            {s.uniqueOpens} uniques
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <span className="font-bold text-[#1E1B18] inline-flex items-center gap-1">
                            <MousePointerClick className="w-3 h-3 text-[#B82E3D]" />
                            <span>{s.sent > 0 ? `${s.clickRate.toFixed(1)} %` : '—'}</span>
                          </span>
                          <span className="block text-[11px] text-[#5C534A]">
                            {s.uniqueClicks} cliqueurs
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId((prev) => (prev === camp.id ? null : camp.id))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-[11px] font-semibold text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Détails</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[#FAF7F2]/80">
                          <td colSpan={9} className="px-4 py-3.5">
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-[11px] tabular-nums">
                              <div>
                                <span className="text-[#5C534A] block">Rebonds permanents</span>
                                <strong className="text-[#1E1B18]">{s.hardBounces}</strong>
                              </div>
                              <div>
                                <span className="text-[#5C534A] block">Rebonds temporaires</span>
                                <strong className="text-[#1E1B18]">{s.softBounces}</strong>
                              </div>
                              <div>
                                <span className="text-[#5C534A] block">Ouvertures totales</span>
                                <strong className="text-[#1E1B18]">{s.totalOpens}</strong>
                              </div>
                              <div>
                                <span className="text-[#5C534A] block">Clics totaux</span>
                                <strong className="text-[#1E1B18]">{s.totalClicks}</strong>
                              </div>
                              <div>
                                <span className="text-[#5C534A] block">Plaintes spam</span>
                                <strong
                                  className={s.complaints > 0 ? 'text-[#9E2433]' : 'text-[#1E1B18]'}
                                >
                                  {s.complaints}
                                </strong>
                              </div>
                              <div>
                                <span className="text-[#5C534A] block">Désinscriptions</span>
                                <strong
                                  className={
                                    s.unsubscribed > 0 ? 'text-amber-800' : 'text-[#21463A]'
                                  }
                                >
                                  {s.unsubscribed} ({s.unsubscribeRate.toFixed(1)} %)
                                </strong>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
