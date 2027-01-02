import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Replace,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  MailClubDigitalPerk,
  MailClubDigitalPerkAudience,
  MailClubDigitalPerkCategory,
  MailClubDigitalPerkType,
} from '../../../types';
import {
  deleteAdminDigitalPerk,
  deleteAdminDigitalPerkFile,
  fetchAdminDigitalPerks,
  saveAdminDigitalPerk,
  uploadAdminDigitalPerkFile,
} from '../../../utils/mailClubEditionsClient';
import {
  DIGITAL_PERK_AUDIENCE_LABELS,
  DIGITAL_PERK_CATEGORY_ORDER,
  DIGITAL_PERK_TYPE_META,
  formatEditionMonthLabel,
  getParisCurrentMonthKey,
} from '../../../utils/mailClubEditionRules';
import { compressImageFileToDataUrl } from '../../../utils/imageUpload';

interface ShopAdminMailClubDigitalPerksTabProps {
  showToast: (msg: string) => void;
}

interface PerkFormState {
  id?: string;
  monthKey: string;
  title: string;
  description: string;
  type: MailClubDigitalPerkType;
  category: MailClubDigitalPerkCategory;
  audience: MailClubDigitalPerkAudience;
  previewImageUrl: string;
  linkUrl: string;
  linkLabel: string;
  publishedAtDate: string;
  expiresAtDate: string;
  displayOrder: number;
  status: 'draft' | 'published';
  files: MailClubDigitalPerk['files'];
}

function toIsoDateInput(ms?: number): string {
  if (!ms || ms <= 0) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function fromIsoDateInput(raw: string, endOfDay = false): number | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return undefined;
  const d = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    0
  );
  return Number.isFinite(d.getTime()) ? d.getTime() : undefined;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function perkToForm(perk: MailClubDigitalPerk): PerkFormState {
  return {
    id: perk.id,
    monthKey: perk.monthKey,
    title: perk.title,
    description: perk.description || '',
    type: perk.type,
    category: perk.category,
    audience: perk.audience,
    previewImageUrl: perk.previewImageUrl || '',
    linkUrl: perk.linkUrl || '',
    linkLabel: perk.linkLabel || '',
    publishedAtDate: toIsoDateInput(perk.publishedAt),
    expiresAtDate: toIsoDateInput(perk.expiresAt),
    displayOrder: Number(perk.displayOrder || 0),
    status: perk.status || 'draft',
    files: Array.isArray(perk.files) ? [...perk.files] : [],
  };
}

function createEmptyPerkForm(monthKey: string): PerkFormState {
  return {
    monthKey,
    title: '',
    description: '',
    type: 'wallpaper_desktop',
    category: 'wallpapers',
    audience: 'buyers_all',
    previewImageUrl: '',
    linkUrl: '',
    linkLabel: '',
    publishedAtDate: toIsoDateInput(Date.now()),
    expiresAtDate: '',
    displayOrder: 0,
    status: 'draft',
    files: [],
  };
}

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export const ShopAdminMailClubDigitalPerksTab: React.FC<
  ShopAdminMailClubDigitalPerksTabProps
> = ({ showToast }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadingPreview, setUploadingPreview] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [perks, setPerks] = useState<MailClubDigitalPerk[]>([]);
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [form, setForm] = useState<PerkFormState | null>(null);

  const reload = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const list = await fetchAdminDigitalPerks();
      setPerks(list);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de charger les avantages numériques.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const p of perks) set.add(p.monthKey);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [perks]);

  const filteredPerks = useMemo(() => {
    const list =
      monthFilter === 'all' ? perks : perks.filter((p) => p.monthKey === monthFilter);
    return [...list].sort((a, b) => {
      if (a.monthKey !== b.monthKey) return b.monthKey.localeCompare(a.monthKey);
      return (a.displayOrder || 0) - (b.displayOrder || 0);
    });
  }, [perks, monthFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.title.trim()) {
      setErrorMsg('Le titre est obligatoire.');
      return;
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(form.monthKey.trim())) {
      setErrorMsg('Le mois doit être au format AAAA-MM.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const saved = await saveAdminDigitalPerk({
        id: form.id,
        monthKey: form.monthKey.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        type: form.type,
        category: form.category,
        audience: form.audience,
        previewImageUrl: form.previewImageUrl.trim(),
        linkUrl: form.linkUrl.trim(),
        linkLabel: form.linkLabel.trim(),
        publishedAt: fromIsoDateInput(form.publishedAtDate, false),
        expiresAt: fromIsoDateInput(form.expiresAtDate, true),
        displayOrder: Number(form.displayOrder) || 0,
        status: form.status,
      });
      setForm(perkToForm(saved));
      showToast('Avantage numérique enregistré.');
      await reload();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPreview = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !form) return;
    setUploadingPreview(true);
    setErrorMsg('');
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 960, 0.84);
      setForm((prev) => (prev ? { ...prev, previewImageUrl: dataUrl } : prev));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de charger cet aperçu.');
    } finally {
      setUploadingPreview(false);
      e.target.value = '';
    }
  };

  const handleUploadPerkFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    replaceFileId?: string
  ) => {
    const file = e.target.files?.[0];
    if (!file || !form?.id) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('Le fichier dépasse la taille maximale autorisée (15 Mo).');
      e.target.value = '';
      return;
    }
    setUploadingFile(true);
    setErrorMsg('');
    try {
      const updated = await uploadAdminDigitalPerkFile({
        perkId: form.id,
        file,
        replaceFileId,
      });
      setForm(perkToForm(updated));
      showToast(replaceFileId ? 'Fichier remplacé avec succès.' : 'Fichier ajouté.');
      await reload();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors du téléversement du fichier.');
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!form?.id) return;
    setUploadingFile(true);
    setErrorMsg('');
    try {
      const updated = await deleteAdminDigitalPerkFile(form.id, fileId);
      setForm(perkToForm(updated));
      showToast('Fichier supprimé.');
      await reload();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de supprimer ce fichier.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDeletePerk = async (id: string) => {
    setDeletingId(id);
    setErrorMsg('');
    try {
      await deleteAdminDigitalPerk(id);
      showToast('Avantage supprimé.');
      setConfirmDeleteId(null);
      if (form?.id === id) setForm(null);
      await reload();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la suppression.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="space-y-1">
          <h3 className="font-editorial text-xl font-bold text-[#21463A] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#B82E3D]" />
            <span>Avantages numériques par édition</span>
          </h3>
          <p className="text-xs text-[#5C534A]">
            Publie ou complète des bonus numériques pour n’importe quel mois (y compris un mois passé). Les fichiers sont stockés en privé et vérifiés côté serveur.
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
              setForm(
                createEmptyPerkForm(
                  monthFilter !== 'all' ? monthFilter : getParisCurrentMonthKey()
                )
              )
            }
            className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nouvel avantage</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-[#B82E3D]">
          {errorMsg}
        </div>
      )}

      {/* MONTH FILTER */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setMonthFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
            monthFilter === 'all'
              ? 'bg-[#21463A] text-white'
              : 'bg-white border border-[#E5DDD0] text-[#5C534A]'
          }`}
        >
          Tous les mois ({perks.length})
        </button>
        {availableMonths.map((mk) => (
          <button
            key={mk}
            type="button"
            onClick={() => setMonthFilter(mk)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              monthFilter === mk
                ? 'bg-[#21463A] text-white'
                : 'bg-white border border-[#E5DDD0] text-[#5C534A]'
            }`}
          >
            {formatEditionMonthLabel(mk, true)} ({perks.filter((p) => p.monthKey === mk).length})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LIST */}
        <div className="xl:col-span-5 space-y-2.5">
          {loading && perks.length === 0 ? (
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-8 text-center text-xs text-[#6E655B]">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#21463A]" />
              Chargement…
            </div>
          ) : filteredPerks.length === 0 ? (
            <div className="bg-white border border-dashed border-[#D4E0DC] rounded-2xl p-8 text-center text-xs text-[#6E655B]">
              Aucun avantage numérique dans ce filtre.
            </div>
          ) : (
            filteredPerks.map((perk) => {
              const typeMeta = DIGITAL_PERK_TYPE_META[perk.type];
              const isSelected = form?.id === perk.id;
              return (
                <button
                  key={perk.id}
                  type="button"
                  onClick={() => setForm(perkToForm(perk))}
                  className={`w-full text-left rounded-2xl border p-3.5 transition-all cursor-pointer flex items-center gap-3 ${
                    isSelected
                      ? 'bg-[#F4F9F7] border-[#21463A]'
                      : 'bg-white border-[#E5DDD0] hover:border-[#21463A]/40'
                  }`}
                >
                  {perk.previewImageUrl ? (
                    <img
                      src={perk.previewImageUrl}
                      alt={perk.title}
                      className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#E5DDD0]"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#FAF6EE] border border-dashed border-[#D6CEC2] flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-[#21463A]/50" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1E1B18] truncate">
                        {perk.title}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          perk.status === 'published'
                            ? 'bg-emerald-50 text-[#21463A] border-emerald-200'
                            : 'bg-stone-100 text-stone-600 border-stone-200'
                        }`}
                      >
                        {perk.status === 'published' ? 'Publié' : 'Brouillon'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5C534A] truncate">
                      {formatEditionMonthLabel(perk.monthKey, true)} · {typeMeta?.label || perk.type}
                    </p>
                    <p className="text-[10.5px] text-[#6E655B] truncate">
                      {DIGITAL_PERK_AUDIENCE_LABELS[perk.audience]} · {perk.files?.length || 0} fichier(s)
                    </p>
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
              <Sparkles className="w-7 h-7 text-[#21463A]/50 mx-auto" />
              <p className="text-sm font-bold text-[#21463A]">
                Sélectionne un avantage ou crée-en un nouveau
              </p>
              <p className="text-xs text-[#6E655B] max-w-md mx-auto">
                Tu peux choisir un mois passé (ex. janvier) à tout moment : seules les personnes ayant acquis cette édition y auront accès.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSave}
              className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8DC] pb-3">
                <h4 className="font-editorial text-lg font-bold text-[#21463A]">
                  {form.id ? 'Modifier l’avantage numérique' : 'Créer un avantage numérique'}
                </h4>
                {form.id && (
                  <div className="flex items-center gap-2">
                    {confirmDeleteId === form.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDeletePerk(form.id!)}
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
                        title="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Édition concernée</span>
                  <input
                    type="month"
                    required
                    value={form.monthKey}
                    onChange={(e) => setForm({ ...form, monthKey: e.target.value })}
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Statut</span>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as 'draft' | 'published' })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs bg-white"
                  >
                    <option value="draft">Brouillon</option>
                    <option value="published">Publié</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Ordre d’affichage</span>
                  <input
                    type="number"
                    value={form.displayOrder}
                    onChange={(e) =>
                      setForm({ ...form, displayOrder: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-semibold text-[#37322D]">
                <span>Titre</span>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Ex. Fond d’écran ordinateur — Neige à Valbrume"
                  className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold text-[#37322D]">
                <span>Description</span>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Type de contenu</span>
                  <select
                    value={form.type}
                    onChange={(e) => {
                      const nextType = e.target.value as MailClubDigitalPerkType;
                      const meta = DIGITAL_PERK_TYPE_META[nextType];
                      setForm({
                        ...form,
                        type: nextType,
                        category: meta?.defaultCategory || form.category,
                      });
                    }}
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs bg-white"
                  >
                    {Object.entries(DIGITAL_PERK_TYPE_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Catégorie</span>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value as MailClubDigitalPerkCategory,
                      })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs bg-white"
                  >
                    {DIGITAL_PERK_CATEGORY_ORDER.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs font-semibold text-[#37322D]">
                <span>Public autorisé (vérifié côté serveur)</span>
                <select
                  value={form.audience}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      audience: e.target.value as MailClubDigitalPerkAudience,
                    })
                  }
                  className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs bg-white"
                >
                  {Object.entries(DIGITAL_PERK_AUDIENCE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              {/* PREVIEW IMAGE */}
              <div className="rounded-xl bg-[#FAF8F4] border border-[#E5DDD0] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#21463A]">Image d’aperçu</span>
                  <label className="px-3 py-1.5 rounded-lg bg-white border border-[#D4E0DC] text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer">
                    {uploadingPreview ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>Importer un aperçu</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadPreview}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  {form.previewImageUrl && (
                    <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#D6CEC2] shrink-0">
                      <img
                        src={form.previewImageUrl}
                        alt="Aperçu"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, previewImageUrl: '' })}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  )}
                  <input
                    type="text"
                    value={form.previewImageUrl}
                    onChange={(e) => setForm({ ...form, previewImageUrl: e.target.value })}
                    placeholder="Ou colle une URL d’aperçu…"
                    className="flex-1 min-w-0 rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs bg-white"
                  />
                </div>
              </div>

              {/* PRIVATE FILE UPLOAD */}
              <div className="rounded-xl bg-[#EEF6F3] border border-[#CBE0D8] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#21463A]">
                      Fichiers privés téléchargeables (max 15 Mo)
                    </p>
                    {!form.id && (
                      <p className="text-[11px] text-[#5C534A]">
                        Enregistre d’abord cet avantage pour activer le téléversement de fichiers.
                      </p>
                    )}
                  </div>
                  {form.id && (
                    <label className="px-3 py-1.5 rounded-lg bg-[#21463A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#19352C]">
                      {uploadingFile ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>Ajouter un fichier</span>
                      <input
                        type="file"
                        onChange={(e) => handleUploadPerkFile(e)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {form.files.length > 0 && (
                  <div className="space-y-1.5">
                    {form.files.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-xl bg-white border border-[#D4E0DC] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#1E1B18] truncate">{f.fileName}</p>
                          <p className="text-[10.5px] text-[#6E655B]">
                            {formatBytes(f.sizeBytes)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <label className="px-2.5 py-1 rounded-lg border border-[#D4E0DC] hover:bg-[#FAF7F2] text-[11px] font-bold text-[#21463A] inline-flex items-center gap-1 cursor-pointer">
                            <Replace className="w-3 h-3" />
                            <span>Remplacer</span>
                            <input
                              type="file"
                              onChange={(e) => handleUploadPerkFile(e, f.id)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleDeleteFile(f.id)}
                            disabled={uploadingFile}
                            className="p-1.5 rounded-lg text-[#B82E3D] hover:bg-rose-50 cursor-pointer"
                            title="Supprimer ce fichier"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* OPTIONAL LINK & DATES */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Lien interne ou externe (optionnel)</span>
                  <input
                    type="text"
                    value={form.linkUrl}
                    onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
                    placeholder="Ex. /poste/valbrume-jan ou https://…"
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Libellé du lien (optionnel)</span>
                  <input
                    type="text"
                    value={form.linkLabel}
                    onChange={(e) => setForm({ ...form, linkLabel: e.target.value })}
                    placeholder="Ex. Jouer maintenant"
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Date de publication</span>
                  <input
                    type="date"
                    value={form.publishedAtDate}
                    onChange={(e) =>
                      setForm({ ...form, publishedAtDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#37322D]">
                  <span>Date d’expiration (optionnel)</span>
                  <input
                    type="date"
                    value={form.expiresAtDate}
                    onChange={(e) => setForm({ ...form, expiresAtDate: e.target.value })}
                    className="w-full rounded-xl border border-[#D6CEC2] px-3 py-2 text-xs"
                  />
                </label>
              </div>

              <div className="flex justify-end pt-2 border-t border-[#EFE8DC]">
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
                  <span>Enregistrer l’avantage</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
