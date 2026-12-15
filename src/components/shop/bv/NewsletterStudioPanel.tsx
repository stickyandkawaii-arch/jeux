import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Braces,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Gift,
  Image as ImageIcon,
  Mail,
  Monitor,
  Newspaper,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  NewsletterCampaignType,
  NewsletterHighlightCard,
  ShopNewsletterCampaign,
  ShopNewsletterSubscriber,
  ShopProduct,
  ShopStoreSettings,
} from '../../../types';
import {
  NEWSLETTER_SHOP_THEME_ORDER,
  NEWSLETTER_THEME_PALETTES,
  NEWSLETTER_TYPE_META,
  buildNewsletterCampaignHtml,
  buildNewsletterJsonTemplate,
  createNewsletterPresetCampaign,
  parseNewsletterFromJson,
  serializeNewsletterCampaignToJson,
} from '../../../utils/newsletterHtmlBuilder';
import { normalizeSiteThemeMode } from '../../../utils/siteTheme';
import { formatPriceCents } from '../../../data/defaultShopSettings';

export interface BrevoStatusSnapshot {
  loading: boolean;
  configured: boolean;
  connected: boolean;
  accountEmail?: string;
  companyName?: string;
  activeListId?: number | null;
  lists?: Array<{ id: number; name: string; totalSubscribers: number }>;
  senders?: Array<{ id: number; name: string; email: string; active: boolean }>;
  defaultSenderEmail?: string;
  defaultSenderName?: string;
  message?: string;
}

interface NewsletterStudioPanelProps {
  products: ShopProduct[];
  subscribers: ShopNewsletterSubscriber[];
  settings?: ShopStoreSettings;
  adminEmail: string;
  brevoStatus: BrevoStatusSnapshot;
  onRefreshBrevoStatus: () => Promise<void> | void;
  showToast: (msg: string) => void;
}

const TYPE_ICONS: Record<NewsletterCampaignType, React.ReactNode> = {
  news: <Newspaper className="w-4 h-4" />,
  products: <ShoppingBag className="w-4 h-4" />,
  promo: <Tag className="w-4 h-4" />,
  mail_club: <Mail className="w-4 h-4" />,
  seasonal: <Gift className="w-4 h-4" />,
};

export const NewsletterStudioPanel: React.FC<NewsletterStudioPanelProps> = ({
  products,
  subscribers,
  settings,
  adminEmail,
  brevoStatus,
  onRefreshBrevoStatus,
  showToast,
}) => {
  const [campaigns, setCampaigns] = useState<ShopNewsletterCampaign[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [draft, setDraft] = useState<ShopNewsletterCampaign>(() =>
    createNewsletterPresetCampaign('news', products, settings)
  );
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [productSearch, setProductSearch] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);

  // JSON extraction & import states
  const [jsonToolType, setJsonToolType] = useState<NewsletterCampaignType | 'current'>('news');
  const [showJsonImportPanel, setShowJsonImportPanel] = useState(false);
  const [jsonInputText, setJsonInputText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  // Send states
  const [sendTargetMode, setSendTargetMode] = useState<'brevo_campaign' | 'subscribers_batch'>(
    'brevo_campaign'
  );
  const [selectedListIds, setSelectedListIds] = useState<number[]>([]);
  const [senderEmail, setSenderEmail] = useState(
    brevoStatus.defaultSenderEmail || 'contact@stickyandkawaii.eu'
  );
  const [senderName, setSenderName] = useState(brevoStatus.defaultSenderName || 'Sticky & Kawaii');
  const [testEmail, setTestEmail] = useState(adminEmail || 'stickyandkawaii@gmail.com');
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingCampaign, setSendingCampaign] = useState(false);
  const [confirmRealSend, setConfirmRealSend] = useState<'send_now' | 'brevo_draft' | null>(null);
  const [testFeedback, setTestFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [brevoEvents, setBrevoEvents] = useState<
    Array<{
      date: string;
      email: string;
      from: string;
      subject: string;
      event: string;
      reason?: string;
      messageId: string;
    }>
  >([]);
  const [brevoDomains, setBrevoDomains] = useState<
    Array<{ domainName: string; authenticated: boolean; verified: boolean }>
  >([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const activeSubscribers = useMemo(
    () => subscribers.filter((s) => s.status === 'subscribed'),
    [subscribers]
  );

  // Sync defaults from Brevo status once loaded (and auto-heal stale/removed senders)
  useEffect(() => {
    if (brevoStatus.activeListId && selectedListIds.length === 0) {
      setSelectedListIds([brevoStatus.activeListId]);
    } else if (
      brevoStatus.lists &&
      brevoStatus.lists.length > 0 &&
      selectedListIds.length === 0
    ) {
      setSelectedListIds([brevoStatus.lists[0].id]);
    }
    if (brevoStatus.senders && brevoStatus.senders.length > 0) {
      const activeSender =
        brevoStatus.senders.find((s) => s.active) || brevoStatus.senders[0];
      const currentMatchesBrevo = brevoStatus.senders.some(
        (s) => s.email.toLowerCase() === senderEmail.trim().toLowerCase()
      );
      if (activeSender?.email) {
        setSenderEmail((prev) => {
          const prevClean = prev.trim().toLowerCase();
          const prevValid = brevoStatus.senders!.some(
            (s) => s.email.toLowerCase() === prevClean && s.active
          );
          if (!prevClean || !prevValid) {
            return activeSender.email;
          }
          return prev;
        });
        if (activeSender.name && !currentMatchesBrevo) {
          setSenderName(activeSender.name);
        } else if (activeSender.name) {
          setSenderName((prev) =>
            prev === 'Sticky & Kawaii' || !prev ? activeSender.name : prev
          );
        }
      }
    } else if (brevoStatus.defaultSenderEmail) {
      setSenderEmail((prev) => prev || brevoStatus.defaultSenderEmail || 'contact@stickyandkawaii.eu');
    }
  }, [
    brevoStatus.activeListId,
    brevoStatus.lists,
    brevoStatus.senders,
    brevoStatus.defaultSenderEmail,
    selectedListIds.length,
    senderEmail,
  ]);

  const LOCAL_CAMPAIGNS_STORAGE_KEY = 'sk_newsletter_campaigns_v1';

  const readLocalCampaigns = (): ShopNewsletterCampaign[] => {
    try {
      const raw = localStorage.getItem(LOCAL_CAMPAIGNS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const writeLocalCampaigns = (items: ShopNewsletterCampaign[]) => {
    try {
      localStorage.setItem(LOCAL_CAMPAIGNS_STORAGE_KEY, JSON.stringify(items.slice(0, 30)));
    } catch {
      // ignore storage quota errors
    }
  };

  const loadCampaigns = async () => {
    setLoadingCampaigns(true);
    const localItems = readLocalCampaigns();
    try {
      const res = await fetch('/api/shop/newsletter-campaigns');
      const data = await res.json().catch(() => ({}));
      const serverItems: ShopNewsletterCampaign[] = Array.isArray(data?.campaigns) ? data.campaigns : [];
      const mergedMap = new Map<string, ShopNewsletterCampaign>();
      [...serverItems, ...localItems].forEach((c) => {
        if (!c || !c.id) return;
        const existing = mergedMap.get(c.id);
        if (!existing || (c.updatedAt || 0) > (existing.updatedAt || 0)) {
          mergedMap.set(c.id, c);
        }
      });
      setCampaigns(
        Array.from(mergedMap.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      );
    } catch {
      setCampaigns(localItems);
    } finally {
      setLoadingCampaigns(false);
    }
  };

  useEffect(() => {
    void loadCampaigns();
  }, []);

  const previewHtml = useMemo(
    () =>
      buildNewsletterCampaignHtml(draft, products, {
        isPreview: true,
        recipientFirstName: 'Karine',
      }),
    [draft, products]
  );

  const exportEmailHtml = useMemo(
    () =>
      buildNewsletterCampaignHtml(draft, products, {
        isPreview: false,
      }),
    [draft, products]
  );

  const activeProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products
      .filter((p) => p.status === 'active')
      .filter((p) => (!q ? true : `${p.name} ${p.category}`.toLowerCase().includes(q)));
  }, [products, productSearch]);

  const handleApplyPresetType = (type: NewsletterCampaignType) => {
    const preset = createNewsletterPresetCampaign(type, products, settings);
    setDraft((prev) => ({
      ...preset,
      id: prev.status === 'draft' ? prev.id : preset.id,
      senderEmail,
      senderName,
      brevoListIds: selectedListIds,
    }));
    setJsonToolType(type);
    setConfirmRealSend(null);
    setSendFeedback(null);
    showToast(`Modèle « ${NEWSLETTER_TYPE_META[type].shortLabel} » préparé.`);
  };

  const getJsonPayloadStringForTarget = (target: NewsletterCampaignType | 'current'): string => {
    const payload =
      target === 'current'
        ? serializeNewsletterCampaignToJson(draft)
        : buildNewsletterJsonTemplate(target, products, settings);
    return JSON.stringify(payload, null, 2);
  };

  const handleDownloadJsonTemplate = (target: NewsletterCampaignType | 'current') => {
    const jsonString = getJsonPayloadStringForTarget(target);
    const slug = target === 'current' ? `campagne-${draft.type}` : `modele-${target}`;
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `newsletter-${slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(
      target === 'current'
        ? 'JSON de la campagne actuelle téléchargé.'
        : `Modèle JSON « ${NEWSLETTER_TYPE_META[target].shortLabel} » téléchargé.`
    );
  };

  const handleCopyJsonTemplate = async (target: NewsletterCampaignType | 'current') => {
    const jsonString = getJsonPayloadStringForTarget(target);
    try {
      await navigator.clipboard.writeText(jsonString);
      showToast(
        target === 'current'
          ? 'JSON de la campagne actuelle copié.'
          : `Modèle JSON « ${NEWSLETTER_TYPE_META[target].shortLabel} » copié.`
      );
    } catch {
      setJsonInputText(jsonString);
      setShowJsonImportPanel(true);
      showToast('JSON affiché dans la zone d’édition ci-dessous.');
    }
  };

  const applyImportedJsonString = (rawJson: string) => {
    setJsonError(null);
    try {
      const result = parseNewsletterFromJson(rawJson, draft, products, settings);
      setDraft({
        ...result.campaign,
        senderEmail: result.senderEmail || senderEmail,
        senderName: result.senderName || senderName,
        brevoListIds: selectedListIds,
      });
      if (result.senderName) setSenderName(result.senderName);
      if (result.senderEmail) setSenderEmail(result.senderEmail);
      setJsonToolType(result.campaign.type);
      setConfirmRealSend(null);
      setSendFeedback(null);
      setShowJsonImportPanel(false);
      showToast(
        `Champs remplis depuis le JSON (${NEWSLETTER_TYPE_META[result.campaign.type].shortLabel}).`
      );
    } catch (err: any) {
      setJsonError(err?.message || 'Impossible de lire ce JSON.');
    }
  };

  const handleJsonFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setJsonInputText(text);
      applyImportedJsonString(text);
    } catch {
      setJsonError('Impossible de lire ce fichier JSON.');
      setShowJsonImportPanel(true);
    }
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    try {
      const toSave: ShopNewsletterCampaign = {
        ...draft,
        senderEmail,
        senderName,
        brevoListIds: selectedListIds,
        updatedAt: Date.now(),
      };
      const nextLocal = [toSave, ...readLocalCampaigns().filter((c) => c.id !== toSave.id)];
      writeLocalCampaigns(nextLocal);
      const res = await fetch('/api/shop/newsletter-campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaign: toSave }),
      });
      if (!res.ok) throw new Error('Erreur sauvegarde brouillon');
      setDraft(toSave);
      await loadCampaigns();
      showToast('Brouillon de newsletter enregistré.');
    } catch (err: any) {
      showToast(err?.message || 'Brouillon sauvegardé localement.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    try {
      writeLocalCampaigns(readLocalCampaigns().filter((c) => c.id !== id));
      await fetch(`/api/shop/newsletter-campaigns/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
      showToast('Brouillon supprimé.');
    } catch {
      showToast('Erreur lors de la suppression.');
    }
  };

  const fetchBrevoEvents = async (targetEmail?: string) => {
    setLoadingEvents(true);
    try {
      const qs = new URLSearchParams({ limit: '8' });
      if (targetEmail && targetEmail.includes('@')) {
        qs.set('email', targetEmail.trim().toLowerCase());
      }
      const res = await fetch(`/api/shop/brevo-events?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data?.events)) {
        setBrevoEvents(data.events);
      }
      if (Array.isArray(data?.domains)) {
        setBrevoDomains(data.domains);
      }
    } catch {
      // ignore
    } finally {
      setLoadingEvents(false);
    }
  };

  useEffect(() => {
    if (brevoStatus.connected) {
      void fetchBrevoEvents();
    }
  }, [brevoStatus.connected]);

  const effectiveSenderEmail = useMemo(() => {
    if (brevoStatus.senders && brevoStatus.senders.length > 0) {
      const matched = brevoStatus.senders.find(
        (s) => s.email.toLowerCase() === senderEmail.trim().toLowerCase() && s.active
      );
      if (matched) return matched.email;
      const firstActive = brevoStatus.senders.find((s) => s.active) || brevoStatus.senders[0];
      if (firstActive?.email) return firstActive.email;
    }
    return senderEmail.trim() || brevoStatus.defaultSenderEmail || 'contact@stickyandkawaii.eu';
  }, [brevoStatus.senders, brevoStatus.defaultSenderEmail, senderEmail]);

  const handleSendTest = async () => {
    const target = testEmail.trim();
    if (!target || !target.includes('@')) {
      setTestFeedback({ type: 'error', text: 'Saisis une adresse e-mail de test valide.' });
      return;
    }
    setSendingTest(true);
    setTestFeedback(null);
    try {
      const res = await fetch('/api/shop/brevo-newsletter/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'test',
          campaignId: draft.id,
          campaignName: draft.name,
          subject: draft.subject,
          previewText: draft.previewText,
          htmlContent: exportEmailHtml,
          senderEmail: effectiveSenderEmail,
          senderName,
          listIds: selectedListIds,
          testEmail: target,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.senderEmail && data.senderEmail !== senderEmail) {
        setSenderEmail(data.senderEmail);
      }
      if (!res.ok || !data?.success) {
        void fetchBrevoEvents(target);
        throw new Error(data?.error || 'Échec de l’envoi test Brevo.');
      }
      const usedSender = String(data?.senderEmail || effectiveSenderEmail);
      const lowerTarget = target.toLowerCase();
      const isSelfGmail =
        lowerTarget.endsWith('@gmail.com') &&
        usedSender.toLowerCase().endsWith('@gmail.com');
      const isMicrosoftInbox =
        lowerTarget.endsWith('@hotmail.com') ||
        lowerTarget.endsWith('@hotmail.fr') ||
        lowerTarget.endsWith('@outlook.com') ||
        lowerTarget.endsWith('@outlook.fr') ||
        lowerTarget.endsWith('@live.fr') ||
        lowerTarget.endsWith('@live.com');
      const statusLabel =
        data?.deliveryStatus === 'delivered' ? 'Confirmé livré par Brevo' : 'Accepté par Brevo';
      const fallbackNote = data?.usedLogoFallback
        ? ' (Logo JPG utilisé automatiquement pour ce test car le PNG transparent n’est pas encore republié sur stickyandkawaii.eu.)'
        : '';
      setTestFeedback({
        type: 'success',
        text: (isSelfGmail
          ? `${statusLabel} vers ${target} depuis ${usedSender}. Comme l’expéditeur est en @gmail.com, vérifie « Promotions » ou « Tous les messages » dans Gmail.`
          : isMicrosoftInbox
          ? `${statusLabel} vers ${target} depuis ${usedSender}. Astuce Hotmail/Outlook : si les images restent masquées sur le 1er envoi depuis un nouveau domaine, clique sur « Afficher le contenu bloqué » dans Outlook.`
          : `${statusLabel} vers ${target} depuis ${usedSender} (ID : ${data.messageId || 'OK'}).`) + fallbackNote,
      });
      showToast(`Test envoyé à ${target}.`);
      void fetchBrevoEvents(target);
      window.setTimeout(() => {
        void fetchBrevoEvents(target);
      }, 2500);
    } catch (err: any) {
      setTestFeedback({
        type: 'error',
        text: err?.message || 'Impossible d’envoyer le test Brevo.',
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleExecuteSend = async (asBrevoDraft: boolean) => {
    setSendingCampaign(true);
    setSendFeedback(null);
    setConfirmRealSend(null);
    try {
      // Save latest campaign content first
      await fetch('/api/shop/newsletter-campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaign: {
            ...draft,
            senderEmail,
            senderName,
            brevoListIds: selectedListIds,
            updatedAt: Date.now(),
          },
        }),
      });

      const payload: Record<string, any> = {
        mode: sendTargetMode,
        campaignId: draft.id,
        campaignName: draft.name || draft.subject,
        subject: draft.subject,
        previewText: draft.previewText,
        htmlContent: exportEmailHtml,
        senderEmail: effectiveSenderEmail,
        senderName,
        saveAsBrevoDraft: asBrevoDraft,
      };

      if (sendTargetMode === 'brevo_campaign') {
        payload.listIds = selectedListIds;
        if (scheduleEnabled && scheduleAt && !asBrevoDraft) {
          payload.scheduleAt = scheduleAt;
        }
      } else {
        payload.subscribers = activeSubscribers.map((s) => ({
          email: s.email,
          firstName: s.firstName,
          status: s.status,
        }));
      }

      const res = await fetch('/api/shop/brevo-newsletter/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Erreur lors de l’envoi via Brevo.');
      }

      await loadCampaigns();
      if (sendTargetMode === 'brevo_campaign') {
        const msg = asBrevoDraft
          ? `Campagne créée en brouillon dans ton compte Brevo (#${data.brevoCampaignId}).`
          : scheduleEnabled && scheduleAt
          ? `Campagne programmée dans Brevo (#${data.brevoCampaignId}) pour le ${new Date(scheduleAt).toLocaleString('fr-FR')}.`
          : `Newsletter envoyée avec succès via Brevo (#${data.brevoCampaignId}) !`;
        setSendFeedback({ type: 'success', text: msg });
        showToast(msg);
      } else {
        const msg = `Newsletter envoyée via Brevo à ${data.sentCount} abonné(s) actif(s)${
          data.failedCount ? ` (${data.failedCount} échec(s))` : ''
        }.`;
        setSendFeedback({ type: 'success', text: msg });
        showToast(msg);
      }
    } catch (err: any) {
      setSendFeedback({
        type: 'error',
        text: err?.message || 'Erreur lors de l’envoi Brevo.',
      });
    } finally {
      setSendingCampaign(false);
    }
  };

  const toggleProductSelection = (productId: string) => {
    setDraft((prev) => {
      const exists = prev.selectedProductIds.includes(productId);
      const nextIds = exists
        ? prev.selectedProductIds.filter((id) => id !== productId)
        : prev.selectedProductIds.length >= 6
        ? prev.selectedProductIds
        : [...prev.selectedProductIds, productId];
      return {
        ...prev,
        showProductsSection: nextIds.length > 0 ? true : prev.showProductsSection,
        selectedProductIds: nextIds,
      };
    });
  };

  const applyStorePromoCode = (code: string) => {
    const found = (settings?.promoCodes || []).find((c) => c.code === code);
    if (!found) return;
    const promoType = found.discountType || found.type;
    const title =
      promoType === 'percent'
        ? `-${found.value}% sur toute ta commande`
        : `${formatPriceCents(found.value)} offerts sur ta commande`;
    setDraft((prev) => ({
      ...prev,
      showPromoSection: true,
      promoBadge: 'Code Privilège',
      promoCode: found.code,
      promoTitle: title,
      promoDescription:
        found.minSubtotalCents && found.minSubtotalCents > 0
          ? `Valable dès ${formatPriceCents(found.minSubtotalCents)} d’achats.`
          : 'À saisir directement dans ton panier.',
    }));
  };

  const addHighlightCard = () => {
    const next: NewsletterHighlightCard = {
      id: `hl_${Date.now()}`,
      eyebrow: 'À l’atelier',
      title: 'Nouveau titre d’encart',
      body: 'Décris ici ta nouveauté, une date de salon ou une astuce.',
      linkLabel: 'En savoir plus →',
      linkUrl: 'https://stickyandkawaii.eu/boutique',
    };
    setDraft((prev) => ({
      ...prev,
      showHighlightsSection: true,
      highlights: [...(prev.highlights || []), next],
    }));
  };

  const updateHighlightCard = (id: string, patch: Partial<NewsletterHighlightCard>) => {
    setDraft((prev) => ({
      ...prev,
      highlights: (prev.highlights || []).map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  };

  const removeHighlightCard = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      highlights: (prev.highlights || []).filter((h) => h.id !== id),
    }));
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(exportEmailHtml);
      showToast('Code HTML complet copié dans le presse-papiers.');
    } catch {
      showToast('Impossible de copier automatiquement.');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TYPE PRESET SELECTOR + SAVED CAMPAIGNS BAR */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#21463A]">
              Studio Newsletter &amp; Envoi Brevo
            </h2>
            <p className="text-xs text-[#5C534A] mt-0.5">
              Choisis un modèle prêt à l’emploi, personnalise tes blocs et prévisualise le rendu exact avant d’envoyer avec ton compte Brevo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={savingDraft}
              className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingDraft ? 'Enregistrement…' : 'Sauvegarder brouillon'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleApplyPresetType(draft.type)}
              className="px-4 py-2 rounded-xl bg-[#1E1B18] hover:bg-[#3A342E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nouvelle campagne</span>
            </button>
          </div>
        </div>

        {/* 5 Newsletter Templates + per-type JSON extraction */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {(Object.keys(NEWSLETTER_TYPE_META) as NewsletterCampaignType[]).map((typeKey) => {
            const meta = NEWSLETTER_TYPE_META[typeKey];
            const isSelected = draft.type === typeKey;
            return (
              <div
                key={typeKey}
                className={`rounded-2xl border transition-colors flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#EEF6F3] border-[#21463A] text-[#1A3B30]'
                    : 'bg-[#FAF7F2] border-[#E5DDD0] hover:bg-white text-[#1E1B18]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleApplyPresetType(typeKey)}
                  className="text-left p-3.5 cursor-pointer flex-1 flex flex-col justify-between gap-2 w-full"
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span
                      className={`w-8 h-8 rounded-xl inline-flex items-center justify-center ${
                        isSelected ? 'bg-[#21463A] text-white' : 'bg-white text-[#21463A] border border-[#E5DDD0]'
                      }`}
                    >
                      {TYPE_ICONS[typeKey]}
                    </span>
                    {isSelected && (
                      <span className="text-[11px] font-bold text-[#21463A]">Actif</span>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-snug">{meta.shortLabel}</p>
                    <p className="text-[11px] text-[#5C534A] leading-snug mt-0.5 line-clamp-2">
                      {meta.description}
                    </p>
                  </div>
                </button>
                <div className="px-3 py-2 border-t border-[#E5DDD0]/80 flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDownloadJsonTemplate(typeKey)}
                    className="text-[11px] font-bold text-[#21463A] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    title={`Télécharger le modèle JSON ${meta.shortLabel}`}
                  >
                    <Download className="w-3 h-3" />
                    <span>Extraire JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyJsonTemplate(typeKey)}
                    className="p-1 rounded-lg text-[#5C534A] hover:text-[#1E1B18] hover:bg-white/80 cursor-pointer"
                    title={`Copier le modèle JSON ${meta.shortLabel}`}
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* JSON Extraction (by Type) & JSON Import Bar */}
        <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E1B18] whitespace-nowrap">
                <Braces className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Créer ou extraire en JSON :</span>
              </span>
              <select
                value={jsonToolType}
                onChange={(e) => setJsonToolType(e.target.value as NewsletterCampaignType | 'current')}
                aria-label="Type de newsletter pour l'extraction JSON"
                className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
              >
                {(Object.keys(NEWSLETTER_TYPE_META) as NewsletterCampaignType[]).map((typeKey) => (
                  <option key={typeKey} value={typeKey}>
                    Modèle · {NEWSLETTER_TYPE_META[typeKey].shortLabel}
                  </option>
                ))}
                <option value="current">Campagne actuellement ouverte</option>
              </select>
              <button
                type="button"
                onClick={() => handleDownloadJsonTemplate(jsonToolType)}
                className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Télécharger JSON</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyJsonTemplate(jsonToolType)}
                className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-semibold text-[#5C534A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copier JSON</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={jsonFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleJsonFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => jsonFileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-[#21463A]" />
                <span>Importer fichier .json</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowJsonImportPanel((v) => !v);
                  setJsonError(null);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  showJsonImportPanel
                    ? 'bg-[#21463A] text-white'
                    : 'bg-[#1E1B18] hover:bg-[#3A342E] text-white'
                }`}
              >
                <Braces className="w-3.5 h-3.5" />
                <span>{showJsonImportPanel ? 'Fermer l’éditeur JSON' : 'Coller un JSON'}</span>
              </button>
            </div>
          </div>

          {showJsonImportPanel && (
            <div className="pt-2 border-t border-[#E5DDD0] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#5C534A]">
                  Colle ton JSON ci-dessous pour remplir automatiquement tous les champs et mettre à jour l’aperçu.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setJsonInputText(getJsonPayloadStringForTarget(jsonToolType));
                    setJsonError(null);
                  }}
                  className="text-xs font-bold text-[#21463A] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Pré-remplir avec la structure sélectionnée
                </button>
              </div>
              <textarea
                rows={8}
                value={jsonInputText}
                onChange={(e) => {
                  setJsonInputText(e.target.value);
                  if (jsonError) setJsonError(null);
                }}
                placeholder={'{\n  "type": "products",\n  "visualTheme": "noel",\n  "subject": "...",\n  "headline": "...",\n  "introParagraph": "..."\n}'}
                className="w-full px-3 py-2.5 bg-white border border-[#D6CEC2] rounded-xl text-xs font-postal-mono select-text"
              />
              {jsonError && (
                <p className="text-xs font-semibold text-[#9E2433] bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {jsonError}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setJsonInputText('');
                    setJsonError(null);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#5C534A] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Effacer
                </button>
                <button
                  type="button"
                  onClick={() => applyImportedJsonString(jsonInputText)}
                  className="px-4 py-1.5 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Remplir les champs depuis ce JSON</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Saved Drafts & History Strip */}
        {(loadingCampaigns || campaigns.length > 0) && (
          <div className="pt-3 border-t border-[#E5DDD0] space-y-2">
            <div className="flex items-center justify-between text-xs text-[#5C534A]">
              <span className="font-semibold">
                Brouillons &amp; campagnes enregistrées ({campaigns.length})
              </span>
            </div>
            {loadingCampaigns ? (
              <p className="text-xs text-[#8E8478]">Chargement des campagnes…</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {campaigns.slice(0, 8).map((c) => {
                  const isCurrent = c.id === draft.id;
                  const statusLabel =
                    c.status === 'sent'
                      ? 'Envoyée'
                      : c.status === 'scheduled'
                      ? 'Programmée'
                      : c.status === 'brevo_draft'
                      ? 'Brouillon Brevo'
                      : 'Brouillon';
                  return (
                    <div
                      key={c.id}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${
                        isCurrent
                          ? 'bg-[#EEF6F3] border-[#21463A] text-[#1A3B30] font-semibold'
                          : 'bg-[#FAF7F2] border-[#E5DDD0] text-[#1E1B18]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDraft(c);
                          setSendFeedback(null);
                          setConfirmRealSend(null);
                        }}
                        className="text-left cursor-pointer hover:underline truncate max-w-[220px]"
                        title={c.subject}
                      >
                        {c.name || c.subject}
                      </button>
                      <span className="text-[11px] text-[#5C534A] tabular-nums">
                        · {statusLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCampaign(c.id)}
                        title="Supprimer ce brouillon"
                        className="text-[#8E8478] hover:text-[#B82E3D] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. MAIN STUDIO 2-COLUMN WORKSPACE */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.02fr_0.98fr] gap-6 items-start">
        {/* LEFT COLUMN: MODULAR COMPOSER */}
        <div className="space-y-4">
          {/* Card A: En-tête & Palette Visuelle */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                1. Visuel, Objet &amp; En-tête
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    introParagraph: p.introParagraph.includes('{prenom}')
                      ? p.introParagraph
                      : `Coucou {prenom},\n\n${p.introParagraph}`,
                  }))
                }
                className="text-xs font-semibold text-[#21463A] hover:underline cursor-pointer"
              >
                + Insérer {'{prenom}'}
              </button>
            </div>

            {/* Visual Theme Picker — synced with official shop themes */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-[#1E1B18]">
                Ambiance visuelle (thèmes de la boutique)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {NEWSLETTER_SHOP_THEME_ORDER.map((themeKey) => {
                  const pal = NEWSLETTER_THEME_PALETTES[themeKey];
                  const active = normalizeSiteThemeMode(draft.visualTheme) === themeKey;
                  const isCurrentShopTheme =
                    normalizeSiteThemeMode(settings?.siteTheme) === themeKey;
                  return (
                    <button
                      key={themeKey}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, visualTheme: themeKey }))}
                      className={`p-3 rounded-xl border text-left text-xs cursor-pointer transition-colors ${
                        active
                          ? 'border-[#1E1B18] bg-[#FAF7F2] font-bold text-[#1E1B18]'
                          : 'border-[#E5DDD0] bg-white text-[#5C534A] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1.5">
                          {pal.previewSwatches.map((hex, i) => (
                            <span
                              key={i}
                              className="w-3.5 h-3.5 rounded-sm border border-black/10"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        {isCurrentShopTheme && (
                          <span className="text-[10px] font-semibold text-[#21463A]">
                            Actif boutique
                          </span>
                        )}
                      </div>
                      <span className="block font-bold text-[#1E1B18] truncate">{pal.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Nom interne de campagne</span>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ex : Newsletter Décembre 2026"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Sur-titre (au-dessus du titre)</span>
                <input
                  type="text"
                  value={draft.eyebrow}
                  onChange={(e) => setDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                  placeholder="Ex : Gazette de l’atelier"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">Objet de l’e-mail</span>
              <input
                type="text"
                value={draft.subject}
                onChange={(e) => setDraft((p) => ({ ...p, subject: e.target.value }))}
                placeholder="Objet affiché dans la boîte mail des abonnés"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold select-text"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Pré-en-tête caché (aperçu sous l’objet dans Gmail / Apple Mail)
              </span>
              <input
                type="text"
                value={draft.previewText || ''}
                onChange={(e) => setDraft((p) => ({ ...p, previewText: e.target.value }))}
                placeholder="Courte phrase d’accroche facultative"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">Grand titre dans l’e-mail</span>
              <input
                type="text"
                value={draft.headline}
                onChange={(e) => setDraft((p) => ({ ...p, headline: e.target.value }))}
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-semibold select-text"
              />
            </label>
          </div>

          {/* Card B: Image bannière & Édito */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-4 shadow-2xs">
            <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
              2. Visuel principal &amp; Message
            </h3>

            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#5C534A]" />
                  <span>Image bannière (optionnelle — URL publique https://)</span>
                </span>
                <input
                  type="text"
                  value={draft.heroImageUrl || ''}
                  onChange={(e) => setDraft((p) => ({ ...p, heroImageUrl: e.target.value }))}
                  placeholder="https://stickyandkawaii.eu/... (ou choisis un produit ci-dessous)"
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>

              {products.some((p) => p.imageUrl) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#5C534A]">Image rapide depuis la boutique :</span>
                  {products
                    .filter((p) => p.status === 'active' && p.imageUrl)
                    .slice(0, 4)
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            heroImageUrl: p.imageUrl,
                            heroImageAlt: p.name,
                            heroImageLink: `https://stickyandkawaii.eu/produit/${encodeURIComponent(p.slug || p.id)}`,
                          }))
                        }
                        className="px-2 py-1 rounded-lg bg-[#FAF7F2] hover:bg-white border border-[#E5DDD0] text-[11px] text-[#1E1B18] cursor-pointer truncate max-w-[140px]"
                      >
                        {p.name}
                      </button>
                    ))}
                  {draft.heroImageUrl && (
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, heroImageUrl: '' }))}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold text-[#B82E3D] hover:underline cursor-pointer"
                    >
                      Retirer l’image
                    </button>
                  )}
                </div>
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">
                Texte principal (saute une ligne pour créer un paragraphe ; {'{prenom}'} est personnalisé)
              </span>
              <textarea
                rows={5}
                value={draft.introParagraph}
                onChange={(e) => setDraft((p) => ({ ...p, introParagraph: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs sm:text-sm leading-relaxed select-text"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Texte du bouton principal (CTA)</span>
                <input
                  type="text"
                  value={draft.ctaLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, ctaLabel: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Lien du bouton</span>
                <input
                  type="text"
                  value={draft.ctaUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, ctaUrl: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono select-text"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[#5C534A]">Raccourcis liens :</span>
              {[
                { label: 'Boutique', url: 'https://stickyandkawaii.eu/boutique' },
                { label: 'Mail Club', url: 'https://stickyandkawaii.eu/mailclub' },
                { label: 'Blog', url: 'https://stickyandkawaii.eu/blog' },
                { label: 'Accueil / Avent', url: 'https://stickyandkawaii.eu/' },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, ctaUrl: s.url }))}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-white border border-[#E5DDD0] text-[#1E1B18] font-semibold cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-[#1E1B18]">Mot de fin (optionnel)</span>
              <input
                type="text"
                value={draft.closingNote || ''}
                onChange={(e) => setDraft((p) => ({ ...p, closingNote: e.target.value }))}
                placeholder="Ex : Merci infiniment pour ton soutien et à très vite !"
                className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
              />
            </label>
          </div>

          {/* Card C: Module Code Promo */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showPromoSection}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, showPromoSection: e.target.checked }))
                  }
                  className="rounded border-[#D6CEC2] text-[#21463A]"
                />
                <span className="font-editorial text-base font-bold text-[#1E1B18]">
                  Module Coupon / Code Promo
                </span>
              </label>
              {settings?.promoCodes && settings.promoCodes.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {settings.promoCodes.slice(0, 3).map((pc) => (
                    <button
                      key={pc.id}
                      type="button"
                      onClick={() => applyStorePromoCode(pc.code)}
                      className="px-2 py-1 rounded-lg bg-[#FAF7F2] hover:bg-white border border-[#E5DDD0] text-[11px] font-postal-mono font-bold text-[#21463A] cursor-pointer"
                    >
                      Utiliser {pc.code}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {draft.showPromoSection && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">Sur-titre coupon</span>
                  <input
                    type="text"
                    value={draft.promoBadge || ''}
                    onChange={(e) => setDraft((p) => ({ ...p, promoBadge: e.target.value }))}
                    placeholder="Ex : Code Privilège"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">Code promo affiché</span>
                  <input
                    type="text"
                    value={draft.promoCode || ''}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, promoCode: e.target.value.toUpperCase() }))
                    }
                    placeholder="Ex : NOEL15"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-postal-mono font-bold"
                  />
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-bold text-[#1E1B18]">Avantage annoncé</span>
                  <input
                    type="text"
                    value={draft.promoTitle || ''}
                    onChange={(e) => setDraft((p) => ({ ...p, promoTitle: e.target.value }))}
                    placeholder="Ex : -15% sur toute la papeterie et les stickers"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">Conditions</span>
                  <input
                    type="text"
                    value={draft.promoDescription || ''}
                    onChange={(e) => setDraft((p) => ({ ...p, promoDescription: e.target.value }))}
                    placeholder="Ex : Dès 25 € d’achats"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">Date limite / mention</span>
                  <input
                    type="text"
                    value={draft.promoExpiryText || ''}
                    onChange={(e) => setDraft((p) => ({ ...p, promoExpiryText: e.target.value }))}
                    placeholder="Ex : Valable jusqu’à dimanche minuit"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Card D: Module Vitrine Produits */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showProductsSection}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, showProductsSection: e.target.checked }))
                  }
                  className="rounded border-[#D6CEC2] text-[#21463A]"
                />
                <span className="font-editorial text-base font-bold text-[#1E1B18]">
                  Module Vitrine Produits ({draft.selectedProductIds.length}/6)
                </span>
              </label>
            </div>

            {draft.showProductsSection && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={draft.productsSectionTitle || ''}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, productsSectionTitle: e.target.value }))
                    }
                    placeholder="Titre de la grille produits"
                    className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                  />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Filtrer les articles de la boutique..."
                    className="px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs"
                  />
                </div>

                {activeProducts.length === 0 ? (
                  <p className="text-xs text-[#5C534A]">
                    Aucun produit actif trouvé dans le catalogue.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                    {activeProducts.slice(0, 24).map((prod) => {
                      const selected = draft.selectedProductIds.includes(prod.id);
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => toggleProductSelection(prod.id)}
                          className={`p-2 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#EEF6F3] border-[#21463A] text-[#1A3B30]'
                              : 'bg-[#FAF7F2] border-[#E5DDD0] hover:bg-white text-[#1E1B18]'
                          }`}
                        >
                          {prod.imageUrl ? (
                            <img
                              src={prod.imageUrl}
                              alt={prod.name}
                              className="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#E5DDD0]"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-white border border-[#E5DDD0] shrink-0 flex items-center justify-center">
                              <ShoppingBag className="w-4 h-4 text-[#8E8478]" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold truncate">{prod.name}</p>
                            <p className="text-[11px] text-[#5C534A] tabular-nums">
                              {formatPriceCents(prod.priceCents)}
                            </p>
                          </div>
                          {selected && <Check className="w-4 h-4 text-[#21463A] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Card E: Module Encarts Nouvelles / Coulisses / Infos */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showHighlightsSection}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, showHighlightsSection: e.target.checked }))
                  }
                  className="rounded border-[#D6CEC2] text-[#21463A]"
                />
                <span className="font-editorial text-base font-bold text-[#1E1B18]">
                  Module Encarts Nouvelles / Coulisses ({(draft.highlights || []).length})
                </span>
              </label>
              <button
                type="button"
                onClick={addHighlightCard}
                className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-white border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un encart</span>
              </button>
            </div>

            {draft.showHighlightsSection && (
              <div className="space-y-3 pt-1">
                <input
                  type="text"
                  value={draft.highlightsTitle || ''}
                  onChange={(e) => setDraft((p) => ({ ...p, highlightsTitle: e.target.value }))}
                  placeholder="Titre de la rubrique (ex : Dans ce numéro)"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold"
                />

                {(draft.highlights || []).map((hl, idx) => (
                  <div
                    key={hl.id}
                    className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#5C534A]">
                        Encart #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeHighlightCard(hl.id)}
                        className="text-xs font-semibold text-[#B82E3D] hover:underline cursor-pointer"
                      >
                        Supprimer
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={hl.eyebrow || ''}
                        onChange={(e) => updateHighlightCard(hl.id, { eyebrow: e.target.value })}
                        placeholder="Sur-titre (ex : Blog, Convention)"
                        className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                      />
                      <input
                        type="text"
                        value={hl.title}
                        onChange={(e) => updateHighlightCard(hl.id, { title: e.target.value })}
                        placeholder="Titre de l’encart"
                        className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs font-bold"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={hl.body}
                      onChange={(e) => updateHighlightCard(hl.id, { body: e.target.value })}
                      placeholder="Texte de l’encart"
                      className="w-full px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={hl.linkLabel || ''}
                        onChange={(e) => updateHighlightCard(hl.id, { linkLabel: e.target.value })}
                        placeholder="Libellé du lien (optionnel)"
                        className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                      />
                      <input
                        type="text"
                        value={hl.linkUrl || ''}
                        onChange={(e) => updateHighlightCard(hl.id, { linkUrl: e.target.value })}
                        placeholder="https://stickyandkawaii.eu/..."
                        className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs font-postal-mono"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE PREVIEW & BREVO SEND */}
        <div className="space-y-4 xl:sticky xl:top-4">
          {/* Live Email Preview */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-lg font-bold text-[#1E1B18]">
                  Aperçu en direct de ta newsletter
                </h3>
                <p className="text-[11px] text-[#5C534A] truncate max-w-md">
                  Objet : <strong className="text-[#1E1B18]">{draft.subject || 'Sans objet'}</strong>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex items-center p-1 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      previewDevice === 'desktop'
                        ? 'bg-white text-[#1E1B18] shadow-2xs'
                        : 'text-[#5C534A]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Ordi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      previewDevice === 'mobile'
                        ? 'bg-white text-[#1E1B18] shadow-2xs'
                        : 'text-[#5C534A]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleCopyHtml}
                  title="Copier le code HTML"
                  className="p-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-[#1E1B18] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="bg-[#EFE9DF] rounded-2xl p-2 sm:p-3 flex justify-center border border-[#E5DDD0]">
              <iframe
                title="Aperçu newsletter Sticky & Kawaii"
                srcDoc={previewHtml}
                className="bg-white rounded-xl border border-[#D6CEC2] transition-all"
                style={{
                  width: previewDevice === 'mobile' ? '390px' : '100%',
                  height: '560px',
                }}
              />
            </div>
          </div>

          {/* Brevo Sending Box */}
          <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-lg font-bold text-[#21463A]">
                  Envoyer avec mon compte Brevo
                </h3>
                <p className="text-xs text-[#5C534A]">
                  {brevoStatus.loading
                    ? 'Vérification de la connexion Brevo…'
                    : brevoStatus.connected
                    ? `Connecté à ${brevoStatus.accountEmail || 'Brevo'}`
                    : brevoStatus.configured
                    ? `Clé BREVO_API_KEY détectée côté serveur mais refusée par Brevo (${brevoStatus.message || 'clé invalide ou révoquée'}).`
                    : brevoStatus.message || 'Clé BREVO_API_KEY requise côté serveur pour l’envoi.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshBrevoStatus}
                className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-xs font-semibold text-[#5C534A] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Actualiser</span>
              </button>
            </div>

            {/* Sender Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="font-bold text-[#1E1B18]">Nom d’expéditeur</span>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1E1B18]">E-mail expéditeur validé dans Brevo</span>
                {brevoStatus.senders && brevoStatus.senders.length > 0 ? (
                  <select
                    value={effectiveSenderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  >
                    {brevoStatus.senders.map((s) => (
                      <option key={s.id} value={s.email}>
                        {s.email} {s.active ? '(validé)' : '(à valider)'}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="email"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="contact@stickyandkawaii.eu"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl"
                  />
                )}
              </label>
            </div>

            {/* Test Send */}
            <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#1E1B18]">
                  Étape 1 · Envoyer un e-mail de test
                </p>
                {brevoStatus.connected && (
                  <button
                    type="button"
                    onClick={() => fetchBrevoEvents(testEmail)}
                    disabled={loadingEvents}
                    className="text-[11px] font-semibold text-[#21463A] hover:underline cursor-pointer"
                  >
                    {loadingEvents ? 'Vérification Brevo…' : 'Vérifier le suivi Brevo'}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="ton-email@exemple.fr"
                  className="flex-1 min-w-[200px] px-3 py-2 bg-white border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
                <button
                  type="button"
                  disabled={sendingTest || !brevoStatus.connected}
                  onClick={handleSendTest}
                  className="px-4 py-2 rounded-xl bg-[#1E1B18] hover:bg-[#3A342E] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingTest ? 'Envoi test…' : 'Envoyer un test'}</span>
                </button>
              </div>

              {testFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                    testFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-[#21463A]'
                      : 'bg-rose-50 border-rose-200 text-[#8F1E2B]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{testFeedback.text}</span>
                </div>
              )}

              {brevoStatus.connected && brevoDomains.every((d) => !d.authenticated) && effectiveSenderEmail.toLowerCase().endsWith('@gmail.com') && (
                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
                  <strong>Délivrabilité Gmail :</strong> aucun domaine personnalisé n’est encore authentifié sur Brevo, donc Brevo réécrit l’expéditeur en <span className="font-mono">@11906001.brevosend.com</span>. Si tu ne vois pas le test dans « Principale » ni « Spam », regarde dans l’onglet <strong>Promotions</strong> ou <strong>Tous les messages</strong>.
                </p>
              )}

              {brevoEvents.length > 0 && (
                <div className="pt-1.5 border-t border-[#E5DDD0] space-y-1">
                  <p className="text-[11px] font-bold text-[#5C534A]">
                    Derniers statuts Brevo réels :
                  </p>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {brevoEvents.slice(0, 6).map((ev, i) => {
                      const isErr = [
                        'error',
                        'invalid',
                        'hardBounce',
                        'softBounce',
                        'blocked',
                        'spam',
                        'unsubscribed',
                      ].includes(ev.event);
                      return (
                        <div
                          key={`${ev.messageId}_${ev.event}_${i}`}
                          className="text-[11px] text-[#1E1B18] flex flex-wrap items-center justify-between gap-2 py-0.5 tabular-nums"
                        >
                          <span className="truncate max-w-[300px]" title={`${ev.from} → ${ev.email} · ${ev.reason || ev.subject}`}>
                            <strong>{ev.email}</strong> ({ev.from}) · {ev.subject}
                          </span>
                          <span
                            className={`font-bold shrink-0 ${
                              ev.event === 'delivered' || ev.event === 'opened'
                                ? 'text-[#21463A]'
                                : isErr
                                ? 'text-[#9E2433]'
                                : 'text-[#5C534A]'
                            }`}
                          >
                            {ev.event === 'delivered'
                              ? 'Livré par Brevo'
                              : ev.event === 'opened'
                              ? 'Ouvert'
                              : ev.event === 'requests'
                              ? 'Transmis à Brevo'
                              : ev.event === 'error'
                              ? `Rejeté (${ev.reason || 'erreur Brevo'})`
                              : ev.reason
                              ? `${ev.event} (${ev.reason})`
                              : ev.event}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Real Send Mode Selector */}
            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3">
              <p className="text-xs font-bold text-[#1E1B18]">
                Étape 2 · Envoi aux destinataires via Brevo
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSendTargetMode('brevo_campaign')}
                  className={`p-3 rounded-xl border text-left cursor-pointer ${
                    sendTargetMode === 'brevo_campaign'
                      ? 'bg-white border-[#21463A] font-bold text-[#1A3B30]'
                      : 'bg-[#FAF7F2] border-[#E5DDD0] text-[#5C534A]'
                  }`}
                >
                  Campagne Brevo (Listes Brevo)
                  <span className="block text-[11px] font-normal text-[#5C534A] mt-0.5">
                    Statistiques d’ouverture, lien miroir et désinscription Brevo inclus.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSendTargetMode('subscribers_batch')}
                  className={`p-3 rounded-xl border text-left cursor-pointer ${
                    sendTargetMode === 'subscribers_batch'
                      ? 'bg-white border-[#21463A] font-bold text-[#1A3B30]'
                      : 'bg-[#FAF7F2] border-[#E5DDD0] text-[#5C534A]'
                  }`}
                >
                  Abonnés directs du site ({activeSubscribers.length})
                  <span className="block text-[11px] font-normal text-[#5C534A] mt-0.5">
                    Envoie aux inscrits actifs enregistrés sur le site via l’API Brevo.
                  </span>
                </button>
              </div>

              {sendTargetMode === 'brevo_campaign' && (
                <div className="space-y-3 pt-1">
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-[#1E1B18]">
                      Listes de contacts Brevo ciblées :
                    </span>
                    {brevoStatus.lists && brevoStatus.lists.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {brevoStatus.lists.map((lst) => {
                          const checked = selectedListIds.includes(lst.id);
                          return (
                            <label
                              key={lst.id}
                              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs cursor-pointer ${
                                checked
                                  ? 'bg-[#EEF6F3] border-[#21463A] font-bold text-[#1A3B30]'
                                  : 'bg-white border-[#D6CEC2] text-[#1E1B18]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setSelectedListIds((prev) =>
                                    e.target.checked
                                      ? [...prev, lst.id]
                                      : prev.filter((id) => id !== lst.id)
                                  )
                                }
                                className="rounded border-[#D6CEC2] text-[#21463A]"
                              />
                              <span className="tabular-nums">
                                #{lst.id} · {lst.name} ({lst.totalSubscribers})
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#5C534A]">
                        Aucune liste Brevo chargée (vérifie `BREVO_API_KEY` ou synchronise d’abord tes contacts).
                      </p>
                    )}
                  </div>

                  {/* Schedule option */}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={scheduleEnabled}
                        onChange={(e) => setScheduleEnabled(e.target.checked)}
                        className="rounded border-[#D6CEC2] text-[#21463A]"
                      />
                      <CalendarClock className="w-3.5 h-3.5 text-[#5C534A]" />
                      <span className="font-semibold text-[#1E1B18]">Programmer la date d’envoi</span>
                    </label>
                    {scheduleEnabled && (
                      <input
                        type="datetime-local"
                        value={scheduleAt}
                        onChange={(e) => setScheduleAt(e.target.value)}
                        className="px-3 py-1.5 bg-white border border-[#D6CEC2] rounded-xl text-xs"
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Confirmation Inline Box */}
              {confirmRealSend ? (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2.5 text-xs">
                  <p className="font-bold text-amber-950">
                    {confirmRealSend === 'brevo_draft'
                      ? 'Créer cette campagne en brouillon dans ton compte Brevo ?'
                      : sendTargetMode === 'brevo_campaign'
                      ? scheduleEnabled && scheduleAt
                        ? `Confirmer la programmation de cette newsletter sur ${selectedListIds.length} liste(s) Brevo ?`
                        : `Confirmer l’envoi immédiat de cette newsletter sur ${selectedListIds.length} liste(s) Brevo ?`
                      : `Confirmer l’envoi de cette newsletter à ${activeSubscribers.length} abonné(s) actif(s) du site ?`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={sendingCampaign}
                      onClick={() => handleExecuteSend(confirmRealSend === 'brevo_draft')}
                      className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] text-white font-bold cursor-pointer"
                    >
                      {sendingCampaign ? 'Traitement Brevo…' : 'Oui, confirmer'}
                    </button>
                    <button
                      type="button"
                      disabled={sendingCampaign}
                      onClick={() => setConfirmRealSend(null)}
                      className="px-3 py-2 rounded-xl bg-white border border-[#D6CEC2] text-[#5C534A] font-semibold cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={
                      sendingCampaign ||
                      !brevoStatus.connected ||
                      (sendTargetMode === 'brevo_campaign' && selectedListIds.length === 0) ||
                      (sendTargetMode === 'subscribers_batch' && activeSubscribers.length === 0)
                    }
                    onClick={() => setConfirmRealSend('send_now')}
                    className="px-5 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#18352C] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {scheduleEnabled && scheduleAt && sendTargetMode === 'brevo_campaign'
                        ? 'Programmer sur Brevo'
                        : 'Envoyer la newsletter'}
                    </span>
                  </button>

                  {sendTargetMode === 'brevo_campaign' && (
                    <button
                      type="button"
                      disabled={
                        sendingCampaign || !brevoStatus.connected || selectedListIds.length === 0
                      }
                      onClick={() => setConfirmRealSend('brevo_draft')}
                      className="px-4 py-2.5 rounded-xl border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] disabled:opacity-50 text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Créer en brouillon dans Brevo</span>
                    </button>
                  )}
                </div>
              )}

              {sendFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                    sendFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-[#21463A]'
                      : 'bg-rose-50 border-rose-200 text-[#8F1E2B]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{sendFeedback.text}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
