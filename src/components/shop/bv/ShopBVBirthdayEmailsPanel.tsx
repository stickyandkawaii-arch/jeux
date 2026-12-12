import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Edit3,
  Gift,
  History,
  Mail,
  Save,
  Search,
  Send,
  Users,
} from 'lucide-react';
import {
  ShopBirthdayEmailSettings,
  ShopCustomerProfile,
  ShopEmailTemplateKey,
  ShopNewsletterSubscriber,
  ShopPromoCode,
  ShopReminderLog,
  ShopStoreSettings,
} from '../../../types';
import {
  getEffectiveCompanySettings,
  saveShopReminderLog,
  sendShopTemplateEmail,
} from '../../../utils/shopDataService';

export interface ShopBVBirthdayEmailsPanelProps {
  customers: ShopCustomerProfile[];
  newsletterSubscribers: ShopNewsletterSubscriber[];
  reminderLogs: ShopReminderLog[];
  settings: ShopStoreSettings;
  adminEmail?: string;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onSaveReminderLog?: (log: ShopReminderLog) => Promise<void> | void;
  onOpenEmailTemplates?: (key?: ShopEmailTemplateKey) => void;
  showToast: (msg: string) => void;
}

interface BirthdayCustomerRow {
  email: string;
  fullName: string;
  firstName: string;
  birthDate: string;
  birthMonthDayLabel: string;
  daysUntilBirthday: number;
  isBirthdayToday: boolean;
  isOptedIn: boolean;
  isUnsubscribed: boolean;
  deletionRequested: boolean;
  sentThisYear: boolean;
  lastSentAt?: number;
  isEligibleToday: boolean;
  ineligibleReason?: string;
}

const DEFAULT_BIRTHDAY_CONFIG: ShopBirthdayEmailSettings = {
  enabled: false,
  promoCode: '',
  promoDescription: '',
  requireMarketingOptIn: false,
};

function getParisToday(): { year: number; month: number; day: number; mmdd: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = Number(parts.find((p) => p.type === 'year')?.value || new Date().getFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value || new Date().getMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value || new Date().getDate());
  return {
    year,
    month,
    day,
    mmdd: `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  };
}

function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function computeDaysUntilBirthday(
  birthDate: string,
  today: { year: number; month: number; day: number; mmdd: string }
): number {
  const [, mmStr, ddStr] = birthDate.split('-');
  const bMonth = Number(mmStr);
  const bDayRaw = Number(ddStr);
  if (!bMonth || !bDayRaw) return 999;

  // Handle Feb 29 on Feb 28 during non-leap years
  const dayForYear = (y: number) => (bMonth === 2 && bDayRaw === 29 && !isLeapYear(y) ? 28 : bDayRaw);

  const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
  let targetUtc = Date.UTC(today.year, bMonth - 1, dayForYear(today.year));
  if (targetUtc < todayUtc) {
    targetUtc = Date.UTC(today.year + 1, bMonth - 1, dayForYear(today.year + 1));
  }
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

function formatBirthDayMonth(birthDate: string): string {
  const [yStr, mStr, dStr] = birthDate.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!y || !m || !d) return birthDate;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
  }).format(new Date(Date.UTC(2024, m - 1, d)));
}

function formatPromoBenefit(promo?: ShopPromoCode, customDesc?: string): string {
  if (customDesc && customDesc.trim()) return customDesc.trim();
  if (!promo) return '';
  const kind = promo.discountType || promo.type;
  if (kind === 'percent' && promo.value > 0) return `−${promo.value}% sur ta commande`;
  if (kind === 'fixed' && promo.value > 0) {
    return `−${(promo.value / 100).toFixed(2).replace('.', ',')} € sur ta commande`;
  }
  return '';
}

function formatPromoOptionLabel(p: ShopPromoCode): string {
  const kind = p.discountType || p.type;
  const valueLabel =
    kind === 'percent'
      ? `−${p.value}%`
      : `−${(p.value / 100).toFixed(2).replace('.', ',')} €`;
  return `${p.code} (${valueLabel}${p.active ? '' : ' · inactif'})`;
}

export const ShopBVBirthdayEmailsPanel: React.FC<ShopBVBirthdayEmailsPanelProps> = ({
  customers,
  newsletterSubscribers,
  reminderLogs,
  settings,
  adminEmail,
  onSaveSettings,
  onSaveReminderLog,
  onOpenEmailTemplates,
  showToast,
}) => {
  const savedConfig: ShopBirthdayEmailSettings = {
    ...DEFAULT_BIRTHDAY_CONFIG,
    ...(settings.birthdayEmailSettings || {}),
  };

  const [enabled, setEnabled] = useState<boolean>(savedConfig.enabled);
  const [promoCode, setPromoCode] = useState<string>(savedConfig.promoCode || '');
  const [customPromoInput, setCustomPromoInput] = useState<string>(
    savedConfig.promoCode &&
      !(settings.promoCodes || []).some(
        (p) => p.code.toUpperCase() === savedConfig.promoCode!.toUpperCase()
      )
      ? savedConfig.promoCode
      : ''
  );
  const [promoDescription, setPromoDescription] = useState<string>(
    savedConfig.promoDescription || ''
  );
  const [requireMarketingOptIn, setRequireMarketingOptIn] = useState<boolean>(
    savedConfig.requireMarketingOptIn
  );

  const [savingConfig, setSavingConfig] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingEmail, setSendingEmail] = useState<string | null>(null);
  const [sendingBatch, setSendingBatch] = useState(false);
  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [listView, setListView] = useState<'today' | 'upcoming' | 'all' | 'history'>('today');

  const today = useMemo(() => getParisToday(), []);
  const allPromos = useMemo(() => settings.promoCodes || [], [settings.promoCodes]);

  const effectivePromoCode = (customPromoInput.trim() || promoCode.trim()).toUpperCase();
  const matchedPromo = useMemo(
    () => allPromos.find((p) => p.code.trim().toUpperCase() === effectivePromoCode),
    [allPromos, effectivePromoCode]
  );
  const effectiveBenefit = useMemo(
    () => formatPromoBenefit(matchedPromo, promoDescription),
    [matchedPromo, promoDescription]
  );

  const birthdayLogs = useMemo(
    () =>
      (reminderLogs || [])
        .filter((l) => l.templateKey === 'birthday_gift')
        .sort((a, b) => (b.sentAt || 0) - (a.sentAt || 0)),
    [reminderLogs]
  );

  const sentThisYearCount = useMemo(() => {
    return birthdayLogs.filter((l) => {
      if (l.status !== 'sent') return false;
      const metaYear = Number((l.metadata as any)?.birthdayYear);
      if (metaYear) return metaYear === today.year;
      if (l.sentAt && Number.isFinite(Number(l.sentAt))) {
        return new Date(Number(l.sentAt)).getFullYear() === today.year;
      }
      return false;
    }).length;
  }, [birthdayLogs, today.year]);

  const rows = useMemo<BirthdayCustomerRow[]>(() => {
    const subMap = new Map<string, ShopNewsletterSubscriber>();
    for (const s of newsletterSubscribers) {
      const em = (s.email || '').trim().toLowerCase();
      if (em) subMap.set(em, s);
    }

    const logsByEmail = new Map<string, ShopReminderLog[]>();
    for (const log of birthdayLogs) {
      if (log.status !== 'sent') continue;
      const em = (log.customerEmail || '').trim().toLowerCase();
      if (!em) continue;
      const arr = logsByEmail.get(em) || [];
      arr.push(log);
      logsByEmail.set(em, arr);
    }

    const out: BirthdayCustomerRow[] = [];
    const seen = new Set<string>();

    for (const c of customers) {
      const em = (c.email || '').trim().toLowerCase();
      if (!em || seen.has(em)) continue;
      seen.add(em);

      const bd = (c.birthDate || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(bd)) continue;

      const daysUntil = computeDaysUntilBirthday(bd, today);
      const isBirthdayToday = daysUntil === 0;
      const nl = subMap.get(em);
      const isUnsubscribed = nl?.status === 'unsubscribed';
      const isOptedIn = Boolean(
        nl?.status === 'subscribed' || c.newsletterSubscribed || c.newsletterOptIn
      );
      const deletionRequested = Boolean(c.deletionRequested);

      const userLogs = logsByEmail.get(em) || [];
      const lastSentAt = userLogs[0]?.sentAt;
      const sentThisYear = userLogs.some((l) => {
        const metaYear = Number((l.metadata as any)?.birthdayYear);
        if (metaYear) return metaYear === today.year;
        return l.sentAt && Number.isFinite(Number(l.sentAt))
          ? new Date(Number(l.sentAt)).getFullYear() === today.year
          : false;
      });

      let ineligibleReason: string | undefined;
      if (deletionRequested) {
        ineligibleReason = 'Suppression de compte en cours';
      } else if (isUnsubscribed) {
        ineligibleReason = 'Désinscrit(e) de la newsletter';
      } else if (requireMarketingOptIn && !isOptedIn) {
        ineligibleReason = 'Non abonné(e) newsletter';
      } else if (sentThisYear) {
        ineligibleReason = `Déjà envoyé en ${today.year}`;
      } else if (!isBirthdayToday) {
        ineligibleReason = `Dans ${daysUntil} jour${daysUntil > 1 ? 's' : ''}`;
      }

      const fullName =
        (c.fullName || `${c.firstName || ''} ${c.lastName || ''}`).trim() || em.split('@')[0];
      const firstName = (c.firstName || fullName.split(/\s+/)[0] || 'toi').trim() || 'toi';

      out.push({
        email: em,
        fullName,
        firstName,
        birthDate: bd,
        birthMonthDayLabel: formatBirthDayMonth(bd),
        daysUntilBirthday: daysUntil,
        isBirthdayToday,
        isOptedIn,
        isUnsubscribed,
        deletionRequested,
        sentThisYear,
        lastSentAt,
        isEligibleToday: isBirthdayToday && !ineligibleReason,
        ineligibleReason,
      });
    }

    return out.sort((a, b) => a.daysUntilBirthday - b.daysUntilBirthday);
  }, [customers, newsletterSubscribers, birthdayLogs, today, requireMarketingOptIn]);

  const todayRows = useMemo(() => rows.filter((r) => r.isBirthdayToday), [rows]);
  const eligibleTodayRows = useMemo(() => rows.filter((r) => r.isEligibleToday), [rows]);
  const upcomingRows = useMemo(
    () => rows.filter((r) => r.daysUntilBirthday > 0 && r.daysUntilBirthday <= 30),
    [rows]
  );

  const visibleRows = useMemo(() => {
    const base =
      listView === 'today' ? todayRows : listView === 'upcoming' ? upcomingRows : rows;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.birthMonthDayLabel.toLowerCase().includes(q)
    );
  }, [listView, todayRows, upcomingRows, rows, search]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const nextCfg: ShopBirthdayEmailSettings = {
        enabled,
        promoCode: effectivePromoCode,
        promoDescription: promoDescription.trim(),
        requireMarketingOptIn,
        updatedAt: Date.now(),
      };
      await onSaveSettings({
        ...settings,
        birthdayEmailSettings: nextCfg,
        updatedAt: Date.now(),
      });
      showToast(
        enabled
          ? 'E-mail d’anniversaire automatique activé et enregistré.'
          : 'Configuration des e-mails d’anniversaire enregistrée (mode manuel).'
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const buildEmailVariables = (firstName: string) => {
    const company = getEffectiveCompanySettings(settings);
    const siteUrl = (company.websiteUrl || 'https://stickyandkawaii.eu').replace(/\/$/, '');
    const promoBlock = effectivePromoCode
      ? effectiveBenefit
        ? `Pour fêter ton anniversaire, voici ton code privilège ${effectivePromoCode} (${effectiveBenefit}) à utiliser sur la boutique !\n\n`
        : `Pour fêter ton anniversaire, voici ton code privilège ${effectivePromoCode} à utiliser sur ta prochaine commande !\n\n`
      : '';
    return {
      prenom: firstName,
      code_promo: effectivePromoCode,
      avantage_promo: effectiveBenefit,
      bloc_code_promo: promoBlock,
      lien_boutique: `${siteUrl}/#boutique`,
      boutique: settings.storeName || 'Sticky & Kawaii',
    };
  };

  const handleSendTest = async () => {
    const target = (
      adminEmail ||
      settings.companySettings?.adminNotificationEmail ||
      'stickyandkawaii@gmail.com'
    ).trim();
    if (!target) {
      showToast('Aucune adresse administrateur configurée pour l’envoi test.');
      return;
    }
    setSendingTest(true);
    try {
      const res = await sendShopTemplateEmail({
        settings,
        templateKey: 'birthday_gift',
        to: target,
        variables: buildEmailVariables('Camille'),
        isTest: true,
      });
      showToast(
        res.sent
          ? `E-mail d’anniversaire test envoyé à ${target}.`
          : `Test non envoyé : ${res.error || 'vérifie la configuration Brevo/SMTP.'}`
      );
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendSingle = async (row: BirthdayCustomerRow) => {
    setSendingEmail(row.email);
    try {
      const res = await sendShopTemplateEmail({
        settings,
        templateKey: 'birthday_gift',
        to: row.email,
        variables: buildEmailVariables(row.firstName),
      });
      if (res.sent) {
        const log: ShopReminderLog = {
          id: `rem_bday_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          customerEmail: row.email,
          customerName: row.fullName,
          templateKey: 'birthday_gift',
          status: 'sent',
          sentAt: Date.now(),
          metadata: {
            birthdayYear: today.year,
            birthDate: row.birthDate,
            promoCode: effectivePromoCode || undefined,
            automatic: false,
          },
        };
        if (onSaveReminderLog) {
          await onSaveReminderLog(log);
        } else {
          await saveShopReminderLog(log);
        }
        showToast(`E-mail d’anniversaire envoyé à ${row.fullName}.`);
      } else {
        showToast(`Échec d’envoi : ${res.error || 'vérifie la configuration e-mail.'}`);
      }
    } finally {
      setSendingEmail(null);
    }
  };

  const handleSendBatchToday = async () => {
    if (eligibleTodayRows.length === 0) return;
    setConfirmBatchOpen(false);
    setSendingBatch(true);
    let sentCount = 0;
    try {
      for (const row of eligibleTodayRows) {
        const res = await sendShopTemplateEmail({
          settings,
          templateKey: 'birthday_gift',
          to: row.email,
          variables: buildEmailVariables(row.firstName),
        });
        if (res.sent) {
          sentCount += 1;
          const log: ShopReminderLog = {
            id: `rem_bday_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            customerEmail: row.email,
            customerName: row.fullName,
            templateKey: 'birthday_gift',
            status: 'sent',
            sentAt: Date.now(),
            metadata: {
              birthdayYear: today.year,
              birthDate: row.birthDate,
              promoCode: effectivePromoCode || undefined,
              automatic: false,
            },
          };
          if (onSaveReminderLog) {
            await onSaveReminderLog(log);
          } else {
            await saveShopReminderLog(log);
          }
        }
      }
      showToast(
        sentCount > 0
          ? `${sentCount} e-mail${sentCount > 1 ? 's' : ''} d’anniversaire envoyé${sentCount > 1 ? 's' : ''} aujourd’hui.`
          : 'Aucun e-mail n’a pu être envoyé (vérifie la passerelle Brevo/SMTP).'
      );
    } finally {
      setSendingBatch(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-semibold text-[#7D746A]">Dates renseignées</p>
          <p className="text-2xl font-bold text-[#1E1B18] tabular-nums">{rows.length}</p>
          <p className="text-[11px] text-[#6B5F52] tabular-nums">
            sur {customers.length} fiche{customers.length > 1 ? 's' : ''} client
          </p>
        </div>

        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-semibold text-[#7D746A]">Anniversaires aujourd’hui</p>
          <p className="text-2xl font-bold text-[#C83E4D] tabular-nums">{todayRows.length}</p>
          <p className="text-[11px] text-[#6B5F52] tabular-nums">
            {eligibleTodayRows.length} prêt{eligibleTodayRows.length > 1 ? 's' : ''} à envoyer
          </p>
        </div>

        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-semibold text-[#7D746A]">Prochains 30 jours</p>
          <p className="text-2xl font-bold text-[#21463A] tabular-nums">{upcomingRows.length}</p>
          <p className="text-[11px] text-[#6B5F52]">À fêter bientôt</p>
        </div>

        <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 space-y-1">
          <p className="text-[11px] font-semibold text-[#7D746A]">Envoyés en {today.year}</p>
          <p className="text-2xl font-bold text-[#1E1B18] tabular-nums">{sentThisYearCount}</p>
          <p className="text-[11px] text-[#6B5F52]">
            {enabled ? 'Envoi auto actif' : 'Mode manuel'}
          </p>
        </div>
      </div>

      {/* Configuration Form */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-5 shadow-2xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EFEAE1]">
          <div className="space-y-1 max-w-2xl">
            <h2 className="font-editorial text-lg font-bold text-[#1E1B18] flex items-center gap-2">
              <Gift className="w-5 h-5 text-[#C83E4D]" />
              <span>E-mail automatique d’anniversaire &amp; code promo</span>
            </h2>
            <p className="text-xs text-[#5C534A] leading-relaxed">
              Chaque jour, les clients ayant renseigné leur date d’anniversaire à la création de leur compte (ou dans leur espace client) reçoivent automatiquement un e-mail aux couleurs de la boutique avec le code promo de ton choix (1 envoi par an maximum par client).
            </p>
          </div>

          <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] cursor-pointer select-none shrink-0">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#C83E4D] rounded cursor-pointer"
            />
            <span className="text-xs font-bold text-[#1E1B18]">
              {enabled ? 'Envoi automatique activé' : 'Envoi automatique en pause'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#1E1B18]">
              Code promo anniversaire (depuis tes codes boutique)
            </span>
            <select
              value={promoCode}
              onChange={(e) => {
                setPromoCode(e.target.value);
                if (e.target.value) setCustomPromoInput('');
              }}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-semibold text-[#1E1B18]"
            >
              <option value="">— Sélectionner un code promo boutique —</option>
              {allPromos.map((p) => (
                <option key={p.id || p.code} value={p.code}>
                  {formatPromoOptionLabel(p)}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#7D746A]">
              Pense à créer et activer ce code dans l’onglet <strong>Codes promo</strong> si ce n’est pas encore fait.
            </p>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#1E1B18]">
              Ou saisir un code personnalisé
            </span>
            <input
              type="text"
              value={customPromoInput}
              onChange={(e) => {
                setCustomPromoInput(e.target.value.toUpperCase());
                if (e.target.value.trim()) setPromoCode('');
              }}
              placeholder="Ex : JOYEUXANNIV15"
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs font-mono font-bold text-[#1E1B18] uppercase select-text"
            />
            <p className="text-[11px] text-[#7D746A]">
              {effectivePromoCode
                ? `Code envoyé : ${effectivePromoCode}${effectiveBenefit ? ` · ${effectiveBenefit}` : ''}`
                : 'Laisse vide pour souhaiter un joyeux anniversaire sans code promo.'}
            </p>
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-[#1E1B18]">
            Texte d’avantage affiché avec le code (optionnel · variable {'{avantage_promo}'})
          </span>
          <input
            type="text"
            value={promoDescription}
            onChange={(e) => setPromoDescription(e.target.value)}
            placeholder={
              matchedPromo
                ? `Automatique : ${formatPromoBenefit(matchedPromo)}`
                : 'Ex : −15% sur toute la boutique valable 15 jours'
            }
            className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs text-[#1E1B18] select-text"
          />
        </label>

        <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] text-xs text-[#4A423A] cursor-pointer">
          <input
            type="checkbox"
            checked={requireMarketingOptIn}
            onChange={(e) => setRequireMarketingOptIn(e.target.checked)}
            className="mt-0.5 accent-[#C83E4D] cursor-pointer"
          />
          <span>
            <strong>Restreindre aux abonnés newsletter (RGPD strict)</strong> — si décoché, tous les clients ayant volontairement saisi leur date d’anniversaire dans leur compte (et ne s’étant pas désinscrits) recevront leur cadeau le jour J.
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFEAE1]">
          <div className="flex flex-wrap items-center gap-2">
            {onOpenEmailTemplates && (
              <button
                type="button"
                onClick={() => onOpenEmailTemplates('birthday_gift')}
                className="px-4 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#D6CEC2] text-xs font-bold text-[#1E1B18] cursor-pointer inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#C83E4D]" />
                <span>Modifier le modèle d’e-mail</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSendTest}
              disabled={sendingTest}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-bold text-[#21463A] cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{sendingTest ? 'Envoi test…' : 'Envoyer un test'}</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="px-5 py-2.5 rounded-xl bg-[#C83E4D] hover:bg-[#A9313F] disabled:opacity-50 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-2"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingConfig ? 'Enregistrement…' : 'Enregistrer la configuration'}</span>
          </button>
        </div>
      </form>

      {/* Customer Birthdays & History Section */}
      <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#E5DDD0]">
            {(
              [
                { id: 'today', label: `Aujourd’hui (${todayRows.length})` },
                { id: 'upcoming', label: `À venir 30 j (${upcomingRows.length})` },
                { id: 'all', label: `Toutes les dates (${rows.length})` },
                { id: 'history', label: `Historique (${birthdayLogs.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setListView(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  listView === tab.id
                    ? 'bg-[#1E1B18] text-white'
                    : 'text-[#5C534A] hover:text-[#1E1B18]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {listView !== 'history' && (
              <div className="relative min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[#8E8478] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un client…"
                  className="w-full pl-8 pr-3 py-1.5 bg-[#FAF7F2] border border-[#D6CEC2] rounded-xl text-xs select-text"
                />
              </div>
            )}

            {eligibleTodayRows.length > 0 && listView !== 'history' && (
              confirmBatchOpen ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                  <span className="font-semibold text-rose-900 tabular-nums">
                    Envoyer à {eligibleTodayRows.length} client{eligibleTodayRows.length > 1 ? 's' : ''} ?
                  </span>
                  <button
                    type="button"
                    onClick={handleSendBatchToday}
                    disabled={sendingBatch}
                    className="px-3 py-1 rounded-lg bg-[#C83E4D] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {sendingBatch ? 'Envoi…' : 'Confirmer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBatchOpen(false)}
                    className="px-2 py-1 text-[#5C534A] hover:text-[#1E1B18] font-semibold cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmBatchOpen(true)}
                  disabled={sendingBatch}
                  className="px-3.5 py-2 rounded-xl bg-[#21463A] hover:bg-[#17352B] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    Envoyer les anniversaires du jour ({eligibleTodayRows.length})
                  </span>
                </button>
              )
            )}
          </div>
        </div>

        {listView === 'history' ? (
          birthdayLogs.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#6B5F52] space-y-1.5">
              <History className="w-7 h-7 text-[#9A8F82] mx-auto" />
              <p className="font-semibold text-[#1E1B18]">Aucun e-mail d’anniversaire envoyé pour l’instant.</p>
              <p>L’historique complet des envois automatiques et manuels s’affichera ici.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFEAE1]">
              {birthdayLogs.map((log) => {
                const promoUsed = (log.metadata as any)?.promoCode;
                const isAuto = Boolean((log.metadata as any)?.automatic);
                return (
                  <div
                    key={log.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-bold text-[#1E1B18] truncate">
                        {log.customerName || log.customerEmail}
                      </p>
                      <p className="text-[11px] text-[#6B5F52]">
                        <span>{log.customerEmail}</span>
                        {promoUsed && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono font-semibold text-[#21463A]">
                              Code {promoUsed}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true"> · </span>
                        <span>{isAuto ? 'Envoi auto' : 'Envoi manuel'}</span>
                      </p>
                    </div>
                    <div className="text-right text-[11px] text-[#5C534A] tabular-nums shrink-0">
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Envoyé</span>
                      </span>
                      <p className="text-[#8E8478]">
                        {log.sentAt && Number.isFinite(Number(log.sentAt))
                          ? new Intl.DateTimeFormat('fr-FR', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            }).format(new Date(Number(log.sentAt)))
                          : '—'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : visibleRows.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#6B5F52] space-y-1.5">
            {listView === 'today' ? (
              <>
                <Calendar className="w-7 h-7 text-[#9A8F82] mx-auto" />
                <p className="font-semibold text-[#1E1B18]">Aucun anniversaire client aujourd’hui.</p>
                <p>
                  Dès qu’un client renseigne sa date d’anniversaire dans son compte, il apparaîtra automatiquement dans les onglets <strong>À venir</strong> et <strong>Toutes les dates</strong>.
                </p>
              </>
            ) : (
              <>
                <Users className="w-7 h-7 text-[#9A8F82] mx-auto" />
                <p className="font-semibold text-[#1E1B18]">Aucune date d’anniversaire enregistrée pour ce filtre.</p>
                <p>
                  Les clients peuvent désormais renseigner leur date d’anniversaire dès la création de compte ou depuis leur espace client. Tu peux aussi l’ajouter sur une fiche depuis l’<strong>Annuaire clients</strong>.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#EFEAE1]">
            {visibleRows.map((row) => (
              <div
                key={row.email}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-bold text-[#1E1B18] truncate">{row.fullName}</p>
                  <p className="text-[11px] text-[#6B5F52] tabular-nums">
                    <span>{row.email}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-semibold text-[#1E1B18]">
                      Anniversaire le {row.birthMonthDayLabel}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className={row.isBirthdayToday ? 'font-bold text-[#C83E4D]' : ''}>
                      {row.isBirthdayToday
                        ? 'Aujourd’hui'
                        : `Dans ${row.daysUntilBirthday} j`}
                    </span>
                    {row.sentThisYear && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="text-emerald-800 font-semibold">
                          Déjà fêté en {today.year}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {row.ineligibleReason && !row.isBirthdayToday ? (
                    <span className="text-[11px] text-[#7D746A] tabular-nums">
                      {row.ineligibleReason}
                    </span>
                  ) : null}

                  <button
                    type="button"
                    disabled={
                      sendingEmail === row.email ||
                      row.deletionRequested ||
                      row.isUnsubscribed ||
                      row.sentThisYear
                    }
                    onClick={() => handleSendSingle(row)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#C83E4D] hover:text-white border border-[#D6CEC2] hover:border-[#C83E4D] text-xs font-bold text-[#1E1B18] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3 h-3" />
                    <span>
                      {sendingEmail === row.email
                        ? 'Envoi…'
                        : row.sentThisYear
                        ? `Envoyé (${today.year})`
                        : 'Envoyer maintenant'}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
