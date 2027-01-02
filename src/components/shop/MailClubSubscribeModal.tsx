import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  CreditCard,
  FileText,
  Gamepad2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  MailClubFormula,
  MailClubPageSettings,
  ShopCustomerAddress,
  ShopCustomerProfile,
  ShopLegalPageSlug,
  ShopStoreSettings,
  ShopSubscription,
  ShopSubscriptionPlanType,
} from '../../types';
import { auth, onAuthStateChanged } from '../../firebase';
import {
  authenticateOrRegisterCheckoutAccount,
  CheckoutAccountRequiredBox,
} from './CheckoutAccountRequiredBox';
import { triggerAdventSnowBurst } from '../../utils/confetti';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  buildSubscriptionEmailVariables,
  notifyAdminPaymentFailed,
  sendShopTemplateEmail,
} from '../../utils/shopDataService';
import {
  ChaletAwningStrip,
  FestivePineGarland,
  HollySprigCorner,
} from '../common/ChristmasThemeDecor';
import { useSiteTheme } from '../../utils/siteTheme';
import {
  addMonthsPreservingDay,
  buildFormulaPriceDifferenceText,
  computeMailClubDeliverySchedule,
  computeMailClubPricingBreakdown,
  getDefaultFranceShippingCents,
  getEnabledMailClubPlans,
  getMailClubPlanAmountCents,
  getSubscriptionPlanBadgeLabel,
  normalizeFormulaVoyageurWording,
} from '../../utils/mailClubEdition';
import {
  addMonthsToEditionMonthKey,
  formatEditionMonthLabel,
  getParisCurrentMonthKey,
  getParisNextMonthKey,
  parseEditionMonthKey,
} from '../../utils/mailClubEditionRules';
import {
  buildSubscriptionInvoiceData,
  getSubscriptionPaidInvoices,
} from '../../utils/shopInvoiceGenerator';
import { ShopInvoiceModal } from './ShopInvoiceModal';
import { ThemeBrandLogo } from '../ThemeBrandLogo';

declare global {
  interface Window {
    SumUpCard?: {
      mount: (config: {
        id: string;
        checkoutId: string;
        locale?: string;
        showFooter?: boolean;
        showSubmitButton?: boolean;
        amount?: string;
        currency?: string;
        onResponse?: (type: string, body?: any) => void;
      }) => { unmount?: () => void; submit?: () => void };
    };
    paypal?: {
      Buttons: (config: any) => { render: (selector: string | HTMLElement) => Promise<void>; close?: () => void };
      Googlepay?: () => {
        config: () => Promise<any>;
        confirmOrder: (params: { orderId: string; paymentMethodData: any }) => Promise<any>;
      };
      Applepay?: () => {
        config: () => Promise<any>;
        validateMerchant: (params: { validationUrl: string; displayName?: string }) => Promise<any>;
        confirmOrder: (params: { orderId: string; token: any; billingContact?: any; shippingContact?: any }) => Promise<any>;
      };
    };
  }
}

const COUNTRY_OPTIONS: { code: ShopCustomerAddress['countryCode']; label: string }[] = [
  { code: 'FR', label: 'France métropolitaine' },
  { code: 'BE', label: 'Belgique' },
  { code: 'LU', label: 'Luxembourg' },
  { code: 'CH', label: 'Suisse' },
  { code: 'EU', label: 'Autre pays Union Européenne' },
  { code: 'WORLD', label: 'International (hors Europe)' },
];

let subSumupSdkPromise: Promise<void> | null = null;
function loadSubSumUpSdk(): Promise<void> {
  if (typeof window !== 'undefined' && window.SumUpCard) {
    return Promise.resolve();
  }
  if (subSumupSdkPromise) return subSumupSdkPromise;
  subSumupSdkPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-sumup-sdk="true"]');
    if (existing) {
      if (window.SumUpCard) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Impossible de charger le SDK SumUp.')),
        { once: true }
      );
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://gateway.sumup.com/gateway/ecom/card/v2/sdk.js';
    script.async = true;
    script.dataset.sumupSdk = 'true';
    script.onload = () => resolve();
    script.onerror = () => {
      subSumupSdkPromise = null;
      reject(new Error('Impossible de charger le module de paiement sécurisé SumUp.'));
    };
    document.head.appendChild(script);
  });
  return subSumupSdkPromise;
}

function loadSubPayPalSdk(clientId: string, currency: string): Promise<void> {
  if (typeof window !== 'undefined' && window.paypal?.Buttons) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-paypal-sdk="true"]');
    if (existing) {
      if (window.paypal?.Buttons) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Impossible de charger PayPal.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=${encodeURIComponent(currency)}&intent=capture`;
    script.async = true;
    script.dataset.paypalSdk = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Impossible de charger le module PayPal.'));
    document.head.appendChild(script);
  });
}

interface MailClubSubscribeModalProps {
  formula: MailClubFormula | null;
  initialPlanType?: ShopSubscriptionPlanType;
  editionId?: string;
  editionMonthKey?: string;
  mailClubSettings?: Partial<MailClubPageSettings>;
  settings: ShopStoreSettings;
  prefillEmail?: string;
  prefillCustomer?: Partial<ShopCustomerAddress>;
  userUid?: string;
  onClose: () => void;
  onSubscriptionCreated: (subscription: ShopSubscription) => Promise<void> | void;
  onSaveCustomerProfile?: (profile: ShopCustomerProfile) => Promise<void> | void;
  onNavigateToAccount?: () => void;
  onNavigateToPostOffice?: () => void;
  onNavigateToGames?: () => void;
  onOpenLegalPage?: (slug: ShopLegalPageSlug) => void;
}

export const MailClubSubscribeModal: React.FC<MailClubSubscribeModalProps> = ({
  formula: rawFormula,
  initialPlanType = 'recurring_monthly',
  editionId: propEditionId,
  editionMonthKey: propEditionMonthKey,
  mailClubSettings,
  settings,
  prefillEmail,
  prefillCustomer,
  userUid,
  onClose,
  onSubscriptionCreated,
  onSaveCustomerProfile,
  onNavigateToAccount,
  onNavigateToPostOffice,
  onNavigateToGames,
  onOpenLegalPage,
}) => {
  const formula = useMemo(
    () => (rawFormula ? normalizeFormulaVoyageurWording(rawFormula) : null),
    [rawFormula]
  );
  const theme = useSiteTheme();
  const isNoel = theme === 'noel';

  const [liveAuthUser, setLiveAuthUser] = useState<{ uid: string; email: string } | null>(() =>
    auth.currentUser
      ? { uid: auth.currentUser.uid, email: (auth.currentUser.email || '').trim().toLowerCase() }
      : userUid && prefillEmail
      ? { uid: userUid, email: prefillEmail.trim().toLowerCase() }
      : null
  );
  const [accountMode, setAccountMode] = useState<'signup' | 'login'>('signup');
  const [accountPassword, setAccountPassword] = useState('');
  const [accountConfirmPassword, setAccountConfirmPassword] = useState('');
  const [accountBirthDate, setAccountBirthDate] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        const em = (u.email || '').trim().toLowerCase();
        setLiveAuthUser({ uid: u.uid, email: em });
        if (em) {
          setCustomer((prev) => (prev.email ? prev : { ...prev, email: em }));
        }
      } else {
        setLiveAuthUser(null);
      }
    });
    return () => unsub();
  }, []);

  const enabledPlans = useMemo(
    () => (formula ? getEnabledMailClubPlans(formula) : (['recurring_monthly'] as ShopSubscriptionPlanType[])),
    [formula]
  );
  const [planType, setPlanType] = useState<ShopSubscriptionPlanType>(() =>
    enabledPlans.includes(initialPlanType) ? initialPlanType : enabledPlans[0] || 'recurring_monthly'
  );
  const [paymentMethod, setPaymentMethod] = useState<'sumup' | 'paypal'>('sumup');
  const [selectedShippingRuleId, setSelectedShippingRuleId] = useState<string>('');

  useEffect(() => {
    const requested = initialPlanType || 'recurring_monthly';
    setPlanType(enabledPlans.includes(requested) ? requested : enabledPlans[0] || 'recurring_monthly');
  }, [initialPlanType, formula?.id, enabledPlans]);

  const schedule = useMemo(() => {
    const base = computeMailClubDeliverySchedule(
      Date.now(),
      planType === 'fixed_3_months' ? 3 : 1,
      mailClubSettings
    );
    if (planType === 'fixed_1_month') {
      const curKey = propEditionMonthKey || getParisCurrentMonthKey(Date.now());
      const parsed = parseEditionMonthKey(curKey) || { year: base.startYear, month: base.startMonth };
      const label = formatEditionMonthLabel(curKey, true);
      return {
        ...base,
        startYear: parsed.year,
        startMonth: parsed.month,
        startMonthYearKey: curKey,
        startMonthLabel: label,
        endYear: parsed.year,
        endMonth: parsed.month,
        endMonthLabel: label,
        issues: [{ month: parsed.month, year: parsed.year, monthLabel: label, shortLabel: label.slice(0, 4) + '. ' + parsed.year, issueNumber: Math.max(1, base.startIssueNumber - 1) }],
        summaryText: label,
      };
    }
    const nextKey = getParisNextMonthKey(Date.now());
    const monthsList =
      planType === 'fixed_3_months'
        ? [nextKey, addMonthsToEditionMonthKey(nextKey, 1), addMonthsToEditionMonthKey(nextKey, 2)]
        : [nextKey];
    const startLabel = formatEditionMonthLabel(monthsList[0], true);
    const endLabel = formatEditionMonthLabel(monthsList[monthsList.length - 1], true);
    return {
      ...base,
      startMonthYearKey: monthsList[0],
      startMonthLabel: startLabel,
      endMonthLabel: endLabel,
      issues: monthsList.map((mk, idx) => {
        const p = parseEditionMonthKey(mk) || { year: base.startYear, month: base.startMonth };
        const lbl = formatEditionMonthLabel(mk, true);
        return {
          month: p.month,
          year: p.year,
          monthLabel: lbl,
          shortLabel: lbl,
          issueNumber: base.startIssueNumber + idx,
        };
      }),
      summaryText:
        planType === 'fixed_3_months'
          ? monthsList.map((mk) => formatEditionMonthLabel(mk, true)).join(' · ')
          : startLabel,
    };
  }, [planType, mailClubSettings, propEditionMonthKey]);
  const currency = settings.currency || 'EUR';

  const [step, setStep] = useState<'details' | 'payment' | 'success'>('details');
  const [customer, setCustomer] = useState<ShopCustomerAddress>({
    fullName: prefillCustomer?.fullName || '',
    email: prefillCustomer?.email || prefillEmail || '',
    phone: prefillCustomer?.phone || '',
    addressLine1: prefillCustomer?.addressLine1 || '',
    addressLine2: prefillCustomer?.addressLine2 || '',
    postalCode: prefillCustomer?.postalCode || '',
    city: prefillCustomer?.city || '',
    countryCode: prefillCustomer?.countryCode || 'FR',
    customerNote: '',
  });
  const [subFirstName, setSubFirstName] = useState(
    () => (prefillCustomer?.fullName || '').trim().split(/\s+/)[0] || ''
  );
  const [subLastName, setSubLastName] = useState(
    () => (prefillCustomer?.fullName || '').trim().split(/\s+/).slice(1).join(' ') || ''
  );

  const pricingBreakdown = useMemo(() => {
    if (!formula) {
      return {
        baseAmountCents: 900,
        shippingCents: 0,
        shippingIncluded: true,
        totalCents: 900,
        shippingLabel: 'Frais d’envoi inclus',
        selectedRule: undefined,
        availableRules: [],
        weightGrams: 35,
      };
    }
    return computeMailClubPricingBreakdown({
      formula,
      planType,
      shippingRules: settings.shippingRules,
      countryCode: customer.countryCode,
      selectedShippingRuleId,
      startMonthYearKey: schedule.startMonthYearKey,
      storeSettings: settings,
    });
  }, [
    formula,
    planType,
    settings,
    customer.countryCode,
    selectedShippingRuleId,
    schedule.startMonthYearKey,
  ]);

  const amountCents = pricingBreakdown.totalCents;
  const defaultFrShippingCents = useMemo(
    () => getDefaultFranceShippingCents(settings.shippingRules, pricingBreakdown.weightGrams),
    [settings.shippingRules, pricingBreakdown.weightGrams]
  );
  const priceDiffInfo = useMemo(() => {
    if (!formula) return null;
    return buildFormulaPriceDifferenceText({
      formula,
      planType,
      shippingCents: pricingBreakdown.shippingIncluded
        ? defaultFrShippingCents
        : pricingBreakdown.shippingCents || defaultFrShippingCents,
    });
  }, [formula, planType, pricingBreakdown.shippingIncluded, pricingBreakdown.shippingCents, defaultFrShippingCents]);

  const [cgvAccepted, setCgvAccepted] = useState(false);
  const [mandateAccepted, setMandateAccepted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [brokenImg, setBrokenImg] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

  const [sumupStatus, setSumupStatus] = useState<{
    mode?: string;
    testMode?: boolean;
    blocked?: boolean;
  } | null>(null);

  const [paypalStatus, setPaypalStatus] = useState<{
    mode?: string;
    testMode?: boolean;
    blocked?: boolean;
    isOfficialApi?: boolean;
    clientId?: string;
  } | null>(null);

  const [setupInfo, setSetupInfo] = useState<{
    provider: 'sumup' | 'paypal';
    checkoutId: string;
    paypalOrderId?: string;
    paypalClientId?: string;
    sumupCustomerId: string;
    subscriptionNumber: string;
    mode: string;
    testMode: boolean;
    isOfficialApi: boolean;
    draftSubscription: ShopSubscription;
  } | null>(null);

  const [confirmedSub, setConfirmedSub] = useState<ShopSubscription | null>(null);
  const widgetInstanceRef = useRef<{ unmount?: () => void } | null>(null);
  const paypalContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/sumup/status')
      .then((r) => r.json())
      .then((d) => setSumupStatus(d))
      .catch(() => setSumupStatus(null));
    fetch('/api/paypal/status')
      .then((r) => r.json())
      .then((d) => setPaypalStatus(d))
      .catch(() => setPaypalStatus(null));
  }, []);

  useEffect(() => {
    if (prefillEmail && !customer.email) {
      setCustomer((prev) => ({ ...prev, email: prefillEmail }));
    }
  }, [prefillEmail, customer.email]);

  useEffect(() => {
    if (step !== 'payment' || !setupInfo || !setupInfo.isOfficialApi) {
      return;
    }
    let cancelled = false;

    if (setupInfo.provider === 'paypal') {
      (async () => {
        try {
          const ppClientId = setupInfo.paypalClientId || paypalStatus?.clientId;
          if (!ppClientId) throw new Error('Client ID PayPal manquant.');
          await loadSubPayPalSdk(ppClientId, currency);
          if (cancelled || !window.paypal?.Buttons || !paypalContainerRef.current) return;
          paypalContainerRef.current.innerHTML = '';
          const btn = window.paypal.Buttons({
            createOrder: async () => setupInfo.paypalOrderId || setupInfo.checkoutId,
            onApprove: async () => {
              await handleVerifyPayment('PAID');
            },
            onCancel: () => {
              setErrorMsg('Paiement PayPal annulé. Tu peux réessayer quand tu veux.');
            },
            onError: (err: any) => {
              const reason = err?.message || 'Erreur lors du règlement PayPal.';
              setErrorMsg(reason);
              void notifyAdminPaymentFailed({
                settings,
                paymentMethod: 'PayPal (Abonnement Mail Club)',
                contextLabel: `Mail Club — ${formula.name}`,
                reference: setupInfo.subscriptionNumber,
                amountCents,
                currency,
                customerName: customer.fullName,
                customerEmail: customer.email,
                reason,
                isTest: Boolean(setupInfo.testMode),
              });
            },
          });
          await btn.render(paypalContainerRef.current);
        } catch (err: any) {
          if (!cancelled) {
            const reason = err?.message || 'Erreur chargement du bouton PayPal.';
            setErrorMsg(reason);
            void notifyAdminPaymentFailed({
              settings,
              paymentMethod: 'PayPal (Abonnement Mail Club)',
              contextLabel: `Mail Club — ${formula.name}`,
              reference: setupInfo.subscriptionNumber,
              amountCents,
              currency,
              customerName: customer.fullName,
              customerEmail: customer.email,
              reason,
              isTest: Boolean(setupInfo.testMode),
            });
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    (async () => {
      try {
        await loadSubSumUpSdk();
        if (cancelled || !window.SumUpCard) return;
        if (widgetInstanceRef.current?.unmount) {
          widgetInstanceRef.current.unmount();
        }
        widgetInstanceRef.current = window.SumUpCard.mount({
          id: 'sumup-subscription-card',
          checkoutId: setupInfo.checkoutId,
          locale: 'fr-FR',
          showFooter: true,
          amount: (amountCents / 100).toFixed(2),
          currency,
          onResponse: async (type: string, body?: any) => {
            const norm = String(type || '').toLowerCase();
            if (norm === 'success' || norm === 'sent') {
              await handleVerifyPayment('PAID');
            } else if (norm === 'error' || norm === 'fail' || norm === 'invalid') {
              const reason =
                body?.message ||
                'Le paiement par carte n’a pas pu être validé par SumUp. Vérifie tes informations et réessaie.';
              setErrorMsg(reason);
              void notifyAdminPaymentFailed({
                settings,
                paymentMethod: 'SumUp CB (Abonnement Mail Club)',
                contextLabel: `Mail Club — ${formula.name}`,
                reference: setupInfo.subscriptionNumber,
                amountCents,
                currency,
                customerName: customer.fullName,
                customerEmail: customer.email,
                reason,
                isTest: Boolean(setupInfo.testMode),
              });
            }
          },
        });
      } catch (err: any) {
        if (!cancelled) {
          const reason = err?.message || 'Erreur chargement du formulaire bancaire SumUp.';
          setErrorMsg(reason);
          void notifyAdminPaymentFailed({
            settings,
            paymentMethod: 'SumUp CB (Abonnement Mail Club)',
            contextLabel: `Mail Club — ${formula.name}`,
            reference: setupInfo.subscriptionNumber,
            amountCents,
            currency,
            customerName: customer.fullName,
            customerEmail: customer.email,
            reason,
            isTest: Boolean(setupInfo.testMode),
          });
        }
      }
    })();
    return () => {
      cancelled = true;
      if (widgetInstanceRef.current?.unmount) {
        try {
          widgetInstanceRef.current.unmount();
        } catch {
          // ignore cleanup
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, setupInfo?.checkoutId, setupInfo?.provider, setupInfo?.isOfficialApi]);

  if (!formula) return null;

  const isRecurring = planType === 'recurring_monthly';
  const durationMonths = planType === 'fixed_3_months' ? 3 : planType === 'fixed_1_month' ? 1 : undefined;
  const isTestModeActive =
    paymentMethod === 'paypal'
      ? Boolean(paypalStatus?.testMode || setupInfo?.testMode)
      : Boolean(sumupStatus?.testMode || setupInfo?.testMode);

  const handleStartPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanEmail = customer.email.trim().toLowerCase();
    if (!customer.fullName.trim()) {
      return setErrorMsg('Merci d’indiquer ton prénom et nom complet pour l’envoi de tes plis.');
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return setErrorMsg(
        'Merci d’indiquer une adresse e-mail valide (elle débloquera aussi ton accès abonné).'
      );
    }
    if (!customer.addressLine1.trim() || !customer.postalCode.trim() || !customer.city.trim()) {
      return setErrorMsg('Merci de compléter ton adresse postale de livraison.');
    }
    if (!cgvAccepted || !mandateAccepted) {
      return setErrorMsg(
        isRecurring && paymentMethod === 'sumup'
          ? 'Merci de cocher l’acceptation des CGV et l’autorisation de prélèvement mensuel automatique.'
          : 'Merci de cocher les cases de validation avant de poursuivre vers le paiement.'
      );
    }

    setBusy(true);
    try {
      let resolvedUid = liveAuthUser?.uid || auth.currentUser?.uid || userUid;
      let resolvedEmail = cleanEmail;

      // Mandatory customer account for recurring subscriptions (so member can manage/pause/cancel)
      if (isRecurring && !resolvedUid) {
        try {
          const authResult = await authenticateOrRegisterCheckoutAccount({
            mode: accountMode,
            email: cleanEmail,
            password: accountPassword,
            confirmPassword: accountMode === 'signup' ? accountConfirmPassword : undefined,
            birthDate: accountMode === 'signup' ? accountBirthDate : undefined,
            firstName: subFirstName.trim() || undefined,
            lastName: subLastName.trim() || undefined,
            customer: {
              ...customer,
              email: cleanEmail,
            },
            onSaveCustomerProfile,
          });
          resolvedUid = authResult.uid;
          resolvedEmail = authResult.email;
          setLiveAuthUser({ uid: authResult.uid, email: authResult.email });
          // Clear plaintext password from component state immediately after auth
          setAccountPassword('');
          setAccountConfirmPassword('');
        } catch (authErr: any) {
          setErrorMsg(authErr?.message || 'La création ou connexion à ton compte client est obligatoire pour cet abonnement.');
          setBusy(false);
          return;
        }
      }

      const now = Date.now();
      const prefix = isRecurring ? 'ABO' : 'PACK';
      const subscriptionNumber = `${prefix}-${new Date(now).getFullYear()}-${String(now).slice(-5)}`;
      const subId = `sub_${now}_${Math.random().toString(36).substring(2, 7)}`;
      const planLabel = getSubscriptionPlanBadgeLabel(planType, durationMonths);

      const endpoint =
        paymentMethod === 'paypal'
          ? '/api/paypal/subscription/setup'
          : '/api/sumup/subscription/setup';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formulaId: formula.id,
          formulaName: formula.name,
          planType,
          durationMonths,
          editionId: propEditionId,
          editionMonthKey: schedule.startMonthYearKey,
          amountCents,
          currency,
          subscriptionNumber,
          description: `Mail Club Sticky — ${formula.name} (${planLabel})`,
          customer: {
            ...customer,
            email: cleanEmail,
            fullName: customer.fullName.trim(),
            addressLine1: customer.addressLine1.trim(),
            addressLine2: customer.addressLine2?.trim() || '',
            postalCode: customer.postalCode.trim(),
            city: customer.city.trim(),
          },
        }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      const returnedId =
        paymentMethod === 'paypal' ? data?.paypalOrderId : data?.checkoutId;
      if (!res.ok || !data?.success || !returnedId) {
        const reason =
          data?.staticHost || res.status === 404
            ? `Service de paiement indisponible sur cet hébergement (HTTP ${res.status}). Redéploie le Worker Cloudflare ou teste sur l’aperçu dev.`
            : data?.error ||
              data?.message ||
              `Impossible d’initialiser le paiement (${paymentMethod === 'paypal' ? 'PayPal' : 'SumUp'} · HTTP ${res.status}).`;
        void notifyAdminPaymentFailed({
          settings,
          paymentMethod: paymentMethod === 'paypal' ? 'PayPal (Mail Club)' : 'SumUp CB (Mail Club)',
          contextLabel: `Mail Club — Initialisation (${formula.name})`,
          reference: subscriptionNumber,
          amountCents,
          currency,
          customerName: customer.fullName,
          customerEmail: resolvedEmail,
          reason,
          isTest: Boolean(data?.testMode),
        });
        return setErrorMsg(reason);
      }

      const endMs = addMonthsPreservingDay(now, durationMonths || 1);
      const draftSubscription: ShopSubscription = {
        id: subId,
        subscriptionNumber,
        formulaId: formula.id,
        formulaName: formula.name,
        planType,
        ...(durationMonths ? { durationMonths } : {}),
        startMonthYear: data.editionMonthKey || schedule.startMonthYearKey,
        startMonthLabel: schedule.startMonthLabel,
        startIssueNumber: schedule.startIssueNumber,
        endMonthLabel: schedule.endMonthLabel,
        endIssueNumber: schedule.endIssueNumber,
        ...(data.editionId || propEditionId ? { editionId: data.editionId || propEditionId } : {}),
        editionMonthKey: data.editionMonthKey || schedule.startMonthYearKey,
        ...(Array.isArray(data.editionMonthKeys) ? { editionMonthKeys: data.editionMonthKeys } : {}),
        baseAmountCents: pricingBreakdown.baseAmountCents,
        shippingCents: pricingBreakdown.shippingCents,
        shippingLabel: pricingBreakdown.shippingLabel,
        amountCents,
        currency,
        interval: isRecurring ? 'month' : 'one_time',
        status: 'active',
        cancelAtPeriodEnd: !isRecurring,
        customerEmail: resolvedEmail,
        ...(resolvedUid ? { customerUid: resolvedUid } : {}),
        customer: {
          fullName: customer.fullName.trim(),
          email: resolvedEmail,
          phone: customer.phone?.trim() || '',
          addressLine1: customer.addressLine1.trim(),
          addressLine2: customer.addressLine2?.trim() || '',
          postalCode: customer.postalCode.trim(),
          city: customer.city.trim(),
          countryCode: customer.countryCode,
          customerNote: customer.customerNote?.trim() || '',
        },
        paymentProvider: paymentMethod,
        ...(paymentMethod === 'paypal'
          ? { paypalOrderId: data.paypalOrderId }
          : {
              sumupCustomerId: data.sumupCustomerId,
              sumupCheckoutId: data.checkoutId,
            }),
        invoiceNumber: `FAC-${subscriptionNumber}-01`,
        isTest: Boolean(data.testMode),
        mandateAcceptedAt: now,
        startedAt: now,
        currentPeriodStartAt: now,
        nextBillingAt: endMs,
        failedAttempts: 0,
        billingHistory: [],
        createdAt: now,
        updatedAt: now,
      };

      setSetupInfo({
        provider: paymentMethod,
        checkoutId: returnedId,
        paypalOrderId: data.paypalOrderId,
        paypalClientId: data.clientId,
        sumupCustomerId: data.sumupCustomerId || '',
        subscriptionNumber,
        mode: data.mode,
        testMode: Boolean(data.testMode),
        isOfficialApi: Boolean(data.isOfficialApi),
        draftSubscription,
      });
      setStep('payment');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur réseau lors de l’initialisation du paiement.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPayment = async (simulatedOutcome?: 'PAID' | 'FAILED' | 'CANCELLED') => {
    if (!setupInfo) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const verifyEndpoint =
        setupInfo.provider === 'paypal'
          ? '/api/paypal/subscription/verify'
          : '/api/sumup/subscription/verify';

      const res = await fetch(verifyEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(setupInfo.provider === 'paypal'
            ? { paypalOrderId: setupInfo.paypalOrderId || setupInfo.checkoutId }
            : {
                checkoutId: setupInfo.checkoutId,
                sumupCustomerId: setupInfo.sumupCustomerId,
              }),
          simulatedOutcome,
          subscription: setupInfo.draftSubscription,
        }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (!res.ok || !data?.success) {
        const reason =
          data?.staticHost || res.status === 404
            ? `Route de vérification introuvable (HTTP ${res.status}). Rafraîchis la page ou redéploie le Worker Cloudflare.`
            : data?.error ||
              data?.message ||
              `Impossible de vérifier le paiement (${setupInfo.provider === 'paypal' ? 'PayPal' : 'SumUp'} · HTTP ${res.status}).`;
        void notifyAdminPaymentFailed({
          settings,
          paymentMethod: setupInfo.provider === 'paypal' ? 'PayPal (Mail Club)' : 'SumUp CB (Mail Club)',
          contextLabel: `Mail Club — Vérification (${formula.name})`,
          reference: setupInfo.subscriptionNumber,
          amountCents,
          currency,
          customerName: customer.fullName,
          customerEmail: customer.email,
          reason,
          isTest: Boolean(setupInfo.testMode),
        });
        return setErrorMsg(reason);
      }
      if (!data.paid) {
        const reason =
          data.message ||
          'Le paiement n’a pas été accepté. Tu peux réessayer avec un autre moyen de paiement.';
        void notifyAdminPaymentFailed({
          settings,
          paymentMethod: setupInfo.provider === 'paypal' ? 'PayPal (Mail Club)' : 'SumUp CB (Mail Club)',
          contextLabel: `Mail Club — Refus (${formula.name})`,
          reference: setupInfo.subscriptionNumber,
          amountCents,
          currency,
          customerName: customer.fullName,
          customerEmail: customer.email,
          reason,
          isTest: Boolean(setupInfo.testMode),
        });
        return setErrorMsg(reason);
      }

      const now = Date.now();
      const invNum = setupInfo.draftSubscription.invoiceNumber || `FAC-${setupInfo.subscriptionNumber}-01`;
      const baseConfirmed: ShopSubscription = data.confirmedSubscription
        ? {
            ...setupInfo.draftSubscription,
            ...data.confirmedSubscription,
            planType: data.confirmedSubscription.planType || setupInfo.draftSubscription.planType,
            durationMonths: data.confirmedSubscription.durationMonths ?? setupInfo.draftSubscription.durationMonths,
            startMonthYear: data.confirmedSubscription.startMonthYear || setupInfo.draftSubscription.startMonthYear,
            startMonthLabel: data.confirmedSubscription.startMonthLabel || setupInfo.draftSubscription.startMonthLabel,
            startIssueNumber: data.confirmedSubscription.startIssueNumber ?? setupInfo.draftSubscription.startIssueNumber,
            endMonthLabel: data.confirmedSubscription.endMonthLabel || setupInfo.draftSubscription.endMonthLabel,
            endIssueNumber: data.confirmedSubscription.endIssueNumber ?? setupInfo.draftSubscription.endIssueNumber,
            invoiceNumber: data.confirmedSubscription.invoiceNumber || invNum,
          }
        : {
            ...setupInfo.draftSubscription,
            paymentProvider: setupInfo.provider,
            ...(setupInfo.provider === 'paypal'
              ? {
                  paypalOrderId: data.paypalOrderId || setupInfo.paypalOrderId,
                  paypalCaptureId: data.paypalCaptureId || undefined,
                  paypalPayerEmail: data.paypalPayerEmail || setupInfo.draftSubscription.customerEmail,
                }
              : {
                  sumupCustomerId: data.sumupCustomerId || setupInfo.sumupCustomerId,
                  sumupPaymentToken: data.sumupPaymentToken || setupInfo.draftSubscription.sumupPaymentToken,
                  sumupCheckoutId: setupInfo.checkoutId,
                  cardBrand: data.cardBrand || undefined,
                  cardLast4: data.cardLast4 || undefined,
                }),
            isTest: Boolean(data.isTest || setupInfo.testMode),
            status: 'active',
            lastChargedAt: now,
            currentPeriodStartAt: now,
            nextBillingAt: addMonthsPreservingDay(now, durationMonths || 1),
            billingHistory: [
              {
                id: `evt_init_${now}`,
                type: 'initial',
                status: 'PAID',
                amountCents,
                paymentProvider: setupInfo.provider,
                checkoutId: setupInfo.checkoutId,
                paypalOrderId: data.paypalOrderId || setupInfo.paypalOrderId,
                paypalCaptureId: data.paypalCaptureId || undefined,
                transactionId: data.transactionId || undefined,
                transactionCode: data.transactionCode || undefined,
                invoiceNumber: invNum,
                isTest: Boolean(data.isTest || setupInfo.testMode),
                at: now,
              },
            ],
            updatedAt: now,
          };

      await onSubscriptionCreated(baseConfirmed);

      if (!data.confirmedSubscription) {
        await sendShopTemplateEmail({
          settings,
          templateKey: 'subscription_confirmed',
          to: baseConfirmed.customerEmail,
          variables: buildSubscriptionEmailVariables(baseConfirmed),
          isTest: Boolean(baseConfirmed.isTest),
        }).catch(() => {});
      }

      setConfirmedSub(baseConfirmed);
      setStep('success');
      if (isNoel) {
        try {
          triggerAdventSnowBurst();
        } catch {
          // non-blocking
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la validation.');
    } finally {
      setBusy(false);
    }
  };

  const formulaContents = Array.isArray(formula.contents)
    ? formula.contents.filter((item) => String(item || '').trim().length > 0)
    : [];
  const price1mCents = getMailClubPlanAmountCents(formula, 'fixed_1_month');
  const price3mCents = getMailClubPlanAmountCents(formula, 'fixed_3_months');
  const baseMonthlyCents = getMailClubPlanAmountCents(formula, 'recurring_monthly');

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E1B18]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto font-postal-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl bg-gradient-to-b from-[#FFFDF9] via-[#FAF6EE] to-[#F7F1E7] border-2 border-[#C99A3B]/45 rounded-[24px] shadow-2xl overflow-hidden my-auto max-h-[93vh] flex flex-col">
        {/* THEMED ROOF AWNING + GARLAND */}
        <div className="relative w-full select-none shrink-0" aria-hidden="true">
          <ChaletAwningStrip />
          <div className="-mt-1">
            <FestivePineGarland className="h-6 sm:h-7" />
          </div>
        </div>

        {/* CLOSE BUTTON */}
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          aria-label="Fermer"
          className="absolute top-7 right-4 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-white border border-[#D4E0DC] text-[#21463A] hover:text-[#B82E3D] shadow-xs flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* WARM STATIONERY HEADER BAR */}
        <div className="px-5 sm:px-7 pt-1 pb-3.5 border-b border-[#E5DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 pr-14">
          <div className="flex items-center gap-3 min-w-0">
            <ThemeBrandLogo className="h-11 w-16 sm:w-20 rounded-xl object-contain p-1 border border-[#E5DDD0] bg-white shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#B82E3D]">
                Mail Club Sticky · {getSubscriptionPlanBadgeLabel(planType, durationMonths)}
              </p>
              <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#21463A] truncate">
                {formula.name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#5C534A] shrink-0">
            <span className={step === 'details' ? 'font-bold text-[#B82E3D]' : ''}>
              1. Coordonnées
            </span>
            <span aria-hidden="true">·</span>
            <span className={step === 'payment' ? 'font-bold text-[#B82E3D]' : ''}>
              2. Paiement ({paymentMethod === 'paypal' ? 'PayPal' : 'SumUp'})
            </span>
            <span aria-hidden="true">·</span>
            <span className={step === 'success' ? 'font-bold text-[#21463A]' : ''}>
              3. Bienvenue
            </span>
          </div>
        </div>

        {/* BODY: TWO-COLUMN EDITORIAL PRODUCT SPLIT */}
        <div className="overflow-y-auto flex-1">
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* LEFT COLUMN: COMPACT FORMULA SUMMARY & CREATIONS VISUAL */}
            <aside className="md:col-span-5 lg:col-span-4 bg-[#FAF4EC] border-b md:border-b-0 md:border-r border-[#E5DDD0] p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                {formula.imageUrl && !formula.hideImage && !brokenImg && (
                  <div className="aspect-square w-full max-w-[210px] sm:max-w-[230px] mx-auto rounded-2xl overflow-hidden border border-[#EAE0D5] bg-[#F4EBE4]">
                    <img
                      src={formula.imageUrl}
                      alt={formula.name}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenImg(true)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#E5DDD0]">
                  <div className="min-w-0">
                    {formula.badge && (
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#B82E3D]">
                        {formula.badge}
                      </p>
                    )}
                    <p className="font-editorial text-lg font-bold text-[#1E1B18] leading-snug">
                      {formula.name}
                    </p>
                    <p className="text-xs text-[#5C534A]">
                      {isRecurring
                        ? 'Avec abonnement · Frais d’envoi inclus'
                        : '1 mois sans abo · Hors frais d’envoi'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-editorial text-2xl font-bold text-[#B82E3D] tabular-nums whitespace-nowrap">
                      {formatPriceCents(amountCents, currency)}
                    </span>
                    <span className="block text-[11px] font-semibold text-[#5C534A]">
                      {isRecurring ? '/ mois · FDP inclus' : 'total TTC (FDP inclus ici)'}
                    </span>
                  </div>
                </div>

                {/* SHIPPING & TOTAL BREAKDOWN */}
                <div className="p-3 rounded-xl bg-white border border-[#E5DDD0] text-xs space-y-1.5">
                  <div className="flex justify-between gap-2 text-[#5C534A]">
                    <span>Formule ({isRecurring ? 'Abonnement' : '1 mois'})</span>
                    <strong className="text-[#1E1B18] tabular-nums">
                      {formatPriceCents(pricingBreakdown.baseAmountCents, currency)}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5C534A]">Frais d’envoi</span>
                    {pricingBreakdown.shippingIncluded ? (
                      <strong className="text-[#21463A]">Inclus (0,00 €) ✓</strong>
                    ) : (
                      <strong className="text-[#B82E3D] tabular-nums">
                        +{formatPriceCents(pricingBreakdown.shippingCents, currency)}
                      </strong>
                    )}
                  </div>
                  <div className="pt-1.5 border-t border-[#EFEAE1] flex justify-between gap-2 font-bold text-[#1E1B18]">
                    <span>Total réglé</span>
                    <span className="text-[#B82E3D] tabular-nums">
                      {formatPriceCents(amountCents, currency)}
                      {isRecurring ? ' / mois' : ''}
                    </span>
                  </div>
                </div>

                {/* EDITION / DELIVERY NOTICE BOX */}
                <div className="p-3 rounded-xl bg-white border border-[#D4E0DC] text-xs space-y-1">
                  <p className="font-bold text-[#21463A] inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#B82E3D] shrink-0" />
                    <span>
                      {planType === 'fixed_1_month'
                        ? 'Édition du mois en cours (achat ponctuel)'
                        : 'Première édition incluse (abonnement M+1)'}
                    </span>
                  </p>
                  <p className="text-[#37322D] font-semibold">{schedule.summaryText}</p>
                  <p className="text-[11px] text-[#5C534A]">
                    {planType === 'fixed_1_month'
                      ? `Commande ponctuelle valable uniquement pendant le mois de ${schedule.startMonthLabel.toLowerCase()}.`
                      : `Toute souscription passée en ${schedule.purchaseMonthLabel} démarre le mois suivant (${schedule.startMonthLabel}).`}
                  </p>
                  {!pricingBreakdown.shippingIncluded && pricingBreakdown.shippingCents > 0 && (
                    <p className="text-[11px] font-semibold text-[#21463A] pt-1 border-t border-[#EFEAE1]">
                      Avec l’abonnement mensuel, tu économises {formatPriceCents(pricingBreakdown.shippingCents, currency)} de frais d’envoi.
                    </p>
                  )}
                </div>

                {formulaContents.length > 0 && (
                  <ul className="space-y-2 text-xs text-[#37322D]">
                    {formulaContents.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#21463A] shrink-0 mt-0.5" />
                        <span className="leading-snug">{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-[#E5DDD0] space-y-1.5 text-[11px] text-[#5C534A]">
                <p className="flex items-center gap-1.5 text-[#21463A] font-semibold">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Paiement sécurisé ({paymentMethod === 'paypal' ? 'PayPal' : 'SumUp'}) · aucune donnée bancaire stockée ici
                  </span>
                </p>
                {isTestModeActive && (
                  <p className="text-amber-800 font-medium">
                    Mode Sandbox actif : cette souscription est un essai sans débit bancaire.
                  </p>
                )}
              </div>
            </aside>

            {/* RIGHT COLUMN: ACTIVE STEP FORM */}
            <div className="md:col-span-7 lg:col-span-8 bg-[#FFFDF9] p-5 sm:p-6 lg:p-7 relative">
              <HollySprigCorner className="bottom-2 right-2 opacity-40 pointer-events-none" />

              {errorMsg && (
                <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#B82E3D] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* STEP 1: PLAN, PAYMENT METHOD, ADDRESS & MANDATE */}
              {step === 'details' && (
                <form onSubmit={handleStartPayment} className="space-y-4">
                  {/* PLAN DURATION CHOOSER */}
                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-[#21463A]">
                      Formule choisie · {schedule.summaryText}
                    </span>
                    <div
                      className={`grid grid-cols-1 ${
                        enabledPlans.length === 2
                          ? 'sm:grid-cols-2'
                          : enabledPlans.length >= 3
                          ? 'sm:grid-cols-3'
                          : ''
                      } gap-2`}
                    >
                      {(
                        [
                          {
                            id: 'recurring_monthly' as ShopSubscriptionPlanType,
                            title: 'Abonnement mensuel',
                            price: `${formatPriceCents(baseMonthlyCents, currency)} / mois`,
                            hint: 'Frais d’envoi INCLUS ✓',
                            isIncluded: true,
                          },
                          {
                            id: 'fixed_1_month' as ShopSubscriptionPlanType,
                            title: '1 mois sans abonnement',
                            price: formatPriceCents(price1mCents, currency),
                            hint: `+ frais d’envoi dès ${formatPriceCents(defaultFrShippingCents, currency)}`,
                            isIncluded: false,
                          },
                        ]
                      )
                        .filter((opt) => enabledPlans.includes(opt.id))
                        .map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPlanType(opt.id)}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                              planType === opt.id
                                ? 'bg-[#EEF6F3] border-[#21463A] ring-2 ring-[#21463A]/15'
                                : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] border-[#D6CEC2]'
                            }`}
                          >
                            <p className="text-xs font-bold text-[#1E1B18]">{opt.title}</p>
                            <p className="font-postal-mono text-sm font-extrabold text-[#B82E3D] mt-0.5 tabular-nums">
                              {opt.price}
                            </p>
                            <p
                              className={`text-[10px] font-bold mt-0.5 ${
                                opt.isIncluded ? 'text-[#21463A]' : 'text-[#9A5B13]'
                              }`}
                            >
                              {opt.hint}
                            </p>
                          </button>
                        ))}
                    </div>

                    {priceDiffInfo && enabledPlans.length > 1 && (
                      <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-[11px] text-[#37322D] space-y-0.5">
                        <p className="font-bold text-[#8A4F09]">{priceDiffInfo.headline}</p>
                        <p className="text-[#5C534A] leading-snug">{priceDiffInfo.detail}</p>
                      </div>
                    )}
                  </div>

                  {/* PAYMENT METHOD CHOOSER */}
                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-[#21463A]">
                      Moyen de paiement
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('sumup')}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                          paymentMethod === 'sumup'
                            ? 'bg-[#FFFDF9] border-[#B82E3D] ring-2 ring-[#B82E3D]/15'
                            : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] border-[#D6CEC2]'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-[#B82E3D] shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-[#1E1B18]">Carte · SumUp</p>
                          <p className="text-[10px] text-[#5C534A]">CB, Visa, MC, Apple Pay, GPay</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('paypal')}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                          paymentMethod === 'paypal'
                            ? 'bg-[#F0F6FD] border-[#0070BA] ring-2 ring-[#0070BA]/15'
                            : 'bg-[#FAF7F2] hover:bg-[#EFEAE1] border-[#D6CEC2]'
                        }`}
                      >
                        <span className="px-1.5 py-0.5 rounded bg-[#0070BA] text-white text-[10px] font-black shrink-0">
                          PayPal
                        </span>
                        <div>
                          <p className="text-xs font-bold text-[#1E1B18]">PayPal</p>
                          <p className="text-[10px] text-[#5C534A]">Compte PayPal ou 4× / carte</p>
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-0.5 pt-1">
                    <h3 className="font-editorial text-lg font-bold text-[#21463A]">
                      Où dois-je poster ton courrier ?
                    </h3>
                    <p className="text-xs text-[#5C534A]">
                      Ton e-mail débloque immédiatement tes jeux et le Bureau de Poste Virtuel.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#37322D]">Prénom *</span>
                        <input
                          type="text"
                          required
                          autoComplete="given-name"
                          value={subFirstName}
                          onChange={(e) => {
                            const nextFirst = e.target.value;
                            setSubFirstName(nextFirst);
                            setCustomer((p) => ({
                              ...p,
                              fullName: `${nextFirst} ${subLastName}`.trim(),
                            }));
                          }}
                          placeholder="Camille"
                          className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-sm select-text transition-colors"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#37322D]">Nom *</span>
                        <input
                          type="text"
                          required
                          autoComplete="family-name"
                          value={subLastName}
                          onChange={(e) => {
                            const nextLast = e.target.value;
                            setSubLastName(nextLast);
                            setCustomer((p) => ({
                              ...p,
                              fullName: `${subFirstName} ${nextLast}`.trim(),
                            }));
                          }}
                          placeholder="Martin"
                          className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-sm select-text transition-colors"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#37322D]">Adresse e-mail *</span>
                      <input
                        type="email"
                        required
                        value={customer.email}
                        onChange={(e) => setCustomer((p) => ({ ...p, email: e.target.value }))}
                        placeholder="camille@exemple.fr"
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-sm select-text transition-colors"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#37322D]">Adresse postale *</span>
                      <input
                        type="text"
                        required
                        value={customer.addressLine1}
                        onChange={(e) => setCustomer((p) => ({ ...p, addressLine1: e.target.value }))}
                        placeholder="12 rue des Lilas"
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-sm select-text transition-colors"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#37322D]">Complément</span>
                      <input
                        type="text"
                        value={customer.addressLine2 || ''}
                        onChange={(e) => setCustomer((p) => ({ ...p, addressLine2: e.target.value }))}
                        placeholder="Bâtiment, étage (optionnel)"
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-sm select-text transition-colors"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#37322D]">Code postal *</span>
                      <input
                        type="text"
                        required
                        value={customer.postalCode}
                        onChange={(e) => setCustomer((p) => ({ ...p, postalCode: e.target.value }))}
                        placeholder="62000"
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-sm tabular-nums select-text transition-colors"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#37322D]">Ville *</span>
                      <input
                        type="text"
                        required
                        value={customer.city}
                        onChange={(e) => setCustomer((p) => ({ ...p, city: e.target.value }))}
                        placeholder="Arras"
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-sm select-text transition-colors"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#37322D]">Pays *</span>
                      <select
                        value={customer.countryCode}
                        onChange={(e) =>
                          setCustomer((p) => ({
                            ...p,
                            countryCode: e.target.value as ShopCustomerAddress['countryCode'],
                          }))
                        }
                        className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D6CEC2] focus:border-[#21463A] focus:bg-white focus:outline-none rounded-xl text-sm font-medium transition-colors"
                      >
                        {COUNTRY_OPTIONS.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {!isRecurring && pricingBreakdown.availableRules.length > 0 && (
                    <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#D6CEC2] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#1E1B18]">
                          Mode d’envoi postal (frais de port non inclus sans abonnement) *
                        </span>
                        <span className="text-xs font-bold text-[#B82E3D] tabular-nums">
                          +{formatPriceCents(pricingBreakdown.shippingCents, currency)}
                        </span>
                      </div>
                      <select
                        value={pricingBreakdown.selectedRule?.id || ''}
                        onChange={(e) => setSelectedShippingRuleId(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#D6CEC2] rounded-lg text-xs font-semibold text-[#1E1B18]"
                      >
                        {pricingBreakdown.availableRules.map((rule) => (
                          <option key={rule.id} value={rule.id}>
                            {rule.name} — +{formatPriceCents(rule.priceCents, currency)}
                            {rule.estimatedDays ? ` (${rule.estimatedDays})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* MANDATORY ACCOUNT CREATION BOX FOR SUBSCRIPTIONS vs GUEST ALLOWED FOR 1M/3M */}
                  {isRecurring ? (
                    <CheckoutAccountRequiredBox
                      isLoggedIn={Boolean(liveAuthUser?.uid)}
                      loggedInEmail={liveAuthUser?.email}
                      mode={accountMode}
                      onChangeMode={setAccountMode}
                      email={customer.email}
                      onChangeEmail={(val) => setCustomer((p) => ({ ...p, email: val }))}
                      password={accountPassword}
                      onChangePassword={setAccountPassword}
                      confirmPassword={accountConfirmPassword}
                      onChangeConfirmPassword={setAccountConfirmPassword}
                      birthDate={accountBirthDate}
                      onChangeBirthDate={setAccountBirthDate}
                      disabled={busy}
                      onGoogleSuccess={(u) => {
                        setLiveAuthUser({ uid: u.uid, email: u.email });
                        setCustomer((p) => ({
                          ...p,
                          email: u.email || p.email,
                          fullName: p.fullName || u.displayName || '',
                        }));
                      }}
                    />
                  ) : (
                    !liveAuthUser?.uid && (
                      <div className="p-3.5 rounded-2xl bg-[#EEF6F3] border border-[#CBE0D8] text-xs text-[#21463A] flex items-start gap-2.5">
                        <UserCheck className="w-4 h-4 text-[#21463A] shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                          <strong>Commande en tant qu’invité autorisée :</strong> aucun compte n’est obligatoire pour un achat ponctuel d’un mois sans abonnement. (La création de compte n’est obligatoire que pour l’abonnement mensuel afin de pouvoir le gérer.)
                        </p>
                      </div>
                    )
                  )}

                  <div className="pt-3 border-t border-[#E5DDD0] space-y-2.5 text-xs text-[#37322D]">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cgvAccepted}
                        onChange={(e) => setCgvAccepted(e.target.checked)}
                        className="mt-0.5 accent-[#21463A]"
                      />
                      <span>
                        J’accepte les{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegalPage?.('cgv')}
                          className="font-bold text-[#B82E3D] underline cursor-pointer"
                        >
                          CGV
                        </button>{' '}
                        et la{' '}
                        <button
                          type="button"
                          onClick={() => onOpenLegalPage?.('politique-confidentialite')}
                          className="font-bold text-[#B82E3D] underline cursor-pointer"
                        >
                          Politique de confidentialité
                        </button>
                        . *
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mandateAccepted}
                        onChange={(e) => setMandateAccepted(e.target.checked)}
                        className="mt-0.5 accent-[#21463A]"
                      />
                      <span>
                        {isRecurring && paymentMethod === 'sumup' ? (
                          <>
                            J’autorise le prélèvement mensuel de{' '}
                            <strong className="tabular-nums">
                              {formatPriceCents(amountCents, currency)} / mois
                            </strong>{' '}
                            via SumUp, modifiable ou résiliable en 1 clic à tout moment. *
                          </>
                        ) : (
                          <>
                            Je confirme le règlement unique de{' '}
                            <strong className="tabular-nums">
                              {formatPriceCents(amountCents, currency)}
                            </strong>{' '}
                            ({getSubscriptionPlanBadgeLabel(planType, durationMonths)}) — aucun renouvellement automatique sans accord. *
                          </>
                        )}
                      </span>
                    </label>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full sm:w-auto px-7 py-3 bg-[#B82E3D] hover:bg-[#9C2331] text-white text-sm font-bold rounded-full shadow-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                    >
                      {busy ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Préparation…</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" />
                          <span>Continuer vers {paymentMethod === 'paypal' ? 'PayPal' : 'le paiement'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 2: PAYMENT WIDGET OR SANDBOX */}
              {step === 'payment' && setupInfo && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5DDD0] text-xs text-[#5C534A]">
                    <span>
                      Réf. <strong className="font-postal-mono text-[#1E1B18]">{setupInfo.subscriptionNumber}</strong>
                      {' · '}
                      <span className="tabular-nums font-semibold text-[#21463A]">
                        {formatPriceCents(amountCents, currency)}{isRecurring ? ' / mois' : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setErrorMsg(null);
                        setStep('details');
                      }}
                      className="font-semibold text-[#B82E3D] hover:underline cursor-pointer"
                    >
                      ← Modifier mes coordonnées
                    </button>
                  </div>

                  {setupInfo.provider === 'paypal' ? (
                    setupInfo.isOfficialApi ? (
                      <div className="space-y-3">
                        <div className="p-4 rounded-2xl bg-white border border-[#E5DDD0]">
                          <div ref={paypalContainerRef} className="min-h-[120px]" />
                        </div>
                      </div>
                    ) : (
                      <div className="py-6 px-5 rounded-2xl bg-[#F0F6FD] border border-[#BFD8F2] space-y-5 text-center">
                        <div className="space-y-1.5 max-w-md mx-auto">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#0070BA]">
                            Environnement de test PayPal
                          </p>
                          <h3 className="font-editorial text-xl font-bold text-[#1E1B18]">
                            Simulation du règlement PayPal ({formatPriceCents(amountCents, currency)})
                          </h3>
                          <p className="text-xs text-[#5C534A] leading-relaxed">
                            Valide ce test PayPal pour vérifier la création dans le BV, l’envoi de l’e-mail et la facture téléchargeable sans aucun débit réel.
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleVerifyPayment('PAID')}
                            className="px-6 py-3 rounded-full bg-[#0070BA] hover:bg-[#005EA6] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 shadow-xs"
                          >
                            {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                            <span>Simuler paiement PayPal accepté</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleVerifyPayment('FAILED')}
                            className="px-4 py-3 rounded-full bg-white hover:bg-rose-50 border border-[#D6CEC2] text-[#B82E3D] text-xs font-bold cursor-pointer"
                          >
                            Simuler un refus PayPal
                          </button>
                        </div>
                      </div>
                    )
                  ) : setupInfo.isOfficialApi ? (
                    <div className="space-y-3">
                      <div className="p-4 rounded-2xl bg-white border border-[#E5DDD0]">
                        <div id="sumup-subscription-card" className="min-h-[210px]" />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5C534A]">
                        <span>Après validation 3D-Secure :</span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerifyPayment()}
                          className="px-5 py-2 rounded-full bg-[#21463A] hover:bg-[#19362C] text-white font-bold cursor-pointer"
                        >
                          Confirmer l’activation
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 px-5 rounded-2xl bg-[#FAF4EC] border border-[#E5DDD0] space-y-5 text-center">
                      <div className="space-y-1.5 max-w-md mx-auto">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#B82E3D]">
                          Environnement de test SumUp
                        </p>
                        <h3 className="font-editorial text-xl font-bold text-[#21463A]">
                          Simulation du paiement ({formatPriceCents(amountCents, currency)})
                        </h3>
                        <p className="text-xs text-[#5C534A] leading-relaxed">
                          Valide ce test pour vérifier le déblocage du compte abonné, la création de la fiche dans le Bureau Admin et l’envoi de l’e-mail personnalisé sans aucun débit réel.
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerifyPayment('PAID')}
                          className="px-6 py-3 rounded-full bg-[#21463A] hover:bg-[#19362C] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 shadow-xs"
                        >
                          {busy ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-4 h-4" />
                          )}
                          <span>Simuler paiement accepté (VISA •••• 4242)</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleVerifyPayment('FAILED')}
                          className="px-4 py-3 rounded-full bg-white hover:bg-rose-50 border border-[#D6CEC2] text-[#B82E3D] text-xs font-bold cursor-pointer"
                        >
                          Simuler un refus carte
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3: CONFIRMED (Christmas-festive when theme is noel) */}
              {step === 'success' && confirmedSub && (
                <div className="space-y-5 text-center py-3">
                  <div
                    className={`rounded-3xl p-5 sm:p-6 space-y-2.5 relative overflow-hidden ${
                      isNoel
                        ? 'bg-gradient-to-br from-[#941E2C] via-[#BA2E3E] to-[#7D1724] text-white border-2 border-[#DFB342] shadow-md'
                        : 'bg-[#FAF4EC] border border-[#E5DDD0] text-[#21463A]'
                    }`}
                  >
                    {isNoel && (
                      <div className="text-lg tracking-[0.45em] text-[#FFE484] select-none" aria-hidden="true">
                        ❄️ ✦ 🎄 ✦ ❄️
                      </div>
                    )}
                    <div
                      className={`w-13 h-13 rounded-2xl flex items-center justify-center mx-auto ${
                        isNoel
                          ? 'bg-white/15 border-2 border-[#FFE484] text-[#FFE484]'
                          : 'bg-[#EEF6F3] border border-[#CFE0D8] text-[#21463A]'
                      }`}
                    >
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <p
                      className={`text-xs font-bold uppercase tracking-wider ${
                        isNoel ? 'text-[#FFE484]' : 'text-[#B82E3D]'
                      }`}
                    >
                      {getSubscriptionPlanBadgeLabel(confirmedSub.planType, confirmedSub.durationMonths)} · {confirmedSub.subscriptionNumber}
                    </p>
                    <h3
                      className={`font-editorial text-2xl sm:text-3xl font-bold ${
                        isNoel ? 'text-white' : 'text-[#21463A]'
                      }`}
                    >
                      {isNoel
                        ? '🎄 Joyeuses fêtes & bienvenue au Mail Club !'
                        : 'Bienvenue dans le Mail Club Sticky !'}
                    </h3>
                    <p
                      className={`text-xs sm:text-sm max-w-md mx-auto leading-relaxed ${
                        isNoel ? 'text-[#FFF6E5]' : 'text-[#5C534A]'
                      }`}
                    >
                      Ta formule <strong>{confirmedSub.formulaName}</strong> est active. Un e-mail récapitulatif vient d’être envoyé à{' '}
                      <strong>{confirmedSub.customerEmail}</strong>.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FAF4EC] border border-[#E5DDD0] text-left text-xs space-y-2 max-w-md mx-auto">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#5C534A]">
                        {confirmedSub.durationMonths === 3 ? 'Courriers inclus :' : 'Premier envoi (M+1) :'}
                      </span>
                      <strong className="text-[#21463A] text-right">
                        {confirmedSub.durationMonths === 3 && confirmedSub.endMonthLabel
                          ? `${confirmedSub.startMonthLabel} → ${confirmedSub.endMonthLabel}`
                          : confirmedSub.startMonthLabel
                          ? confirmedSub.startMonthLabel
                          : schedule.summaryText}
                      </strong>
                    </div>
                    {confirmedSub.interval !== 'one_time' && (
                      <div className="flex justify-between gap-2">
                        <span className="text-[#5C534A]">Prochain prélèvement :</span>
                        <strong className="text-[#1E1B18] tabular-nums">
                          {new Date(confirmedSub.nextBillingAt).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'long',
                            year: 'numeric',
                          })}
                        </strong>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-[#5C534A]">Règlement :</span>
                      <strong className="text-[#1E1B18]">
                        {confirmedSub.paymentProvider === 'paypal'
                          ? `PayPal${confirmedSub.paypalPayerEmail ? ` (${confirmedSub.paypalPayerEmail})` : ''}`
                          : confirmedSub.cardLast4
                          ? `${confirmedSub.cardBrand || 'CARTE'} •••• ${confirmedSub.cardLast4}`
                          : 'Carte bancaire · SumUp'}
                      </strong>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#5C534A]">Accès abonné :</span>
                      <strong className="text-[#21463A] inline-flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5" /> Actif immédiatement
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowInvoiceModal(true)}
                      className="px-4 py-2.5 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-xs font-bold text-[#21463A] cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#B82E3D]" />
                      <span>Voir / Imprimer ma facture</span>
                    </button>
                    {onNavigateToPostOffice && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateToPostOffice();
                        }}
                        className="px-4 py-2.5 rounded-full bg-[#B82E3D] hover:bg-[#9C2331] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Bureau de Poste</span>
                      </button>
                    )}
                    {onNavigateToGames && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateToGames();
                        }}
                        className="px-4 py-2.5 rounded-full bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Gamepad2 className="w-3.5 h-3.5" />
                        <span>Salon des Jeux</span>
                      </button>
                    )}
                    {onNavigateToAccount && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateToAccount();
                        }}
                        className="px-4 py-2.5 rounded-full border border-[#D6CEC2] bg-white hover:bg-[#FAF7F2] text-xs font-bold text-[#1E1B18] cursor-pointer"
                      >
                        Mon espace client
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showInvoiceModal && confirmedSub && (() => {
        const paidList = getSubscriptionPaidInvoices(confirmedSub, settings);
        const inv =
          paidList[0]?.invoice ||
          buildSubscriptionInvoiceData(
            confirmedSub,
            {
              id: 'evt_init',
              type: 'initial',
              status: 'PAID',
              amountCents: confirmedSub.amountCents,
              at: confirmedSub.startedAt || Date.now(),
              paymentProvider: confirmedSub.paymentProvider,
              invoiceNumber: confirmedSub.invoiceNumber,
            },
            1,
            settings
          );
        return (
          <ShopInvoiceModal
            invoice={inv}
            onClose={() => setShowInvoiceModal(false)}
          />
        );
      })()}
    </div>
  );
};
