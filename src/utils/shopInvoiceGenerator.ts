import {
  ShopOrder,
  ShopStoreSettings,
  ShopSubscription,
  ShopSubscriptionBillingEvent,
} from '../types';
import { formatPriceCents } from '../data/defaultShopSettings';
import { getEffectiveCompanySettings } from './shopDataService';
import {
  getSubscriptionPlanBadgeLabel,
  replaceVisiteurWithVoyageur,
} from './mailClubEdition';
import { getActiveSiteTheme, getEmailThemeTokens } from './siteTheme';

export interface ShopInvoiceLineItem {
  label: string;
  sublabel?: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
}

export interface ShopInvoiceData {
  invoiceNumber: string;
  sourceKind: 'order' | 'subscription';
  sourceReference: string;
  issuedAt: number;
  paidAt?: number;
  isPaid: boolean;
  isTest: boolean;
  currency: string;
  seller: {
    brandName: string;
    legalName: string;
    legalStatus: string;
    siret: string;
    siren: string;
    vatRegime: string;
    address: string;
    email: string;
    website: string;
  };
  buyer: {
    fullName: string;
    email: string;
    phone?: string;
    addressLine1: string;
    addressLine2?: string;
    postalCode: string;
    city: string;
    countryCode: string;
  };
  lines: ShopInvoiceLineItem[];
  subtotalCents: number;
  discountCents: number;
  promoCode?: string;
  shippingLabel?: string;
  shippingCents: number;
  totalCents: number;
  refundedCents: number;
  paymentProvider: 'sumup' | 'paypal' | 'cash' | 'gift';
  paymentProviderLabel: string;
  paymentTransactionRef?: string;
  deliverySummary?: string;
  notes?: string;
}

function escapeHtml(str: string | undefined | null): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatInvoiceDateFr(ms?: number): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function resolveSellerInfo(settings: ShopStoreSettings) {
  const company = getEffectiveCompanySettings(settings);
  const brandName = (company.brandName || 'Sticky & Kawaii').trim();
  const legalName = (company.legalName || brandName || 'Sticky & Kawaii').trim();
  return {
    brandName,
    legalName,
    legalStatus: (company.legalForm || 'Entrepreneur individuel (Micro-entreprise)').trim(),
    siret: (company.siret || '50415932800021').trim(),
    siren: (company.siren || '504159328').trim(),
    vatRegime: (company.vatRegime || 'TVA non applicable, art. 293 B du CGI').trim(),
    address: (company.businessAddress || 'Calais, France').trim(),
    email: (company.contactEmail || company.adminNotificationEmail || 'stickyandkawaii@gmail.com').trim(),
    website: (company.websiteUrl || 'https://stickyandkawaii.eu').trim(),
  };
}

export function buildOrderInvoiceData(
  order: ShopOrder,
  settings: ShopStoreSettings
): ShopInvoiceData {
  const provider: 'sumup' | 'paypal' = order.paymentProvider === 'paypal' ? 'paypal' : 'sumup';
  const paymentProviderLabel =
    provider === 'paypal'
      ? order.paypalPayerEmail
        ? `PayPal (${order.paypalPayerEmail})`
        : 'PayPal'
      : 'Carte bancaire · SumUp';
  const paymentTransactionRef =
    provider === 'paypal'
      ? order.paypalCaptureId || order.paypalOrderId || undefined
      : order.sumupTransactionCode || order.sumupTransactionId || order.sumupCheckoutId || undefined;

  return {
    invoiceNumber: order.invoiceNumber || `FAC-${order.orderNumber || order.id}`,
    sourceKind: 'order',
    sourceReference: order.orderNumber || order.id,
    issuedAt: order.paidAt || order.createdAt || Date.now(),
    paidAt: order.paidAt,
    isPaid: order.paymentStatus === 'PAID',
    isTest: Boolean(order.isTestOrder),
    currency: order.currency || settings.currency || 'EUR',
    seller: resolveSellerInfo(settings),
    buyer: {
      fullName: order.customer?.fullName || 'Client',
      email: order.customer?.email || '',
      phone: order.customer?.phone,
      addressLine1: order.customer?.addressLine1 || '',
      addressLine2: order.customer?.addressLine2,
      postalCode: order.customer?.postalCode || '',
      city: order.customer?.city || '',
      countryCode: order.customer?.countryCode || 'FR',
    },
    lines: (order.items || []).map((it) => {
      let sublabel: string | undefined;
      if (it.boxMode === 'surprise') {
        sublabel = `🎲 Mode Surprends-moi ! · Contenu mystère gardé secret (${it.boxItemCount || '?'} créations)`;
      } else if (it.boxMode === 'custom') {
        const innerSummary = Array.isArray(it.boxItems)
          ? it.boxItems
              .map((bi) => `${bi.illustrationName || bi.variantLabel}${bi.formatLabel ? ` — ${bi.formatLabel}` : ''}`)
              .join(', ')
          : '';
        sublabel = innerSummary
          ? `💙 Coffret personnalisé : ${innerSummary}`
          : it.variantLabel || undefined;
      } else {
        sublabel = [it.variantLabel, it.sku ? `Réf. ${it.sku}` : ''].filter(Boolean).join(' · ') || undefined;
      }
      return {
        label: it.name,
        sublabel,
        quantity: Math.max(1, Number(it.quantity || 1)),
        unitPriceCents: Number(it.unitPriceCents || 0),
        totalCents: Number(it.lineTotalCents || 0),
      };
    }),
    subtotalCents: Number(order.subtotalCents || 0),
    discountCents: Number(order.discountCents || 0),
    promoCode: order.promoCode,
    shippingLabel: order.shippingLabel || 'Livraison postale',
    shippingCents: Number(order.shippingCents || 0),
    totalCents: Number(order.totalCents || 0),
    refundedCents: Number(order.refundedCents || 0),
    paymentProvider: provider,
    paymentProviderLabel,
    paymentTransactionRef,
  };
}

export function buildSubscriptionInvoiceData(
  sub: ShopSubscription,
  event: ShopSubscriptionBillingEvent,
  eventSeqNumber: number,
  settings: ShopStoreSettings
): ShopInvoiceData {
  const rawProvider = event.paymentProvider || sub.paymentProvider;
  const provider: 'sumup' | 'paypal' | 'cash' | 'gift' =
    rawProvider === 'paypal'
      ? 'paypal'
      : rawProvider === 'cash'
      ? 'cash'
      : rawProvider === 'gift' || sub.isGifted
      ? 'gift'
      : 'sumup';
  const paymentProviderLabel =
    provider === 'paypal'
      ? sub.paypalPayerEmail
        ? `PayPal (${sub.paypalPayerEmail})`
        : 'PayPal'
      : provider === 'cash'
      ? 'Espèces (règlement en main propre)'
      : provider === 'gift'
      ? 'Abonnement offert par l’atelier'
      : sub.cardLast4
      ? `Carte bancaire · SumUp (${sub.cardBrand || 'CARTE'} •••• ${sub.cardLast4})`
      : 'Carte bancaire · SumUp';

  const paymentTransactionRef =
    provider === 'paypal'
      ? event.paypalCaptureId || event.paypalOrderId || sub.paypalCaptureId || sub.paypalOrderId
      : provider === 'cash' || provider === 'gift'
      ? event.transactionCode || sub.subscriptionNumber
      : event.transactionCode || event.transactionId || event.checkoutId || sub.sumupCheckoutId;

  const planBadge = getSubscriptionPlanBadgeLabel(sub.planType, sub.durationMonths, {
    isGifted: sub.isGifted,
    paymentProvider: sub.paymentProvider,
  });
  const issueInfoParts: string[] = [];
  if (sub.startMonthLabel) {
    if ((sub.durationMonths || 0) > 1 && sub.endMonthLabel) {
      issueInfoParts.push(
        `Plis inclus : ${sub.startMonthLabel} → ${sub.endMonthLabel}`
      );
    } else if (event.type === 'initial') {
      issueInfoParts.push(`1er courrier expédié : ${sub.startMonthLabel}`);
    }
  }

  const isOneShot =
    sub.interval === 'one_time' ||
    sub.planType === 'fixed_1_month' ||
    sub.planType === 'fixed_3_months' ||
    sub.planType === 'custom_duration';

  const normalizedFormulaName = replaceVisiteurWithVoyageur(sub.formulaName);
  const lineLabel =
    sub.planType === 'fixed_3_months'
      ? `Mail Club Sticky — ${normalizedFormulaName} (Pack 3 mois sans abonnement)`
      : sub.planType === 'fixed_1_month'
      ? `Mail Club Sticky — ${normalizedFormulaName} (1 mois sans abonnement)`
      : sub.planType === 'custom_duration' && sub.durationMonths
      ? `Mail Club Sticky — ${normalizedFormulaName} (${sub.durationMonths} mois)`
      : event.type === 'initial'
      ? `Mail Club Sticky — ${normalizedFormulaName} (1re mensualité)`
      : `Mail Club Sticky — ${normalizedFormulaName} (Renouvellement mensuel)`;

  const invoiceNumber =
    event.invoiceNumber ||
    `FAC-${sub.subscriptionNumber || sub.id}-${String(Math.max(1, eventSeqNumber)).padStart(2, '0')}`;

  const totalPaidCents = Number(event.amountCents || sub.amountCents || 0);
  const shippingCents = isOneShot ? Math.max(0, Number(sub.shippingCents || 0)) : 0;
  const baseLineCents =
    isOneShot && shippingCents > 0
      ? Math.max(0, Number(sub.baseAmountCents || totalPaidCents - shippingCents))
      : totalPaidCents;
  const shippingLabel = isOneShot
    ? sub.shippingLabel || (shippingCents > 0 ? 'Frais d’envoi postaux (hors abonnement)' : 'Frais d’envoi non inclus')
    : 'Affranchissement postal inclus';

  return {
    invoiceNumber,
    sourceKind: 'subscription',
    sourceReference: sub.subscriptionNumber || sub.id,
    issuedAt: event.at || sub.startedAt || Date.now(),
    paidAt: event.status === 'PAID' ? event.at : undefined,
    isPaid: event.status === 'PAID',
    isTest: Boolean(event.isTest ?? sub.isTest),
    currency: sub.currency || settings.currency || 'EUR',
    seller: resolveSellerInfo(settings),
    buyer: {
      fullName: sub.customer?.fullName || sub.customerEmail,
      email: sub.customerEmail || sub.customer?.email || '',
      phone: sub.customer?.phone,
      addressLine1: sub.customer?.addressLine1 || '',
      addressLine2: sub.customer?.addressLine2,
      postalCode: sub.customer?.postalCode || '',
      city: sub.customer?.city || '',
      countryCode: sub.customer?.countryCode || 'FR',
    },
    lines: [
      {
        label: lineLabel,
        sublabel: [planBadge, ...issueInfoParts].filter(Boolean).join(' · '),
        quantity: 1,
        unitPriceCents: baseLineCents,
        totalCents: baseLineCents,
      },
    ],
    subtotalCents: baseLineCents,
    discountCents: 0,
    shippingLabel,
    shippingCents,
    totalCents: totalPaidCents,
    refundedCents: 0,
    paymentProvider: provider,
    paymentProviderLabel,
    paymentTransactionRef,
    deliverySummary: issueInfoParts[0],
  };
}

export function getSubscriptionPaidInvoices(
  sub: ShopSubscription,
  settings: ShopStoreSettings
): Array<{ event: ShopSubscriptionBillingEvent; invoice: ShopInvoiceData }> {
  if (sub.isGifted || sub.paymentProvider === 'gift') {
    return [];
  }
  const paidEventsChronological = [...(sub.billingHistory || [])]
    .filter((evt) => evt && evt.status === 'PAID' && (evt.amountCents || 0) > 0)
    .sort((a, b) => (a.at || 0) - (b.at || 0));

  return paidEventsChronological
    .map((evt, idx) => ({
      event: evt,
      invoice: buildSubscriptionInvoiceData(sub, evt, idx + 1, settings),
    }))
    .reverse();
}

export function buildInvoiceStandaloneHtml(invoice: ShopInvoiceData): string {
  const tokens = getEmailThemeTokens(getActiveSiteTheme());
  const rowsHtml = invoice.lines
    .map(
      (line) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #E5DDD0;">
          <div style="font-weight:700;color:#1E1B18;">${escapeHtml(line.label)}</div>
          ${line.sublabel ? `<div style="font-size:12px;color:#5C534A;margin-top:2px;">${escapeHtml(line.sublabel)}</div>` : ''}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #E5DDD0;text-align:center;">${line.quantity}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #E5DDD0;text-align:right;white-space:nowrap;">${escapeHtml(formatPriceCents(line.unitPriceCents, invoice.currency))}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #E5DDD0;text-align:right;font-weight:700;white-space:nowrap;">${escapeHtml(formatPriceCents(line.totalCents, invoice.currency))}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Facture ${escapeHtml(invoice.invoiceNumber)} · ${escapeHtml(invoice.seller.brandName)}</title>
</head>
<body style="font-family:'Helvetica Neue',Arial,sans-serif;background:${tokens.pageBg};color:#1E1B18;margin:0;padding:24px;">
  <div style="max-width:780px;margin:0 auto;background:#FFFFFF;border:1px solid ${tokens.kvBorder};border-radius:16px;padding:32px;">
    ${invoice.isTest ? `<div style="margin-bottom:18px;padding:10px 14px;background:#FEF3C7;border:1px dashed #D97706;border-radius:10px;color:#92400E;font-size:12px;font-weight:700;">DOCUMENT DE SIMULATION / TEST SANDBOX — AUCUN DÉBIT RÉEL</div>` : ''}
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px;border-bottom:2px solid ${tokens.kvBorder};padding-bottom:20px;margin-bottom:24px;">
      <div>
        <div style="font-size:22px;font-weight:800;color:${tokens.primaryTextColor};">${escapeHtml(invoice.seller.brandName)}</div>
        <div style="font-size:13px;font-weight:600;color:#1E1B18;margin-top:4px;">${escapeHtml(invoice.seller.legalName)}</div>
        <div style="font-size:12px;color:#5C534A;margin-top:2px;">${escapeHtml(invoice.seller.legalStatus)}</div>
        <div style="font-size:12px;color:#5C534A;">SIRET : ${escapeHtml(invoice.seller.siret)} · SIREN : ${escapeHtml(invoice.seller.siren)}</div>
        <div style="font-size:12px;color:#5C534A;">${escapeHtml(invoice.seller.address)}</div>
        <div style="font-size:12px;color:#5C534A;">${escapeHtml(invoice.seller.email)} · ${escapeHtml(invoice.seller.website)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:${tokens.accentColor};">Facture ${invoice.isPaid ? 'acquittée' : 'en attente'}</div>
        <div style="font-size:20px;font-weight:800;color:#1E1B18;margin-top:4px;">${escapeHtml(invoice.invoiceNumber)}</div>
        <div style="font-size:12px;color:#5C534A;margin-top:4px;">Émise le ${escapeHtml(formatInvoiceDateFr(invoice.issuedAt))}</div>
        <div style="font-size:12px;color:#5C534A;">Référence : ${escapeHtml(invoice.sourceReference)}</div>
      </div>
    </div>

    <div style="background:${tokens.bulletsBg};border:1px solid ${tokens.bulletsBorder};border-radius:12px;padding:14px 16px;margin-bottom:24px;font-size:13px;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#5C534A;margin-bottom:4px;">Facturé à :</div>
      <div style="font-weight:700;">${escapeHtml(invoice.buyer.fullName)}</div>
      <div>${escapeHtml(invoice.buyer.addressLine1)}</div>
      ${invoice.buyer.addressLine2 ? `<div>${escapeHtml(invoice.buyer.addressLine2)}</div>` : ''}
      <div>${escapeHtml(invoice.buyer.postalCode)} ${escapeHtml(invoice.buyer.city)} (${escapeHtml(invoice.buyer.countryCode)})</div>
      <div style="color:#5C534A;margin-top:4px;">${escapeHtml(invoice.buyer.email)}${invoice.buyer.phone ? ` · ${escapeHtml(invoice.buyer.phone)}` : ''}</div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
      <thead>
        <tr style="background:${tokens.kvBg};color:${tokens.primaryTextColor};text-align:left;">
          <th style="padding:10px 12px;border-bottom:1px solid ${tokens.kvBorder};">Désignation</th>
          <th style="padding:10px 12px;border-bottom:1px solid ${tokens.kvBorder};text-align:center;">Qté</th>
          <th style="padding:10px 12px;border-bottom:1px solid ${tokens.kvBorder};text-align:right;">Prix unitaire</th>
          <th style="padding:10px 12px;border-bottom:1px solid ${tokens.kvBorder};text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="max-width:300px;margin-left:auto;font-size:13px;">
      <div style="display:flex;justify-content:space-between;padding:4px 0;">
        <span style="color:#5C534A;">Sous-total</span>
        <span>${escapeHtml(formatPriceCents(invoice.subtotalCents, invoice.currency))}</span>
      </div>
      ${invoice.discountCents > 0 ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:${tokens.primaryTextColor};"><span>Remise${invoice.promoCode ? ` (${escapeHtml(invoice.promoCode)})` : ''}</span><span>−${escapeHtml(formatPriceCents(invoice.discountCents, invoice.currency))}</span></div>` : ''}
      ${invoice.shippingLabel ? `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span style="color:#5C534A;">${escapeHtml(invoice.shippingLabel)}</span><span>${invoice.shippingCents > 0 ? escapeHtml(formatPriceCents(invoice.shippingCents, invoice.currency)) : 'Inclus'}</span></div>` : ''}
      <div style="display:flex;justify-content:space-between;padding:10px 0;margin-top:6px;border-top:2px solid ${tokens.borderColor};font-size:16px;font-weight:800;color:${tokens.primaryTextColor};">
        <span>Total TTC réglé</span>
        <span>${escapeHtml(formatPriceCents(invoice.totalCents, invoice.currency))}</span>
      </div>
      ${invoice.refundedCents > 0 ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:${tokens.accentColor};font-weight:700;"><span>Montant remboursé</span><span>−${escapeHtml(formatPriceCents(invoice.refundedCents, invoice.currency))}</span></div>` : ''}
    </div>

    <div style="margin-top:24px;padding-top:16px;border-top:1px solid #E5DDD0;font-size:12px;color:#5C534A;line-height:1.6;">
      <div><strong>Règlement :</strong> ${escapeHtml(invoice.paymentProviderLabel)}${invoice.paymentTransactionRef ? ` · Réf. transaction : ${escapeHtml(invoice.paymentTransactionRef)}` : ''}${invoice.paidAt ? ` · Réglée le ${escapeHtml(formatInvoiceDateFr(invoice.paidAt))}` : ''}</div>
      <div style="margin-top:6px;font-weight:700;color:#1E1B18;">${escapeHtml(invoice.seller.vatRegime)}</div>
    </div>
  </div>
</body>
</html>`;
}

export function downloadInvoiceHtmlFile(invoice: ShopInvoiceData): void {
  const html = buildInvoiceStandaloneHtml(invoice);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
