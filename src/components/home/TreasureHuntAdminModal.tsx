import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileJson,
  Gift,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  PostChristmasCalendarConfig,
  PostChristmasDayItem,
  ShopProduct,
  TreasureHuntAdminConfig,
  TreasureHuntRewardRule,
  TreasureHuntTargetAdmin,
} from '../../types';
import {
  DEFAULT_POST_CHRISTMAS_CONFIG,
  DEFAULT_POST_CHRISTMAS_DAYS,
  formatIsoDateLabelsFr,
  normalizePostChristmasConfig,
} from '../../data/defaultPostChristmasDays';
import {
  fetchAdminTreasureHuntConfig,
  resetAdminTreasureHuntProgress,
  saveAdminTreasureHuntConfig,
  type TreasureHuntAdminListEntry,
} from '../../utils/treasureHuntService';

interface TreasureHuntAdminModalProps {
  open: boolean;
  publicConfig: PostChristmasCalendarConfig;
  catalogProducts: ShopProduct[];
  onClose: () => void;
  onSavePublicConfig: (next: PostChristmasCalendarConfig) => Promise<void> | void;
  onAdminSaved?: () => void;
}

type AdminTab = 'hunt' | 'targets' | 'rewards' | 'json';

export const TreasureHuntAdminModal: React.FC<TreasureHuntAdminModalProps> = ({
  open,
  publicConfig,
  catalogProducts,
  onClose,
  onSavePublicConfig,
  onAdminSaved,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('hunt');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [huntsList, setHuntsList] = useState<TreasureHuntAdminListEntry[]>([]);
  const [stats, setStats] = useState({
    playersCount: 0,
    totalDiscoveries: 0,
    issuedCodesCount: 0,
    usedCodesCount: 0,
  });
  const [adminDraft, setAdminDraft] = useState<TreasureHuntAdminConfig | null>(null);
  const [excludedText, setExcludedText] = useState('abonnements, coffrets personnalisables');
  const [productSearch, setProductSearch] = useState('');
  const [pickingDay, setPickingDay] = useState<number | null>(null);

  // Create new hunt inline state
  const [newHuntLabel, setNewHuntLabel] = useState('');
  const [newHuntStartDate, setNewHuntStartDate] = useState('2027-04-01');

  // Separate Public & Admin JSON editors
  const [publicJsonText, setPublicJsonText] = useState('');
  const [adminJsonText, setAdminJsonText] = useState('');
  const [copiedWhich, setCopiedWhich] = useState<'public' | 'admin' | null>(null);

  const buildPublicJsonPayload = (cfg: PostChristmasCalendarConfig) => ({
    kicker: cfg.kicker || DEFAULT_POST_CHRISTMAS_CONFIG.kicker,
    title: cfg.title || DEFAULT_POST_CHRISTMAS_CONFIG.title,
    subtitle: cfg.subtitle || '',
    days: cfg.days.map((d) => ({
      day: d.day,
      date: d.date || '',
      title: d.title,
      categoryLabel: d.categoryLabel || '',
      stampEmoji: d.stampEmoji || '✨',
      message: d.message,
      promoCode: d.promoCode || '',
      ctaLabel: d.ctaLabel || 'Explorer la boutique',
      ctaUrl: d.ctaUrl || '/boutique',
      imageUrl: d.imageUrl || '',
    })),
  });

  const loadFromServer = async (targetHuntId?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const payload = await fetchAdminTreasureHuntConfig(targetHuntId || publicConfig.huntId);
      if (!payload) {
        setErrorMsg(
          'Impossible de charger la configuration confidentielle (vérifie ta connexion administrateur).'
        );
        return;
      }
      setHuntsList(payload.hunts);
      setStats(payload.stats);
      setAdminDraft(payload.config);
      setExcludedText((payload.config.excluded || []).join(', '));
      setAdminJsonText(JSON.stringify(payload.config, null, 2));
      setPublicJsonText(JSON.stringify(buildPublicJsonPayload(publicConfig), null, 2));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setStatusMsg(null);
      setErrorMsg(null);
      setPickingDay(null);
      void loadFromServer(publicConfig.huntId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = (catalogProducts || []).filter((p) => p && !p.isCustomizableBox);
    if (!q) return list.slice(0, 40);
    return list
      .filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.slug || '').toLowerCase().includes(q) ||
          (p.id || '').toLowerCase().includes(q) ||
          (p.collectionName || '').toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [catalogProducts, productSearch]);

  const productById = useMemo(() => {
    const map = new Map<string, ShopProduct>();
    (catalogProducts || []).forEach((p) => {
      if (p?.id) map.set(p.id, p);
    });
    return map;
  }, [catalogProducts]);

  if (!open) return null;

  const handleSaveAdminDraft = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!adminDraft) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const parsedExcluded = excludedText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const payloadToSave: TreasureHuntAdminConfig = {
        ...adminDraft,
        excluded: parsedExcluded,
      };
      const res = await saveAdminTreasureHuntConfig(payloadToSave, true);
      if (!res.success || 'error' in res) {
        setErrorMsg('error' in res ? res.error : 'Erreur lors de la sauvegarde.');
        return;
      }
      setAdminDraft(res.config);
      setAdminJsonText(JSON.stringify(res.config, null, 2));

      // Sync non-confidential public metadata (huntId, unlockAt, day date labels) to public calendar config
      const updatedPublicDays: PostChristmasDayItem[] = publicConfig.days.map((d) => {
        const matchingTarget = res.config.targets.find((t) => t.day === d.day);
        const frLabel = matchingTarget ? formatIsoDateLabelsFr(matchingTarget.date)?.fullDateLabel : undefined;
        return {
          ...d,
          date: frLabel || d.date,
        };
      });
      await onSavePublicConfig({
        ...publicConfig,
        huntId: res.config.huntId,
        unlockAt: res.config.unlockAt,
        days: updatedPublicDays,
        updatedAt: Date.now(),
      });

      setStatusMsg('Configuration confidentielle enregistrée côté serveur !');
      onAdminSaved?.();
      void loadFromServer(res.config.huntId);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNewHunt = async () => {
    const cleanLabel = newHuntLabel.trim();
    if (!cleanLabel) {
      setErrorMsg('Indique un nom pour la nouvelle chasse aux trésors.');
      return;
    }
    const slugId = cleanLabel
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    if (!slugId) {
      setErrorMsg('Nom invalide.');
      return;
    }

    const startDate = /^\d{4}-\d{2}-\d{2}$/.test(newHuntStartDate)
      ? new Date(`${newHuntStartDate}T12:00:00Z`)
      : new Date();
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const formatYmd = (dt: Date) =>
      `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;

    const sampleProducts = (catalogProducts || []).filter((p) => !p.isCustomizableBox).slice(0, 15);
    const targets: TreasureHuntTargetAdmin[] = Array.from({ length: 15 }, (_, idx) => {
      const dt = new Date(startDate.getTime() + idx * 86400_000);
      const prod = sampleProducts[idx];
      return {
        day: idx + 1,
        date: formatYmd(dt),
        productId: prod?.id || `prod_exemple_${idx + 1}`,
        slug: prod?.slug || `exemple-${idx + 1}`,
        answer: prod?.name || `Création ${idx + 1}`,
        hint: `Indice pour le jour ${idx + 1}`,
      };
    });
    const endDt = new Date(startDate.getTime() + 15 * 86400_000);
    const expDt = new Date(startDate.getTime() + 23 * 86400_000);
    const prefixBase = slugId.replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() || 'CH';

    const createdConfig: TreasureHuntAdminConfig = {
      huntId: slugId,
      label: cleanLabel,
      active: true,
      timeZone: 'Europe/Paris',
      unlockAt: '08:00',
      playUntilExclusive: `${formatYmd(endDt)}T00:00:00+01:00`,
      independent: true,
      allowCatchUp: true,
      targets,
      rewards: [
        { found: 5, percentOff: 10, eligibleSubtotalMinCents: 0, codePrefix: `${prefixBase}5` },
        { found: 10, percentOff: 15, eligibleSubtotalMinCents: 0, codePrefix: `${prefixBase}10` },
        { found: 15, percentOff: 30, eligibleSubtotalMinCents: 2500, codePrefix: `${prefixBase}15` },
      ],
      uniqueCodePerPlayer: true,
      usesPerPlayerPerTier: 1,
      stackable: false,
      excluded: ['abonnements', 'coffrets personnalisables'],
      expiresExclusive: `${formatYmd(expDt)}T00:00:00+01:00`,
    };

    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await saveAdminTreasureHuntConfig(createdConfig, true);
      if (!res.success || 'error' in res) {
        setErrorMsg('error' in res ? res.error : 'Erreur lors de la création.');
        return;
      }
      const nextPublicDays: PostChristmasDayItem[] = DEFAULT_POST_CHRISTMAS_DAYS.map((d, idx) => {
        const target = res.config.targets[idx];
        const frDate = target ? formatIsoDateLabelsFr(target.date)?.fullDateLabel : d.date;
        return {
          ...d,
          day: idx + 1,
          date: frDate,
          title: `Énigme n° ${idx + 1}`,
          message: `Rédige ici ton énigme du jour ${idx + 1} pour « ${cleanLabel} ».`,
          promoCode: '',
          ctaLabel: 'Explorer la boutique',
          ctaUrl: '/boutique',
          imageUrl: '',
        };
      });
      await onSavePublicConfig({
        huntId: res.config.huntId,
        kicker: `Chasse aux trésors gratuite`,
        title: cleanLabel,
        subtitle:
          'Chaque matin à 8 h, ouvre une enveloppe, retrouve l’illustration correspondante dans la boutique et touche son étoile dorée pour débloquer tes coffres récompenses !',
        unlockAt: res.config.unlockAt,
        days: nextPublicDays,
        updatedAt: Date.now(),
      });
      setNewHuntLabel('');
      setStatusMsg(`Nouvelle chasse « ${cleanLabel} » créée et activée !`);
      onAdminSaved?.();
      await loadFromServer(res.config.huntId);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateTarget = (day: number, patch: Partial<TreasureHuntTargetAdmin>) => {
    setAdminDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        targets: prev.targets.map((t) => (t.day === day ? { ...t, ...patch } : t)),
      };
    });
  };

  const handleUpdateReward = (index: number, patch: Partial<TreasureHuntRewardRule>) => {
    setAdminDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        rewards: prev.rewards.map((r, i) => (i === index ? { ...r, ...patch } : r)),
      };
    });
  };

  const handleAddRewardTier = () => {
    setAdminDraft((prev) => {
      if (!prev || prev.rewards.length >= 6) return prev;
      const nextFound = Math.min(15, (prev.rewards[prev.rewards.length - 1]?.found || 0) + 5);
      return {
        ...prev,
        rewards: [
          ...prev.rewards,
          {
            found: nextFound,
            percentOff: 10,
            eligibleSubtotalMinCents: 0,
            codePrefix: `VAL${nextFound}`,
          },
        ],
      };
    });
  };

  const handleRemoveRewardTier = (index: number) => {
    setAdminDraft((prev) => {
      if (!prev || prev.rewards.length <= 1) return prev;
      return {
        ...prev,
        rewards: prev.rewards.filter((_, i) => i !== index),
      };
    });
  };

  const handleImportPublicJson = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const parsed = JSON.parse(publicJsonText);
      const rawDays = Array.isArray(parsed) ? parsed : parsed?.days;
      if (!Array.isArray(rawDays) || rawDays.length === 0) {
        setErrorMsg('Le JSON public doit contenir un tableau "days".');
        return;
      }
      const normalized = normalizePostChristmasConfig({
        huntId: adminDraft?.huntId || publicConfig.huntId,
        kicker: typeof parsed?.kicker === 'string' ? parsed.kicker : publicConfig.kicker,
        title: typeof parsed?.title === 'string' ? parsed.title : publicConfig.title,
        subtitle: typeof parsed?.subtitle === 'string' ? parsed.subtitle : publicConfig.subtitle,
        unlockAt: adminDraft?.unlockAt || publicConfig.unlockAt,
        days: rawDays,
        updatedAt: Date.now(),
      });
      setSaving(true);
      await onSavePublicConfig(normalized);
      setStatusMsg('JSON public (énigmes et textes) importé et enregistré !');
      onAdminSaved?.();
    } catch (err: any) {
      setErrorMsg(`JSON public invalide : ${err?.message || 'vérifie la syntaxe.'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleImportAdminJson = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const parsed = JSON.parse(adminJsonText);
      const withHuntId = {
        ...parsed,
        huntId: parsed?.huntId || adminDraft?.huntId || publicConfig.huntId,
      };
      setSaving(true);
      const res = await saveAdminTreasureHuntConfig(withHuntId, true);
      if (!res.success || 'error' in res) {
        setErrorMsg('error' in res ? res.error : 'Erreur lors de l’import admin.');
        return;
      }
      setAdminDraft(res.config);
      setExcludedText((res.config.excluded || []).join(', '));
      setAdminJsonText(JSON.stringify(res.config, null, 2));
      await onSavePublicConfig({
        ...publicConfig,
        huntId: res.config.huntId,
        unlockAt: res.config.unlockAt,
        updatedAt: Date.now(),
      });
      setStatusMsg('JSON confidentiel admin (réponses, produits et récompenses) importé côté serveur !');
      onAdminSaved?.();
      void loadFromServer(res.config.huntId);
    } catch (err: any) {
      setErrorMsg(`JSON admin invalide : ${err?.message || 'vérifie la syntaxe.'}`);
    } finally {
      setSaving(false);
    }
  };

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const copyJson = async (which: 'public' | 'admin', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWhich(which);
      window.setTimeout(() => setCopiedWhich(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleResetTestProgress = async () => {
    if (!adminDraft) return;
    setSaving(true);
    try {
      await resetAdminTreasureHuntProgress(adminDraft.huntId);
      setStatusMsg('Ta progression de test a été réinitialisée à 0/15.');
      onAdminSaved?.();
      void loadFromServer(adminDraft.huntId);
    } finally {
      setSaving(false);
    }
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
        className="w-full max-w-5xl bg-white border border-[#D4E0DC] rounded-3xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]"
      >
        {/* Top bar */}
        <div className="px-5 sm:px-6 py-4 bg-[#FAF6EE] border-b border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#21463A]">
              <ShieldCheck className="w-4 h-4 text-[#B82E3D]" />
              <span>Administration confidentielle côté serveur</span>
            </div>
            <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
              Gestion de la chasse aux trésors
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleResetTestProgress}
              className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#5C534A] cursor-pointer inline-flex items-center gap-1.5"
              title="Réinitialiser ma progression de test à 0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset ma partie test</span>
            </button>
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

        {/* Navigation Tabs */}
        <div className="px-5 sm:px-6 pt-3 pb-2 border-b border-[#EFEAE1] flex flex-wrap items-center gap-1.5 bg-white">
          {(
            [
              { id: 'hunt', label: 'Chasse & Horaires', icon: Settings },
              { id: 'targets', label: 'Produits & Indices (secret)', icon: Lock },
              { id: 'rewards', label: 'Coffres & Codes promo', icon: Gift },
              { id: 'json', label: 'Import / Export JSON', icon: FileJson },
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

        {/* Feedback banners */}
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
          {loading || !adminDraft ? (
            <div className="py-12 text-center text-sm text-[#5C534A]">
              Chargement des paramètres confidentiels…
            </div>
          ) : (
            <>
              {/* TAB 1: HUNT & SCHEDULE + REUSABLE EDITIONS */}
              {activeTab === 'hunt' && (
                <div className="space-y-6">
                  {/* Stats Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#E5DDD0]">
                      <p className="text-[11px] text-[#5C534A] font-medium">Joueurs actifs</p>
                      <p className="font-editorial text-2xl font-bold text-[#21463A] tabular-nums">
                        {stats.playersCount}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#E5DDD0]">
                      <p className="text-[11px] text-[#5C534A] font-medium">Trésors trouvés</p>
                      <p className="font-editorial text-2xl font-bold text-[#21463A] tabular-nums">
                        {stats.totalDiscoveries}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#E5DDD0]">
                      <p className="text-[11px] text-[#5C534A] font-medium">Codes générés</p>
                      <p className="font-editorial text-2xl font-bold text-[#B82E3D] tabular-nums">
                        {stats.issuedCodesCount}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#FAF6EE] border border-[#E5DDD0]">
                      <p className="text-[11px] text-[#5C534A] font-medium">Codes utilisés</p>
                      <p className="font-editorial text-2xl font-bold text-[#21463A] tabular-nums">
                        {stats.usedCodesCount}
                      </p>
                    </div>
                  </div>

                  {/* Active Hunt Selector + Settings */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        Chasse sélectionnée ({huntsList.length})
                      </span>
                      <select
                        value={adminDraft.huntId}
                        onChange={(e) => void loadFromServer(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm bg-white"
                      >
                        {huntsList.map((h) => (
                          <option key={h.huntId} value={h.huntId}>
                            {h.label} ({h.huntId})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">Nom interne</span>
                      <input
                        type="text"
                        value={adminDraft.label || ''}
                        onChange={(e) =>
                          setAdminDraft((p) => (p ? { ...p, label: e.target.value } : p))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        Heure d’ouverture quotidienne (HH:MM)
                      </span>
                      <input
                        type="time"
                        value={adminDraft.unlockAt || '08:00'}
                        onChange={(e) =>
                          setAdminDraft((p) => (p ? { ...p, unlockAt: e.target.value } : p))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">Fuseau horaire</span>
                      <input
                        type="text"
                        value={adminDraft.timeZone || 'Europe/Paris'}
                        onChange={(e) =>
                          setAdminDraft((p) => (p ? { ...p, timeZone: e.target.value } : p))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm"
                      />
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        Fin de la chasse (ISO exclusive, ex. 2027-01-10T00:00:00+01:00)
                      </span>
                      <input
                        type="text"
                        value={adminDraft.playUntilExclusive || ''}
                        onChange={(e) =>
                          setAdminDraft((p) =>
                            p ? { ...p, playUntilExclusive: e.target.value } : p
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm font-mono"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-5 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adminDraft.active !== false}
                        onChange={(e) =>
                          setAdminDraft((p) => (p ? { ...p, active: e.target.checked } : p))
                        }
                        className="rounded border-[#D6CEC2]"
                      />
                      <span>Chasse active (étoiles dorées actives sur la boutique)</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adminDraft.allowCatchUp !== false}
                        onChange={(e) =>
                          setAdminDraft((p) =>
                            p ? { ...p, allowCatchUp: e.target.checked } : p
                          )
                        }
                        className="rounded border-[#D6CEC2]"
                      />
                      <span>Autoriser le rattrapage des jours précédents</span>
                    </label>
                  </div>

                  {/* Create New Future Hunt */}
                  <div className="p-4 rounded-2xl bg-[#EEF6F3] border border-[#D4E0DC] space-y-3">
                    <p className="text-xs font-bold text-[#21463A]">
                      Créer une nouvelle chasse aux trésors (réutilisable pour de futures occasions)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={newHuntLabel}
                        onChange={(e) => setNewHuntLabel(e.target.value)}
                        placeholder="Ex. Chasse de Printemps 2027"
                        className="px-3 py-2 rounded-xl border border-[#D4E0DC] bg-white text-xs sm:col-span-1"
                      />
                      <input
                        type="date"
                        value={newHuntStartDate}
                        onChange={(e) => setNewHuntStartDate(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-[#D4E0DC] bg-white text-xs"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleCreateNewHunt}
                        className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Créer & activer</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: SECRET TARGETS (PRODUCTS, ANSWERS, HINTS) */}
              {activeTab === 'targets' && (
                <div className="space-y-4">
                  <p className="text-xs text-[#5C534A]">
                    Ces associations produits, réponses et indices restent strictement stockés côté serveur et ne sont jamais exposés dans le code public du site.
                  </p>

                  <div className="space-y-3">
                    {adminDraft.targets.map((target) => {
                      const matchedProd = productById.get(target.productId);
                      const isPicking = pickingDay === target.day;
                      return (
                        <div
                          key={target.day}
                          className="p-3.5 rounded-2xl border border-[#E5DDD0] bg-[#FAF8F5] space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="w-7 h-7 rounded-full bg-[#21463A] text-white text-xs font-bold flex items-center justify-center tabular-nums">
                                {String(target.day).padStart(2, '0')}
                              </span>
                              <input
                                type="date"
                                value={target.date}
                                onChange={(e) =>
                                  handleUpdateTarget(target.day, { date: e.target.value })
                                }
                                className="px-2.5 py-1 rounded-lg border border-[#D6CEC2] bg-white text-xs tabular-nums"
                              />
                              <span className="text-xs font-bold text-[#1E1B18]">
                                {matchedProd?.name || target.answer || 'Produit non lié'}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setPickingDay(isPicking ? null : target.day);
                                setProductSearch('');
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[#D4E0DC] bg-white hover:bg-[#EEF6F3] text-[#21463A] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Search className="w-3 h-3" />
                              <span>{isPicking ? 'Fermer la liste' : 'Choisir un produit'}</span>
                            </button>
                          </div>

                          {isPicking && (
                            <div className="p-3 rounded-xl bg-white border border-[#D4E0DC] space-y-2">
                              <input
                                type="text"
                                value={productSearch}
                                onChange={(e) => setProductSearch(e.target.value)}
                                placeholder="Rechercher un produit du catalogue…"
                                className="w-full px-3 py-1.5 rounded-lg border border-[#D6CEC2] text-xs"
                              />
                              <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {filteredProducts.map((p) => (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => {
                                      handleUpdateTarget(target.day, {
                                        productId: p.id,
                                        slug: p.slug || '',
                                        answer: p.name,
                                      });
                                      setPickingDay(null);
                                    }}
                                    className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[#EEF6F3] text-left cursor-pointer border border-transparent hover:border-[#D4E0DC]"
                                  >
                                    {p.imageUrl && (
                                      <img
                                        src={p.imageUrl}
                                        alt={p.name}
                                        referrerPolicy="no-referrer"
                                        className="w-8 h-8 rounded object-cover shrink-0"
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-[#1E1B18] truncate">
                                        {p.name}
                                      </p>
                                      <p className="text-[10px] text-[#6E655B] font-mono truncate">
                                        {p.id}
                                      </p>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={target.productId}
                              onChange={(e) =>
                                handleUpdateTarget(target.day, { productId: e.target.value })
                              }
                              placeholder="ID produit"
                              className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-mono"
                            />
                            <input
                              type="text"
                              value={target.slug}
                              onChange={(e) =>
                                handleUpdateTarget(target.day, { slug: e.target.value })
                              }
                              placeholder="Slug produit"
                              className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-mono"
                            />
                            <input
                              type="text"
                              value={target.answer}
                              onChange={(e) =>
                                handleUpdateTarget(target.day, { answer: e.target.value })
                              }
                              placeholder="Réponse affichée"
                              className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                            />
                          </div>

                          <input
                            type="text"
                            value={target.hint}
                            onChange={(e) =>
                              handleUpdateTarget(target.day, { hint: e.target.value })
                            }
                            placeholder="Indice supplémentaire (révélé uniquement à la demande)"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: CHESTS & PERSONAL PROMO CODE RULES */}
              {activeTab === 'rewards' && (
                <div className="space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#1E1B18]">
                        Paliers des coffres récompenses (ex. 5, 10 et 15 découvertes)
                      </p>
                      <button
                        type="button"
                        onClick={handleAddRewardTier}
                        className="px-2.5 py-1 rounded-lg bg-[#EEF6F3] hover:bg-[#D4E0DC] text-[#21463A] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter un palier</span>
                      </button>
                    </div>

                    {adminDraft.rewards.map((rule, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-2xl border border-[#E5DDD0] bg-[#FAF8F5] grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end"
                      >
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-[#1E1B18]">
                            Trésors requis
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={31}
                            value={rule.found}
                            onChange={(e) =>
                              handleUpdateReward(idx, { found: Number(e.target.value) || 1 })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs tabular-nums"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-[#1E1B18]">
                            Remise (%)
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={90}
                            value={rule.percentOff}
                            onChange={(e) =>
                              handleUpdateReward(idx, { percentOff: Number(e.target.value) || 5 })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs tabular-nums"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-[#1E1B18]">
                            Min. éligible (€)
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={Math.round((rule.eligibleSubtotalMinCents || 0) / 100)}
                            onChange={(e) =>
                              handleUpdateReward(idx, {
                                eligibleSubtotalMinCents: Math.max(
                                  0,
                                  Math.round(Number(e.target.value || 0) * 100)
                                ),
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs tabular-nums"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-[#1E1B18]">
                            Préfixe code
                          </span>
                          <input
                            type="text"
                            value={rule.codePrefix}
                            onChange={(e) =>
                              handleUpdateReward(idx, {
                                codePrefix: e.target.value.toUpperCase(),
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-mono"
                          />
                        </label>
                        <div className="flex justify-end">
                          {adminDraft.rewards.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveRewardTier(idx)}
                              className="p-2 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                              aria-label="Supprimer ce palier"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#EFEAE1]">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        Exclusions (séparées par des virgules)
                      </span>
                      <input
                        type="text"
                        value={excludedText}
                        onChange={(e) => setExcludedText(e.target.value)}
                        placeholder="abonnements, coffrets personnalisables"
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        Utilisations max par joueur et par palier
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={adminDraft.usesPerPlayerPerTier || 1}
                        onChange={(e) =>
                          setAdminDraft((p) =>
                            p
                              ? { ...p, usesPerPlayerPerTier: Math.max(1, Number(e.target.value) || 1) }
                              : p
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm tabular-nums"
                      />
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        Expiration exclusive des codes (ISO)
                      </span>
                      <input
                        type="text"
                        value={adminDraft.expiresExclusive || ''}
                        onChange={(e) =>
                          setAdminDraft((p) =>
                            p ? { ...p, expiresExclusive: e.target.value } : p
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] text-sm font-mono"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-5">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={adminDraft.uniqueCodePerPlayer !== false}
                        onChange={(e) =>
                          setAdminDraft((p) =>
                            p ? { ...p, uniqueCodePerPlayer: e.target.checked } : p
                          )
                        }
                      />
                      <span>Générer un code personnel unique par joueur</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(adminDraft.stackable)}
                        onChange={(e) =>
                          setAdminDraft((p) => (p ? { ...p, stackable: e.target.checked } : p))
                        }
                      />
                      <span>Codes cumulables</span>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 4: SEPARATE PUBLIC & CONFIDENTIAL JSON IMPORT/EXPORT */}
              {activeTab === 'json' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Public JSON */}
                  <div className="p-4 rounded-2xl border border-[#D4E0DC] bg-[#FAF8F5] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#21463A]">
                          1. JSON Public (énigmes & textes)
                        </p>
                        <p className="text-[11px] text-[#5C534A]">
                          Visible des joueurs : titres, messages, emojis, liens.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyJson('public', publicJsonText)}
                          className="p-1.5 rounded-lg bg-white border border-[#D4E0DC] text-[#21463A] cursor-pointer"
                          title="Copier le JSON public"
                        >
                          {copiedWhich === 'public' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadFile(`${adminDraft.huntId || 'chasse'}.json`, publicJsonText)
                          }
                          className="p-1.5 rounded-lg bg-white border border-[#D4E0DC] text-[#21463A] cursor-pointer"
                          title="Télécharger le JSON public"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <label className="p-1.5 rounded-lg bg-white border border-[#D4E0DC] text-[#21463A] cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            accept="application/json,.json"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (f) setPublicJsonText(await f.text());
                            }}
                          />
                        </label>
                      </div>
                    </div>
                    <textarea
                      rows={12}
                      value={publicJsonText}
                      onChange={(e) => setPublicJsonText(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#D6CEC2] bg-white font-mono text-[11px] leading-relaxed"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleImportPublicJson}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer"
                    >
                      Importer le JSON public
                    </button>
                  </div>

                  {/* Confidential Admin JSON */}
                  <div className="p-4 rounded-2xl border border-[#E5C6C9] bg-[#FFF8F8] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#B82E3D]">
                          2. JSON Admin Confidentiel (serveur)
                        </p>
                        <p className="text-[11px] text-[#5C534A]">
                          Réponses, produits, indices et règles de codes promo.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyJson('admin', adminJsonText)}
                          className="p-1.5 rounded-lg bg-white border border-[#E5C6C9] text-[#B82E3D] cursor-pointer"
                          title="Copier le JSON admin"
                        >
                          {copiedWhich === 'admin' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadFile(
                              `${adminDraft.huntId || 'chasse'}-admin.json`,
                              adminJsonText
                            )
                          }
                          className="p-1.5 rounded-lg bg-white border border-[#E5C6C9] text-[#B82E3D] cursor-pointer"
                          title="Télécharger le JSON admin"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <label className="p-1.5 rounded-lg bg-white border border-[#E5C6C9] text-[#B82E3D] cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            accept="application/json,.json"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (f) setAdminJsonText(await f.text());
                            }}
                          />
                        </label>
                      </div>
                    </div>
                    <textarea
                      rows={12}
                      value={adminJsonText}
                      onChange={(e) => setAdminJsonText(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-[#E5C6C9] bg-white font-mono text-[11px] leading-relaxed"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleImportAdminJson}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-bold cursor-pointer"
                    >
                      Importer le JSON confidentiel côté serveur
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Save bar for tabs 1..3 */}
        {activeTab !== 'json' && adminDraft && (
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
              onClick={() => void handleSaveAdminDraft()}
              className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Enregistrement…' : 'Enregistrer les réglages confidentiels'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
