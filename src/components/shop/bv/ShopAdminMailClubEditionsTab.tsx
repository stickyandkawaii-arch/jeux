import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  MailClubEdition,
  MailClubEditionPublicView,
  MailClubEditionSeries,
  MailClubEditionStatus,
} from '../../../types';
import {
  deleteAdminMailClubEdition,
  fetchAdminMailClubEditions,
  saveAdminMailClubEdition,
} from '../../../utils/mailClubEditionsClient';
import {
  formatEditionMonthLabel,
  getDefaultEnrollmentDeadlineIso,
  getPermanentEditionId,
} from '../../../utils/mailClubEditionRules';
import { compressImageFileToDataUrl } from '../../../utils/imageUpload';

interface ShopAdminMailClubEditionsTabProps {
  showToast: (msg: string) => void;
}

interface EditionFormState {
  id?: string;
  monthKey: string;
  series: MailClubEditionSeries;
  themeTitle: string;
  description: string;
  coverImageUrl: string;
  galleryUrls: string[];
  voyageurContentsText: string;
  residentExtraContentsText: string;
  enrollmentOpenDate: string;
  enrollmentDeadlineDate: string;
  shippingPeriodLabel: string;
  singleStockVoyageur: number;
  singleStockResident: number;
  singleSoldVoyageur: number;
  singleSoldResident: number;
  resetSoldCounters: boolean;
  allowSinglePurchase: boolean;
  publicVisible: boolean;
  status: MailClubEditionStatus;
  digitalPerksSummaryText: string;
  linkedActivityIdsText: string;
}

const STATUS_LABELS: Record<MailClubEditionStatus, { label: string; className: string }> = {
  draft: {
    label: 'Brouillon',
    className: 'bg-stone-100 text-stone-700 border-stone-300',
  },
  upcoming: {
    label: 'Prochaine édition',
    className: 'bg-emerald-50 text-[#21463A] border-emerald-200',
  },
  current: {
    label: 'Mois en cours',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  past: {
    label: 'Édition passée',
    className: 'bg-amber-50 text-amber-900 border-amber-200',
  },
};

function linesToArray(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

function editionToForm(ed: MailClubEditionPublicView): EditionFormState {
  return {
    id: ed.id,
    monthKey: ed.monthKey,
    series: ed.series,
    themeTitle: ed.themeTitle || '',
    description: ed.description || '',
    coverImageUrl: ed.coverImageUrl || '',
    galleryUrls: Array.isArray(ed.galleryUrls) ? [...ed.galleryUrls] : [],
    voyageurContentsText: (ed.voyageurContents || []).join('\n'),
    residentExtraContentsText: (ed.residentExtraContents || []).join('\n'),
    enrollmentOpenDate: ed.enrollmentOpenDate || '',
    enrollmentDeadlineDate: ed.enrollmentDeadlineDate || '',
    shippingPeriodLabel: ed.shippingPeriodLabel || '',
    singleStockVoyageur: Number(ed.singleStockVoyageur || 0),
    singleStockResident: Number(ed.singleStockResident || 0),
    singleSoldVoyageur: Number(ed.singleSoldVoyageur || 0),
    singleSoldResident: Number(ed.singleSoldResident || 0),
    resetSoldCounters: false,
    allowSinglePurchase: Boolean(ed.allowSinglePurchase),
    publicVisible: ed.publicVisible !== false,
    status: ed.status || 'draft',
    digitalPerksSummaryText: (ed.digitalPerksSummary || []).join('\n'),
    linkedActivityIdsText: (ed.linkedActivityIds || []).join('\n'),
  };
}

function createEmptyForm(
  monthKey: string,
  series: MailClubEditionSeries = 'valbrume',
  status: MailClubEditionStatus = 'draft'
): EditionFormState {
  return {
    monthKey,
    series,
    themeTitle: '',
    description: '',
    coverImageUrl: '',
    galleryUrls: [],
    voyageurContentsText: [
      '3 autocollants illustrés',
      '1 petite planche d’autocollants',
      '1 planche d’autocollants alphabet',
      '1 carte postale illustrée',
    ].join('\n'),
    residentExtraContentsText: [
      '1 carte à colorier exclusive',
      '2 papiers à motifs',
      'Le journal le Valbrume Post',
      '1 autocollant mensuel pour la carte de membre',
      'Bonus numériques et enquête du mois',
    ].join('\n'),
    enrollmentOpenDate: '',
    enrollmentDeadlineDate:
      series === 'valbrume' ? getDefaultEnrollmentDeadlineIso(monthKey) : '',
    shippingPeriodLabel: '',
    singleStockVoyageur: 0,
    singleStockResident: 0,
    singleSoldVoyageur: 0,
    singleSoldResident: 0,
    resetSoldCounters: false,
    allowSinglePurchase: false,
    publicVisible: true,
    status,
    digitalPerksSummaryText: '',
    linkedActivityIdsText: '',
  };
}

export const ShopAdminMailClubEditionsTab: React.FC<ShopAdminMailClubEditionsTabProps> = ({
  showToast,
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [currentMonthKey, setCurrentMonthKey] = useState('');
  const [nextMonthKey, setNextMonthKey] = useState('');
  const [editions, setEditions] = useState<MailClubEditionPublicView[]>([]);
  const [seriesFilter, setSeriesFilter] = useState<'all' | MailClubEditionSeries>('all');
  const [form, setForm] = useState<EditionFormState | null>(null);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  const reload = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchAdminMailClubEditions();
      setCurrentMonthKey(data.currentMonthKey);
      setNextMonthKey(data.nextMonthKey);
      setEditions(data.editions);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de charger les éditions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  const filteredEditions = useMemo(() => {
    const list =
      seriesFilter === 'all'
        ? editions
        : editions.filter((e) => e.series === seriesFilter);
    return [...list].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [editions, seriesFilter]);

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !form) return;
    setUploadingCover(true);
    setErrorMsg('');
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1200, 0.85);
      setForm((prev) => (prev ? { ...prev, coverImageUrl: dataUrl } : prev));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de charger cette image.');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleUploadGalleryImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !form) return;
    setUploadingGallery(true);
    setErrorMsg('');
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1200, 0.85);
      setForm((prev) =>
        prev ? { ...prev, galleryUrls: [...prev.galleryUrls, dataUrl] } : prev
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de charger cette photo.');
    } finally {
      setUploadingGallery(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(form.monthKey.trim())) {
      setErrorMsg('Le mois doit être au format AAAA-MM (ex. 2027-02).');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const payload: Partial<MailClubEdition> & {
        monthKey: string;
        resetSoldCounters?: boolean;
      } = {
        id: form.id,
        monthKey: form.monthKey.trim(),
        series: form.series,
        themeTitle: form.themeTitle.trim(),
        description: form.description.trim(),
        coverImageUrl: form.coverImageUrl.trim(),
        galleryUrls: form.galleryUrls.map((u) => u.trim()).filter(Boolean),
        voyageurContents: linesToArray(form.voyageurContentsText),
        residentExtraContents: linesToArray(form.residentExtraContentsText),
        enrollmentOpenDate: form.enrollmentOpenDate.trim() || undefined,
        enrollmentDeadlineDate: form.enrollmentDeadlineDate.trim() || undefined,
        shippingPeriodLabel: form.shippingPeriodLabel.trim() || undefined,
        singleStockVoyageur: Math.max(0, Math.floor(Number(form.singleStockVoyageur) || 0)),
        singleStockResident: Math.max(0, Math.floor(Number(form.singleStockResident) || 0)),
        resetSoldCounters: form.resetSoldCounters,
        allowSinglePurchase:
          form.series === 'valbrume' ? form.allowSinglePurchase : false,
        publicVisible: form.publicVisible,
        status: form.series === 'snails_gazette' ? 'past' : form.status,
        digitalPerksSummary: linesToArray(form.digitalPerksSummaryText),
        linkedActivityIds: linesToArray(form.linkedActivityIdsText),
      };

      const saved = await saveAdminMailClubEdition(payload);
      showToast(`Édition ${formatEditionMonthLabel(saved.monthKey, true)} enregistrée.`);
      setForm(editionToForm(saved));
      await reload();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setErrorMsg('');
    try {
      await deleteAdminMailClubEdition(id);
      showToast('Édition supprimée.');
      setConfirmDeleteId(null);
      if (form?.id === id) setForm(null);
      await reload();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de supprimer cette édition.');
    } finally {
      setDeletingId(null);
    }
  };

  const computedPermanentId = form
    ? form.id || getPermanentEditionId(form.series, form.monthKey)
    : '';

  return (
    <div className="space-y-5">
      {/* HEADER BAR */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="space-y-1">
          <h3 className="font-editorial text-xl font-bold text-[#21463A] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#B82E3D]" />
            <span>Éditions du Mail Club</span>
          </h3>
          <p className="text-xs text-[#5C534A]">
            Mois en cours (Europe/Paris) :{' '}
            <strong>{currentMonthKey ? formatEditionMonthLabel(currentMonthKey, true) : '—'}</strong>
            {' · '}Prochaine édition abonnements :{' '}
            <strong>{nextMonthKey ? formatEditionMonthLabel(nextMonthKey, true) : '—'}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={reload}
            disabled={loading}
            className="px-3 py-2 rounded-xl border border-[#D4E0DC] bg-white hover:bg-[#FAF7F2] text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setForm(createEmptyForm(nextMonthKey || '2027-02', 'valbrume', 'upcoming'))
            }
            className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nouvelle édition Valbrume</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setForm(createEmptyForm('2026-12', 'snails_gazette', 'past'))
            }
            className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#1E1B18] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Archive Snail’s Gazette</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-[#B82E3D]">
          {errorMsg}
        </div>
      )}

      {/* FILTER */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: `Toutes (${editions.length})` },
          {
            id: 'valbrume',
            label: `Valbrume (${editions.filter((e) => e.series === 'valbrume').length})`,
          },
          {
            id: 'snails_gazette',
            label: `The Snail’s Gazette (${editions.filter((e) => e.series === 'snails_gazette').length})`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSeriesFilter(tab.id as any)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              seriesFilter === tab.id
                ? 'bg-[#21463A] text-white'
                : 'bg-white border border-[#E5DDD0] text-[#5C534A] hover:bg-[#FAF7F2]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LIST */}
        <div className="xl:col-span-5 space-y-2.5">
          {loading && editions.length === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center text-xs text-[#6E655B]">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#21463A]" />
              Chargement des éditions…
            </div>
          ) : filteredEditions.length === 0 ? (
            <div className="bg-white border border-dashed border-[#D4E0DC] rounded-2xl p-8 text-center text-xs text-[#6E655B]">
              Aucune édition enregistrée dans cette vue.
            </div>
          ) : (
            filteredEditions.map((ed) => {
              const meta = STATUS_LABELS[ed.effectiveStatus] || STATUS_LABELS.draft;
              const isSelected = form?.id === ed.id;
              return (
                <button
                  key={ed.id}
                  type="button"
                  onClick={() => setForm(editionToForm(ed))}
                  className={`w-full text-left rounded-2xl border p-3.5 transition-all cursor-pointer flex items-center gap-3 ${
                    isSelected
                      ? 'bg-[#F4F9F7] border-[#21463A] shadow-xs'
                      : 'bg-white border-[#E5DDD0] hover:border-[#21463A]/40'
                  }`}
                >
                  {ed.coverImageUrl ? (
                    <img
                      src={ed.coverImageUrl}
                      alt={ed.themeTitle || ed.monthKey}
                      className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#E5DDD0]"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-[#FAF6EE] border border-dashed border-[#D6CEC2] flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 text-[#21463A]/50" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-editorial text-sm font-bold text-[#1E1B18] truncate">
                        {formatEditionMonthLabel(ed.monthKey, true)}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C534A] truncate">
                      {ed.themeTitle || 'Sans thème'}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] text-[#6E655B]">
                      <span>
                        {ed.series === 'snails_gazette' ? 'Snail’s Gazette' : 'Valbrume'}
                      </span>
                      {ed.series === 'valbrume' && (
                        <span>
                          Stock unité : V {ed.remainingStockVoyageur}/{ed.singleStockVoyageur} · R{' '}
                          {ed.remainingStockResident}/{ed.singleStockResident}
                        </span>
                      )}
                      {!ed.publicVisible && (
                        <span className="inline-flex items-center gap-0.5 text-amber-800">
                          <EyeOff className="w-3 h-3" /> Masquée
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* EDITOR */}
        <div className="xl:col-span-7">
          {!form ? (
            <div className="bg-white border border-dashed border-[#D4E0DC] rounded-2xl p-10 text-center space-y-2">
              <Calendar className="w-7 h-7 text-[#21463A]/50 mx-auto" />
              <p className="text-sm font-bold text-[#21463A]">
                Sélectionne une édition ou crée-en une nouvelle
              </p>
              <p className="text-xs text-[#6E655B] max-w-md mx-auto">
                Chaque édition possède un identifiant permanent et un stock d’achat ponctuel indépendant des exemplaires réservés aux abonnés.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSave}
              className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8DC] pb-3">
                <div>
                  <h4 className="font-editorial text-lg font-bold text-[#21463A]">
                    {form.id
                      ? `Modifier ${formatEditionMonthLabel(form.monthKey, true)}`
                      : 'Créer une édition'}
                  </h4>
                  <p className="text-[11px] font-postal-mono text-[#6E655B]">
                    Identifiant permanent : {computedPermanentId}
                  </p>
                </div>

                {form.id && (
                  <div className="flex items-center gap-2">
                    {confirmDeleteId === form.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(form.id!)}
                          disabled={deletingId === form.id}
                          className="px-2.5 py-1.5 rounded-lg bg-[#B82E3D] text-white text-xs font-bold cursor-pointer"
                        >
                          Confirmer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] text-xs font-bold cursor-pointer"
                        >
                          Annuler
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(form.id!)}
                        className="p-2 rounded-lg text-[#B82E3D] hover:bg-rose-50 cursor-pointer"
                        title="Supprimer cette édition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* CORE FIELDS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Mois (AAAA-MM)</span>
                  <input
                    type="month"
                    required
                    value={form.monthKey}
                    disabled={Boolean(form.id)}
                    onChange={(e) => setForm({ ...form, monthKey: e.target.value })}
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs bg-white disabled:bg-stone-100"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Collection / Série</span>
                  <select
                    value={form.series}
                    disabled={Boolean(form.id)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        series: e.target.value as MailClubEditionSeries,
                        status:
                          e.target.value === 'snails_gazette' ? 'past' : form.status,
                      })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs bg-white disabled:bg-stone-100"
                  >
                    <option value="valbrume">Club Sticky — Valbrume</option>
                    <option value="snails_gazette">The Snail’s Gazette (archive)</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Statut</span>
                  <select
                    value={form.series === 'snails_gazette' ? 'past' : form.status}
                    disabled={form.series === 'snails_gazette'}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as MailClubEditionStatus })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs bg-white disabled:bg-stone-100"
                  >
                    <option value="draft">Brouillon</option>
                    <option value="upcoming">Prochaine édition</option>
                    <option value="current">Édition du mois en cours</option>
                    <option value="past">Édition passée</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs font-semibold text-[#37322D]">
                <span>Titre / Thème de l’édition</span>
                <input
                  type="text"
                  value={form.themeTitle}
                  onChange={(e) => setForm({ ...form, themeTitle: e.target.value })}
                  placeholder="Ex. Flocons sur le Bureau de Poste"
                  className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold text-[#37322D]">
                <span>Description générale</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Ambiance, histoire et promesse de ce courrier…"
                  className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                />
              </label>

              {/* COVER IMAGE */}
              <div className="space-y-2 rounded-xl bg-[#FAF8F4] border border-[#E5DDD0] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#21463A]">
                    Photographie principale
                  </span>
                  <label className="px-3 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F4F9F7]">
                    {uploadingCover ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>Importer une image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadCover}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  {form.coverImageUrl && (
                    <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-[#D6CEC2] shrink-0">
                      <img
                        src={form.coverImageUrl}
                        alt="Aperçu couverture"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, coverImageUrl: '' })}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <input
                    type="text"
                    value={form.coverImageUrl}
                    onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
                    placeholder="Ou colle l’URL de la photographie principale…"
                    className="flex-1 min-w-0 rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs bg-white"
                  />
                </div>
              </div>

              {/* GALLERY */}
              <div className="space-y-2 rounded-xl bg-[#FAF8F4] border border-[#E5DDD0] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#21463A]">
                    Galerie de photographies ({form.galleryUrls.length})
                  </span>
                  <label className="px-3 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F4F9F7]">
                    {uploadingGallery ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>Ajouter une photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadGalleryImage}
                      className="hidden"
                    />
                  </label>
                </div>

                {form.galleryUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {form.galleryUrls.map((url, idx) => (
                      <div
                        key={`${idx}-${url.slice(0, 16)}`}
                        className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#D6CEC2]"
                      >
                        <img src={url} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              galleryUrls: form.galleryUrls.filter((_, i) => i !== idx),
                            })
                          }
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newGalleryUrl}
                    onChange={(e) => setNewGalleryUrl(e.target.value)}
                    placeholder="Ou ajouter par URL d’image…"
                    className="flex-1 min-w-0 rounded-xl border border-[#D6CEC2] px-3 py-1.5 text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = newGalleryUrl.trim();
                      if (!trimmed) return;
                      setForm({ ...form, galleryUrls: [...form.galleryUrls, trimmed] });
                      setNewGalleryUrl('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#D4E0DC] text-xs font-bold text-[#21463A] cursor-pointer"
                  >
                    Ajouter
                  </button>
                </div>
              </div>

              {/* CONTENTS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Contenu Voyageur (1 élément par ligne)</span>
                  <textarea
                    rows={5}
                    value={form.voyageurContentsText}
                    onChange={(e) =>
                      setForm({ ...form, voyageurContentsText: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Suppléments Résident (1 élément par ligne)</span>
                  <textarea
                    rows={5}
                    value={form.residentExtraContentsText}
                    onChange={(e) =>
                      setForm({ ...form, residentExtraContentsText: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
              </div>

              {/* DATES */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Ouverture inscriptions</span>
                  <input
                    type="date"
                    value={form.enrollmentOpenDate}
                    onChange={(e) =>
                      setForm({ ...form, enrollmentOpenDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Date limite inscription</span>
                  <input
                    type="date"
                    value={form.enrollmentDeadlineDate}
                    onChange={(e) =>
                      setForm({ ...form, enrollmentDeadlineDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Période d’expédition</span>
                  <input
                    type="text"
                    value={form.shippingPeriodLabel}
                    onChange={(e) =>
                      setForm({ ...form, shippingPeriodLabel: e.target.value })
                    }
                    placeholder="Ex. Entre le 1er et le 10 février"
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
              </div>

              {/* SEPARATE SINGLE-PURCHASE STOCK */}
              {form.series === 'valbrume' && (
                <div className="rounded-xl bg-[#EEF6F3] border border-[#CBE0D8] p-3.5 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-[#21463A]">
                      Stock réservé à l’achat ponctuel (séparé des abonnés)
                    </p>
                    <p className="text-[11px] text-[#5C534A]">
                      Ce stock ne peut être commandé à l’unité que pendant le mois calendaire en cours (Europe/Paris) et si la vente ponctuelle est activée.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs font-semibold text-[#21463A]">
                      <span>
                        Stock unité Voyageur (vendus : {form.singleSoldVoyageur} · restants :{' '}
                        {Math.max(0, form.singleStockVoyageur - form.singleSoldVoyageur)})
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={form.singleStockVoyageur}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            singleStockVoyageur: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-xl border border-[#B8D2C8] px-3 py-2 text-xs bg-white"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-[#21463A]">
                      <span>
                        Stock unité Résident (vendus : {form.singleSoldResident} · restants :{' '}
                        {Math.max(0, form.singleStockResident - form.singleSoldResident)})
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={form.singleStockResident}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            singleStockResident: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-xl border border-[#B8D2C8] px-3 py-2 text-xs bg-white"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <label className="inline-flex items-center gap-2 font-semibold text-[#21463A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.allowSinglePurchase}
                        onChange={(e) =>
                          setForm({ ...form, allowSinglePurchase: e.target.checked })
                        }
                        className="rounded border-[#21463A]"
                      />
                      <span>Autoriser la vente à l’unité pendant son mois en cours</span>
                    </label>

                    {form.id &&
                      (form.singleSoldVoyageur > 0 || form.singleSoldResident > 0) && (
                        <label className="inline-flex items-center gap-2 text-[#7D4B08] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.resetSoldCounters}
                            onChange={(e) =>
                              setForm({ ...form, resetSoldCounters: e.target.checked })
                            }
                            className="rounded border-[#7D4B08]"
                          />
                          <span>Réinitialiser les compteurs vendus</span>
                        </label>
                      )}
                  </div>
                </div>
              )}

              {/* VISIBILITY & LINKS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Résumé des avantages numériques (1 ligne par élément)</span>
                  <textarea
                    rows={3}
                    value={form.digitalPerksSummaryText}
                    onChange={(e) =>
                      setForm({ ...form, digitalPerksSummaryText: e.target.value })
                    }
                    placeholder="Ex. Fonds d’écran desktop & mobile"
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Activités / enquêtes liées (codes, 1 par ligne)</span>
                  <textarea
                    rows={3}
                    value={form.linkedActivityIdsText}
                    onChange={(e) =>
                      setForm({ ...form, linkedActivityIdsText: e.target.value })
                    }
                    placeholder="Ex. valbrume-jan-2027"
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE8DC]">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#37322D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.publicVisible}
                    onChange={(e) =>
                      setForm({ ...form, publicVisible: e.target.checked })
                    }
                    className="rounded border-[#21463A]"
                  />
                  <Eye className="w-3.5 h-3.5 text-[#21463A]" />
                  <span>Visible sur la page publique Mail Club</span>
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#19352C] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Enregistrer l’édition</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
