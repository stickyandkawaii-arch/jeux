import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronUp,
  Clock,
  Edit3,
  Eye,
  Gift,
  Image as ImageIcon,
  Info,
  Link2,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MailClubExclusiveAudience,
  MailClubExclusiveItem,
  MailClubExclusiveItemKind,
  MailClubMonthlyExclusive,
} from '../../../types';
import {
  ExclusiveSaveNotificationSummary,
  buildExclusiveArticleSummary,
  compressExclusiveImageFile,
  createEmptyMonthlyExclusive,
  deleteMailClubExclusive,
  formatExclusiveLifecycleDates,
  formatFrenchDateTime,
  formatMonthKeyLabel,
  formatPresentationEndFrenchDate,
  getActiveExclusiveMonthKey,
  getBackupExclusiveMonthKey,
  getDisappearanceTimestamp,
  loadAndPurgeMailClubExclusivesAdmin,
  saveMailClubExclusive,
  stripExclusiveMarkdown,
} from '../../../utils/mailClubExclusivesService';
import { MailClubExclusiveModal } from '../MailClubExclusiveModal';
import { RichTextEditor } from '../../common/RichTextEditor';

function toDateTimeLocalInputValue(ts?: number): string {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return '';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromDateTimeLocalInputValue(raw: string): number | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec((raw || '').trim());
  if (!m) return undefined;
  const ms = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    0,
    0
  ).getTime();
  return Number.isFinite(ms) && ms > 0 ? ms : undefined;
}

function getDefaultScheduledTimestamp(): number {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  tomorrow.setHours(9, 0, 0, 0);
  return tomorrow.getTime();
}

interface ShopAdminMailClubExclusivesTabProps {
  showToast: (msg: string) => void;
}

export const ShopAdminMailClubExclusivesTab: React.FC<ShopAdminMailClubExclusivesTabProps> = ({
  showToast,
}) => {
  const activeExclusiveKey = getActiveExclusiveMonthKey();
  const backupExclusiveKey = getBackupExclusiveMonthKey();
  const activeRevealMonthName = (
    formatMonthKeyLabel(activeExclusiveKey).split(' ')[0] || 'suivant'
  ).toLowerCase();

  const [selectedSlot, setSelectedSlot] = useState<'current' | 'next'>('current');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [purgedNotice, setPurgedNotice] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [uploadingItemId, setUploadingItemId] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewInitialItemId, setPreviewInitialItemId] = useState<string | null>(null);
  const [confirmClearSlot, setConfirmClearSlot] = useState<'current' | 'next' | null>(null);
  const [expandedItemIds, setExpandedItemIds] = useState<Record<string, boolean>>({});
  const [editingPublishedSlot, setEditingPublishedSlot] = useState<{
    current: boolean;
    next: boolean;
  }>({ current: false, next: false });
  const [notifySubscribersOnPublish, setNotifySubscribersOnPublish] = useState(true);
  const [openImagePanelIds, setOpenImagePanelIds] = useState<Record<string, boolean>>({});
  const [openLinkPanelIds, setOpenLinkPanelIds] = useState<Record<string, boolean>>({});
  const [dirtySlots, setDirtySlots] = useState<{ current: boolean; next: boolean }>({
    current: false,
    next: false,
  });

  const [currentDoc, setCurrentDoc] = useState<MailClubMonthlyExclusive>(() =>
    createEmptyMonthlyExclusive(activeExclusiveKey)
  );
  const [nextDoc, setNextDoc] = useState<MailClubMonthlyExclusive>(() =>
    createEmptyMonthlyExclusive(backupExclusiveKey)
  );
  const [existsInDb, setExistsInDb] = useState<{ current: boolean; next: boolean }>({
    current: false,
    next: false,
  });

  const activeDraft = selectedSlot === 'current' ? currentDoc : nextDoc;
  const isDirty = selectedSlot === 'current' ? dirtySlots.current : dirtySlots.next;
  const isEditingPublished =
    selectedSlot === 'current' ? editingPublishedSlot.current : editingPublishedSlot.next;

  const setActiveDraft = (
    updater: (prev: MailClubMonthlyExclusive) => MailClubMonthlyExclusive
  ) => {
    if (selectedSlot === 'current') {
      setCurrentDoc(updater);
      setDirtySlots((prev) => ({ ...prev, current: true }));
    } else {
      setNextDoc(updater);
      setDirtySlots((prev) => ({ ...prev, next: true }));
    }
  };

  const refreshAndPurge = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await loadAndPurgeMailClubExclusivesAdmin();
      setCurrentDoc(res.current || createEmptyMonthlyExclusive(activeExclusiveKey));
      setNextDoc(res.next || createEmptyMonthlyExclusive(backupExclusiveKey));
      setExistsInDb({
        current: Boolean(res.current),
        next: Boolean(res.next),
      });
      setDirtySlots({ current: false, next: false });
      setExpandedItemIds({});
      setEditingPublishedSlot({ current: false, next: false });
      if (res.purgedMonthKeys.length > 0) {
        const labels = res.purgedMonthKeys.map((k) => formatMonthKeyLabel(k)).join(', ');
        setPurgedNotice(
          `Nettoyage automatique effectué : ${res.purgedMonthKeys.length} mois expiré(s) supprimé(s) (${labels}).`
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de charger les contenus exclusifs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshAndPurge();
  }, []);

  const handleAddItem = (kind: MailClubExclusiveItemKind) => {
    if (activeDraft.items.length >= 12) {
      showToast('Maximum 12 éléments par mois pour garder un espace clair et rapide.');
      return;
    }
    const newId = `excl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newItem: MailClubExclusiveItem = {
      id: newId,
      kind,
      title:
        kind === 'visual'
          ? 'Aperçu exclusif de l’atelier'
          : kind === 'bonus'
            ? 'Surprise numérique du mois'
            : 'Nouvelles de Valbrume',
      description: '',
      imageUrl: '',
      linkUrl: '',
      linkLabel: '',
      audience: 'all',
    };
    setActiveDraft((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setExpandedItemIds((prev) => ({ ...prev, [newId]: true }));
    if (kind === 'bonus') {
      setOpenLinkPanelIds((prev) => ({ ...prev, [newId]: true }));
    }
  };

  const handleUpdateItem = (id: string, patch: Partial<MailClubExclusiveItem>) => {
    setActiveDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const handleMoveItem = (index: number, delta: -1 | 1) => {
    setActiveDraft((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.items.length) return prev;
      const copy = [...prev.items];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...prev, items: copy };
    });
  };

  const handleRemoveItem = (id: string) => {
    setActiveDraft((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  };

  const handleUploadImage = async (itemId: string, file: File) => {
    setUploadingItemId(itemId);
    setErrorMsg('');
    try {
      const compressed = await compressExclusiveImageFile(file);
      handleUpdateItem(itemId, { imageUrl: compressed });
      showToast('Visuel compressé et ajouté !');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la compression du visuel.');
    } finally {
      setUploadingItemId(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      let notifSummary: ExclusiveSaveNotificationSummary | null = null;
      const saved = await saveMailClubExclusive(activeDraft, {
        notifySubscribers: notifySubscribersOnPublish,
        onNotificationResult: (res) => {
          notifSummary = res;
        },
      });
      if (selectedSlot === 'current') {
        setCurrentDoc(saved);
        setExistsInDb((prev) => ({ ...prev, current: true }));
        setDirtySlots((prev) => ({ ...prev, current: false }));
        if (saved.published) {
          setEditingPublishedSlot((prev) => ({ ...prev, current: false }));
        }
      } else {
        setNextDoc(saved);
        setExistsInDb((prev) => ({ ...prev, next: true }));
        setDirtySlots((prev) => ({ ...prev, next: false }));
        if (saved.published) {
          setEditingPublishedSlot((prev) => ({ ...prev, next: false }));
        }
      }
      setExpandedItemIds({});

      let toastText = saved.published
        ? selectedSlot === 'next'
          ? `Back-up de ${saved.monthLabel} prêt (restera masqué jusqu’au 1er ${activeRevealMonthName}) !`
          : `Exclusivités de ${saved.monthLabel} enregistrées et publiées aux membres !`
        : `Brouillon de ${saved.monthLabel} enregistré.`;

      if (saved.published && selectedSlot === 'current' && notifSummary) {
        const s = notifSummary as ExclusiveSaveNotificationSummary;
        if (s.sentCount > 0) {
          toastText = `Publié ! ${s.sentCount} abonné${s.sentCount > 1 ? 's' : ''} concerné${s.sentCount > 1 ? 's' : ''} prévenu${s.sentCount > 1 ? 's' : ''} par e-mail.`;
        } else if (s.recipientCount > 0 && s.provider === 'none') {
          toastText = `Publié ! ${s.recipientCount} abonné${s.recipientCount > 1 ? 's' : ''} éligible${s.recipientCount > 1 ? 's' : ''} détecté${s.recipientCount > 1 ? 's' : ''} (configure BREVO_API_KEY ou SMTP pour l’envoi réel).`;
        }
      }

      showToast(toastText);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de l’enregistrement.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearMonth = async () => {
    const label = activeDraft.monthLabel;
    setConfirmClearSlot(null);
    setSaving(true);
    setErrorMsg('');
    try {
      await deleteMailClubExclusive(activeDraft.monthKey);
      const empty = createEmptyMonthlyExclusive(activeDraft.monthKey);
      if (selectedSlot === 'current') {
        setCurrentDoc(empty);
        setExistsInDb((prev) => ({ ...prev, current: false }));
        setDirtySlots((prev) => ({ ...prev, current: false }));
      } else {
        setNextDoc(empty);
        setExistsInDb((prev) => ({ ...prev, next: false }));
        setDirtySlots((prev) => ({ ...prev, next: false }));
      }
      showToast(`Contenu exclusif de ${label} supprimé.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de supprimer ce mois.');
    } finally {
      setSaving(false);
    }
  };

  const activeLifecycle = formatExclusiveLifecycleDates(activeDraft);
  const activeEndDateStr = activeLifecycle.lastVisibleDateLabel;
  const activeDisappearanceTs = getDisappearanceTimestamp(activeDraft.monthKey);
  const currentPresentationEndDateStr = formatPresentationEndFrenchDate(activeExclusiveKey);
  const hasScheduledFutureItems = activeDraft.items.some(
    (it) => Number(it.scheduledPublishAt || 0) > Date.now()
  );
  const liveCountInDraft = activeDraft.items.filter(
    (it) => !(Number(it.scheduledPublishAt || 0) > Date.now())
  ).length;
  const scheduledCountInDraft = activeDraft.items.length - liveCountInDraft;

  return (
    <div className="space-y-5 pb-6">
      {/* Header & auto-purge info */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="font-editorial text-xl font-bold text-[#21463A]">
            Contenu Exclusif Mensuel · Mail Club
          </h2>
          <p className="text-xs sm:text-sm text-[#5C534A] leading-relaxed max-w-2xl">
            Les membres voient toujours <strong>un mois d’avance</strong> : en ce moment, tu présentes{' '}
            <strong className="text-[#1E1B18]">{formatMonthKeyLabel(activeExclusiveKey)}</strong> jusqu’au{' '}
            <strong className="text-[#1E1B18]">{currentPresentationEndDateStr}</strong> (uniquement aux membres à jour ou offerts pour ce mois). Tu peux préparer{' '}
            <strong className="text-[#1E1B18]">{formatMonthKeyLabel(backupExclusiveKey)}</strong> en back-up : il restera masqué jusqu’au 1er {activeRevealMonthName}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshAndPurge()}
          disabled={loading}
          className="self-start lg:self-auto px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-semibold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualiser &amp; purger</span>
        </button>
      </div>

      {purgedNotice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{purgedNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#B82E3D]">
          {errorMsg}
        </div>
      )}

      {/* Month slot selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setSelectedSlot('current')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
            selectedSlot === 'current'
              ? 'bg-[#FFFDF9] border-[#B82E3D] ring-2 ring-[#B82E3D]/15'
              : 'bg-white border-[#E5DDD0] hover:bg-[#FAF7F2]'
          }`}
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#B82E3D]">
              Présenté ce mois-ci · M+1
            </p>
            <p className="font-editorial text-lg font-bold text-[#1E1B18]">
              {formatMonthKeyLabel(activeExclusiveKey)}
            </p>
            <p className="text-xs text-[#6E655B] mt-0.5">
              {currentDoc.items.length} contenu{currentDoc.items.length > 1 ? 's' : ''} ·{' '}
              {currentDoc.published
                ? `En ligne jusqu’au ${currentPresentationEndDateStr}`
                : 'Brouillon non publié'}
            </p>
          </div>
          <span
            className={`text-xs font-semibold shrink-0 whitespace-nowrap ${
              currentDoc.published ? 'text-[#21463A]' : 'text-[#7D746A]'
            }`}
          >
            {currentDoc.published ? 'En ligne' : 'Brouillon'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedSlot('next')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
            selectedSlot === 'next'
              ? 'bg-[#FFFDF9] border-[#21463A] ring-2 ring-[#21463A]/15'
              : 'bg-white border-[#E5DDD0] hover:bg-[#FAF7F2]'
          }`}
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#21463A]">
              Back-up · Mois d’après
            </p>
            <p className="font-editorial text-lg font-bold text-[#1E1B18]">
              {formatMonthKeyLabel(backupExclusiveKey)}
            </p>
            <p className="text-xs text-[#6E655B] mt-0.5">
              {nextDoc.items.length} contenu{nextDoc.items.length > 1 ? 's' : ''} · Masqué jusqu’au 1er{' '}
              {activeRevealMonthName}
            </p>
          </div>
          <span
            className={`text-xs font-semibold shrink-0 whitespace-nowrap ${
              nextDoc.published ? 'text-[#21463A]' : 'text-[#8A4F09]'
            }`}
          >
            {nextDoc.published ? 'Prêt (masqué)' : 'À préparer'}
          </span>
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-10 text-center text-xs text-[#5C534A] flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#B82E3D]" />
          <span>Chargement et vérification des mois expirés…</span>
        </div>
      ) : activeDraft.published &&
        (selectedSlot === 'current' ? existsInDb.current : existsInDb.next) &&
        !isEditingPublished &&
        !isDirty ? (
        /* COMPACT PUBLISHED EDITION VIEW (never keeps giant editor stacked open once published) */
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-6 space-y-5 min-w-0 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#EFE8DC]">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-[#21463A]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {selectedSlot === 'next'
                      ? 'Back-up prêt (masqué)'
                      : liveCountInDraft === 0 && scheduledCountInDraft > 0
                        ? 'Édition programmée'
                        : 'Publié aux membres'}
                  </span>
                </span>
                <span className="text-[#7D746A]">
                  · {liveCountInDraft} en ligne
                  {scheduledCountInDraft > 0
                    ? ` · ${scheduledCountInDraft} programmé${scheduledCountInDraft > 1 ? 's' : ''}`
                    : ''}
                </span>
              </div>
              <h3 className="font-editorial text-xl font-bold text-[#1E1B18] [overflow-wrap:anywhere]">
                {activeDraft.title}
              </h3>
              <p className="text-xs text-[#6E655B] inline-flex flex-wrap items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                <span>
                  {activeLifecycle.publishedDateLabel
                    ? `Publié le ${activeLifecycle.publishedDateLabel} · `
                    : ''}
                  Visible jusqu’au {activeEndDateStr} · Disparaît le{' '}
                  {activeLifecycle.disappearanceDateLabel}
                </span>
              </p>
              {activeDraft.introText && (
                <p className="text-xs text-[#5C534A] leading-relaxed [overflow-wrap:anywhere] pt-1">
                  {buildExclusiveArticleSummary(
                    { description: activeDraft.introText, kind: 'info' },
                    180
                  )}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPreviewInitialItemId(null);
                  setShowPreviewModal(true);
                }}
                className="px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Aperçu client</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setEditingPublishedSlot((prev) => ({
                    ...prev,
                    [selectedSlot]: true,
                  }))
                }
                className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#17352B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Modifier</span>
              </button>
              {confirmClearSlot === selectedSlot ? (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-rose-300 bg-rose-50">
                  <span className="text-xs font-semibold text-[#B82E3D] whitespace-nowrap">
                    Supprimer ?
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleClearMonth()}
                    disabled={saving}
                    className="px-2.5 py-1 rounded-lg bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-semibold cursor-pointer"
                  >
                    Oui
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearSlot(null)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#D6CEC2] text-[#5C534A] text-xs font-semibold cursor-pointer"
                  >
                    Non
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearSlot(selectedSlot)}
                  disabled={saving}
                  className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-[#B82E3D] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vider</span>
                </button>
              )}
            </div>
          </div>

          {activeDraft.items.length === 0 ? (
            <p className="text-xs text-[#7D746A] italic">
              Aucun article dans cette édition publiée. Clique sur « Modifier » pour en ajouter.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
              {activeDraft.items.map((item, idx) => {
                const itemDates = formatExclusiveLifecycleDates(activeDraft, item);
                const summary = buildExclusiveArticleSummary(item, 120);
                const kindLabel =
                  item.kind === 'visual'
                    ? 'Visuel exclusif'
                    : item.kind === 'bonus'
                      ? 'Bonus'
                      : 'Info & coulisses';
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-start gap-3 min-w-0 w-full max-w-full overflow-hidden"
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-xl object-cover border border-[#E5DDD0] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-white border border-[#E5DDD0] text-[#21463A] flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0 overflow-hidden space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#6E655B] truncate">
                          #{idx + 1} · {kindLabel}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewInitialItemId(item.id);
                              setShowPreviewModal(true);
                            }}
                            className="text-[11px] font-semibold text-[#21463A] hover:underline cursor-pointer"
                          >
                            Lire
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPublishedSlot((prev) => ({
                                ...prev,
                                [selectedSlot]: true,
                              }));
                              setExpandedItemIds({ [item.id]: true });
                            }}
                            className="text-[11px] font-semibold text-[#B82E3D] hover:underline cursor-pointer"
                          >
                            Modifier
                          </button>
                        </div>
                      </div>
                      <p className="font-editorial text-sm font-bold text-[#1E1B18] leading-snug [overflow-wrap:anywhere]">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#7D746A] [overflow-wrap:anywhere]">
                        {itemDates.isScheduled && itemDates.scheduledDateTimeLabel ? (
                          <span className="font-semibold text-[#8A4F09]">
                            Programmée · {itemDates.scheduledDateTimeLabel} ·{' '}
                          </span>
                        ) : itemDates.publishedDateLabel ? (
                          <span>Publié le {itemDates.publishedDateLabel} · </span>
                        ) : null}
                        Disparaît le {itemDates.disappearanceDateLabel}
                        {item.notifiedAt ? ' · Alerte envoyée' : ''}
                      </p>
                      <p className="text-xs text-[#5C534A] leading-relaxed [overflow-wrap:anywhere]">
                        {summary}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Main Editor Container */}
          <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-6 space-y-6">
            {/* Edition Title & Window Context ONLY (Publish/Save buttons live at the bottom!) */}
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#EFE8DC]">
              <div className="space-y-0.5">
                <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
                  Édition · {activeDraft.monthLabel}
                </h3>
                <p className="text-xs text-[#6E655B] inline-flex flex-wrap items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                  <span>
                    {selectedSlot === 'current'
                      ? `${activeLifecycle.publishedDateLabel ? `Publié le ${activeLifecycle.publishedDateLabel} · ` : ''}Visible jusqu’au ${activeEndDateStr} · Disparaît le ${activeLifecycle.disappearanceDateLabel}`
                      : `Back-up : invisible aux membres jusqu’au 1er ${activeRevealMonthName}, puis visible jusqu’au ${activeEndDateStr} · Disparaît le ${activeLifecycle.disappearanceDateLabel}`}
                  </span>
                </p>
              </div>
              <span className="text-xs font-medium text-[#6E655B]">
                {activeDraft.items.length} / 12 contenu{activeDraft.items.length > 1 ? 's' : ''}
              </span>
            </div>

            {/* General Info: Title + Rich Welcome Note */}
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#37322D]">
                  Titre du coin exclusif
                </span>
                <input
                  type="text"
                  maxLength={180}
                  value={activeDraft.title}
                  onChange={(e) => setActiveDraft((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder={`Les exclusivités de ${activeDraft.monthLabel}`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] focus:bg-white focus:border-[#21463A] focus:outline-none text-sm font-semibold text-[#1E1B18]"
                />
              </label>

              <RichTextEditor
                label="Petit mot d’accueil (facultatif · gras, italique, liens, listes)"
                value={activeDraft.introText || ''}
                onChange={(val) => setActiveDraft((prev) => ({ ...prev, introText: val }))}
                rows={3}
                maxLength={1200}
                placeholder="Ex : Voici les coulisses et aperçus secrets réservés aux membres ce mois-ci..."
              />
            </div>

            {/* Items List */}
            <div className="space-y-4 pt-2 border-t border-[#EFE8DC]">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-editorial text-base font-bold text-[#1E1B18]">
                  Contenus de l’édition
                </h4>
              </div>

              {activeDraft.items.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-[#D6CEC2] bg-[#FAF7F2]/60 text-center space-y-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#37322D]">
                      Aucun contenu ajouté pour {activeDraft.monthLabel}.
                    </p>
                    <p className="text-xs text-[#7D746A]">
                      Commence par ajouter un visuel, un article coulisses ou un bonus ci-dessous.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddItem('visual')}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FDF2F4] border border-[#E5C5CB] text-[#B82E3D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Ajouter un visuel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddItem('info')}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#C5DDD4] text-[#21463A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <Info className="w-3.5 h-3.5" />
                      <span>Ajouter Info / Coulisses</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddItem('bonus')}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFF8EB] border border-[#E5C98B] text-[#8A4F09] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <Gift className="w-3.5 h-3.5" />
                      <span>Ajouter Bonus / Lien</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-3 min-w-0">
                    {activeDraft.items.map((item, idx) => {
                      const isExpanded = Boolean(expandedItemIds[item.id]);
                      const isVisual = item.kind === 'visual';
                      const showImageBlock =
                        isVisual || Boolean(item.imageUrl) || Boolean(openImagePanelIds[item.id]);
                      const showLinkBlock =
                        item.kind === 'bonus' ||
                        Boolean(item.linkUrl) ||
                        Boolean(item.linkLabel) ||
                        Boolean(openLinkPanelIds[item.id]);
                      const itemDates = formatExclusiveLifecycleDates(activeDraft, item);
                      const kindLabel =
                        item.kind === 'visual'
                          ? 'Visuel exclusif'
                          : item.kind === 'bonus'
                            ? 'Bonus / Lien'
                            : 'Info & coulisses';

                      if (!isExpanded) {
                        return (
                          <div
                            key={item.id}
                            className="p-3.5 sm:p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-start justify-between gap-3 min-w-0 w-full max-w-full overflow-hidden"
                          >
                            <div className="flex items-start gap-3 flex-1 min-w-0 overflow-hidden">
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="w-14 h-14 rounded-xl object-cover border border-[#E5DDD0] shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-xl bg-white border border-[#E5DDD0] text-[#21463A] flex items-center justify-center shrink-0">
                                  <BookOpen className="w-4 h-4" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0 overflow-hidden space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#6E655B]">
                                  <span>#{idx + 1}</span>
                                  <span>· {kindLabel}</span>
                                  {item.audience !== 'all' && (
                                    <span>
                                      ·{' '}
                                      {item.audience === 'resident'
                                        ? 'Formule Résident'
                                        : 'Formule Voyageur'}
                                    </span>
                                  )}
                                </div>
                                <p className="font-editorial text-sm sm:text-base font-bold text-[#1E1B18] [overflow-wrap:anywhere]">
                                  {item.title || 'Sans titre'}
                                </p>
                                <p className="text-[11px] text-[#7D746A] [overflow-wrap:anywhere]">
                                  {itemDates.isScheduled && itemDates.scheduledDateTimeLabel ? (
                                    <span className="font-semibold text-[#8A4F09]">
                                      Programmée · {itemDates.scheduledDateTimeLabel} ·{' '}
                                    </span>
                                  ) : itemDates.publishedDateLabel ? (
                                    <span>Publié le {itemDates.publishedDateLabel} · </span>
                                  ) : null}
                                  Disparaît le {itemDates.disappearanceDateLabel}
                                  {item.notifiedAt ? ' · Alerte envoyée' : ''}
                                </p>
                                <p className="text-xs text-[#5C534A] [overflow-wrap:anywhere]">
                                  {buildExclusiveArticleSummary(item, 130)}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedItemIds((prev) => ({ ...prev, [item.id]: true }))
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FFFDF9] text-xs font-semibold text-[#21463A] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Modifier</span>
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveItem(idx, -1)}
                                className="w-8 h-8 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                                title="Monter"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === activeDraft.items.length - 1}
                                onClick={() => handleMoveItem(idx, 1)}
                                className="w-8 h-8 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                                title="Descendre"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id)}
                                className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#B82E3D] flex items-center justify-center cursor-pointer"
                                title="Supprimer cet article"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={item.id}
                          className="p-4 sm:p-5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-4 min-w-0"
                        >
                          {/* Item top bar */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE2D6]">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-[#7D746A] tabular-nums">
                                #{idx + 1}
                              </span>
                              <select
                                value={item.kind}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, {
                                    kind: e.target.value as MailClubExclusiveItemKind,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-semibold text-[#1E1B18]"
                              >
                                <option value="visual">Visuel exclusif</option>
                                <option value="info">Info &amp; coulisses</option>
                                <option value="bonus">Bonus / Lien</option>
                              </select>

                              <select
                                value={item.audience}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, {
                                    audience: e.target.value as MailClubExclusiveAudience,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs font-medium text-[#5C534A]"
                              >
                                <option value="all">Tous les membres Mail Club</option>
                                <option value="voyageur">Formule Voyageur (+ Résident)</option>
                                <option value="resident">Formule Résident uniquement</option>
                              </select>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedItemIds((prev) => ({ ...prev, [item.id]: false }))
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#5C534A] inline-flex items-center gap-1 cursor-pointer"
                                title="Replier cet article"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                                <span>Replier</span>
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveItem(idx, -1)}
                                className="w-8 h-8 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                                title="Monter"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === activeDraft.items.length - 1}
                                onClick={() => handleMoveItem(idx, 1)}
                                className="w-8 h-8 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                                title="Descendre"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id)}
                                className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#B82E3D] flex items-center justify-center cursor-pointer"
                                title="Supprimer cet élément"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Content body: wide rich editor for text blocks, split layout for visuals */}
                          <div
                            className={
                              showImageBlock
                                ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start min-w-0'
                                : 'space-y-3 min-w-0'
                            }
                          >
                            {showImageBlock && (
                              <div className="lg:col-span-4 space-y-2 min-w-0">
                                {item.imageUrl ? (
                                  <div className="relative rounded-xl overflow-hidden border border-[#E5DDD0] bg-white aspect-[4/3]">
                                    <img
                                      src={item.imageUrl}
                                      alt={item.title}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateItem(item.id, { imageUrl: '' })}
                                      className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-black/75 hover:bg-black text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      Retirer
                                    </button>
                                  </div>
                                ) : (
                                  <label className="flex flex-col items-center justify-center gap-1.5 p-5 rounded-xl border border-dashed border-[#C9BEA9] bg-white hover:bg-[#FFFDF9] text-center cursor-pointer transition-colors">
                                    {uploadingItemId === item.id ? (
                                      <Loader2 className="w-5 h-5 animate-spin text-[#B82E3D]" />
                                    ) : (
                                      <Upload className="w-5 h-5 text-[#21463A]" />
                                    )}
                                    <span className="text-xs font-semibold text-[#1E1B18]">
                                      Ajouter une image
                                    </span>
                                    <span className="text-[11px] text-[#7D746A]">
                                      Compressée auto (JPG/PNG/WebP)
                                    </span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) void handleUploadImage(item.id, f);
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                )}
                                <input
                                  type="url"
                                  value={item.imageUrl?.startsWith('data:') ? '' : item.imageUrl || ''}
                                  onChange={(e) =>
                                    handleUpdateItem(item.id, { imageUrl: e.target.value })
                                  }
                                  placeholder="Ou coller une URL d’image (https://...)"
                                  className="w-full px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                                />
                              </div>
                            )}

                            <div className={`${showImageBlock ? 'lg:col-span-8' : ''} space-y-3 min-w-0`}>
                              <input
                                type="text"
                                maxLength={140}
                                value={item.title}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, { title: e.target.value })
                                }
                                placeholder="Titre de l’article *"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC2] bg-white text-sm font-bold text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                              />

                              <input
                                type="text"
                                maxLength={240}
                                value={item.summary || ''}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, { summary: e.target.value })
                                }
                                placeholder="Résumé affiché dans le blog avant de cliquer (facultatif — auto-généré sinon)"
                                className="w-full px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#37322D] focus:border-[#21463A] focus:outline-none"
                              />

                              <RichTextEditor
                                value={item.description || ''}
                                onChange={(val) => handleUpdateItem(item.id, { description: val })}
                                rows={isVisual ? 4 : 6}
                                maxLength={4000}
                                placeholder="Rédige ton article complet ici (visible quand le membre clique sur l’article dans le blog)..."
                              />

                              {/* Optional inline toggles for adding image/button without visual clutter */}
                              {(!showImageBlock || !showLinkBlock) && (
                                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                                  {!showImageBlock && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenImagePanelIds((prev) => ({
                                          ...prev,
                                          [item.id]: true,
                                        }))
                                      }
                                      className="text-xs font-semibold text-[#21463A] hover:text-[#B82E3D] inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <ImageIcon className="w-3.5 h-3.5" />
                                      <span>Joindre une photo (facultatif)</span>
                                    </button>
                                  )}
                                  {!showLinkBlock && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenLinkPanelIds((prev) => ({
                                          ...prev,
                                          [item.id]: true,
                                        }))
                                      }
                                      className="text-xs font-semibold text-[#21463A] hover:text-[#B82E3D] inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <Link2 className="w-3.5 h-3.5" />
                                      <span>Ajouter un bouton lien (facultatif)</span>
                                    </button>
                                  )}
                                </div>
                              )}

                              {showLinkBlock && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                                  <input
                                    type="url"
                                    maxLength={500}
                                    value={item.linkUrl || ''}
                                    onChange={(e) =>
                                      handleUpdateItem(item.id, { linkUrl: e.target.value })
                                    }
                                    placeholder="URL du bouton bonus (https://...)"
                                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                                  />
                                  <input
                                    type="text"
                                    maxLength={80}
                                    value={item.linkLabel || ''}
                                    onChange={(e) =>
                                      handleUpdateItem(item.id, { linkLabel: e.target.value })
                                    }
                                    placeholder="Texte du bouton (ex : Télécharger le fond d’écran)"
                                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                                  />
                                </div>
                              )}

                              {/* Scheduling / Delayed Publish Controls */}
                              <div className="pt-2.5 border-t border-[#EAE2D6] space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[11px] font-semibold text-[#5C534A] inline-flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-[#21463A]" />
                                    <span>Moment de publication</span>
                                  </span>
                                  <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#EFE8DC] border border-[#DFD6C7]">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateItem(item.id, {
                                          scheduledPublishAt: undefined,
                                        })
                                      }
                                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                        !item.scheduledPublishAt ||
                                        item.scheduledPublishAt <= Date.now()
                                          ? 'bg-white text-[#21463A] shadow-2xs'
                                          : 'text-[#5C534A] hover:text-[#1E1B18]'
                                      }`}
                                    >
                                      Publier dès mise en ligne
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateItem(item.id, {
                                          scheduledPublishAt:
                                            item.scheduledPublishAt &&
                                            item.scheduledPublishAt > Date.now()
                                              ? item.scheduledPublishAt
                                              : getDefaultScheduledTimestamp(),
                                        })
                                      }
                                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                        Boolean(
                                          item.scheduledPublishAt &&
                                            item.scheduledPublishAt > Date.now()
                                        )
                                          ? 'bg-white text-[#8A4F09] shadow-2xs'
                                          : 'text-[#5C534A] hover:text-[#1E1B18]'
                                      }`}
                                    >
                                      Programmer pour plus tard
                                    </button>
                                  </div>
                                </div>

                                {Boolean(item.scheduledPublishAt) && (
                                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 bg-white border border-[#E5DDD0] rounded-xl p-2.5">
                                    <input
                                      type="datetime-local"
                                      value={toDateTimeLocalInputValue(item.scheduledPublishAt)}
                                      min={toDateTimeLocalInputValue(Date.now())}
                                      onChange={(e) => {
                                        const parsedTs = fromDateTimeLocalInputValue(e.target.value);
                                        handleUpdateItem(item.id, {
                                          scheduledPublishAt: parsedTs,
                                        });
                                      }}
                                      className="px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-[#FAF7F2] text-xs font-semibold text-[#1E1B18] focus:border-[#21463A] focus:outline-none"
                                    />
                                    <p className="text-[11px] text-[#5C534A] leading-snug">
                                      {item.scheduledPublishAt &&
                                      item.scheduledPublishAt >= activeDisappearanceTs ? (
                                        <span className="text-[#B82E3D] font-semibold">
                                          Attention : cette date dépasse la disparition de l’édition (
                                          {activeLifecycle.disappearanceDateLabel}). Choisis une date
                                          avant le {activeLifecycle.disappearanceDateLabel}.
                                        </span>
                                      ) : item.scheduledPublishAt &&
                                        item.scheduledPublishAt > Date.now() ? (
                                        <>
                                          Visible automatiquement le{' '}
                                          <strong className="text-[#8A4F09]">
                                            {formatFrenchDateTime(item.scheduledPublishAt)}
                                          </strong>{' '}
                                          (et alerte e-mail envoyée à cette date) · Disparaît le{' '}
                                          {activeLifecycle.disappearanceDateLabel}.
                                        </>
                                      ) : (
                                        <>
                                          Date déjà passée : sera visible dès la publication de
                                          l’édition.
                                        </>
                                      )}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add more content buttons right after the last item */}
                  {activeDraft.items.length < 12 && (
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-[#6E655B]">
                        Ajouter un autre bloc à cette édition :
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAddItem('visual')}
                          className="px-3.5 py-2 rounded-xl bg-[#FDF2F4] hover:bg-[#FCE4E8] border border-[#F3C6CE] text-[#B82E3D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Visuel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddItem('info')}
                          className="px-3.5 py-2 rounded-xl bg-[#EEF6F3] hover:bg-[#E0EFEA] border border-[#C5DDD4] text-[#21463A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <Info className="w-3.5 h-3.5" />
                          <span>Info / Coulisses</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddItem('bonus')}
                          className="px-3.5 py-2 rounded-xl bg-[#FFF8EB] hover:bg-[#FEF0D4] border border-[#E5C98B] text-[#8A4F09] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <Gift className="w-3.5 h-3.5" />
                          <span>Bonus / Lien</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* BOTTOM ACTION BAR (Publish / Notify / Preview / Clear / Save placed logically BELOW the content!) */}
          <div className="sticky bottom-3 z-20 bg-white/95 backdrop-blur-sm border border-[#D6CEC2] rounded-2xl px-4 sm:px-5 py-3.5 shadow-lg space-y-2.5">
            {selectedSlot === 'current' && hasScheduledFutureItems && !activeDraft.published && (
              <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950">
                Pense à cocher <strong>« Publier aux membres »</strong> avant d’enregistrer pour que tes
                news programmées se publient automatiquement à la date prévue (elles resteront bien
                masquées d’ici là).
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={activeDraft.published}
                    onChange={(e) =>
                      setActiveDraft((prev) => ({ ...prev, published: e.target.checked }))
                    }
                    className="rounded accent-[#21463A] w-4 h-4 cursor-pointer"
                  />
                  <span>
                    {selectedSlot === 'next' ? 'Prêt pour le 1er du mois' : 'Publier aux membres'}
                  </span>
                </label>

                {selectedSlot === 'current' && activeDraft.published && (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#37322D] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={notifySubscribersOnPublish}
                      onChange={(e) => setNotifySubscribersOnPublish(e.target.checked)}
                      className="rounded accent-[#B82E3D] w-4 h-4 cursor-pointer"
                    />
                    <Mail className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                    <span>Prévenir les abonnés concernés par e-mail (nouveautés uniquement)</span>
                  </label>
                )}

                {isDirty && (
                  <span className="text-xs text-[#B82E3D] font-medium">
                    · Modifications non enregistrées
                  </span>
                )}
              </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => setShowPreviewModal(true)}
                className="px-3.5 py-2 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#21463A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Aperçu client</span>
              </button>

              {(selectedSlot === 'current' ? existsInDb.current : existsInDb.next) &&
                (confirmClearSlot === selectedSlot ? (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-rose-300 bg-rose-50">
                    <span className="text-xs font-semibold text-[#B82E3D] whitespace-nowrap">
                      Supprimer {activeDraft.monthLabel} ?
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleClearMonth()}
                      disabled={saving}
                      className="px-2.5 py-1 rounded-lg bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-semibold cursor-pointer"
                    >
                      Oui
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearSlot(null)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#D6CEC2] text-[#5C534A] text-xs font-semibold cursor-pointer"
                    >
                      Non
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearSlot(selectedSlot)}
                    disabled={saving}
                    className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-[#B82E3D] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Vider</span>
                  </button>
                ))}

              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Enregistrer</span>
              </button>
            </div>
            </div>
          </div>
        </div>
      )}

      {showPreviewModal && (
        <MailClubExclusiveModal
          exclusive={activeDraft}
          visibleItems={activeDraft.items.filter((i) => i.title.trim().length > 0)}
          initialItemId={previewInitialItemId}
          onClose={() => {
            setShowPreviewModal(false);
            setPreviewInitialItemId(null);
          }}
          isPreview
        />
      )}
    </div>
  );
};
