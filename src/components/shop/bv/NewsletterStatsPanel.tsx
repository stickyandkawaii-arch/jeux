import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Eye,
  ExternalLink,
  Link2,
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

interface RecipientErrorRow {
  email: string;
  name?: string;
  type: string;
  reason?: string;
  date?: string;
}

interface RecipientOpenRow {
  email: string;
  name?: string;
  count?: number;
  date?: string;
}

interface RecipientClickRow {
  email: string;
  name?: string;
  link?: string;
  count?: number;
  date?: string;
}

interface RecipientUnsubRow {
  email: string;
  name?: string;
  date?: string;
}

interface CampaignLinkStat {
  url: string;
  uniqueClicks: number;
  totalClicks: number;
}

interface CampaignRecipientsPayload {
  errors: RecipientErrorRow[];
  opened: RecipientOpenRow[];
  clicked: RecipientClickRow[];
  unsubscribed: RecipientUnsubRow[];
  links: CampaignLinkStat[];
  warnings: string[];
}

interface NewsletterStatsPanelProps {
  onOpenStudioTab: () => void;
}

type StatusFilter = 'all' | 'sent' | 'scheduled' | 'draft';
type DetailTab = 'errors' | 'opened' | 'clicked' | 'unsubscribed' | 'links';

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
  const str = String(raw).trim();
  const frMatch = str.match(/^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  const dt = frMatch
    ? new Date(
        Number(frMatch[3]),
        Number(frMatch[2]) - 1,
        Number(frMatch[1]),
        Number(frMatch[4] || 0),
        Number(frMatch[5] || 0),
        Number(frMatch[6] || 0)
      )
    : new Date(raw);
  if (Number.isNaN(dt.getTime())) return str;
  return dt.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getDefaultDetailTab(camp: NewsletterCampaignStatsItem): DetailTab {
  if (camp.stats.failed > 0) return 'errors';
  if (camp.stats.uniqueOpens > 0) return 'opened';
  if (camp.stats.uniqueClicks > 0) return 'clicked';
  if (camp.stats.unsubscribed > 0) return 'unsubscribed';
  return 'errors';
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
  const [detailTabById, setDetailTabById] = useState<Record<string, DetailTab>>({});
  const [detailSearch, setDetailSearch] = useState('');
  const [recipientsById, setRecipientsById] = useState<Record<string, CampaignRecipientsPayload>>({});
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [detailErrorById, setDetailErrorById] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  const fetchCampaignRecipients = async (camp: NewsletterCampaignStatsItem, forceRefresh = false) => {
    if (!forceRefresh && recipientsById[camp.id]) return;
    setLoadingDetailId(camp.id);
    setDetailErrorById((prev) => {
      const next = { ...prev };
      delete next[camp.id];
      return next;
    });

    try {
      const params = new URLSearchParams({
        source: camp.source,
        campaignId: camp.id,
      });
      if (camp.brevoCampaignId) {
        params.set('brevoCampaignId', String(camp.brevoCampaignId));
      }
      if (forceRefresh) {
        params.set('force', '1');
      }
      const res = await fetch(`/api/shop/brevo-campaign-recipients?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        throw new Error(data?.error || `Erreur HTTP ${res.status}`);
      }
      setRecipientsById((prev) => ({
        ...prev,
        [camp.id]: {
          errors: Array.isArray(data?.errors) ? data.errors : [],
          opened: Array.isArray(data?.opened) ? data.opened : [],
          clicked: Array.isArray(data?.clicked) ? data.clicked : [],
          unsubscribed: Array.isArray(data?.unsubscribed) ? data.unsubscribed : [],
          links: Array.isArray(data?.links) ? data.links : [],
          warnings: Array.isArray(data?.warnings) ? data.warnings : [],
        },
      }));
    } catch (err: any) {
      setDetailErrorById((prev) => ({
        ...prev,
        [camp.id]: err?.message || 'Impossible de charger la liste nominative depuis Brevo.',
      }));
    } finally {
      setLoadingDetailId((prev) => (prev === camp.id ? null : prev));
    }
  };

  const openCampaignDetails = (camp: NewsletterCampaignStatsItem, preferredTab?: DetailTab) => {
    const isSame = expandedId === camp.id;
    if (isSame && !preferredTab) {
      setExpandedId(null);
      return;
    }
    setExpandedId(camp.id);
    setDetailSearch('');
    setDetailTabById((prev) => ({
      ...prev,
      [camp.id]: preferredTab || prev[camp.id] || getDefaultDetailTab(camp),
    }));
    void fetchCampaignRecipients(camp, false);
  };

  const copyEmailsList = async (key: string, emails: string[]) => {
    const unique = Array.from(new Set(emails.map((e) => e.trim()).filter(Boolean)));
    if (unique.length === 0) return;
    try {
      await navigator.clipboard.writeText(unique.join('\n'));
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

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
              Suivi en direct depuis Brevo : cliquez sur Détails ou sur un compteur pour voir qui a eu une erreur, ouvert, cliqué ou s’est désinscrit.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setRecipientsById({});
              void loadStats();
            }}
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
                  const activeTab: DetailTab = detailTabById[camp.id] || getDefaultDetailTab(camp);
                  const detailData = recipientsById[camp.id];
                  const isLoadingDetail = loadingDetailId === camp.id;
                  const detailErr = detailErrorById[camp.id];
                  const dq = isExpanded ? detailSearch.trim().toLowerCase() : '';

                  const filteredErrors = (detailData?.errors || []).filter((r) =>
                    !dq ? true : `${r.email} ${r.name || ''} ${r.type} ${r.reason || ''}`.toLowerCase().includes(dq)
                  );
                  const filteredOpened = (detailData?.opened || []).filter((r) =>
                    !dq ? true : `${r.email} ${r.name || ''}`.toLowerCase().includes(dq)
                  );
                  const filteredClicked = (detailData?.clicked || []).filter((r) =>
                    !dq ? true : `${r.email} ${r.name || ''} ${r.link || ''}`.toLowerCase().includes(dq)
                  );
                  const filteredUnsub = (detailData?.unsubscribed || []).filter((r) =>
                    !dq ? true : `${r.email} ${r.name || ''}`.toLowerCase().includes(dq)
                  );
                  const filteredLinks = (detailData?.links || []).filter((l) =>
                    !dq ? true : l.url.toLowerCase().includes(dq)
                  );

                  const activeEmailsToCopy =
                    activeTab === 'errors'
                      ? filteredErrors.map((r) => r.email)
                      : activeTab === 'opened'
                      ? filteredOpened.map((r) => r.email)
                      : activeTab === 'clicked'
                      ? filteredClicked.map((r) => r.email)
                      : activeTab === 'unsubscribed'
                      ? filteredUnsub.map((r) => r.email)
                      : [];

                  const copyToken = `${camp.id}_${activeTab}`;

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
                          <button
                            type="button"
                            onClick={() => openCampaignDetails(camp, 'errors')}
                            title="Voir les adresses en erreur"
                            className="text-right cursor-pointer hover:underline"
                          >
                            <span
                              className={`font-bold block ${
                                s.failed > 0 ? 'text-[#9E2433]' : 'text-[#5C534A]'
                              }`}
                            >
                              {s.sent > 0 ? `${s.failureRate.toFixed(1)} %` : '—'}
                            </span>
                            <span className="block text-[11px] text-[#5C534A]">
                              {s.failed} échec(s)
                            </span>
                          </button>
                        </td>

                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openCampaignDetails(camp, 'unsubscribed')}
                            title="Voir les désinscriptions"
                            className="text-right cursor-pointer hover:underline"
                          >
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
                          </button>
                        </td>

                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openCampaignDetails(camp, 'opened')}
                            title="Voir qui a ouvert"
                            className="text-right cursor-pointer hover:underline"
                          >
                            <span className="font-bold text-[#1E1B18] inline-flex items-center gap-1">
                              <Eye className="w-3 h-3 text-[#21463A]" />
                              <span>{s.sent > 0 ? `${s.openRate.toFixed(1)} %` : '—'}</span>
                            </span>
                            <span className="block text-[11px] text-[#5C534A]">
                              {s.uniqueOpens} uniques
                            </span>
                          </button>
                        </td>

                        <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openCampaignDetails(camp, 'clicked')}
                            title="Voir qui a cliqué"
                            className="text-right cursor-pointer hover:underline"
                          >
                            <span className="font-bold text-[#1E1B18] inline-flex items-center gap-1">
                              <MousePointerClick className="w-3 h-3 text-[#B82E3D]" />
                              <span>{s.sent > 0 ? `${s.clickRate.toFixed(1)} %` : '—'}</span>
                            </span>
                            <span className="block text-[11px] text-[#5C534A]">
                              {s.uniqueClicks} cliqueurs
                            </span>
                          </button>
                        </td>

                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openCampaignDetails(camp)}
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
                          <td colSpan={9} className="px-4 py-4 space-y-4">
                            {/* AGGREGATE SUB-METRICS */}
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

                            {/* RECIPIENT DRILL-DOWN SECTION */}
                            <div className="pt-3 border-t border-[#E5DDD0] space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2.5">
                                {/* CATEGORY SEGMENTED TABS */}
                                <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E5DDD0] rounded-xl">
                                  {(
                                    [
                                      {
                                        id: 'errors' as const,
                                        label: 'Erreurs',
                                        count: detailData
                                          ? Math.max(detailData.errors.length, detailData.warnings.length > 0 ? s.failed : 0)
                                          : s.failed,
                                      },
                                      {
                                        id: 'opened' as const,
                                        label: 'Ouvertures',
                                        count: detailData
                                          ? Math.max(detailData.opened.length, detailData.warnings.length > 0 ? s.uniqueOpens : 0)
                                          : s.uniqueOpens,
                                      },
                                      {
                                        id: 'clicked' as const,
                                        label: 'Clics',
                                        count: detailData
                                          ? Math.max(detailData.clicked.length, detailData.warnings.length > 0 ? s.uniqueClicks : 0)
                                          : s.uniqueClicks,
                                      },
                                      {
                                        id: 'unsubscribed' as const,
                                        label: 'Désinscrits',
                                        count: detailData
                                          ? Math.max(detailData.unsubscribed.length, detailData.warnings.length > 0 ? s.unsubscribed : 0)
                                          : s.unsubscribed,
                                      },
                                      ...(detailData && detailData.links.length > 0
                                        ? [
                                            {
                                              id: 'links' as const,
                                              label: 'Liens',
                                              count: detailData.links.length,
                                            },
                                          ]
                                        : []),
                                    ]
                                  ).map((tab) => (
                                    <button
                                      key={tab.id}
                                      type="button"
                                      onClick={() =>
                                        setDetailTabById((prev) => ({
                                          ...prev,
                                          [camp.id]: tab.id,
                                        }))
                                      }
                                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                                        activeTab === tab.id
                                          ? 'bg-[#21463A] text-white'
                                          : 'text-[#5C534A] hover:text-[#1E1B18]'
                                      }`}
                                    >
                                      {tab.label} ({tab.count})
                                    </button>
                                  ))}
                                </div>

                                {/* SEARCH & ACTIONS */}
                                <div className="flex flex-wrap items-center gap-2">
                                  <div className="relative min-w-[180px]">
                                    <Search className="w-3 h-3 text-[#8E8478] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                      type="search"
                                      value={detailSearch}
                                      onChange={(e) => setDetailSearch(e.target.value)}
                                      placeholder="Filtrer e-mail ou lien…"
                                      className="w-full pl-7 pr-2.5 py-1.5 bg-white border border-[#D6CEC2] rounded-lg text-[11px]"
                                    />
                                  </div>

                                  {activeEmailsToCopy.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => void copyEmailsList(copyToken, activeEmailsToCopy)}
                                      className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-[11px] font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      {copiedKey === copyToken ? (
                                        <>
                                          <Check className="w-3 h-3 text-[#21463A]" />
                                          <span>Copié</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="w-3 h-3 text-[#5C534A]" />
                                          <span>Copier ({activeEmailsToCopy.length})</span>
                                        </>
                                      )}
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => void fetchCampaignRecipients(camp, true)}
                                    disabled={isLoadingDetail}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-[11px] font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    <RefreshCw
                                      className={`w-3 h-3 ${isLoadingDetail ? 'animate-spin' : ''}`}
                                    />
                                    <span>{isLoadingDetail ? 'Chargement…' : 'Rafraîchir'}</span>
                                  </button>
                                </div>
                              </div>

                              {detailErr && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-[#8F1E2B] flex items-center gap-2">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  <span>{detailErr}</span>
                                </div>
                              )}

                              {detailData && detailData.warnings.length > 0 && (
                                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                                  {detailData.warnings.map((w, idx) => (
                                    <p key={idx}>{w}</p>
                                  ))}
                                </div>
                              )}

                              {isLoadingDetail ? (
                                <div className="space-y-2 py-1">
                                  {[1, 2, 3].map((sk) => (
                                    <div
                                      key={sk}
                                      className="h-9 rounded-lg bg-white border border-[#E5DDD0] animate-pulse"
                                    />
                                  ))}
                                </div>
                              ) : !detailData ? null : (
                                <div className="bg-white border border-[#E5DDD0] rounded-xl overflow-hidden">
                                  {activeTab === 'errors' && (
                                    filteredErrors.length === 0 ? (
                                      <p className="p-4 text-[11px] text-[#5C534A] text-center">
                                        {detailSearch
                                          ? 'Aucune erreur ne correspond à ce filtre.'
                                          : s.failed > 0
                                          ? `${s.failed} échec(s) comptabilisé(s) par Brevo, mais la liste nominative est momentanément indisponible. Clique sur Rafraîchir dans quelques instants.`
                                          : 'Aucune adresse en erreur ou rebond sur cette campagne.'}
                                      </p>
                                    ) : (
                                      <div className="overflow-x-auto max-h-72 overflow-y-auto">
                                        <table className="w-full text-left border-collapse text-[11px]">
                                          <thead>
                                            <tr className="bg-[#FAF7F2] border-b border-[#E5DDD0] text-[#5C534A]">
                                              <th className="py-2 px-3 font-bold">Destinataire</th>
                                              <th className="py-2 px-3 font-bold whitespace-nowrap">Type</th>
                                              <th className="py-2 px-3 font-bold">Raison</th>
                                              <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Date</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-[#E5DDD0]">
                                            {filteredErrors.map((row, idx) => (
                                              <tr key={`${row.email}_${idx}`} className="hover:bg-[#FAF7F2]/50">
                                                <td className="py-2 px-3 font-medium text-[#1E1B18] select-all">
                                                  <span>{row.email}</span>
                                                  {row.name && (
                                                    <span className="text-[#5C534A] ml-1.5">· {row.name}</span>
                                                  )}
                                                </td>
                                                <td className="py-2 px-3 font-semibold text-[#9E2433] whitespace-nowrap">
                                                  {row.type}
                                                </td>
                                                <td className="py-2 px-3 text-[#5C534A]">
                                                  {row.reason || 'Adresse rejetée par le serveur destinataire'}
                                                </td>
                                                <td className="py-2 px-3 text-right text-[#5C534A] tabular-nums whitespace-nowrap">
                                                  {row.date ? formatCampaignDate(row.date) : '—'}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )
                                  )}

                                  {activeTab === 'opened' && (
                                    filteredOpened.length === 0 ? (
                                      <p className="p-4 text-[11px] text-[#5C534A] text-center">
                                        {detailSearch
                                          ? 'Aucune ouverture ne correspond à ce filtre.'
                                          : 'Aucune ouverture enregistrée pour cette campagne.'}
                                      </p>
                                    ) : (
                                      <div className="overflow-x-auto max-h-72 overflow-y-auto">
                                        <table className="w-full text-left border-collapse text-[11px]">
                                          <thead>
                                            <tr className="bg-[#FAF7F2] border-b border-[#E5DDD0] text-[#5C534A]">
                                              <th className="py-2 px-3 font-bold">Destinataire</th>
                                              <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Ouvertures</th>
                                              <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Date</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-[#E5DDD0]">
                                            {filteredOpened.map((row, idx) => (
                                              <tr key={`${row.email}_${idx}`} className="hover:bg-[#FAF7F2]/50">
                                                <td className="py-2 px-3 font-medium text-[#1E1B18] select-all">
                                                  <span>{row.email}</span>
                                                  {row.name && (
                                                    <span className="text-[#5C534A] ml-1.5">· {row.name}</span>
                                                  )}
                                                </td>
                                                <td className="py-2 px-3 text-right font-semibold text-[#21463A] tabular-nums whitespace-nowrap">
                                                  {row.count && row.count > 1 ? `${row.count} fois` : 'Ouvert'}
                                                </td>
                                                <td className="py-2 px-3 text-right text-[#5C534A] tabular-nums whitespace-nowrap">
                                                  {row.date ? formatCampaignDate(row.date) : '—'}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )
                                  )}

                                  {activeTab === 'clicked' && (
                                    filteredClicked.length === 0 ? (
                                      <p className="p-4 text-[11px] text-[#5C534A] text-center">
                                        {detailSearch
                                          ? 'Aucun clic ne correspond à ce filtre.'
                                          : 'Aucun clic enregistré pour cette campagne.'}
                                      </p>
                                    ) : (
                                      <div className="overflow-x-auto max-h-72 overflow-y-auto">
                                        <table className="w-full text-left border-collapse text-[11px]">
                                          <thead>
                                            <tr className="bg-[#FAF7F2] border-b border-[#E5DDD0] text-[#5C534A]">
                                              <th className="py-2 px-3 font-bold">Destinataire</th>
                                              <th className="py-2 px-3 font-bold">Lien cliqué</th>
                                              <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Clics</th>
                                              <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Date</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-[#E5DDD0]">
                                            {filteredClicked.map((row, idx) => (
                                              <tr key={`${row.email}_${idx}`} className="hover:bg-[#FAF7F2]/50">
                                                <td className="py-2 px-3 font-medium text-[#1E1B18] select-all whitespace-nowrap">
                                                  <span>{row.email}</span>
                                                  {row.name && (
                                                    <span className="text-[#5C534A] ml-1.5">· {row.name}</span>
                                                  )}
                                                </td>
                                                <td className="py-2 px-3 max-w-[260px]">
                                                  {row.link ? (
                                                    <a
                                                      href={row.link}
                                                      target="_blank"
                                                      rel="noreferrer"
                                                      title={row.link}
                                                      className="text-[#21463A] hover:underline inline-flex items-center gap-1 max-w-full truncate"
                                                    >
                                                      <span className="truncate">{row.link}</span>
                                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                                    </a>
                                                  ) : (
                                                    <span className="text-[#5C534A]">Lien de la newsletter</span>
                                                  )}
                                                </td>
                                                <td className="py-2 px-3 text-right font-semibold text-[#B82E3D] tabular-nums whitespace-nowrap">
                                                  {row.count && row.count > 1 ? `${row.count} clics` : 'Cliqué'}
                                                </td>
                                                <td className="py-2 px-3 text-right text-[#5C534A] tabular-nums whitespace-nowrap">
                                                  {row.date ? formatCampaignDate(row.date) : '—'}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )
                                  )}

                                  {activeTab === 'unsubscribed' && (
                                    filteredUnsub.length === 0 ? (
                                      <p className="p-4 text-[11px] text-[#5C534A] text-center">
                                        {detailSearch
                                          ? 'Aucune désinscription ne correspond à ce filtre.'
                                          : 'Aucune désinscription sur cette campagne.'}
                                      </p>
                                    ) : (
                                      <div className="overflow-x-auto max-h-72 overflow-y-auto">
                                        <table className="w-full text-left border-collapse text-[11px]">
                                          <thead>
                                            <tr className="bg-[#FAF7F2] border-b border-[#E5DDD0] text-[#5C534A]">
                                              <th className="py-2 px-3 font-bold">Destinataire</th>
                                              <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Date</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-[#E5DDD0]">
                                            {filteredUnsub.map((row, idx) => (
                                              <tr key={`${row.email}_${idx}`} className="hover:bg-[#FAF7F2]/50">
                                                <td className="py-2 px-3 font-medium text-[#1E1B18] select-all">
                                                  <span>{row.email}</span>
                                                  {row.name && (
                                                    <span className="text-[#5C534A] ml-1.5">· {row.name}</span>
                                                  )}
                                                </td>
                                                <td className="py-2 px-3 text-right text-[#5C534A] tabular-nums whitespace-nowrap">
                                                  {row.date ? formatCampaignDate(row.date) : '—'}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )
                                  )}

                                  {activeTab === 'links' && (
                                    filteredLinks.length === 0 ? (
                                      <p className="p-4 text-[11px] text-[#5C534A] text-center">
                                        Aucun lien suivi sur cette campagne.
                                      </p>
                                    ) : (
                                      <div className="overflow-x-auto max-h-72 overflow-y-auto">
                                        <table className="w-full text-left border-collapse text-[11px]">
                                          <thead>
                                            <tr className="bg-[#FAF7F2] border-b border-[#E5DDD0] text-[#5C534A]">
                                              <th className="py-2 px-3 font-bold">URL cliquée</th>
                                              <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Cliqueurs uniques</th>
                                              <th className="py-2 px-3 font-bold text-right whitespace-nowrap">Clics totaux</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-[#E5DDD0]">
                                            {filteredLinks.map((lnk, idx) => (
                                              <tr key={`${lnk.url}_${idx}`} className="hover:bg-[#FAF7F2]/50">
                                                <td className="py-2 px-3 max-w-[360px]">
                                                  <a
                                                    href={lnk.url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    title={lnk.url}
                                                    className="text-[#21463A] hover:underline inline-flex items-center gap-1 max-w-full truncate"
                                                  >
                                                    <Link2 className="w-3 h-3 shrink-0 text-[#8E8478]" />
                                                    <span className="truncate">{lnk.url}</span>
                                                  </a>
                                                </td>
                                                <td className="py-2 px-3 text-right font-semibold text-[#1E1B18] tabular-nums whitespace-nowrap">
                                                  {lnk.uniqueClicks}
                                                </td>
                                                <td className="py-2 px-3 text-right text-[#5C534A] tabular-nums whitespace-nowrap">
                                                  {lnk.totalClicks}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )
                                  )}
                                </div>
                              )}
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
