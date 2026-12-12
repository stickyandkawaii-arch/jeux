import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  History,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ShopCustomerProfile,
  ShopEmailTemplateKey,
  ShopInactiveCustomerReminderSettings,
  ShopInactiveReminderStep,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopPromoCode,
  ShopReminderLog,
  ShopStoreSettings,
} from '../../../types';
import { formatPriceCents } from '../../../data/defaultShopSettings';
import {
  DEFAULT_EMAIL_TEMPLATES,
  renderEmailTemplate,
} from '../../../data/defaultLegalContent';
import { getActiveSiteTheme } from '../../../utils/siteTheme';
import {
  getEffectiveCompanySettings,
  saveShopReminderLog,
  sendShopTemplateEmail,
} from '../../../utils/shopDataService';

export interface ShopBVInactiveRemindersPanelProps {
  customers: ShopCustomerProfile[];
  orders: ShopOrder[];
  newsletterSubscribers: ShopNewsletterSubscriber[];
  reminderLogs: ShopReminderLog[];
  settings: ShopStoreSettings;
  adminEmail?: string;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onSaveReminderLog?: (log: ShopReminderLog) => Promise<void> | void;
  onOpenEmailTemplates?: (key?: ShopEmailTemplateKey) => void;
  showToast: (msg: string) => void;
}

interface InactiveBuyerRow {
  email: string;
  fullName: string;
  firstName: string;
  lastOrderAt: number;
  lastOrderNumber: string;
  daysSinceLastOrder: number;
  paidOrdersCount: number;
  totalSpentCents: number;
  isOptedIn: boolean;
  isUnsubscribed: boolean;
  deletionRequested: boolean;
  lastReminderAt?: number;
  remindersSinceLastOrder: number;
  nextDueStep: ShopInactiveReminderStep | null;
  nextDueStepIndex: number;
  isEligibleNow: boolean;
  ineligibleReason?: string;
}

const DAY_PRESETS = [30, 45, 60, 90, 120, 180];

const STEP_PLACEHOLDERS = [
  '{prenom}',
  '{jours_inactivite}',
  '{derniere_commande}',
  '{code_promo}',
  '{avantage_promo}',
  '{bloc_code_promo}',
  '{lien_boutique}',
  '{boutique}',
];

function formatPromoBenefitLabel(promo?: ShopPromoCode): string {
  if (!promo) return '';
  const dType = promo.discountType || promo.type || 'percent';
  const base =
    dType === 'percent'
      ? `−${promo.value}% sur ta commande`
      : `${formatPriceCents(promo.value)} offerts sur ta commande`;
  if (promo.minSubtotalCents && promo.minSubtotalCents > 0) {
    return `${base} (dès ${formatPriceCents(promo.minSubtotalCents)} d’achats)`;
  }
  return base;
}

function buildDefaultStepSubject(index: number): string {
  if (index === 0) return DEFAULT_EMAIL_TEMPLATES.inactive_customer_reminder.subject;
  if (index === 1) return 'Une petite attention t’attend à l’atelier · {boutique}';
  return 'Dernier petit coucou & code privilège · {boutique}';
}

function buildDefaultStepBody(index: number): string {
  if (index === 0) return DEFAULT_EMAIL_TEMPLATES.inactive_customer_reminder.body;
  if (index === 1) {
    return `Coucou {prenom},

Cela fait déjà {jours_inactivite} jours depuis ta dernière commande ({derniere_commande}) ! Plusieurs nouvelles créations illustrées viennent de sortir sur la boutique.

{bloc_code_promo}Viens découvrir les nouveautés de l’atelier par ici :
{lien_boutique}

À très vite,
{boutique}`;
  }
  return `Coucou {prenom},

On ne t’a pas revu(e) à l’atelier depuis {jours_inactivite} jours (commande {derniere_commande}), alors je voulais te glisser une petite surprise avant de tourner la page.

{bloc_code_promo}Découvre les créations du moment sur la boutique :
{lien_boutique}

Douce journée créative,
{boutique}`;
}

function normalizeInitialSteps(settings: ShopStoreSettings): ShopInactiveReminderStep[] {
  const cfg = settings.inactiveCustomerReminderSettings;
  const globalTpl =
    settings.companySettings?.emailTemplates?.inactive_customer_reminder ||
    DEFAULT_EMAIL_TEMPLATES.inactive_customer_reminder;

  if (cfg?.steps && Array.isArray(cfg.steps) && cfg.steps.length > 0) {
    return [...cfg.steps]
      .map((s, idx) => ({
        id: (s.id || `step_${idx + 1}`).trim(),
        label: (s.label || `Relance ${idx + 1}`).trim(),
        enabled: s.enabled !== false,
        inactivityDays: Math.min(730, Math.max(7, Number(s.inactivityDays) || 60)),
        promoCode: (s.promoCode || '').trim().toUpperCase(),
        emailSubject:
          typeof s.emailSubject === 'string' && s.emailSubject.trim()
            ? s.emailSubject
            : globalTpl.subject,
        emailBody:
          typeof s.emailBody === 'string' && s.emailBody.trim()
            ? s.emailBody
            : globalTpl.body,
      }))
      .sort((a, b) => a.inactivityDays - b.inactivityDays);
  }

  return [
    {
      id: 'step_1',
      label: 'Relance 1',
      enabled: true,
      inactivityDays: Math.min(730, Math.max(7, Number(cfg?.inactivityDays) || 60)),
      promoCode: (cfg?.promoCode || '').trim().toUpperCase(),
      emailSubject: globalTpl.subject,
      emailBody: globalTpl.body,
    },
  ];
}

function hasStepAlreadyBeenSent(
  step: ShopInactiveReminderStep,
  stepIndex: number,
  logsSinceLastOrder: ShopReminderLog[]
): boolean {
  if (
    logsSinceLastOrder.some((l) => String(l.metadata?.stepId || '').trim() === step.id)
  ) {
    return true;
  }
  const legacyLogs = logsSinceLastOrder.filter((l) => !l.metadata?.stepId);
  if (legacyLogs.length === 0) return false;
  if (
    legacyLogs.some(
      (l) => Number(l.metadata?.inactivityDays || 0) === step.inactivityDays
    )
  ) {
    return true;
  }
  return stepIndex < legacyLogs.length;
}

export const ShopBVInactiveRemindersPanel: React.FC<ShopBVInactiveRemindersPanelProps> = ({
  customers,
  orders,
  newsletterSubscribers,
  reminderLogs,
  settings,
  adminEmail,
  onSaveSettings,
  onSaveReminderLog,
  showToast,
}) => {
  const savedCfg: Partial<ShopInactiveCustomerReminderSettings> =
    settings.inactiveCustomerReminderSettings || {};

  const [enabled, setEnabled] = useState<boolean>(Boolean(savedCfg.enabled));
  const [cooldownDays, setCooldownDays] = useState<number>(
    Math.min(365, Math.max(1, Number(savedCfg.cooldownDays) || 14))
  );
  const [requireMarketingOptIn, setRequireMarketingOptIn] = useState<boolean>(
    savedCfg.requireMarketingOptIn !== false
  );
  const [steps, setSteps] = useState<ShopInactiveReminderStep[]>(() =>
    normalizeInitialSteps(settings)
  );
  const [selectedStepId, setSelectedStepId] = useState<string>(
    () => normalizeInitialSteps(settings)[0]?.id || 'step_1'
  );
  const [showPreview, setShowPreview] = useState<boolean>(false);

  const [savingRules, setSavingRules] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testRecipient, setTestRecipient] = useState<string>(
    adminEmail ||
      getEffectiveCompanySettings(settings).adminNotificationEmail ||
      'stickyandkawaii@gmail.com'
  );
  const [sendingEmailKey, setSendingEmailKey] = useState<string | null>(null);
  const [batchConfirmOpen, setBatchConfirmOpen] = useState(false);
  const [batchSending, setBatchSending] = useState(false);

  const [viewFilter, setViewFilter] = useState<'eligible' | 'all_inactive' | 'history'>('eligible');
  const [search, setSearch] = useState('');

  const allPromoCodes = useMemo(() => settings.promoCodes || [], [settings.promoCodes]);
  const activePromoCodes = useMemo(
    () =>
      allPromoCodes.filter(
        (p) => p.active !== false && (!p.expiresAt || p.expiresAt > Date.now())
      ),
    [allPromoCodes]
  );

  const orderedSteps = useMemo(
    () => [...steps].sort((a, b) => a.inactivityDays - b.inactivityDays),
    [steps]
  );
  const activeSteps = useMemo(
    () => orderedSteps.filter((s) => s.enabled !== false),
    [orderedSteps]
  );

  const selectedStepIndex = Math.max(
    0,
    steps.findIndex((s) => s.id === selectedStepId)
  );
  const selectedStep = steps[selectedStepIndex] || steps[0];

  const minTriggerDays =
    activeSteps.length > 0
      ? Math.min(...activeSteps.map((s) => Math.max(7, Number(s.inactivityDays) || 60)))
      : Math.min(...orderedSteps.map((s) => Math.max(7, Number(s.inactivityDays) || 60)), 60);

  const effectiveCooldownDays = Math.min(365, Math.max(1, Number(cooldownDays) || 14));

  const inactiveReminderLogs = useMemo(
    () =>
      reminderLogs
        .filter((l) => l.templateKey === 'inactive_customer_reminder')
        .sort((a, b) => (b.sentAt || 0) - (a.sentAt || 0)),
    [reminderLogs]
  );

  const updateSelectedStep = (patch: Partial<ShopInactiveReminderStep>) => {
    if (!selectedStep) return;
    setSteps((prev) =>
      prev.map((s) => (s.id === selectedStep.id ? { ...s, ...patch } : s))
    );
  };

  const handleAddStep = () => {
    if (steps.length >= 8) {
      showToast('Maximum 8 relances configurables.');
      return;
    }
    const maxDays = Math.max(30, ...steps.map((s) => Number(s.inactivityDays) || 30));
    const nextDays = Math.min(730, maxDays + 30);
    const nextIdx = steps.length;
    const nextId = `step_${Date.now().toString(36)}`;
    const newStep: ShopInactiveReminderStep = {
      id: nextId,
      label: `Relance ${nextIdx + 1}`,
      enabled: true,
      inactivityDays: nextDays,
      promoCode: '',
      emailSubject: buildDefaultStepSubject(nextIdx),
      emailBody: buildDefaultStepBody(nextIdx),
    };
    setSteps((prev) => [...prev, newStep]);
    setSelectedStepId(nextId);
  };

  const handleRemoveStep = (stepId: string) => {
    if (steps.length <= 1) {
      showToast('Au moins 1 relance doit rester configurée.');
      return;
    }
    const remaining = steps.filter((s) => s.id !== stepId);
    setSteps(remaining);
    if (selectedStepId === stepId) {
      setSelectedStepId(remaining[0]?.id || '');
    }
  };

  const buildVariablesForStep = (
    step: ShopInactiveReminderStep,
    params: {
      firstName: string;
      daysSince: number;
      lastOrderAt: number;
      lastOrderNumber?: string;
    }
  ) => {
    const cleanCode = (step.promoCode || '').trim().toUpperCase();
    const matchedPromo = cleanCode
      ? allPromoCodes.find((p) => (p.code || '').trim().toUpperCase() === cleanCode)
      : undefined;
    const benefitLabel = formatPromoBenefitLabel(matchedPromo);
    const promoBlock = cleanCode
      ? `Pour fêter tes retrouvailles avec l’atelier, profite du code privilège ${cleanCode}${
          benefitLabel ? ` (${benefitLabel})` : ''
        } sur ta prochaine commande !\n\n`
      : '';
    const lastOrderDateStr = Number.isFinite(Number(params.lastOrderAt))
      ? new Intl.DateTimeFormat('fr-FR', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        }).format(new Date(Number(params.lastOrderAt)))
      : '—';
    const company = getEffectiveCompanySettings(settings);
    const siteUrl = (company.websiteUrl || 'https://stickyandkawaii.eu').replace(/\/+$/, '');

    return {
      prenom: params.firstName,
      jours_inactivite: String(params.daysSince),
      derniere_commande: params.lastOrderNumber
        ? `${params.lastOrderNumber} du ${lastOrderDateStr}`
        : lastOrderDateStr,
      code_promo: cleanCode,
      avantage_promo: benefitLabel,
      bloc_code_promo: promoBlock,
      lien_boutique: `${siteUrl}/#boutique`,
      boutique: company.brandName || settings.storeName || 'Sticky & Kawaii',
    };
  };

  const buyerRows = useMemo<InactiveBuyerRow[]>(() => {
    const now = Date.now();
    const cooldownMs = effectiveCooldownDays * 24 * 3600 * 1000;

    const profileByEmail = new Map<string, ShopCustomerProfile>();
    for (const c of customers) {
      const em = (c.email || '').trim().toLowerCase();
      if (em) profileByEmail.set(em, c);
    }

    const nlByEmail = new Map<string, ShopNewsletterSubscriber>();
    for (const s of newsletterSubscribers) {
      const em = (s.email || '').trim().toLowerCase();
      if (em) nlByEmail.set(em, s);
    }

    const aggByEmail = new Map<
      string,
      {
        email: string;
        fullName: string;
        lastOrderAt: number;
        lastOrderNumber: string;
        paidOrdersCount: number;
        totalSpentCents: number;
      }
    >();

    for (const o of orders) {
      if (!o || o.isTestOrder || o.paymentStatus !== 'PAID') continue;
      if (o.fulfillmentStatus === 'cancelled' || o.fulfillmentStatus === 'refunded') continue;
      const em = (o.customer?.email || '').trim().toLowerCase();
      if (!em) continue;
      const ts = Number(o.createdAt || o.updatedAt || 0);
      if (!ts) continue;

      const existing = aggByEmail.get(em);
      if (!existing) {
        aggByEmail.set(em, {
          email: em,
          fullName: (o.customer?.fullName || '').trim() || em,
          lastOrderAt: ts,
          lastOrderNumber: o.orderNumber || '',
          paidOrdersCount: 1,
          totalSpentCents: o.totalCents || 0,
        });
      } else {
        existing.paidOrdersCount += 1;
        existing.totalSpentCents += o.totalCents || 0;
        if (ts > existing.lastOrderAt) {
          existing.lastOrderAt = ts;
          existing.lastOrderNumber = o.orderNumber || '';
          if (o.customer?.fullName) existing.fullName = o.customer.fullName.trim();
        }
      }
    }

    const rows: InactiveBuyerRow[] = [];
    for (const entry of aggByEmail.values()) {
      const profile = profileByEmail.get(entry.email);
      const nlSub = nlByEmail.get(entry.email);
      const elapsedMs = Math.max(0, now - entry.lastOrderAt);
      const daysSince = Math.floor(elapsedMs / (24 * 3600 * 1000));

      const deletionRequested = Boolean(profile?.deletionRequested);
      const isUnsubscribed =
        nlSub?.status === 'unsubscribed' || Boolean(profile?.newsletterUnsubscribedAt);
      const isOptedIn =
        !isUnsubscribed &&
        Boolean(
          nlSub?.status === 'subscribed' ||
            profile?.newsletterSubscribed ||
            profile?.newsletterOptIn
        );

      const pastLogs = inactiveReminderLogs.filter(
        (r) => (r.customerEmail || '').trim().toLowerCase() === entry.email
      );
      const lastReminderAt =
        pastLogs.reduce((max, r) => Math.max(max, r.sentAt || 0), 0) || undefined;
      const logsSinceLastOrder = pastLogs.filter(
        (r) => (r.sentAt || 0) >= entry.lastOrderAt
      );

      let nextDueStep: ShopInactiveReminderStep | null = null;
      let nextDueStepIndex = -1;
      for (let i = 0; i < activeSteps.length; i++) {
        const candidate = activeSteps[i];
        if (!hasStepAlreadyBeenSent(candidate, i, logsSinceLastOrder)) {
          nextDueStep = candidate;
          nextDueStepIndex = i;
          break;
        }
      }

      let isEligibleNow = true;
      let ineligibleReason: string | undefined;

      if (deletionRequested) {
        isEligibleNow = false;
        ineligibleReason = 'Suppression RGPD demandée';
      } else if (activeSteps.length === 0) {
        isEligibleNow = false;
        ineligibleReason = 'Aucune relance active configurée';
      } else if (!nextDueStep) {
        isEligibleNow = false;
        ineligibleReason = `Toutes les relances envoyées (${logsSinceLastOrder.length}/${activeSteps.length})`;
      } else if (daysSince < nextDueStep.inactivityDays) {
        isEligibleNow = false;
        const remainingDays = nextDueStep.inactivityDays - daysSince;
        ineligibleReason = `${nextDueStep.label || `Relance ${nextDueStepIndex + 1}`} dans ${remainingDays} j (seuil ${nextDueStep.inactivityDays} j)`;
      } else if (requireMarketingOptIn && !isOptedIn) {
        isEligibleNow = false;
        ineligibleReason = isUnsubscribed ? 'Désinscrit newsletter' : 'Non inscrit newsletter';
      } else if (lastReminderAt && now - lastReminderAt < cooldownMs) {
        const waitDays = Math.ceil((cooldownMs - (now - lastReminderAt)) / (24 * 3600 * 1000));
        isEligibleNow = false;
        ineligibleReason = `Délai anti-doublon · attendre ${waitDays} j`;
      }

      const fullName =
        (
          profile?.fullName ||
          `${profile?.firstName || ''} ${profile?.lastName || ''}`.trim() ||
          entry.fullName
        ).trim() || entry.email;
      const firstName =
        (profile?.firstName || (fullName !== entry.email ? fullName.split(/\s+/)[0] : '')).trim() ||
        'ami(e)';

      rows.push({
        email: entry.email,
        fullName,
        firstName,
        lastOrderAt: entry.lastOrderAt,
        lastOrderNumber: entry.lastOrderNumber,
        daysSinceLastOrder: daysSince,
        paidOrdersCount: entry.paidOrdersCount,
        totalSpentCents: entry.totalSpentCents,
        isOptedIn,
        isUnsubscribed,
        deletionRequested,
        lastReminderAt,
        remindersSinceLastOrder: logsSinceLastOrder.length,
        nextDueStep,
        nextDueStepIndex,
        isEligibleNow,
        ineligibleReason,
      });
    }

    return rows.sort((a, b) => b.daysSinceLastOrder - a.daysSinceLastOrder);
  }, [
    customers,
    newsletterSubscribers,
    orders,
    inactiveReminderLogs,
    activeSteps,
    effectiveCooldownDays,
    requireMarketingOptIn,
  ]);

  const eligibleRows = useMemo(() => buyerRows.filter((r) => r.isEligibleNow), [buyerRows]);
  const allInactiveRows = useMemo(
    () => buyerRows.filter((r) => r.daysSinceLastOrder >= minTriggerDays),
    [buyerRows, minTriggerDays]
  );

  const recoveredCount = useMemo(() => {
    const earliestReminderByEmail = new Map<string, number>();
    for (const log of inactiveReminderLogs) {
      const em = (log.customerEmail || '').trim().toLowerCase();
      if (!em || !log.sentAt) continue;
      const prev = earliestReminderByEmail.get(em);
      if (!prev || log.sentAt < prev) earliestReminderByEmail.set(em, log.sentAt);
    }
    let count = 0;
    for (const row of buyerRows) {
      const firstRem = earliestReminderByEmail.get(row.email);
      if (firstRem && row.lastOrderAt > firstRem) count += 1;
    }
    return count;
  }, [buyerRows, inactiveReminderLogs]);

  const displayedRows = useMemo(() => {
    const source = viewFilter === 'eligible' ? eligibleRows : allInactiveRows;
    const q = search.trim().toLowerCase();
    if (!q) return source;
    return source.filter((r) =>
      `${r.fullName} ${r.email} ${r.lastOrderNumber}`.toLowerCase().includes(q)
    );
  }, [viewFilter, eligibleRows, allInactiveRows, search]);

  const displayedHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inactiveReminderLogs;
    return inactiveReminderLogs.filter((l) =>
      `${l.customerName || ''} ${l.customerEmail} ${l.orderNumber || ''} ${l.metadata?.stepLabel || ''} ${l.metadata?.promoCode || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [inactiveReminderLogs, search]);

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    try {
      const sanitizedSteps: ShopInactiveReminderStep[] = [...steps]
        .map((s, idx) => ({
          id: (s.id || `step_${idx + 1}`).trim(),
          label: (s.label || `Relance ${idx + 1}`).trim(),
          enabled: s.enabled !== false,
          inactivityDays: Math.min(730, Math.max(7, Number(s.inactivityDays) || 60)),
          promoCode: (s.promoCode || '').trim().toUpperCase() || undefined,
          emailSubject:
            (s.emailSubject || '').trim() ||
            DEFAULT_EMAIL_TEMPLATES.inactive_customer_reminder.subject,
          emailBody:
            (s.emailBody || '').trim() ||
            DEFAULT_EMAIL_TEMPLATES.inactive_customer_reminder.body,
        }))
        .sort((a, b) => a.inactivityDays - b.inactivityDays);

      setSteps(sanitizedSteps);
      const firstStep = sanitizedSteps[0];
      const nextCfg: ShopInactiveCustomerReminderSettings = {
        enabled,
        inactivityDays: firstStep?.inactivityDays || 60,
        cooldownDays: effectiveCooldownDays,
        maxRemindersPerCycle: Math.max(1, sanitizedSteps.length),
        requireMarketingOptIn,
        promoCode: firstStep?.promoCode || undefined,
        steps: sanitizedSteps,
        updatedAt: Date.now(),
      };

      await onSaveSettings({
        ...settings,
        inactiveCustomerReminderSettings: nextCfg,
        updatedAt: Date.now(),
      });
      const enabledCount = sanitizedSteps.filter((s) => s.enabled !== false).length;
      showToast(
        enabled
          ? `${enabledCount} relance${enabledCount > 1 ? 's' : ''} automatique${enabledCount > 1 ? 's' : ''} enregistrée${enabledCount > 1 ? 's' : ''} et activée${enabledCount > 1 ? 's' : ''}.`
          : `Séquence de ${sanitizedSteps.length} relance${sanitizedSteps.length > 1 ? 's' : ''} enregistrée (envoi auto en pause).`
      );
    } finally {
      setSavingRules(false);
    }
  };

  const handleSendTestSelectedStep = async () => {
    if (!selectedStep) return;
    const target =
      testRecipient.trim() ||
      adminEmail ||
      getEffectiveCompanySettings(settings).adminNotificationEmail ||
      'stickyandkawaii@gmail.com';
    if (!target.includes('@')) {
      showToast('Saisis une adresse e-mail valide pour le test.');
      return;
    }
    setSendingTest(true);
    try {
      const vars = buildVariablesForStep(selectedStep, {
        firstName: 'Camille',
        daysSince: selectedStep.inactivityDays,
        lastOrderAt: Date.now() - selectedStep.inactivityDays * 24 * 3600 * 1000,
        lastOrderNumber: 'SK-2026-042',
      });
      const res = await sendShopTemplateEmail({
        settings,
        templateKey: 'inactive_customer_reminder',
        to: target,
        variables: vars,
        isTest: true,
        subjectOverride: selectedStep.emailSubject,
        bodyOverride: selectedStep.emailBody,
      });
      showToast(
        res.sent
          ? `Test « ${selectedStep.label || 'Relance'} » envoyé à ${target}.`
          : `Échec de l’envoi test : ${res.error || 'vérifie BREVO_API_KEY'}.`
      );
    } finally {
      setSendingTest(false);
    }
  };

  const sendStepToRow = async (
    row: InactiveBuyerRow,
    step: ShopInactiveReminderStep,
    stepIdx: number,
    automatic = false
  ): Promise<boolean> => {
    const vars = buildVariablesForStep(step, {
      firstName: row.firstName,
      daysSince: row.daysSinceLastOrder,
      lastOrderAt: row.lastOrderAt,
      lastOrderNumber: row.lastOrderNumber,
    });
    const res = await sendShopTemplateEmail({
      settings,
      templateKey: 'inactive_customer_reminder',
      to: row.email,
      variables: vars,
      isTest: false,
      subjectOverride: step.emailSubject,
      bodyOverride: step.emailBody,
    });
    if (res.sent) {
      const log: ShopReminderLog = {
        id: `rem_inact_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        orderNumber: row.lastOrderNumber || undefined,
        customerEmail: row.email,
        customerName: row.fullName,
        templateKey: 'inactive_customer_reminder',
        status: 'sent',
        sentAt: Date.now(),
        metadata: {
          stepId: step.id,
          stepIndex: stepIdx,
          stepLabel: step.label || `Relance ${stepIdx + 1}`,
          inactivityDays: step.inactivityDays,
          daysSinceLastOrder: row.daysSinceLastOrder,
          promoCode: (step.promoCode || '').trim().toUpperCase() || undefined,
          automatic,
        },
      };
      await saveShopReminderLog(log);
      await onSaveReminderLog?.(log);
      return true;
    }
    return false;
  };

  const handleSendSingle = async (row: InactiveBuyerRow) => {
    const step = row.nextDueStep || selectedStep || activeSteps[0] || orderedSteps[0];
    if (!step) return;
    const stepIdx = Math.max(0, orderedSteps.findIndex((s) => s.id === step.id));
    setSendingEmailKey(row.email);
    try {
      const ok = await sendStepToRow(row, step, stepIdx, false);
      showToast(
        ok
          ? `${step.label || `Relance ${stepIdx + 1}`} envoyée à ${row.fullName} (${row.email}).`
          : `Échec de l’envoi vers ${row.email} (vérifie la configuration Brevo/SMTP).`
      );
    } finally {
      setSendingEmailKey(null);
    }
  };

  const handleSendBatchEligible = async () => {
    if (eligibleRows.length === 0) return;
    setBatchSending(true);
    setBatchConfirmOpen(false);
    let sentCount = 0;
    let failCount = 0;
    try {
      for (const row of eligibleRows) {
        if (!row.nextDueStep) continue;
        const ok = await sendStepToRow(
          row,
          row.nextDueStep,
          Math.max(0, row.nextDueStepIndex),
          false
        );
        if (ok) sentCount += 1;
        else failCount += 1;
      }
      showToast(
        failCount === 0
          ? `${sentCount} e-mail${sentCount > 1 ? 's' : ''} de relance envoyé${sentCount > 1 ? 's' : ''} avec succès !`
          : `${sentCount} envoyé(s), ${failCount} échec(s) — vérifie la configuration e-mail.`
      );
    } finally {
      setBatchSending(false);
    }
  };

  const selectedPromoObj = selectedStep?.promoCode
    ? allPromoCodes.find(
        (p) => (p.code || '').trim().toUpperCase() === selectedStep.promoCode?.trim().toUpperCase()
      )
    : undefined;
  const selectedPromoIsExpiredOrMissing =
    Boolean(selectedStep?.promoCode) &&
    (!selectedPromoObj ||
      selectedPromoObj.active === false ||
      Boolean(selectedPromoObj.expiresAt && selectedPromoObj.expiresAt <= Date.now()));

  const previewRendered = useMemo(() => {
    if (!showPreview || !selectedStep) return null;
    const baseTpl = DEFAULT_EMAIL_TEMPLATES.inactive_customer_reminder;
    const vars = buildVariablesForStep(selectedStep, {
      firstName: 'Camille',
      daysSince: selectedStep.inactivityDays,
      lastOrderAt: Date.now() - selectedStep.inactivityDays * 24 * 3600 * 1000,
      lastOrderNumber: 'SK-2026-042',
    });
    return renderEmailTemplate(
      {
        ...baseTpl,
        subject: selectedStep.emailSubject || baseTpl.subject,
        body: selectedStep.emailBody || baseTpl.body,
      },
      vars,
      false,
      getActiveSiteTheme(settings.siteTheme)
    );
  }, [showPreview, selectedStep, settings, allPromoCodes]);

  return (
    <div className="space-y-6">
      {/* 1. SEQUENCE CONFIGURATION CARD */}
      <form
        onSubmit={handleSaveRules}
        className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-editorial text-xl font-bold text-[#21463A]">
              Relances progressives après inactivité
            </h2>
            <p className="text-xs text-[#5C534A] max-w-2xl leading-relaxed">
              Crée une séquence de plusieurs relances (ex. J+45, J+90, J+180) avec pour chacune son propre e-mail et son propre code promo. Le compteur repart à zéro dès que le client repasse commande.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingRules}
            className="px-5 py-2.5 bg-[#21463A] hover:bg-[#19352C] text-white text-xs font-bold rounded-full cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingRules ? 'Enregistrement…' : 'Enregistrer les relances'}</span>
          </button>
        </div>

        {/* Global sequence options */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 py-4 border-y border-[#E5DDD0] items-center">
          <label className="lg:col-span-5 inline-flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 rounded text-[#21463A] shrink-0"
            />
            <div>
              <span className="block text-sm font-bold text-[#1E1B18]">
                Activer l’envoi automatique programmé
              </span>
              <span className="block text-[11px] text-[#5C534A]">
                Vérification automatique toutes les 30 min · 1 relance à la fois par client.
              </span>
            </div>
          </label>

          <label className="lg:col-span-3 flex items-center gap-2 text-xs">
            <span className="font-semibold text-[#1E1B18] whitespace-nowrap">
              Écart mini entre 2 envois :
            </span>
            <input
              type="number"
              min={1}
              max={365}
              value={cooldownDays}
              onChange={(e) => setCooldownDays(parseInt(e.target.value, 10) || 7)}
              className="w-20 px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold tabular-nums text-[#1E1B18]"
            />
            <span className="text-[#5C534A]">j</span>
          </label>

          <label className="lg:col-span-4 inline-flex items-center gap-2 text-xs font-semibold text-[#1E1B18] cursor-pointer">
            <input
              type="checkbox"
              checked={requireMarketingOptIn}
              onChange={(e) => setRequireMarketingOptIn(e.target.checked)}
              className="rounded text-[#21463A] shrink-0"
            />
            <span>Clients inscrits à la newsletter uniquement (RGPD)</span>
          </label>
        </div>

        {/* Step selector tabs + Add button */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {steps.map((step, idx) => {
              const isSelected = selectedStep?.id === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setSelectedStepId(step.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#21463A] text-white border-[#21463A]'
                      : 'bg-[#FAF7F2] text-[#1E1B18] border-[#D6CEC2] hover:bg-white'
                  } ${step.enabled === false ? 'opacity-65' : ''}`}
                >
                  <span>{step.label?.trim() || `Relance ${idx + 1}`}</span>
                  <span className="tabular-nums opacity-85">· {step.inactivityDays} j</span>
                  {step.promoCode && (
                    <span className="font-mono text-[11px] opacity-90">· {step.promoCode}</span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleAddStep}
            disabled={steps.length >= 8}
            className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-[#21463A] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5 text-[#C83E4D]" />
            <span>Ajouter une relance</span>
          </button>
        </div>

        {/* Active step editor */}
        {selectedStep && (
          <div className="pt-4 border-t border-[#E5DDD0] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[220px]">
                <label className="space-y-1 flex-1 max-w-xs">
                  <span className="block text-[11px] font-bold text-[#5C534A]">
                    Nom de cette relance
                  </span>
                  <input
                    type="text"
                    value={selectedStep.label || ''}
                    onChange={(e) => updateSelectedStep({ label: e.target.value })}
                    placeholder={`Relance ${selectedStepIndex + 1}`}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-bold text-[#1E1B18] select-text"
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1E1B18] cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={selectedStep.enabled !== false}
                    onChange={(e) => updateSelectedStep({ enabled: e.target.checked })}
                    className="rounded text-[#21463A]"
                  />
                  <span>Relance active</span>
                </label>
              </div>

              {steps.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveStep(selectedStep.id)}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#9E2433] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer cette relance</span>
                </button>
              )}
            </div>

            {/* Step delay + Promo code */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    Déclencher après X jours sans commande *
                  </span>
                  <input
                    type="number"
                    min={7}
                    max={730}
                    value={selectedStep.inactivityDays}
                    onChange={(e) =>
                      updateSelectedStep({
                        inactivityDays: Math.min(730, Math.max(7, parseInt(e.target.value, 10) || 7)),
                      })
                    }
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-sm font-bold tabular-nums text-[#1E1B18]"
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DAY_PRESETS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => updateSelectedStep({ inactivityDays: d })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer tabular-nums ${
                        selectedStep.inactivityDays === d
                          ? 'bg-[#21463A] text-white border-[#21463A]'
                          : 'bg-white text-[#5C534A] border-[#D6CEC2] hover:border-[#21463A]'
                      }`}
                    >
                      {d} j
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#1E1B18]">
                    Code promo associé à cette relance (optionnel)
                  </span>
                  <div className="flex flex-wrap sm:flex-nowrap gap-2">
                    <select
                      value={
                        activePromoCodes.some(
                          (pc) =>
                            (pc.code || '').toUpperCase() ===
                            (selectedStep.promoCode || '').toUpperCase()
                        )
                          ? (selectedStep.promoCode || '').toUpperCase()
                          : ''
                      }
                      onChange={(e) => updateSelectedStep({ promoCode: e.target.value })}
                      className="flex-1 min-w-[160px] px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
                    >
                      <option value="">Aucun code promo (sélectionner)</option>
                      {activePromoCodes.map((pc) => (
                        <option key={pc.id} value={pc.code.toUpperCase()}>
                          {pc.code} ({formatPromoBenefitLabel(pc)})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={selectedStep.promoCode || ''}
                      onChange={(e) =>
                        updateSelectedStep({ promoCode: e.target.value.toUpperCase() })
                      }
                      placeholder="Ou saisir un code…"
                      className="w-full sm:w-44 px-3 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-mono uppercase text-[#1E1B18] select-text"
                    />
                  </div>
                </label>
                {selectedStep.promoCode ? (
                  <p
                    className={`text-[11px] font-medium ${
                      selectedPromoIsExpiredOrMissing ? 'text-amber-800' : 'text-[#21463A]'
                    }`}
                  >
                    {selectedPromoIsExpiredOrMissing
                      ? `Attention : le code ${selectedStep.promoCode} n’est pas actif dans BV → Codes promo.`
                      : `Avantage appliqué : ${formatPromoBenefitLabel(selectedPromoObj)}`}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#6E655B]">
                    Laisse vide pour une relance douce sans code promo ({'{bloc_code_promo}'} sera masqué).
                  </p>
                )}
              </div>
            </div>

            {/* Step-specific Email Subject & Body */}
            <div className="space-y-3 pt-3 border-t border-[#E5DDD0]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#21463A]">
                  E-mail personnalisé de cette relance
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedStep({
                        emailSubject: buildDefaultStepSubject(selectedStepIndex),
                        emailBody: buildDefaultStepBody(selectedStepIndex),
                      })
                    }
                    className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-[11px] font-semibold text-[#5C534A] cursor-pointer inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Modèle par défaut</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPreview((p) => !p)}
                    className="px-3 py-1.5 rounded-xl border border-[#D6CEC2] bg-[#FAF7F2] hover:bg-white text-[11px] font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1"
                  >
                    {showPreview ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{showPreview ? 'Masquer l’aperçu' : 'Aperçu visuel'}</span>
                  </button>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#1E1B18]">Objet de l’e-mail *</span>
                <input
                  type="text"
                  value={selectedStep.emailSubject || ''}
                  onChange={(e) => updateSelectedStep({ emailSubject: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18] select-text"
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E1B18]">Message de l’e-mail *</span>
                  <div className="flex flex-wrap gap-1">
                    {STEP_PLACEHOLDERS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          updateSelectedStep({
                            emailBody: `${selectedStep.emailBody || ''}${
                              (selectedStep.emailBody || '').endsWith(' ') ||
                              (selectedStep.emailBody || '').endsWith('\n') ||
                              !selectedStep.emailBody
                                ? ''
                                : ' '
                            }${tag}`,
                          })
                        }
                        className="px-2 py-0.5 rounded-md bg-[#FAF7F2] hover:bg-[#EEF6F3] border border-[#D6CEC2] text-[10px] font-mono text-[#21463A] cursor-pointer"
                        title={`Insérer ${tag}`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={8}
                  value={selectedStep.emailBody || ''}
                  onChange={(e) => updateSelectedStep({ emailBody: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-mono leading-relaxed text-[#1E1B18] select-text"
                />
              </div>

              {/* Per-step Test bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <p className="text-[11px] text-[#5C534A]">
                  Les liens et couleurs reprennent automatiquement le thème actif de la boutique.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="email"
                    value={testRecipient}
                    onChange={(e) => setTestRecipient(e.target.value)}
                    placeholder="Destinataire du test"
                    className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs min-w-[200px] select-text"
                  />
                  <button
                    type="button"
                    disabled={sendingTest}
                    onClick={handleSendTestSelectedStep}
                    className="px-3.5 py-2 rounded-xl bg-[#1E1B18] hover:bg-[#3A342E] disabled:opacity-50 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>
                      {sendingTest
                        ? 'Envoi test…'
                        : `Tester « ${selectedStep.label || `Relance ${selectedStepIndex + 1}`} »`}
                    </span>
                  </button>
                </div>
              </div>

              {showPreview && previewRendered && (
                <div className="pt-3 border-t border-[#E5DDD0] space-y-2">
                  <p className="text-xs font-semibold text-[#1E1B18]">
                    Objet : <strong>{previewRendered.subject}</strong>
                  </p>
                  <iframe
                    title="Aperçu e-mail relance inactivité"
                    srcDoc={previewRendered.html}
                    className="w-full h-[460px] rounded-2xl border border-[#D6CEC2] bg-white"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </form>

      {/* 2. COMPACT KPI STRIP */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5DDD0]">
        <div className="p-4 sm:p-5 space-y-0.5">
          <span className="text-xs font-semibold text-[#5C534A]">Acheteurs suivis</span>
          <p className="font-editorial text-2xl font-bold text-[#1E1B18] tabular-nums">
            {buyerRows.length}
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-0.5">
          <span className="text-xs font-semibold text-[#5C534A]">
            Éligibles maintenant
          </span>
          <p className="font-editorial text-2xl font-bold text-[#C83E4D] tabular-nums">
            {eligibleRows.length}
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-0.5">
          <span className="text-xs font-semibold text-[#5C534A]">Relances envoyées</span>
          <p className="font-editorial text-2xl font-bold text-[#21463A] tabular-nums">
            {inactiveReminderLogs.length}
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-0.5">
          <span className="text-xs font-semibold text-[#5C534A]">Revenus après relance</span>
          <p className="font-editorial text-2xl font-bold text-[#21463A] tabular-nums">
            {recoveredCount}
          </p>
        </div>
      </div>

      {/* 3. ACTIONABLE LIST & HISTORY */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#FAF7F2] border border-[#E5DDD0] rounded-xl">
            <button
              type="button"
              onClick={() => setViewFilter('eligible')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                viewFilter === 'eligible'
                  ? 'bg-[#21463A] text-white'
                  : 'text-[#5C534A] hover:text-[#1E1B18]'
              }`}
            >
              À relancer ({eligibleRows.length})
            </button>
            <button
              type="button"
              onClick={() => setViewFilter('all_inactive')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                viewFilter === 'all_inactive'
                  ? 'bg-[#21463A] text-white'
                  : 'text-[#5C534A] hover:text-[#1E1B18]'
              }`}
            >
              Inactifs ≥ {minTriggerDays} j ({allInactiveRows.length})
            </button>
            <button
              type="button"
              onClick={() => setViewFilter('history')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                viewFilter === 'history'
                  ? 'bg-[#21463A] text-white'
                  : 'text-[#5C534A] hover:text-[#1E1B18]'
              }`}
            >
              Historique ({inactiveReminderLogs.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un client…"
                className="w-full pl-8 pr-7 py-2 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text outline-none focus:border-[#21463A]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8E8478] hover:text-[#1E1B18] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {viewFilter !== 'history' && eligibleRows.length > 0 && (
              batchConfirmOpen ? (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-300 text-xs">
                  <span className="font-bold text-[#9E2433]">
                    Envoyer à {eligibleRows.length} client{eligibleRows.length > 1 ? 's' : ''} ?
                  </span>
                  <button
                    type="button"
                    disabled={batchSending}
                    onClick={handleSendBatchEligible}
                    className="px-2.5 py-1 rounded-lg bg-[#C83E4D] hover:bg-[#A9313F] text-white font-bold cursor-pointer"
                  >
                    Confirmer
                  </button>
                  <button
                    type="button"
                    onClick={() => setBatchConfirmOpen(false)}
                    className="px-2 py-1 rounded-lg bg-white border border-rose-200 text-[#5C534A] font-semibold cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={batchSending}
                  onClick={() => setBatchConfirmOpen(true)}
                  className="px-4 py-2 rounded-full bg-[#C83E4D] hover:bg-[#A9313F] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {batchSending
                      ? 'Envoi en cours…'
                      : `Relancer les ${eligibleRows.length} éligible${eligibleRows.length > 1 ? 's' : ''}`}
                  </span>
                </button>
              )
            )}
          </div>
        </div>

        {/* LIST BODY */}
        {viewFilter === 'history' ? (
          displayedHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#5C534A] space-y-1.5">
              <History className="w-7 h-7 text-[#8E8478] mx-auto" />
              <p>Aucune relance d’inactivité envoyée pour le moment.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#E5DDD0] border-t border-[#E5DDD0]">
              {displayedHistory.map((log) => {
                const em = (log.customerEmail || '').trim().toLowerCase();
                const row = buyerRows.find((r) => r.email === em);
                const returned = Boolean(row && row.lastOrderAt > (log.sentAt || 0));
                return (
                  <div
                    key={log.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-[#1E1B18] truncate">
                        {log.customerName || log.customerEmail}{' '}
                        <span className="font-normal text-[#5C534A]">· {log.customerEmail}</span>
                      </p>
                      <p className="text-[11px] text-[#6E655B] tabular-nums">
                        {log.metadata?.stepLabel ? `${log.metadata.stepLabel} · ` : ''}
                        Envoyé le{' '}
                        {log.sentAt && Number.isFinite(Number(log.sentAt))
                          ? new Date(Number(log.sentAt)).toLocaleDateString('fr-FR', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                        {log.metadata?.daysSinceLastOrder
                          ? ` · Inactif depuis ${log.metadata.daysSinceLastOrder} j`
                          : ''}
                        {log.metadata?.promoCode ? ` · Code ${log.metadata.promoCode}` : ''}
                        {log.metadata?.automatic ? ' · Automatique' : ' · Manuel'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {returned ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#21463A]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>A recommandé</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#6E655B]">Envoyé</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : displayedRows.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#5C534A] space-y-1.5">
            <Users className="w-7 h-7 text-[#8E8478] mx-auto" />
            <p className="font-semibold text-[#1E1B18]">
              {viewFilter === 'eligible'
                ? `Aucun client éligible pour le moment (seuil min. ${minTriggerDays} j).`
                : `Aucun client inactif depuis ${minTriggerDays} jours ou plus.`}
            </p>
            <p className="text-[11px] text-[#6E655B]">
              Ajuste le délai en jours ou l’option newsletter ci-dessus pour élargir la sélection.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5DDD0] border-t border-[#E5DDD0]">
            {displayedRows.map((row) => {
              const isBusy = sendingEmailKey === row.email;
              const targetStep = row.nextDueStep || selectedStep || activeSteps[0] || orderedSteps[0];
              return (
                <div
                  key={row.email}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[#FAF7F2]/60 px-2 -mx-2 rounded-xl transition-colors"
                >
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#1E1B18] truncate">
                        {row.fullName}
                      </span>
                      <span className="text-[#5C534A] truncate">{row.email}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-[#6E655B] tabular-nums">
                      <span className="font-semibold text-[#C83E4D] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{row.daysSinceLastOrder} jours sans commande</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Dernière :{' '}
                        {Number.isFinite(Number(row.lastOrderAt))
                          ? new Date(Number(row.lastOrderAt)).toLocaleDateString('fr-FR')
                          : '—'}
                        {row.lastOrderNumber ? ` (${row.lastOrderNumber})` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {row.paidOrdersCount} cmd ({formatPriceCents(row.totalSpentCents)})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Relances : {row.remindersSinceLastOrder}/{activeSteps.length}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={row.isOptedIn ? 'text-[#21463A] font-semibold' : 'text-[#8E8478]'}>
                        {row.isOptedIn ? 'Newsletter active' : 'Hors newsletter'}
                      </span>
                    </div>
                    {row.isEligibleNow && row.nextDueStep && (
                      <p className="text-[11px] text-[#21463A] font-semibold">
                        Prochaine étape : {row.nextDueStep.label || `Relance ${row.nextDueStepIndex + 1}`} (≥ {row.nextDueStep.inactivityDays} j
                        {row.nextDueStep.promoCode ? ` · Code ${row.nextDueStep.promoCode}` : ''})
                      </p>
                    )}
                    {!row.isEligibleNow && row.ineligibleReason && (
                      <p className="text-[11px] text-amber-800 font-medium">
                        {row.ineligibleReason}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || batchSending || row.deletionRequested || !targetStep}
                      onClick={() => handleSendSingle(row)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                        row.isEligibleNow
                          ? 'bg-[#21463A] hover:bg-[#B82E3D] text-white border-transparent'
                          : 'bg-white hover:bg-[#FAF7F2] text-[#1E1B18] border-[#D6CEC2]'
                      } disabled:opacity-45 disabled:cursor-not-allowed`}
                    >
                      <Send className="w-3 h-3" />
                      <span>
                        {isBusy
                          ? 'Envoi…'
                          : targetStep
                          ? `Envoyer ${targetStep.label || `Relance ${Math.max(1, row.nextDueStepIndex + 1)}`}`
                          : 'Relancer'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
