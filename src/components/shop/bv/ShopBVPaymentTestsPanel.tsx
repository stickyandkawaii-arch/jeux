import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Mail,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { ShopEmailTemplateKey, ShopStoreSettings } from '../../../types';
import { getEffectiveCompanySettings, notifyAdminPaymentFailed } from '../../../utils/shopDataService';

export interface ShopBVPaymentTestsPanelProps {
  settings: ShopStoreSettings;
  sumupStatus: {
    checked: boolean;
    configured: boolean;
    mode?: string;
    testMode?: boolean;
    blocked?: boolean;
    isOfficialApi?: boolean;
    hasRealCredentials?: boolean;
    hasSandboxCredentials?: boolean;
    apiKeyFormat?: string;
    merchantCodeSet?: boolean;
    currency: string;
  };
  paypalStatus: {
    checked: boolean;
    configured: boolean;
    mode: string;
    currency: string;
    testMode?: boolean;
    clientId?: string;
    isOfficialApi?: boolean;
    hasRealCredentials?: boolean;
    hasSandboxCredentials?: boolean;
  };
  onOpenEmailTemplate?: (key: ShopEmailTemplateKey) => void;
  showToast: (msg: string) => void;
}

type PaymentMethodKey = 'sumup' | 'paypal' | 'googlepay' | 'applepay';
type TestResultStatus = 'idle' | 'running' | 'success' | 'warning' | 'error';

interface MethodTestState {
  status: TestResultStatus;
  summary: string;
  details?: string;
  emailStatus?: string;
  testedAt?: string;
}

interface TestLogEntry {
  id: string;
  time: string;
  methodLabel: string;
  kind: 'diagnostic' | 'simulation';
  status: 'success' | 'warning' | 'error';
  message: string;
  emailNote?: string;
}

interface DiagnosticResult {
  status: 'success' | 'warning' | 'error';
  summary: string;
  details?: string;
  triggerAlertOnFail?: boolean;
  failReasonForEmail?: string;
}

async function ensurePaypalWalletSdk(clientId: string, currency: string): Promise<void> {
  const hasAll =
    typeof window !== 'undefined' &&
    Boolean(window.paypal?.Buttons) &&
    Boolean(window.paypal?.Googlepay || window.paypal?.Applepay);
  if (hasAll) return;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-paypal-sdk="true"]');
    if (existing) {
      const existingHasWallets = existing.dataset.paypalWallets === 'true';
      if (existingHasWallets) {
        if (window.paypal?.Buttons && (window.paypal?.Googlepay || window.paypal?.Applepay)) {
          resolve();
          return;
        }
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Impossible de charger le SDK PayPal.')), {
          once: true,
        });
        return;
      }
      existing.remove();
    }

    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      clientId
    )}&currency=${encodeURIComponent(currency)}&intent=capture&components=buttons,googlepay,applepay`;
    script.async = true;
    script.dataset.paypalSdk = 'true';
    script.dataset.paypalWallets = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Impossible de charger le script PayPal JS SDK.'));
    document.head.appendChild(script);
  });
}

async function ensureGooglePayJsSdk(): Promise<void> {
  if (typeof window !== 'undefined' && window.google?.payments?.api?.PaymentsClient) return;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-google-pay-sdk="true"]');
    if (existing) {
      if (window.google?.payments?.api?.PaymentsClient) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Impossible de charger pay.js Google Pay.')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://pay.google.com/gp/p/js/pay.js';
    script.async = true;
    script.dataset.googlePaySdk = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Impossible de charger le script Google Pay (pay.js).'));
    document.head.appendChild(script);
  });
}

const INITIAL_METHOD_STATE: Record<PaymentMethodKey, MethodTestState> = {
  sumup: {
    status: 'idle',
    summary: 'Prêt à tester la création d’une session Checkout SumUp (aucun débit réel).',
  },
  paypal: {
    status: 'idle',
    summary: 'Prêt à tester l’authentification OAuth PayPal et la création d’ordre (sans capture).',
  },
  googlepay: {
    status: 'idle',
    summary: 'Prêt à vérifier l’éligibilité Google Pay via PayPal SDK + API navigateur.',
  },
  applepay: {
    status: 'idle',
    summary: 'Prêt à vérifier Apple Pay (PayPal SDK + compatibilité Safari / Apple Wallet).',
  },
};

export const ShopBVPaymentTestsPanel: React.FC<ShopBVPaymentTestsPanelProps> = ({
  settings,
  sumupStatus,
  paypalStatus,
  onOpenEmailTemplate,
  showToast,
}) => {
  const company = useMemo(() => getEffectiveCompanySettings(settings), [settings]);
  const adminEmail = (company.adminNotificationEmail || 'stickyandkawaii@gmail.com').trim();

  const [autoAlertOnFail, setAutoAlertOnFail] = useState(true);
  const [testingAll, setTestingAll] = useState(false);
  const [simulatingKey, setSimulatingKey] = useState<PaymentMethodKey | null>(null);
  const [methodStates, setMethodStates] =
    useState<Record<PaymentMethodKey, MethodTestState>>(INITIAL_METHOD_STATE);
  const [logs, setLogs] = useState<TestLogEntry[]>([]);

  const appendLog = (entry: Omit<TestLogEntry, 'id' | 'time'>) => {
    const time = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setLogs((prev) => [
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        time,
      },
      ...prev.slice(0, 19),
    ]);
  };

  const formatTimeNow = () =>
    new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

  const maybeSendFailureEmail = async (params: {
    paymentMethodLabel: string;
    contextLabel: string;
    reference: string;
    reason: string;
    isTest: boolean;
  }): Promise<string> => {
    const res = await notifyAdminPaymentFailed({
      settings,
      paymentMethod: params.paymentMethodLabel,
      contextLabel: params.contextLabel,
      reference: params.reference,
      amountCents: 100,
      currency: 'EUR',
      customerName: 'Test Administrateur (BV)',
      customerEmail: adminEmail,
      reason: params.reason,
      isTest: params.isTest,
    });
    if (res.sent) {
      return `E-mail d’alerte envoyé à ${adminEmail} (${res.provider || 'serveur'}).`;
    }
    return `Échec d’envoi e-mail : ${res.error || 'fournisseur e-mail non configuré côté serveur'}`;
  };

  const testSumupDiagnostic = async (): Promise<DiagnosticResult> => {
    const statusRes = await fetch('/api/sumup/status').then((r) => r.json()).catch(() => null);
    const res = await fetch('/api/sumup/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amountCents: 100,
        currency: 'EUR',
        checkoutReference: `ADMIN-TEST-SUMUP-${Date.now()}`,
        description: 'Test diagnostic Admin BV (aucun débit)',
      }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data?.success || !data?.checkoutId) {
      const code = data?.code || `HTTP ${res.status}`;
      const detail =
        res.status === 401
          ? `${data?.error || 'Clé SumUp refusée (401).'}`
          : data?.error || `Erreur serveur HTTP ${res.status}`;
      return {
        status: 'error',
        summary: `Échec SumUp (${code})`,
        details: detail,
        triggerAlertOnFail: true,
        failReasonForEmail: `${code} — ${detail}`,
      };
    }

    if (data.mode === 'sandbox_simulator' || data.testMode) {
      return {
        status: 'warning',
        summary: `Simulation Sandbox OK (${data.checkoutId})`,
        details: `Mode actif : ${data.mode || statusRes?.mode || 'sandbox_simulator'}. Aucun appel bancaire réel et aucun débit effectué.`,
      };
    }

    return {
      status: 'success',
      summary: `API SumUp Production OK (${data.checkoutId})`,
      details: `Session Checkout créée avec succès auprès d’api.sumup.com (mode ${data.mode}). Aucun débit carte effectué.`,
    };
  };

  const testPaypalDiagnostic = async (): Promise<DiagnosticResult> => {
    const statusRes = await fetch('/api/paypal/status').then((r) => r.json()).catch(() => null);
    const res = await fetch('/api/paypal/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amountCents: 100,
        currency: 'EUR',
        orderNumber: `ADMIN-TEST-PP-${Date.now()}`,
        description: 'Test diagnostic PayPal Admin BV (sans capture)',
      }),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data?.success || !data?.paypalOrderId) {
      const detail = data?.error || `Erreur serveur PayPal HTTP ${res.status}`;
      return {
        status: 'error',
        summary: `Échec PayPal (HTTP ${res.status})`,
        details: detail,
        triggerAlertOnFail: true,
        failReasonForEmail: detail,
      };
    }

    if (data.mode === 'sandbox_simulator' || !data.isOfficialApi) {
      return {
        status: 'warning',
        summary: `Simulation PayPal locale OK (${data.paypalOrderId})`,
        details: `Mode actif : ${data.mode || statusRes?.mode}. Renseigne PAYPAL_CLIENT_ID et PAYPAL_CLIENT_SECRET en production pour tester l’API PayPal réelle.`,
      };
    }

    return {
      status: 'success',
      summary: `API PayPal ${data.mode === 'official_sandbox' ? 'Sandbox' : 'Live'} OK (${data.paypalOrderId})`,
      details: `Authentification OAuth PayPal validée et ordre test créé sans capture ni débit.`,
    };
  };

  const testGooglePayDiagnostic = async (): Promise<DiagnosticResult> => {
    const ppStatus = await fetch('/api/paypal/status').then((r) => r.json()).catch(() => null);
    if (!ppStatus?.clientId || !ppStatus?.isOfficialApi) {
      return {
        status: 'warning',
        summary: 'Mode simulation : Client ID PayPal requis',
        details:
          'Google Pay s’appuie sur PayPal Commerce. En mode simulation sans PAYPAL_CLIENT_ID, le portefeuille réel ne peut pas s’initialiser.',
      };
    }

    await Promise.all([
      ensurePaypalWalletSdk(ppStatus.clientId, ppStatus.currency || 'EUR'),
      ensureGooglePayJsSdk(),
    ]);

    const gpApi = window.paypal?.Googlepay?.();
    if (!gpApi) {
      return {
        status: 'error',
        summary: 'Composant PayPal Googlepay indisponible',
        details: 'Le SDK PayPal n’a pas exposé window.paypal.Googlepay() sur ce domaine.',
        triggerAlertOnFail: true,
        failReasonForEmail: 'Le SDK PayPal Commerce n’a pas exposé Googlepay().',
      };
    }

    const gpConfig = await gpApi.config();
    if (!gpConfig?.isEligible) {
      return {
        status: 'error',
        summary: 'Google Pay non éligible sur ce compte PayPal',
        details:
          'PayPal indique isEligible = false. Active Google Pay dans ton tableau de bord développeur / marchand PayPal.',
        triggerAlertOnFail: true,
        failReasonForEmail: 'PayPal Googlepay().config() a retourné isEligible = false.',
      };
    }

    const PaymentsClientCtor = window.google?.payments?.api?.PaymentsClient;
    if (!PaymentsClientCtor) {
      return {
        status: 'error',
        summary: 'Google pay.js non initialisé',
        details: 'Le script https://pay.google.com/gp/p/js/pay.js n’a pas exposé PaymentsClient.',
        triggerAlertOnFail: true,
        failReasonForEmail: 'Google PaymentsClient indisponible dans le navigateur.',
      };
    }

    const client = new PaymentsClientCtor({
      environment: ppStatus.testMode ? 'TEST' : 'PRODUCTION',
    });
    const readyRes = await client.isReadyToPay({
      apiVersion: gpConfig.apiVersion || 2,
      apiVersionMinor: gpConfig.apiVersionMinor || 0,
      allowedPaymentMethods: gpConfig.allowedPaymentMethods,
    });

    if (readyRes?.result) {
      return {
        status: 'success',
        summary: 'Google Pay 100 % opérationnel',
        details: `PayPal éligible (marchand ${gpConfig.merchantInfo?.merchantId || 'OK'}) + navigateur compatible prêt à payer.`,
      };
    }

    return {
      status: 'warning',
      summary: 'Compte PayPal OK · Navigateur sans portefeuille Google',
      details:
        'PayPal autorise Google Pay (isEligible = true), mais ce navigateur ou profil Google n’a pas de carte enregistrée pour Google Pay.',
    };
  };

  const testApplePayDiagnostic = async (): Promise<DiagnosticResult> => {
    const ppStatus = await fetch('/api/paypal/status').then((r) => r.json()).catch(() => null);
    if (!ppStatus?.clientId || !ppStatus?.isOfficialApi) {
      return {
        status: 'warning',
        summary: 'Mode simulation : Client ID PayPal requis',
        details:
          'Apple Pay s’appuie sur PayPal Commerce et exige Safari (macOS/iOS) + domaine enregistré dans PayPal.',
      };
    }

    await ensurePaypalWalletSdk(ppStatus.clientId, ppStatus.currency || 'EUR');
    const apApi = window.paypal?.Applepay?.();
    if (!apApi) {
      return {
        status: 'error',
        summary: 'Composant PayPal Applepay indisponible',
        details: 'Le SDK PayPal n’a pas exposé window.paypal.Applepay().',
        triggerAlertOnFail: true,
        failReasonForEmail: 'Le SDK PayPal Commerce n’a pas exposé Applepay().',
      };
    }

    const apConfig = await apApi.config();
    const hasSafariApplePay =
      typeof window !== 'undefined' &&
      Boolean(window.ApplePaySession && window.ApplePaySession.canMakePayments?.());

    if (!apConfig?.isEligible) {
      return {
        status: 'error',
        summary: 'Apple Pay non éligible côté PayPal',
        details:
          'PayPal indique isEligible = false. Enregistre ce domaine dans PayPal Dashboard → Apple Pay Domain Verification.',
        triggerAlertOnFail: true,
        failReasonForEmail:
          'PayPal Applepay().config() a retourné isEligible = false (domaine non vérifié ou option désactivée).',
      };
    }

    if (hasSafariApplePay) {
      return {
        status: 'success',
        summary: 'Apple Pay 100 % opérationnel sur cet appareil',
        details: `PayPal éligible (${apConfig.merchantCountry || 'FR'}) et Safari Apple Wallet actif.`,
      };
    }

    return {
      status: 'warning',
      summary: 'Compte PayPal OK · Ouvre sur Safari Apple pour payer',
      details:
        'PayPal Apple Pay est bien éligible côté serveur (isEligible = true), mais tu consultes actuellement le site hors Safari / Apple Wallet.',
    };
  };

  const METHOD_META: Record<
    PaymentMethodKey,
    { label: string; badge: string; icon: React.ReactNode; runner: () => Promise<DiagnosticResult> }
  > = {
    sumup: {
      label: 'SumUp Carte bancaire (CB)',
      badge: sumupStatus.testMode
        ? 'Sandbox'
        : sumupStatus.configured
        ? 'Production'
        : 'À vérifier',
      icon: <CreditCard className="w-4 h-4 text-[#532989]" />,
      runner: testSumupDiagnostic,
    },
    paypal: {
      label: 'PayPal',
      badge: paypalStatus.testMode
        ? 'Sandbox'
        : paypalStatus.isOfficialApi
        ? 'Live'
        : 'Simu',
      icon: <Wallet className="w-4 h-4 text-[#0070BA]" />,
      runner: testPaypalDiagnostic,
    },
    googlepay: {
      label: 'Google Pay',
      badge: paypalStatus.isOfficialApi ? 'Via PayPal' : 'Simu',
      icon: <Smartphone className="w-4 h-4 text-[#21463A]" />,
      runner: testGooglePayDiagnostic,
    },
    applepay: {
      label: 'Apple Pay',
      badge: paypalStatus.isOfficialApi ? 'Safari + PayPal' : 'Simu',
      icon: <Smartphone className="w-4 h-4 text-[#1E1B18]" />,
      runner: testApplePayDiagnostic,
    },
  };

  const runSingleTest = async (key: PaymentMethodKey) => {
    const meta = METHOD_META[key];
    setMethodStates((prev) => ({
      ...prev,
      [key]: { ...prev[key], status: 'running', summary: 'Test en cours…', details: undefined },
    }));

    try {
      const result = await meta.runner();
      let emailStatus: string | undefined;

      if (result.status === 'error' && autoAlertOnFail && result.triggerAlertOnFail) {
        emailStatus = await maybeSendFailureEmail({
          paymentMethodLabel: meta.label,
          contextLabel: `Diagnostic Paiement BV (${meta.label})`,
          reference: `DIAG-${key.toUpperCase()}-${Date.now()}`,
          reason: result.failReasonForEmail || result.details || result.summary,
          isTest: true,
        });
      }

      const testedAt = formatTimeNow();
      setMethodStates((prev) => ({
        ...prev,
        [key]: {
          status: result.status,
          summary: result.summary,
          details: result.details,
          emailStatus,
          testedAt,
        },
      }));

      appendLog({
        methodLabel: meta.label,
        kind: 'diagnostic',
        status: result.status,
        message: `${result.summary}${result.details ? ` — ${result.details}` : ''}`,
        emailNote: emailStatus,
      });
    } catch (err: any) {
      const errMsg = err?.message || 'Erreur inattendue pendant le test.';
      let emailStatus: string | undefined;
      if (autoAlertOnFail) {
        emailStatus = await maybeSendFailureEmail({
          paymentMethodLabel: meta.label,
          contextLabel: `Diagnostic Paiement BV (${meta.label})`,
          reference: `DIAG-${key.toUpperCase()}-${Date.now()}`,
          reason: errMsg,
          isTest: true,
        });
      }
      setMethodStates((prev) => ({
        ...prev,
        [key]: {
          status: 'error',
          summary: 'Erreur technique pendant le test',
          details: errMsg,
          emailStatus,
          testedAt: formatTimeNow(),
        },
      }));
      appendLog({
        methodLabel: meta.label,
        kind: 'diagnostic',
        status: 'error',
        message: errMsg,
        emailNote: emailStatus,
      });
    }
  };

  const handleRunAllTests = async () => {
    setTestingAll(true);
    try {
      const keys: PaymentMethodKey[] = ['sumup', 'paypal', 'googlepay', 'applepay'];
      for (const k of keys) {
        await runSingleTest(k);
      }
      showToast('Diagnostic des 4 modes de paiement terminé !');
    } finally {
      setTestingAll(false);
    }
  };

  const handleSimulateFailureEmail = async (key: PaymentMethodKey) => {
    const meta = METHOD_META[key];
    setSimulatingKey(key);
    try {
      const simulatedReason: Record<PaymentMethodKey, string> = {
        sumup: 'Simulation admin : carte bancaire refusée par la banque (do_not_honor / 3D Secure échoué).',
        paypal: 'Simulation admin : autorisation PayPal refusée ou capture rejetée (INSTRUMENT_DECLINED).',
        googlepay: 'Simulation admin : jeton Google Pay refusé lors de la validation PayPal.',
        applepay: 'Simulation admin : session Apple Pay annulée ou validation marchand rejetée.',
      };

      const res = await notifyAdminPaymentFailed({
        settings,
        paymentMethod: meta.label,
        contextLabel: 'Simulation d’échec depuis le Bureau Admin (BV)',
        reference: `SIMU-${key.toUpperCase()}-${Date.now()}`,
        amountCents: 100,
        currency: 'EUR',
        customerName: 'Test Administrateur',
        customerEmail: adminEmail,
        reason: simulatedReason[key],
        isTest: true,
      });

      const emailNote = res.sent
        ? `E-mail d’alerte envoyé à ${adminEmail} (${res.provider || 'serveur'}) ✓`
        : `Échec envoi e-mail : ${res.error || 'configure Brevo ou SMTP dans E-mails & Légal'}`;

      setMethodStates((prev) => ({
        ...prev,
        [key]: {
          ...prev[key],
          emailStatus: emailNote,
          testedAt: formatTimeNow(),
        },
      }));

      appendLog({
        methodLabel: meta.label,
        kind: 'simulation',
        status: res.sent ? 'success' : 'error',
        message: 'Simulation d’échec déclenchée pour vérifier la réception de ton e-mail d’alerte.',
        emailNote,
      });

      showToast(
        res.sent
          ? `E-mail d’alerte (${meta.label}) envoyé sur ${adminEmail} !`
          : `Impossible d’envoyer l’e-mail : ${res.error || 'vérifie la config e-mail'}`
      );
    } finally {
      setSimulatingKey(null);
    }
  };

  const renderStatusPill = (status: TestResultStatus) => {
    switch (status) {
      case 'running':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span>Test…</span>
          </span>
        );
      case 'success':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-[#21463A] border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            <span>OK</span>
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
            <AlertTriangle className="w-3 h-3" />
            <span>À noter</span>
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-50 text-[#B82E3D] border border-rose-200">
            <ShieldAlert className="w-3 h-3" />
            <span>Échec</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#FAF7F2] text-[#5C534A] border border-[#E5DDD0]">
            <span>En attente</span>
          </span>
        );
    }
  };

  return (
    <div className="bg-white border border-[#E5DDD0] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-2xs">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#21463A]" />
            <h2 className="font-editorial text-xl font-bold text-[#1E1B18]">
              Centre de tests &amp; alertes e-mail des paiements
            </h2>
          </div>
          <p className="text-xs text-[#5C534A] leading-relaxed max-w-3xl">
            Vérifie en 1 clic tes 4 modes de paiement (<strong>SumUp CB</strong>, <strong>PayPal</strong>,{' '}
            <strong>Google Pay</strong>, <strong>Apple Pay</strong>) sans aucun débit bancaire réel. En boutique
            comme dans ces tests, chaque paiement échoué envoie automatiquement une alerte sur{' '}
            <strong className="text-[#1E1B18]">{adminEmail}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenEmailTemplate && (
            <button
              type="button"
              onClick={() => onOpenEmailTemplate('payment_failed_admin')}
              className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE1] border border-[#E5DDD0] text-xs font-bold text-[#1E1B18] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-[#B82E3D]" />
              <span>Personnaliser l’e-mail d’alerte</span>
            </button>
          )}
          <button
            type="button"
            disabled={testingAll}
            onClick={handleRunAllTests}
            className="px-4 py-2.5 rounded-xl bg-[#21463A] hover:bg-[#19352C] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-2xs"
          >
            {testingAll ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Tests en cours…</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Tout tester (4 modes)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Auto-alert toggle + preview environment note */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#FAF7F2] border border-[#E5DDD0]">
        <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#1E1B18] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoAlertOnFail}
            onChange={(e) => setAutoAlertOnFail(e.target.checked)}
            className="rounded border-[#D6CEC2] text-[#21463A]"
          />
          <span>
            M’envoyer un e-mail d’alerte sur <strong>{adminEmail}</strong> dès qu’un diagnostic détecte une erreur
          </span>
        </label>
        <span className="text-[11px] text-[#5C534A]">
          {sumupStatus.hasRealCredentials && sumupStatus.isOfficialApi === false
            ? 'Mode simulation actif dans cet aperçu'
            : 'Clés API côté serveur protégées (aucun débit)'}
        </span>
      </div>

      {/* 4 Payment Method Diagnostic Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(['sumup', 'paypal', 'googlepay', 'applepay'] as PaymentMethodKey[]).map((key) => {
          const meta = METHOD_META[key];
          const st = methodStates[key];
          const isRunning = st.status === 'running' || testingAll;
          const isSimulating = simulatingKey === key;

          return (
            <div
              key={key}
              className="rounded-2xl border border-[#E5DDD0] bg-[#FAF7F2]/60 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-white border border-[#E5DDD0] flex items-center justify-center shrink-0">
                      {meta.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1E1B18] truncate">{meta.label}</p>
                      <p className="text-[11px] text-[#5C534A]">
                        Statut config : <span className="font-semibold text-[#1E1B18]">{meta.badge}</span>
                        {st.testedAt ? ` · Testé à ${st.testedAt}` : ''}
                      </p>
                    </div>
                  </div>
                  {renderStatusPill(st.status)}
                </div>

                <div
                  className={`rounded-xl p-3 border text-xs space-y-1 ${
                    st.status === 'error'
                      ? 'bg-rose-50/90 border-rose-200 text-[#961F2D]'
                      : st.status === 'warning'
                      ? 'bg-amber-50/90 border-amber-200 text-amber-950'
                      : st.status === 'success'
                      ? 'bg-emerald-50/90 border-emerald-200 text-[#19352C]'
                      : 'bg-white border-[#E5DDD0] text-[#5C534A]'
                  }`}
                >
                  <p className="font-bold">{st.summary}</p>
                  {st.details && <p className="text-[11px] leading-relaxed opacity-90">{st.details}</p>}
                  {st.emailStatus && (
                    <p className="text-[11px] font-semibold pt-1 border-t border-black/10 flex items-center gap-1.5">
                      <Mail className="w-3 h-3 shrink-0" />
                      <span>{st.emailStatus}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => runSingleTest(key)}
                  className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-[#21463A] hover:bg-[#19352C] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {st.status === 'running' ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Test en cours…</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Tester ce mode</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isSimulating || isRunning}
                  onClick={() => handleSimulateFailureEmail(key)}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-rose-50 border border-[#D6CEC2] hover:border-rose-300 disabled:opacity-60 text-[#B82E3D] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isSimulating ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Envoi…</span>
                    </>
                  ) : (
                    <>
                      <Mail className="w-3.5 h-3.5" />
                      <span>Simuler échec + Mail</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Journal */}
      {logs.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#E5DDD0]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C534A]">
              Journal des tests &amp; alertes envoyées ({logs.length})
            </h3>
            <button
              type="button"
              onClick={() => setLogs([])}
              className="text-[11px] font-semibold text-[#5C534A] hover:text-[#1E1B18] cursor-pointer"
            >
              Effacer le journal
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto divide-y divide-[#E5DDD0] border border-[#E5DDD0] rounded-2xl bg-[#FAF7F2]/50 text-xs">
            {logs.map((item) => (
              <div key={item.id} className="p-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-postal-mono text-[11px] text-[#5C534A]">{item.time}</span>
                    <span className="font-bold text-[#1E1B18]">{item.methodLabel}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#E5DDD0] text-[#5C534A]">
                      {item.kind === 'simulation' ? 'Simulation échec' : 'Diagnostic réel'}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      item.status === 'success'
                        ? 'text-[#21463A]'
                        : item.status === 'warning'
                        ? 'text-amber-800'
                        : 'text-[#B82E3D]'
                    }`}
                  >
                    {item.status === 'success' ? 'Réussi' : item.status === 'warning' ? 'Attention' : 'Échec'}
                  </span>
                </div>
                <p className="text-[11px] text-[#5C534A] leading-relaxed">{item.message}</p>
                {item.emailNote && (
                  <p className="text-[11px] font-semibold text-[#21463A] flex items-center gap-1.5">
                    <Mail className="w-3 h-3 shrink-0" />
                    <span>{item.emailNote}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
