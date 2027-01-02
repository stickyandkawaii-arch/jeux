import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  Gift,
  History,
  Home,
  Mail,
  MapPin,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  MailClubPageSettings,
  ShopCustomerProfile,
  ShopStoreSettings,
  ShopSubscription,
  ShopSubscriptionBillingEvent,
  ShopSubscriptionGiftReason,
  ShopSubscriptionStatus,
} from '../../types';
import { formatPriceCents } from '../../data/defaultShopSettings';
import { DEFAULT_EMAIL_TEMPLATES } from '../../data/defaultLegalContent';
import {
  GIFT_REASON_OPTIONS,
  getGiftReasonMetadata,
  buildSubscriptionEmailVariables,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';
import {
  computeMailClubMemberTenure,
  getSubscriptionPlanBadgeLabel,
  replaceVisiteurWithVoyageur,
} from '../../utils/mailClubEdition';
import {
  addMonthsToMonthKey,
  formatMonthKeyLabel,
  getCurrentMonthKey,
} from '../../utils/mailClubExclusivesService';
import {
  ShopInvoiceData,
  buildSubscriptionInvoiceData,
  getSubscriptionPaidInvoices,
} from '../../utils/shopInvoiceGenerator';
import { ShopInvoiceModal } from './ShopInvoiceModal';
import { ShopAdminManualSubscriptionModal } from './ShopAdminManualSubscriptionModal';
import { ShopAdminMailClubExclusivesTab } from './bv/ShopAdminMailClubExclusivesTab';
import { ShopAdminMailClubEditionsTab } from './bv/ShopAdminMailClubEditionsTab';
import { ShopAdminMailClubDigitalPerksTab } from './bv/ShopAdminMailClubDigitalPerksTab';
import { navigateToPath } from '../../utils/appRouter';

interface ShopAdminSubscriptionsTabProps {
  subscriptions: ShopSubscription[];
  customers?: ShopCustomerProfile[];
  initialGiftCustomer?: ShopCustomerProfile | null;
  onClearInitialGiftCustomer?: () => void;
  settings: ShopStoreSettings;
  mailClubSettings?: MailClubPageSettings;
  isFirebaseAuthed?: boolean;
  initialSubView?: 'subscribers' | 'exclusives' | 'editions' | 'perks';
  onSaveSubscription?: (sub: ShopSubscription) => Promise<void> | void;
  onDeleteSubscription?: (subId: string) => Promise<void> | void;
  onReloadSubscriptions?: () => Promise<void> | void;
  onSaveCustomer?: (customer: ShopCustomerProfile) => Promise<void> | void;
  onOpenConfigTab?: () => void;
  showToast: (msg: string) => void;
}

type SubFilter = 'all' | ShopSubscriptionStatus;

function addOneMonth(baseMs: number): number {
  const d = new Date(baseMs);
  const targetMonth = d.getMonth() + 1;
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(targetMonth);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, maxDay));
  return d.getTime();
}

function formatDateFr(ms?: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTimeFr(ms?: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_META: Record<
  ShopSubscriptionStatus,
  { label: string; badgeClass: string }
> = {
  active: {
    label: 'Actif',
    badgeClass: 'bg-emerald-50 text-[#21463A] border-emerald-200',
  },
  paused: {
    label: 'En pause',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  past_due: {
    label: 'Paiement en échec',
    badgeClass: 'bg-rose-50 text-[#C83E4D] border-rose-200',
  },
  cancelled: {
    label: 'Résilié',
    badgeClass: 'bg-stone-100 text-[#7D746A] border-stone-200',
  },
};

function isManualNoCardSubscription(sub: ShopSubscription): boolean {
  return Boolean(
    sub.isGifted || sub.paymentProvider === 'gift' || sub.paymentProvider === 'cash'
  );
}

function isExcludedFromRevenue(sub: ShopSubscription): boolean {
  return Boolean(
    sub.isGifted ||
      sub.excludeFromRevenue ||
      sub.paymentProvider === 'gift' ||
      (sub.amountCents || 0) <= 0
  );
}

function monthKeyFromMs(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function endOfMonthMsFromKey(monthKey: string): number {
  const [y, m] = monthKey.split('-').map((n) => parseInt(n, 10));
  return new Date(y || new Date().getFullYear(), m || 1, 0, 23, 59, 59, 999).getTime();
}

export const ShopAdminSubscriptionsTab: React.FC<ShopAdminSubscriptionsTabProps> = ({
  subscriptions,
  customers = [],
  initialGiftCustomer = null,
  onClearInitialGiftCustomer,
  settings,
  mailClubSettings,
  isFirebaseAuthed = true,
  initialSubView = 'subscribers',
  onSaveSubscription,
  onDeleteSubscription,
  onReloadSubscriptions,
  onSaveCustomer,
  onOpenConfigTab,
  showToast,
}) => {
  const currency = settings.currency || 'EUR';
  const [mailClubSubView, setMailClubSubView] = useState<'subscribers' | 'exclusives' | 'editions' | 'perks'>(initialSubView);
  const [filter, setFilter] = useState<SubFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});
  const [busySubId, setBusySubId] = useState<string | null>(null);
  const [runningDue, setRunningDue] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<ShopInvoiceData | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [modalInitialCustomer, setModalInitialCustomer] = useState<ShopCustomerProfile | null>(null);
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(null);

  // Send/resend gift announcement email modal state
  const [giftEmailSub, setGiftEmailSub] = useState<ShopSubscription | null>(null);
  const [giftEmailReason, setGiftEmailReason] = useState<ShopSubscriptionGiftReason>('off_site_subscriber');
  const [giftEmailMsg, setGiftEmailMsg] = useState('');
  const [giftEmailSubjectOverride, setGiftEmailSubjectOverride] = useState('');
  const [giftEmailBodyOverride, setGiftEmailBodyOverride] = useState('');
  const [sendingGiftEmail, setSendingGiftEmail] = useState(false);

  useEffect(() => {
    setMailClubSubView(initialSubView);
  }, [initialSubView]);

  useEffect(() => {
    if (initialGiftCustomer) {
      setMailClubSubView('subscribers');
      setModalInitialCustomer(initialGiftCustomer);
      setShowManualModal(true);
    }
  }, [initialGiftCustomer]);

  const openGiftAnnouncementModal = (sub: ShopSubscription) => {
    setGiftEmailSub(sub);
    setGiftEmailReason(sub.giftReason || 'off_site_subscriber');
    setGiftEmailMsg(sub.giftPersonalMessage || '');
    setGiftEmailSubjectOverride('');
    setGiftEmailBodyOverride('');
  };

  const handleConfirmSendGiftAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giftEmailSub) return;
    setSendingGiftEmail(true);
    try {
      const now = Date.now();
      const updatedDraft: ShopSubscription = {
        ...giftEmailSub,
        giftReason: giftEmailReason,
        giftPersonalMessage: giftEmailMsg.trim() || undefined,
      };
      const mailRes = await sendShopTemplateEmail({
        settings,
        templateKey: 'subscription_gifted',
        to: giftEmailSub.customerEmail,
        variables: buildSubscriptionEmailVariables(updatedDraft),
        ...(giftEmailSubjectOverride.trim() ? { subjectOverride: giftEmailSubjectOverride.trim() } : {}),
        ...(giftEmailBodyOverride.trim() ? { bodyOverride: giftEmailBodyOverride.trim() } : {}),
        isTest: Boolean(giftEmailSub.isTest),
      });
      await onSaveSubscription?.({
        ...updatedDraft,
        ...(mailRes.sent ? { giftAnnouncementSentAt: now } : {}),
        updatedAt: now,
      });
      showToast(
        mailRes.sent
          ? `E-mail d’annonce d’accès offert envoyé à ${giftEmailSub.customer.fullName} (${giftEmailSub.customerEmail}) !`
          : `Motif enregistré, mais l’e-mail n’a pas pu partir (vérifie la configuration SMTP/Brevo).`
      );
      setGiftEmailSub(null);
    } catch (err: any) {
      showToast(err?.message || 'Impossible d’envoyer l’e-mail d’annonce.');
    } finally {
      setSendingGiftEmail(false);
    }
  };

  const metrics = useMemo(() => {
    const realSubs = subscriptions.filter((s) => !s.isTest);
    const activeReal = realSubs.filter((s) => s.status === 'active');
    const activeAll = subscriptions.filter((s) => s.status === 'active');
    const mrrCents = activeReal
      .filter((s) => s.interval !== 'one_time' && !isExcludedFromRevenue(s))
      .reduce((sum, s) => sum + (s.amountCents || 0), 0);
    const giftedActiveCount = activeReal.filter(
      (s) => s.isGifted || s.paymentProvider === 'gift'
    ).length;
    const cashActiveCount = activeReal.filter(
      (s) => !s.isGifted && s.paymentProvider === 'cash'
    ).length;
    const excludedActiveCount = activeReal.filter((s) => isExcludedFromRevenue(s)).length;
    const attentionCount = subscriptions.filter(
      (s) => s.status === 'past_due' || s.status === 'paused'
    ).length;
    const cancelledCount = subscriptions.filter((s) => s.status === 'cancelled').length;
    const dueCount = activeAll.filter(
      (s) =>
        s.interval !== 'one_time' &&
        !isManualNoCardSubscription(s) &&
        !s.cancelAtPeriodEnd &&
        s.nextBillingAt > 0 &&
        s.nextBillingAt <= Date.now()
    ).length;

    return {
      activeRealCount: activeReal.length,
      giftedActiveCount,
      cashActiveCount,
      excludedActiveCount,
      testCount: subscriptions.filter((s) => s.isTest).length,
      mrrCents,
      attentionCount,
      cancelledCount,
      dueCount,
    };
  }, [subscriptions]);

  const filteredSubs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...subscriptions]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter((sub) => {
        if (filter !== 'all' && sub.status !== filter) {
          return false;
        }
        if (!q) return true;
        return (
          sub.subscriptionNumber.toLowerCase().includes(q) ||
          sub.formulaName.toLowerCase().includes(q) ||
          sub.customerEmail.toLowerCase().includes(q) ||
          (sub.customer.fullName || '').toLowerCase().includes(q) ||
          (sub.customer.city || '').toLowerCase().includes(q)
        );
      });
  }, [subscriptions, filter, search]);

  const applyRenewalOutcomeClient = async (
    sub: ShopSubscription,
    paid: boolean,
    event: ShopSubscriptionBillingEvent,
    errMsg?: string
  ) => {
    const now = event.at || Date.now();
    const nextSub: ShopSubscription = {
      ...sub,
      status: paid ? 'active' : 'past_due',
      lastChargedAt: paid ? now : sub.lastChargedAt,
      nextBillingAt: paid ? addOneMonth(Math.max(now, sub.nextBillingAt || now)) : sub.nextBillingAt,
      lastError: paid ? undefined : errMsg || 'Échec du prélèvement mensuel',
      billingHistory: [event, ...(sub.billingHistory || [])],
      updatedAt: now,
    };
    await onSaveSubscription?.(nextSub);
    await sendShopTemplateEmail({
      settings,
      templateKey: paid ? 'subscription_renewed' : 'subscription_payment_failed',
      to: nextSub.customerEmail,
      variables: buildSubscriptionEmailVariables(nextSub),
      isTest: Boolean(nextSub.isTest),
    });
    return nextSub;
  };

  const handleChargeSingleRenewal = async (
    sub: ShopSubscription,
    simulatedOutcome?: 'PAID' | 'FAILED'
  ) => {
    setBusySubId(sub.id);
    try {
      const res = await fetch('/api/sumup/subscription/charge-renewal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionId: sub.id,
          subscription: sub,
          simulatedOutcome,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Impossible d’exécuter le prélèvement.');
      }

      if (data.subscription) {
        await onSaveSubscription?.(data.subscription);
      } else if (data.event) {
        await applyRenewalOutcomeClient(sub, Boolean(data.paid), data.event, data.error);
      }

      if (data.paid) {
        showToast(`Renouvellement encaissé pour ${sub.subscriptionNumber} !`);
      } else {
        showToast(`Prélèvement refusé pour ${sub.subscriptionNumber} (${data.error || 'échec'}).`);
      }
    } catch (err: any) {
      showToast(err?.message || 'Erreur lors du renouvellement.');
    } finally {
      setBusySubId(null);
    }
  };

  const handleRunDueRenewals = async () => {
    setRunningDue(true);
    try {
      const res = await fetch('/api/sumup/subscription/run-due', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data?.updated)) {
          for (const updatedSub of data.updated) {
            await onSaveSubscription?.(updatedSub);
          }
        }
        await onReloadSubscriptions?.();
        showToast(
          `Échéances traitées : ${data?.renewed || 0} encaissée(s), ${data?.failed || 0} échec(s), ${data?.ended || 0} fin(s) de période.`
        );
        return;
      }

      // Fallback loop when running against Cloudflare Worker (stateless)
      const now = Date.now();
      const dueList = subscriptions.filter(
        (s) =>
          s.status === 'active' &&
          s.interval !== 'one_time' &&
          !isManualNoCardSubscription(s) &&
          s.nextBillingAt > 0 &&
          s.nextBillingAt <= now
      );
      if (dueList.length === 0) {
        showToast('Aucun abonnement à renouveler aujourd’hui.');
        return;
      }

      let renewed = 0;
      let failed = 0;
      let ended = 0;

      for (const sub of dueList) {
        if (sub.cancelAtPeriodEnd) {
          const cancelledSub: ShopSubscription = {
            ...sub,
            status: 'cancelled',
            cancelledAt: now,
            cancelAtPeriodEnd: false,
            updatedAt: now,
          };
          await onSaveSubscription?.(cancelledSub);
          await sendShopTemplateEmail({
            settings,
            templateKey: 'subscription_cancelled',
            to: cancelledSub.customerEmail,
            variables: buildSubscriptionEmailVariables(cancelledSub),
            isTest: Boolean(cancelledSub.isTest),
          });
          ended++;
          continue;
        }

        const rRes = await fetch('/api/sumup/subscription/charge-renewal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscriptionId: sub.id, subscription: sub }),
        });
        const rData = await rRes.json().catch(() => ({}));
        if (rRes.ok && rData?.event) {
          await applyRenewalOutcomeClient(sub, Boolean(rData.paid), rData.event, rData.error);
          if (rData.paid) renewed++;
          else failed++;
        } else {
          failed++;
        }
      }

      showToast(
        `Échéances traitées : ${renewed} encaissée(s), ${failed} échec(s), ${ended} fin(s) de période.`
      );
    } catch (err: any) {
      showToast(err?.message || 'Erreur lors du traitement des échéances.');
    } finally {
      setRunningDue(false);
    }
  };

  const handlePauseToggle = async (sub: ShopSubscription) => {
    setBusySubId(sub.id);
    try {
      const now = Date.now();
      const nextStatus: ShopSubscriptionStatus = sub.status === 'paused' ? 'active' : 'paused';
      const nextSub: ShopSubscription = {
        ...sub,
        status: nextStatus,
        pausedAt: nextStatus === 'paused' ? now : undefined,
        nextBillingAt:
          nextStatus === 'active' && sub.nextBillingAt <= now
            ? addOneMonth(now)
            : sub.nextBillingAt,
        updatedAt: now,
      };
      await onSaveSubscription?.(nextSub);
      showToast(
        nextStatus === 'paused'
          ? `Abonnement ${sub.subscriptionNumber} mis en pause.`
          : `Abonnement ${sub.subscriptionNumber} réactivé !`
      );
    } finally {
      setBusySubId(null);
    }
  };

  const handleCancelSubscription = async (
    sub: ShopSubscription,
    cancelMode: 'period_end' | 'immediate'
  ) => {
    setBusySubId(sub.id);
    try {
      const res = await fetch('/api/sumup/subscription/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionId: sub.id,
          subscription: sub,
          sumupCustomerId: sub.sumupCustomerId,
          sumupPaymentToken: sub.sumupPaymentToken,
          isTest: sub.isTest,
          cancelMode,
          cancelReason: 'Résiliation effectuée depuis le Bureau Admin (BV)',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Impossible de résilier cet abonnement.');
      }

      const now = Date.now();
      const updatedSub: ShopSubscription = data.subscription
        ? data.subscription
        : {
            ...sub,
            status: cancelMode === 'immediate' ? 'cancelled' : sub.status,
            cancelAtPeriodEnd: cancelMode === 'period_end',
            cancelledAt: cancelMode === 'immediate' ? now : sub.cancelledAt,
            cancelReason: 'Résiliation effectuée depuis le Bureau Admin (BV)',
            updatedAt: now,
          };

      await onSaveSubscription?.(updatedSub);

      if (!data.subscription) {
        await sendShopTemplateEmail({
          settings,
          templateKey: 'subscription_cancelled',
          to: updatedSub.customerEmail,
          variables: buildSubscriptionEmailVariables(updatedSub),
          isTest: Boolean(updatedSub.isTest),
        });
      }

      showToast(
        cancelMode === 'immediate'
          ? `Abonnement ${sub.subscriptionNumber} résilié immédiatement.`
          : `Résiliation en fin de période programmée pour ${sub.subscriptionNumber}.`
      );
    } catch (err: any) {
      showToast(err?.message || 'Erreur lors de la résiliation.');
    } finally {
      setBusySubId(null);
    }
  };

  const handleRecordCashRenewal = async (sub: ShopSubscription) => {
    setBusySubId(sub.id);
    try {
      const now = Date.now();
      const baseNext = Math.max(now, sub.nextBillingAt || now);
      const nextBillingAt = addOneMonth(baseNext);
      const event: ShopSubscriptionBillingEvent = {
        id: `cash_${now}_${Math.random().toString(36).slice(2, 6)}`,
        at: now,
        amountCents: sub.amountCents || 0,
        status: 'PAID',
        type: 'renewal',
        paymentProvider: 'cash',
        transactionCode: `ESPECES-${new Date(now).toISOString().slice(0, 7)}`,
      };
      await onSaveSubscription?.({
        ...sub,
        status: 'active',
        lastChargedAt: now,
        nextBillingAt,
        cancelAtPeriodEnd: false,
        cancelledAt: undefined,
        billingHistory: [event, ...(sub.billingHistory || [])],
        updatedAt: now,
      });
      showToast(`Règlement espèces enregistré (+1 mois) pour ${sub.customer.fullName}.`);
    } finally {
      setBusySubId(null);
    }
  };

  const handleExtendManualDuration = async (sub: ShopSubscription) => {
    setBusySubId(sub.id);
    try {
      const now = Date.now();
      const currentMonths = Math.max(1, sub.durationMonths || 1);
      const nextMonths = currentMonths + 1;
      const baseKey =
        sub.nextBillingAt && sub.nextBillingAt > now
          ? monthKeyFromMs(sub.nextBillingAt)
          : getCurrentMonthKey();
      const nextEndKey = addMonthsToMonthKey(baseKey, 1);
      const nextEndMs = endOfMonthMsFromKey(nextEndKey);
      const nextPlanType =
        nextMonths === 1
          ? 'fixed_1_month'
          : nextMonths === 3
          ? 'fixed_3_months'
          : 'custom_duration';
      await onSaveSubscription?.({
        ...sub,
        status: 'active',
        planType: nextPlanType,
        durationMonths: nextMonths,
        endMonthLabel: formatMonthKeyLabel(nextEndKey),
        nextBillingAt: nextEndMs,
        cancelledAt: undefined,
        cancelAtPeriodEnd: false,
        updatedAt: now,
      });
      showToast(
        `${sub.customer.fullName} prolongé(e) jusqu’à ${formatMonthKeyLabel(nextEndKey)} (${nextMonths} mois).`
      );
    } finally {
      setBusySubId(null);
    }
  };

  const handleCancelManualSubscription = async (sub: ShopSubscription) => {
    setBusySubId(sub.id);
    try {
      const now = Date.now();
      await onSaveSubscription?.({
        ...sub,
        status: 'cancelled',
        cancelAtPeriodEnd: false,
        cancelledAt: now,
        cancelReason: 'Terminé manuellement depuis le Bureau Admin (BV)',
        updatedAt: now,
      });
      showToast(`Accès Mail Club terminé pour ${sub.customer.fullName}.`);
    } finally {
      setBusySubId(null);
    }
  };

  const autoSentIdsRef = useRef<Set<string>>(new Set());

  const handleSendContinuationEmail = async (sub: ShopSubscription, isAuto = false) => {
    if (!isAuto) setBusySubId(sub.id);
    try {
      const tenure = computeMailClubMemberTenure(sub);
      const now = Date.now();
      const mailRes = await sendShopTemplateEmail({
        settings,
        templateKey: 'subscription_continue_adventure',
        to: sub.customerEmail,
        variables: buildSubscriptionEmailVariables(sub, {
          fin_droit_mail_club: `${tenure.entitlementEndDateFormatted} (${tenure.issuesSummary})`,
        }),
        isTest: Boolean(sub.isTest),
      });
      const updatedSub: ShopSubscription = {
        ...sub,
        continuationEmailSentAt: now,
        status: now > tenure.entitlementEndMs && tenure.isFixedPack ? 'cancelled' : sub.status,
        updatedAt: now,
      };
      await onSaveSubscription?.(updatedSub);
      if (!isAuto) {
        showToast(
          mailRes.sent
            ? `E-mail « Continuer l’aventure » envoyé à ${sub.customer.fullName} (${sub.customerEmail}).`
            : `Invitation enregistrée pour ${sub.customer.fullName} (vérifie la configuration SMTP/Brevo si non reçu).`
        );
      }
    } catch (err: any) {
      if (!isAuto) {
        showToast(err?.message || 'Impossible d’envoyer l’invitation à continuer l’aventure.');
      }
    } finally {
      if (!isAuto) setBusySubId(null);
    }
  };

  const handleRequestCardUpdateEmail = async (sub: ShopSubscription) => {
    setBusySubId(sub.id);
    try {
      const res = await fetch('/api/sumup/subscription/request-payment-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Impossible d’envoyer la demande de mise à jour de carte.');
      }
      showToast(
        data.sent
          ? `E-mail envoyé à ${sub.customerEmail} avec le lien direct vers « Mon espace client » pour mettre à jour sa carte !`
          : `Demande générée pour ${sub.customerEmail} (vérifie la configuration SMTP/Brevo pour l’envoi réel).`
      );
    } catch (err: any) {
      showToast(err?.message || 'Erreur lors de l’envoi de l’e-mail.');
    } finally {
      setBusySubId(null);
    }
  };

  // Automatically send the "continue the adventure" email at the end of the final month for fixed-duration packs
  useEffect(() => {
    for (const sub of subscriptions) {
      if (autoSentIdsRef.current.has(sub.id)) continue;
      const tenure = computeMailClubMemberTenure(sub);
      if (tenure.shouldSendContinuationEmail) {
        autoSentIdsRef.current.add(sub.id);
        void handleSendContinuationEmail(sub, true);
      }
    }
  }, [subscriptions]);

  const splitFullName = (fullName?: string): { firstName: string; lastName: string } => {
    const clean = String(fullName || '').trim();
    if (!clean) return { firstName: '', lastName: '' };
    const parts = clean.split(/\s+/);
    if (parts.length === 1) return { firstName: parts[0], lastName: '' };
    return {
      firstName: parts[0],
      lastName: parts.slice(1).join(' '),
    };
  };

  const handleExportPostalAddressesCsv = (onlyActiveMembers: boolean) => {
    const sourceList = onlyActiveMembers
      ? subscriptions.filter((s) => computeMailClubMemberTenure(s).isEntitledNow)
      : filteredSubs;

    const header = [
      'Prenom',
      'Nom',
      'Nom complet',
      'Adresse postale (ligne 1)',
      'Complement adresse (ligne 2)',
      'Code postal',
      'Ville',
      'Pays',
      'Formule Mail Club',
      'Statut',
      'Actif depuis (mois)',
      'Droit au Mail Club jusqu au',
      'Numeros inclus',
      'Email',
      'Telephone',
    ].join(';');

    const rows = sourceList.map((s) => {
      const { firstName, lastName } = splitFullName(s.customer.fullName);
      const tenure = computeMailClubMemberTenure(s);
      return [
        firstName,
        lastName,
        s.customer.fullName,
        s.customer.addressLine1,
        s.customer.addressLine2 || '',
        s.customer.postalCode,
        s.customer.city,
        s.customer.countryCode,
        s.formulaName,
        tenure.isEntitledNow ? 'ACTIF' : STATUS_META[s.status]?.label || s.status,
        `${tenure.monthsActiveCount} mois`,
        tenure.entitlementEndDateFormatted,
        tenure.issuesSummary,
        s.customerEmail,
        s.customer.phone || '',
      ]
        .map((val) => `"${String(val || '').replace(/"/g, '""')}"`)
        .join(';');
    });

    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `adresses-postales-mail-club-${onlyActiveMembers ? 'actifs-' : ''}${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(
      `Export postal téléchargé (${sourceList.length} adresse${sourceList.length > 1 ? 's' : ''}) !`
    );
  };

  const handleExportCsv = () => {
    const header = [
      'Numero',
      'Statut',
      'Actif depuis (mois)',
      'Droit au Mail Club jusqu au',
      'Formule',
      'Montant',
      'Prenom',
      'Nom',
      'Nom complet',
      'Email',
      'Adresse ligne 1',
      'Adresse ligne 2',
      'Code postal',
      'Ville',
      'Pays',
      'Carte',
      'Prochain prelevement',
      'Test',
    ].join(';');

    const rows = filteredSubs.map((s) => {
      const { firstName, lastName } = splitFullName(s.customer.fullName);
      const tenure = computeMailClubMemberTenure(s);
      return [
        s.subscriptionNumber,
        tenure.isEntitledNow ? 'Actif' : STATUS_META[s.status]?.label || s.status,
        `${tenure.monthsActiveCount} mois`,
        tenure.entitlementEndDateFormatted,
        s.formulaName,
        s.isGifted || s.paymentProvider === 'gift'
          ? '0,00 € (Offert · Hors CA)'
          : formatPriceCents(s.amountCents, currency),
        firstName,
        lastName,
        s.customer.fullName,
        s.customerEmail,
        s.customer.addressLine1,
        s.customer.addressLine2 || '',
        s.customer.postalCode,
        s.customer.city,
        s.customer.countryCode,
        s.isGifted || s.paymentProvider === 'gift'
          ? 'Offert (sans CB · hors CA)'
          : s.paymentProvider === 'cash'
          ? s.excludeFromRevenue
            ? 'Espèces (sans CB · hors CA)'
            : 'Espèces (sans CB)'
          : s.paymentProvider === 'paypal'
          ? 'PayPal'
          : s.cardLast4
          ? `**** ${s.cardLast4}`
          : 'SumUp',
        formatDateFr(s.nextBillingAt),
        s.isTest ? 'OUI' : 'NON',
      ]
        .map((val) => `"${String(val || '').replace(/"/g, '""')}"`)
        .join(';');
    });

    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mail-club-complet-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* SUB-TABS INSIDE MAIL CLUB */}
      <div className="bg-white border border-[#E5DDD0] rounded-2xl p-2 flex flex-wrap items-center gap-2 shadow-2xs">
        <button
          type="button"
          onClick={() => setMailClubSubView('subscribers')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
            mailClubSubView === 'subscribers'
              ? 'bg-[#21463A] text-white shadow-2xs'
              : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Inscrits &amp; envois postaux ({subscriptions.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setMailClubSubView('editions')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
            mailClubSubView === 'editions'
              ? 'bg-[#21463A] text-white shadow-2xs'
              : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18]'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Éditions &amp; stocks</span>
        </button>
        <button
          type="button"
          onClick={() => setMailClubSubView('perks')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
            mailClubSubView === 'perks'
              ? 'bg-[#21463A] text-white shadow-2xs'
              : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18]'
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Avantages numériques</span>
        </button>
        <button
          type="button"
          onClick={() => setMailClubSubView('exclusives')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
            mailClubSubView === 'exclusives'
              ? 'bg-[#21463A] text-white shadow-2xs'
              : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] text-[#1E1B18]'
          }`}
        >
          <Gift className="w-3.5 h-3.5" />
          <span>Exclusifs Mail Club (visuels du mois)</span>
        </button>
      </div>

      {mailClubSubView === 'editions' ? (
        <ShopAdminMailClubEditionsTab showToast={showToast} />
      ) : mailClubSubView === 'perks' ? (
        <ShopAdminMailClubDigitalPerksTab showToast={showToast} />
      ) : mailClubSubView === 'exclusives' ? (
        <ShopAdminMailClubExclusivesTab showToast={showToast} />
      ) : (
        <>
      {!isFirebaseAuthed && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-950 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              Connecte-toi via Google Administrateur pour synchroniser en direct les membres du Mail Club enregistrés dans Firestore.
            </span>
          </div>
          {onOpenConfigTab && (
            <button
              type="button"
              onClick={onOpenConfigTab}
              className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-950 font-bold cursor-pointer shrink-0"
            >
              Vérifier les règles Firestore →
            </button>
          )}
        </div>
      )}

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D4E0DC] rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C534A]">
            Membres Mail Club actifs
          </span>
          <p className="font-editorial text-2xl font-bold text-[#21463A] mt-1 tabular-nums">
            {metrics.activeRealCount}
          </p>
          {(metrics.giftedActiveCount > 0 || metrics.cashActiveCount > 0 || metrics.testCount > 0) && (
            <p className="text-[11px] text-[#7D746A] mt-0.5">
              {[
                metrics.giftedActiveCount > 0 ? `${metrics.giftedActiveCount} offert(s)` : null,
                metrics.cashActiveCount > 0 ? `${metrics.cashActiveCount} espèces` : null,
                metrics.testCount > 0 ? `${metrics.testCount} test` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>

        <div className="bg-white border border-[#D4E0DC] rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C534A]">
            Revenu mensuel récurrent (MRR)
          </span>
          <p className="font-editorial text-2xl font-bold text-[#1E1B18] mt-1 tabular-nums">
            {formatPriceCents(metrics.mrrCents, currency)}
            <span className="text-xs font-sans font-semibold text-[#5C534A]"> / mois</span>
          </p>
          {metrics.excludedActiveCount > 0 && (
            <p className="text-[11px] text-[#7D746A] mt-0.5">
              Hors {metrics.excludedActiveCount} abonnement{metrics.excludedActiveCount > 1 ? 's' : ''} offert{metrics.excludedActiveCount > 1 ? 's' : ''} / exclu{metrics.excludedActiveCount > 1 ? 's' : ''} du CA
            </p>
          )}
        </div>

        <div className="bg-white border border-[#D4E0DC] rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C534A]">
            En pause / À vérifier
          </span>
          <p className="font-editorial text-2xl font-bold text-amber-800 mt-1 tabular-nums">
            {metrics.attentionCount}
          </p>
        </div>

        <div className="bg-white border border-[#D4E0DC] rounded-2xl p-4 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#5C534A]">
            Terminés / Résiliés
          </span>
          <p className="font-editorial text-2xl font-bold text-[#7D746A] mt-1 tabular-nums">
            {metrics.cancelledCount}
          </p>
        </div>
      </div>

      {/* TOOLBAR */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[#21463A] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#B82E3D]" />
              <span>Mail Club · Adhérents, formules offertes, espèces &amp; envois</span>
            </h2>
            <p className="text-xs text-[#5C534A] mt-0.5">
              Offre un abonnement ou ajoute des membres réglant en espèces sans carte bancaire (exclus du CA), et exporte toutes les adresses postales en 1 clic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSaveSubscription && (
              <button
                type="button"
                onClick={() => setShowManualModal(true)}
                className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19352C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Offrir / Ajouter un abonné (sans CB)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleExportPostalAddressesCsv(true)}
              className="px-4 py-2 rounded-xl bg-[#B82E3D] hover:bg-[#992431] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Exporter adresses postales</span>
            </button>

            <button
              type="button"
              disabled={runningDue}
              onClick={handleRunDueRenewals}
              className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#19352C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${runningDue ? 'animate-spin' : ''}`} />
              <span>
                Traiter échéances &amp; fins de mois
                {metrics.dueCount > 0 ? ` (${metrics.dueCount})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV complet</span>
            </button>

            {onReloadSubscriptions && (
              <button
                type="button"
                onClick={() => onReloadSubscriptions()}
                className="px-3 py-2 rounded-xl bg-white border border-[#D6CEC2] text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] cursor-pointer inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Tous' },
                { id: 'active', label: 'Actifs' },
                { id: 'paused', label: 'En pause' },
                { id: 'past_due', label: 'Échec paiement' },
                { id: 'cancelled', label: 'Terminés / Résiliés' },
              ] as { id: SubFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  filter === f.id
                    ? 'bg-[#B82E3D] text-white border-[#B82E3D]'
                    : 'bg-[#FAF7F2] text-[#5C534A] border-[#E5DDD0] hover:text-[#1E1B18]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher inscrit, e-mail, ville, n°…"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs select-text"
            />
          </div>
        </div>
      </div>

      {/* LIST */}
      {filteredSubs.length === 0 ? (
        <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-10 text-center space-y-2">
          <Mail className="w-8 h-8 text-[#B82E3D]/60 mx-auto" />
          <p className="font-editorial text-lg font-bold text-[#1E1B18]">
            Aucune inscription Mail Club trouvée
          </p>
          <p className="text-xs text-[#5C534A]">
            Dès qu’un membre rejoint le Mail Club (en abonnement mensuel ou pour 1 / 3 mois), sa fiche et son adresse postale apparaissent ici.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSubs.map((sub) => {
            const meta = STATUS_META[sub.status] || STATUS_META.active;
            const isBusy = busySubId === sub.id;
            const isExpanded = expandedId === sub.id;
            const noteVal = notesDrafts[sub.id] ?? sub.adminNotes ?? '';
            const isOneTimePack =
              sub.interval === 'one_time' ||
              sub.planType === 'fixed_1_month' ||
              sub.planType === 'fixed_3_months' ||
              sub.planType === 'custom_duration';
            const isGifted = Boolean(sub.isGifted || sub.paymentProvider === 'gift');
            const isCash = !isGifted && sub.paymentProvider === 'cash';
            const isManualNoCard = isGifted || isCash;
            const excludedCA = isExcludedFromRevenue(sub);
            const tenure = computeMailClubMemberTenure(sub);
            const { firstName, lastName } = splitFullName(sub.customer.fullName);
            const paidInvoices = getSubscriptionPaidInvoices(sub, settings);
            const latestInvoice = paidInvoices[0]?.invoice || null;

            return (
              <div
                key={sub.id}
                className="bg-white border border-[#E5DDD0] rounded-[22px] p-5 space-y-4 shadow-2xs"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-postal-mono font-bold text-sm text-[#1E1B18]">
                        {sub.subscriptionNumber}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>

                      {/* Active status + how many months active badge */}
                      <span
                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold inline-flex items-center gap-1 ${
                          tenure.isEntitledNow
                            ? 'bg-emerald-50 text-[#21463A] border-emerald-300'
                            : 'bg-stone-100 text-[#5C534A] border-stone-200'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        <span>{tenure.tenureBadgeLabel}</span>
                      </span>

                      <span className="px-2.5 py-0.5 rounded-lg border border-[#D4E0DC] bg-[#F3F8F6] text-[#21463A] text-[11px] font-bold">
                        {getSubscriptionPlanBadgeLabel(sub.planType, sub.durationMonths, {
                          isGifted: sub.isGifted,
                          paymentProvider: sub.paymentProvider,
                        })}
                      </span>

                      {sub.valbrumeAddress ? (
                        <button
                          type="button"
                          onClick={() => navigateToPath(`/valbrume?maisonId=${encodeURIComponent(sub.valbrumeBuildingId || '')}`)}
                          title="Voir cette maison sur le plan de Valbrume"
                          className="px-2.5 py-0.5 rounded-lg border border-[#B4DBC8] bg-[#EEF7F2] hover:bg-[#E1F3EB] text-[#1E5643] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Home className="w-3 h-3 text-[#2E7D5B]" />
                          <span>{sub.valbrumeAddress}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => navigateToPath('/valbrume?hab=free')}
                          title="Choisir une maison libre sur le plan de Valbrume"
                          className="px-2.5 py-0.5 rounded-lg border border-[#E7C897] bg-[#FDF6EB] hover:bg-[#F7E8CC] text-[#7C4D12] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Home className="w-3 h-3 text-[#C98A3A]" />
                          <span>Sans maison</span>
                        </button>
                      )}

                      {isGifted && (
                        <>
                          <span className="px-2.5 py-0.5 rounded-lg border border-rose-200 bg-rose-50 text-[#B82E3D] text-[11px] font-bold inline-flex items-center gap-1">
                            <Gift className="w-3 h-3" />
                            <span>Offert · Hors CA</span>
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 ${
                              sub.giftReason === 'contest_prize'
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : 'border-[#C6DAD2] bg-[#EEF6F3] text-[#21463A]'
                            }`}
                          >
                            {sub.giftReason === 'contest_prize' ? (
                              <Trophy className="w-3 h-3 text-[#C99A3B]" />
                            ) : (
                              <UserCheck className="w-3 h-3 text-[#21463A]" />
                            )}
                            <span>{getGiftReasonMetadata(sub.giftReason).badgeLabel}</span>
                          </span>
                        </>
                      )}

                      {isCash && (
                        <span className="px-2.5 py-0.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-[11px] font-bold inline-flex items-center gap-1">
                          <Banknote className="w-3 h-3" />
                          <span>{excludedCA ? 'Espèces · Hors CA' : 'Espèces · Sans CB'}</span>
                        </span>
                      )}

                      {sub.cancelAtPeriodEnd && sub.status !== 'cancelled' && (
                        <span className="px-2.5 py-0.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-[11px] font-bold">
                          Fin programmée fin de période
                        </span>
                      )}
                      {sub.isTest && (
                        <span className="px-2 py-0.5 rounded-lg bg-purple-50 border border-purple-200 text-purple-900 text-[11px] font-bold">
                          🧪 TEST SANDBOX
                        </span>
                      )}
                    </div>

                    <div>
                      <p className="font-editorial text-lg font-bold text-[#21463A]">
                        {replaceVisiteurWithVoyageur(sub.formulaName)}{' '}
                        <span className="text-[#B82E3D] tabular-nums">
                          {isGifted
                            ? '· Offert (0,00 € · hors CA)'
                            : `· ${formatPriceCents(sub.amountCents, currency)}${isOneTimePack ? '' : '/mois'}`}
                        </span>
                      </p>
                      <p className="text-xs text-[#5C534A]">
                        Prénom : <strong className="text-[#1E1B18] select-all">{firstName || sub.customer.fullName}</strong>
                        {lastName ? (
                          <>
                            {' '}· Nom : <strong className="text-[#1E1B18] select-all">{lastName}</strong>
                          </>
                        ) : null}{' '}
                        · E-mail : <span className="select-all font-medium text-[#1E1B18]">{sub.customerEmail}</span>
                        {sub.customer.phone ? ` · Tél : ${sub.customer.phone}` : ''}
                      </p>
                    </div>

                    {/* Clear Entitlement End Date & Postal Address Box */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-0.5">
                      <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-xs space-y-1">
                        <p className="font-bold text-[#21463A] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                          <span>Adresse postale d’expédition :</span>
                        </p>
                        <p className="text-[#1E1B18] font-medium select-all leading-snug">
                          {sub.customer.fullName}
                          {sub.customer.addressLine1 ? ` — ${sub.customer.addressLine1}` : ' — Adresse à compléter'}
                          {sub.customer.addressLine2 ? `, ${sub.customer.addressLine2}` : ''}
                          {sub.customer.postalCode || sub.customer.city ? (
                            <>
                              , <strong>{sub.customer.postalCode} {sub.customer.city}</strong>
                            </>
                          ) : null}{' '}
                          ({sub.customer.countryCode || 'FR'})
                        </p>
                      </div>

                      <div
                        className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                          isOneTimePack
                            ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                            : 'bg-[#EEF6F3]/70 border-[#D4E0DC] text-[#1D3B31]'
                        }`}
                      >
                        <p className="font-bold flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#21463A] shrink-0" />
                          <span>Période &amp; droit au Mail Club :</span>
                        </p>
                        <p className="font-semibold leading-snug">{tenure.entitlementSummary}</p>
                        {isGifted && (
                          <p className="text-[11px] text-[#5C534A]">
                            {sub.giftAnnouncementSentAt
                              ? `✅ E-mail d’annonce envoyé le ${formatDateFr(sub.giftAnnouncementSentAt)}`
                              : '📧 E-mail d’annonce pas encore envoyé'}
                          </p>
                        )}
                        {isOneTimePack && !isManualNoCard && (
                          <p className="text-[11px] text-[#5C534A]">
                            {sub.continuationEmailSentAt
                              ? `✅ Mail auto « Continuer l’aventure » envoyé le ${formatDateFr(sub.continuationEmailSentAt)}`
                              : '📧 Mail auto « Continuer l’aventure » programmé à la fin du dernier mois'}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C534A]">
                      <span className="inline-flex items-center gap-1">
                        {isGifted ? (
                          <Gift className="w-3.5 h-3.5 text-[#B82E3D]" />
                        ) : isCash ? (
                          <Banknote className="w-3.5 h-3.5 text-amber-700" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5 text-[#21463A]" />
                        )}
                        {isGifted
                          ? 'Offert par l’atelier (sans CB · exclu du CA)'
                          : isCash
                          ? `Règlement en espèces (sans CB${excludedCA ? ' · exclu du CA en ligne' : ''})`
                          : sub.paymentProvider === 'paypal'
                          ? `PayPal${sub.paypalPayerEmail ? ` (${sub.paypalPayerEmail})` : ''}`
                          : sub.cardLast4
                          ? `Carte •••• ${sub.cardLast4}`
                          : 'Paiement SumUp'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#21463A]" />
                        <span>Inscrit le {formatDateFr(sub.startedAt || sub.createdAt)}</span>
                      </span>
                    </div>

                    {sub.lastError && sub.status === 'past_due' && !isManualNoCard && (
                      <div className="space-y-1.5 bg-rose-50 border border-rose-200 p-3 rounded-xl text-xs">
                        <div className="inline-flex items-center gap-1.5 font-bold text-[#C83E4D]">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{sub.lastError}</span>
                        </div>
                        <p className="text-[11px] text-rose-950 leading-relaxed">
                          💡 <strong>Carte expirée ou refusée :</strong> par sécurité bancaire (3D Secure), le client doit saisir sa nouvelle carte lui-même dans « Mon espace client ». Clique sur <strong>« Demander MAJ carte »</strong> pour lui envoyer le lien direct par e-mail.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* ACTIONS */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {latestInvoice && !isGifted && (
                      <button
                        type="button"
                        onClick={() => setActiveInvoice(latestInvoice)}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#EEF6F3] border border-[#C6DAD2] text-xs font-bold text-[#21463A] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Dernière facture</span>
                      </button>
                    )}

                    {/* MANUAL (GIFT / CASH) SPECIFIC ACTIONS */}
                    {isGifted && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openGiftAnnouncementModal(sub)}
                        className="px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#F3E9D2] border border-[#C99A3B]/65 text-xs font-bold text-[#1D3B31] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5 text-[#B82E3D]" />
                        <span>
                          {sub.giftAnnouncementSentAt
                            ? 'Renvoyer l’annonce'
                            : 'Envoyer l’e-mail d’annonce'}
                        </span>
                      </button>
                    )}

                    {isManualNoCard && isCash && !isOneTimePack && sub.status !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRecordCashRenewal(sub)}
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-xs font-bold text-amber-950 cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Banknote className="w-3.5 h-3.5 text-amber-700" />
                        <span>+1 mois espèces</span>
                      </button>
                    )}

                    {isManualNoCard && isOneTimePack && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleExtendManualDuration(sub)}
                        className="px-3 py-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#DFECE8] border border-[#C6DAD2] text-xs font-bold text-[#21463A] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Prolonger (+1 mois)</span>
                      </button>
                    )}

                    {isManualNoCard && sub.status === 'active' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePauseToggle(sub)}
                          className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleCancelManualSubscription(sub)}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-xs font-semibold text-[#C83E4D] cursor-pointer inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Terminer</span>
                        </button>
                      </>
                    )}

                    {isManualNoCard && sub.status === 'cancelled' && !isOneTimePack && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          const now = Date.now();
                          await onSaveSubscription?.({
                            ...sub,
                            status: 'active',
                            cancelAtPeriodEnd: false,
                            cancelledAt: undefined,
                            nextBillingAt: sub.nextBillingAt > now ? sub.nextBillingAt : addOneMonth(now),
                            updatedAt: now,
                          });
                          showToast(`Mail Club ${sub.subscriptionNumber} réactivé !`);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-semibold text-[#21463A] cursor-pointer inline-flex items-center gap-1"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Réactiver</span>
                      </button>
                    )}

                    {/* STANDARD CARD / PAYPAL ACTIONS */}
                    {!isManualNoCard && isOneTimePack && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSendContinuationEmail(sub, false)}
                        className="px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#F3E9D2] border border-[#C99A3B]/60 text-xs font-bold text-[#1D3B31] cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5 text-[#B82E3D]" />
                        <span>
                          {sub.continuationEmailSentAt
                            ? 'Renvoyer mail « Continuer l’aventure »'
                            : 'Envoyer mail « Continuer l’aventure »'}
                        </span>
                      </button>
                    )}

                    {!isManualNoCard && !isOneTimePack && (sub.status === 'active' || sub.status === 'past_due') && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRequestCardUpdateEmail(sub)}
                          title="Envoie un e-mail au client avec le lien direct vers Mon espace client pour qu'il mette à jour sa carte expirée via 3D Secure"
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                            sub.status === 'past_due'
                              ? 'bg-[#B82E3D] hover:bg-[#9C2331] text-white border-[#B82E3D]'
                              : 'bg-white hover:bg-[#FAF7F2] text-[#1E1B18] border-[#D6CEC2]'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Demander MAJ carte</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleChargeSingleRenewal(sub, 'PAID')}
                          className="px-3 py-1.5 rounded-xl bg-[#EEF6F3] hover:bg-[#DFECE8] border border-[#C6DAD2] text-xs font-bold text-[#21463A] cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>
                            {sub.isTest ? 'Tester renouvellement (PAID)' : 'Prélever maintenant'}
                          </span>
                        </button>

                        {sub.isTest && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleChargeSingleRenewal(sub, 'FAILED')}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-[#C83E4D] cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Simuler échec (test)</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePauseToggle(sub)}
                          className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-semibold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <PauseCircle className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </button>

                        {!sub.cancelAtPeriodEnd && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCancelSubscription(sub, 'period_end')}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-[#D6CEC2] text-xs font-semibold text-amber-900 cursor-pointer"
                          >
                            Fin de période
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleCancelSubscription(sub, 'immediate')}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-xs font-semibold text-[#C83E4D] cursor-pointer inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Résilier</span>
                        </button>
                      </>
                    )}

                    {sub.status === 'paused' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePauseToggle(sub)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-[#21463A] cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>Reprendre</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            isManualNoCard
                              ? handleCancelManualSubscription(sub)
                              : handleCancelSubscription(sub, 'immediate')
                          }
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-xs font-semibold text-[#C83E4D] cursor-pointer"
                        >
                          {isManualNoCard ? 'Terminer' : 'Résilier'}
                        </button>
                      </>
                    )}

                    {!isManualNoCard && sub.status === 'cancelled' && sub.sumupPaymentToken && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          const now = Date.now();
                          await onSaveSubscription?.({
                            ...sub,
                            status: 'active',
                            cancelAtPeriodEnd: false,
                            cancelledAt: undefined,
                            nextBillingAt: sub.nextBillingAt > now ? sub.nextBillingAt : addOneMonth(now),
                            updatedAt: now,
                          });
                          showToast(`Mail Club ${sub.subscriptionNumber} réactivé !`);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-semibold text-[#21463A] cursor-pointer inline-flex items-center gap-1"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Réactiver</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : sub.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] cursor-pointer inline-flex items-center gap-1"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Historique ({(sub.billingHistory || []).length})</span>
                    </button>

                    {(sub.isTest || isManualNoCard) && onDeleteSubscription && (
                      confirmDeleteSubId === sub.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteSubscription(sub.id);
                              setConfirmDeleteSubId(null);
                              showToast(`Fiche ${sub.subscriptionNumber} supprimée.`);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-[#B82E3D] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSubId(null)}
                            className="px-2 py-1.5 rounded-xl bg-white border border-[#D6CEC2] text-[11px] font-semibold text-[#5C534A] cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSubId(sub.id)}
                          className="p-2 rounded-xl text-[#8E8478] hover:text-[#C83E4D] cursor-pointer"
                          title={sub.isTest ? 'Supprimer cet abonnement de test' : 'Supprimer cette fiche'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-4 border-t border-[#E5DDD0] grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-7 space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#5C534A]">
                        Historique des prélèvements
                      </h4>
                      {(sub.billingHistory || []).length === 0 ? (
                        <p className="text-xs text-[#7D746A]">Aucun événement enregistré.</p>
                      ) : (
                        <div className="divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-xl bg-[#FAF7F2]">
                          {(sub.billingHistory || []).map((evt, evtIdx) => (
                            <div
                              key={evt.id}
                              className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="space-y-0.5">
                                <p className="font-bold text-[#1E1B18] flex items-center gap-1.5">
                                  {evt.status === 'PAID' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                  ) : (
                                    <AlertTriangle className="w-3.5 h-3.5 text-[#C83E4D]" />
                                  )}
                                  <span>
                                    {evt.type === 'initial'
                                      ? isOneTimePack
                                        ? 'Règlement ponctuel'
                                        : 'Activation initiale'
                                      : 'Renouvellement mensuel'}{' '}
                                    · {evt.status}
                                  </span>
                                  {evt.transactionCode && (
                                    <span className="font-postal-mono text-[11px] text-[#5C534A]">
                                      ({evt.transactionCode})
                                    </span>
                                  )}
                                </p>
                                {evt.errorMessage && (
                                  <p className="text-[#C83E4D]">{evt.errorMessage}</p>
                                )}
                              </div>
                              <div className="flex items-center gap-2.5 text-right tabular-nums">
                                <div>
                                  <p className="font-bold text-[#1E1B18]">
                                    {formatPriceCents(evt.amountCents, currency)}
                                  </p>
                                  <p className="text-[11px] text-[#7D746A]">
                                    {formatDateTimeFr(evt.at)}
                                  </p>
                                </div>
                                {evt.status === 'PAID' && !isGifted && (evt.amountCents || 0) > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveInvoice(
                                        buildSubscriptionInvoiceData(
                                          sub,
                                          evt,
                                          Math.max(1, (sub.billingHistory || []).length - evtIdx),
                                          settings
                                        )
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EEF6F3] border border-[#C6DAD2] text-[11px] font-bold text-[#21463A] cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <FileText className="w-3 h-3" />
                                    <span>Facture</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-5 space-y-4">
                      <div className="rounded-xl border border-[#C6DAD2] bg-[#F4F9F6] p-3.5 space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E5643] inline-flex items-center gap-1.5">
                          <Home className="w-3.5 h-3.5 text-[#2E7D5B]" />
                          <span>Maison à Valbrume</span>
                        </h4>
                        {sub.valbrumeAddress ? (
                          <div className="space-y-2">
                            <p className="text-xs font-bold text-[#1D3B31]">
                              {sub.valbrumeAddress}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  navigateToPath(
                                    `/valbrume?maisonId=${encodeURIComponent(sub.valbrumeBuildingId || '')}`
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-[#2E7D5B] hover:bg-[#236347] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                              >
                                <MapPin className="w-3 h-3" />
                                <span>Voir sur le plan</span>
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onSaveSubscription?.({
                                    ...sub,
                                    valbrumeBuildingId: undefined,
                                    valbrumeAddress: undefined,
                                    valbrumeAssignedAt: undefined,
                                    updatedAt: Date.now(),
                                  });
                                  showToast('Maison libérée sur le plan de Valbrume.');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#FEE2E2] border border-[#E5B8B8] text-[#991B1B] text-[11px] font-bold cursor-pointer"
                              >
                                Libérer
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-[11px] text-[#5C534A]">
                              Aucune adresse fictive attribuée pour le moment.
                            </p>
                            <button
                              type="button"
                              onClick={() => navigateToPath('/valbrume?hab=free')}
                              className="px-3 py-1.5 rounded-lg bg-[#2E7D5B] hover:bg-[#236347] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Home className="w-3 h-3" />
                              <span>Choisir sur le plan</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#5C534A]">
                          Notes internes BV
                        </h4>
                        <textarea
                          rows={3}
                          value={noteVal}
                          onChange={(e) =>
                            setNotesDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          placeholder="Note de préparation ou suivi client…"
                          className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] text-xs select-text"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await onSaveSubscription?.({
                              ...sub,
                              adminNotes: noteVal.trim() || undefined,
                              updatedAt: Date.now(),
                            });
                            showToast('Note enregistrée.');
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-[#1E1B18] text-white text-xs font-bold cursor-pointer"
                        >
                          Enregistrer la note
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <ShopInvoiceModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />
      {showManualModal && onSaveSubscription && (
        <ShopAdminManualSubscriptionModal
          customers={customers}
          initialCustomer={modalInitialCustomer}
          mailClubSettings={mailClubSettings}
          storeSettings={settings}
          onSaveSubscription={onSaveSubscription}
          onSaveCustomer={onSaveCustomer}
          onClose={() => {
            setShowManualModal(false);
            setModalInitialCustomer(null);
            onClearInitialGiftCustomer?.();
          }}
          showToast={showToast}
        />
      )}

      {giftEmailSub && (() => {
        const baseTpl =
          settings.companySettings?.emailTemplates?.subscription_gifted ||
          DEFAULT_EMAIL_TEMPLATES.subscription_gifted;
        const previewVars = buildSubscriptionEmailVariables({
          ...giftEmailSub,
          giftReason: giftEmailReason,
          giftPersonalMessage: giftEmailMsg.trim() || undefined,
        });
        const fill = (raw: string) =>
          Object.entries(previewVars)
            .reduce((acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), v), raw)
            .replace(/\n{3,}/g, '\n\n')
            .trim();
        const defaultSubject = fill(baseTpl.subject);
        const defaultBody = fill(baseTpl.body);

        return (
          <div
            className="fixed inset-0 z-[130] bg-[#1E1B18]/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
            role="dialog"
            aria-modal="true"
            onClick={() => setGiftEmailSub(null)}
          >
            <form
              onSubmit={handleConfirmSendGiftAnnouncement}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl max-h-[90dvh] bg-[#FCFBF8] rounded-[24px] border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 bg-[#21463A] text-white flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <p className="text-xs text-[#F5DFB0] font-medium">
                    Annonce Mail Club offert · {giftEmailSub.subscriptionNumber}
                  </p>
                  <h3 className="font-editorial text-lg font-bold leading-snug truncate">
                    Envoyer l’e-mail à {giftEmailSub.customer.fullName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setGiftEmailSub(null)}
                  aria-label="Fermer"
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                <div className="text-xs text-[#5C534A] bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl p-3">
                  Destinataire : <strong className="text-[#1E1B18]">{giftEmailSub.customerEmail}</strong> ·{' '}
                  Formule : <strong className="text-[#21463A]">{giftEmailSub.formulaName}</strong> ·{' '}
                  Durée : <strong className="text-[#1E1B18]">{previewVars.duree_offerte}</strong>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-bold text-[#1E1B18]">
                    Motif indiqué dans l’e-mail
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {GIFT_REASON_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGiftEmailReason(opt.id)}
                        className={`p-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer transition-all ${
                          giftEmailReason === opt.id
                            ? 'bg-[#FFF7F5] border-[#B82E3D] text-[#B82E3D]'
                            : 'bg-white border-[#E5DDD0] text-[#37322D] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#37322D]">
                    Message personnalisé (facultatif)
                  </span>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={giftEmailMsg}
                    onChange={(e) => setGiftEmailMsg(e.target.value)}
                    placeholder="Ex : Bravo pour ta victoire au jeu concours !"
                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] resize-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C534A]">
                    Objet (laisser vide pour le texte par défaut)
                  </span>
                  <input
                    type="text"
                    value={giftEmailSubjectOverride}
                    onChange={(e) => setGiftEmailSubjectOverride(e.target.value)}
                    placeholder={defaultSubject}
                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C534A]">
                    Contenu de l’e-mail (modifiable pour cet envoi)
                  </span>
                  <textarea
                    rows={6}
                    value={giftEmailBodyOverride}
                    onChange={(e) => setGiftEmailBodyOverride(e.target.value)}
                    placeholder={defaultBody}
                    className="w-full px-3 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs text-[#1E1B18] leading-relaxed"
                  />
                </label>

                {!giftEmailBodyOverride.trim() && (
                  <div className="p-3 rounded-xl bg-white border border-[#E5DDD0] text-[11px] text-[#37322D] whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                    <p className="font-bold text-[#21463A] mb-1">Aperçu : {defaultSubject}</p>
                    {defaultBody}
                  </div>
                )}
              </div>

              <div className="px-5 py-3 border-t border-[#EFE8DC] bg-[#FAF7F2] flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setGiftEmailSub(null)}
                  className="px-4 py-2 rounded-xl border border-[#D6CEC2] bg-white text-xs font-semibold text-[#5C534A] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={sendingGiftEmail}
                  className="px-4 py-2 rounded-xl bg-[#21463A] hover:bg-[#18352C] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingGiftEmail ? 'Envoi…' : 'Envoyer l’e-mail'}</span>
                </button>
              </div>
            </form>
          </div>
        );
      })()}
        </>
      )}
    </div>
  );
};
