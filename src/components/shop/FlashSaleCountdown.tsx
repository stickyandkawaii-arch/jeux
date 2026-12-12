import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  CheckCircle2,
  Flame,
  Mail,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ShopFlashSale } from '../../types';
import { formatPriceCents } from '../../data/defaultShopSettings';
import {
  computeFlashSalePreviewPriceCents,
  formatParisDateTime,
} from '../../utils/shopPricingEngine';
import { subscribeFlashSaleAlert } from '../../utils/shopDataService';

export interface CountdownParts {
  days: number;
  hours: number;
  mins: number;
  secs: number;
  totalMs: number;
}

export function splitCountdownParts(targetMs: number, nowMs: number): CountdownParts | null {
  const diff = targetMs - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return { days, hours, mins, secs, totalMs: diff };
}

interface AnimatedCountdownBoxesProps {
  targetMs: number;
  nowMs: number;
  variant?: 'banner' | 'detail' | 'compact';
  tone?: 'active' | 'upcoming';
}

export const AnimatedCountdownBoxes: React.FC<AnimatedCountdownBoxesProps> = ({
  targetMs,
  nowMs,
  variant = 'banner',
  tone = 'active',
}) => {
  const parts = splitCountdownParts(targetMs, nowMs);
  if (!parts) return null;

  const units: { label: string; value: string }[] = [
    ...(parts.days > 0 ? [{ label: 'j', value: String(parts.days).padStart(2, '0') }] : []),
    { label: 'h', value: String(parts.hours).padStart(2, '0') },
    { label: 'm', value: String(parts.mins).padStart(2, '0') },
    { label: 's', value: String(parts.secs).padStart(2, '0') },
  ];

  if (variant === 'compact') {
    return (
      <span className="inline-flex items-center justify-center gap-[2px] sm:gap-0.5 font-postal-mono font-bold tabular-nums whitespace-nowrap max-w-full">
        {units.map((u, idx) => (
          <React.Fragment key={u.label}>
            <span
              className={`inline-flex items-baseline px-[3.5px] sm:px-1 py-[2px] rounded-[4px] sm:rounded-[5px] leading-none ${
                tone === 'upcoming'
                  ? 'bg-[#21463A] text-[#FBE192]'
                  : 'bg-[#B82E3D] text-white'
              }`}
            >
              <span
                key={`${u.label}-${u.value}`}
                className="inline-block animate-flash-digit-tick text-[9px] sm:text-[10px]"
              >
                {u.value}
              </span>
              <span className="text-[7.5px] sm:text-[8.5px] opacity-80 ml-[0.5px] sm:ml-[1px]">
                {u.label}
              </span>
            </span>
            {idx < units.length - 1 && (
              <span
                className={`text-[8px] sm:text-[9px] font-black opacity-65 ${
                  tone === 'upcoming' ? 'text-[#21463A]' : 'text-[#B82E3D]'
                }`}
              >
                :
              </span>
            )}
          </React.Fragment>
        ))}
      </span>
    );
  }

  if (variant === 'detail') {
    const unitNames: Record<string, string> = {
      j: 'Jours',
      h: 'Heures',
      m: 'Min',
      s: 'Sec',
    };
    return (
      <div className="flex items-center justify-center gap-1 sm:gap-2">
        {units.map((u, idx) => (
          <React.Fragment key={u.label}>
            <div
              className={`min-w-[44px] sm:min-w-[54px] px-1.5 sm:px-2 py-1.5 rounded-xl border text-center shadow-2xs overflow-hidden ${
                tone === 'upcoming'
                  ? 'bg-[#21463A] border-[#C99A3B]/60 text-white'
                  : 'bg-[#9E2434] border-[#F3D27A]/50 text-white'
              }`}
            >
              <div
                key={`${u.label}-${u.value}`}
                className="font-postal-mono text-[15px] sm:text-lg font-extrabold leading-none tabular-nums animate-flash-digit-tick text-[#FBE192]"
              >
                {u.value}
              </div>
              <div className="text-[8.5px] sm:text-[9px] uppercase tracking-wider font-bold text-white/80 mt-0.5">
                {unitNames[u.label] || u.label}
              </div>
            </div>
            {idx < units.length - 1 && (
              <span
                className={`font-postal-mono font-black text-xs sm:text-sm animate-pulse ${
                  tone === 'upcoming' ? 'text-[#21463A]' : 'text-[#B82E3D]'
                }`}
              >
                :
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  }

  // Banner variant (clickable header strip — engineered to stay single-line on 360px mobile)
  return (
    <div className="inline-flex items-center gap-0.5 sm:gap-1.5 whitespace-nowrap">
      {units.map((u, idx) => (
        <React.Fragment key={u.label}>
          <div className="min-w-[30px] sm:min-w-[40px] px-1 sm:px-1.5 py-1 rounded-lg bg-black/28 border border-[#FBE192]/40 backdrop-blur-xs text-center overflow-hidden shadow-inner">
            <span
              key={`${u.label}-${u.value}`}
              className="block font-postal-mono text-[11px] sm:text-sm font-extrabold leading-none text-[#FBE192] tabular-nums animate-flash-digit-tick"
            >
              {u.value}
            </span>
            <span className="block text-[7.5px] sm:text-[8.5px] uppercase font-bold tracking-wider text-white/75 leading-none mt-0.5">
              {u.label}
            </span>
          </div>
          {idx < units.length - 1 && (
            <span className="font-postal-mono text-[10px] sm:text-xs font-black text-[#FBE192]/85 animate-pulse">
              :
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

interface FlashSaleHeroBannerProps {
  sale: ShopFlashSale;
  mode: 'active' | 'upcoming';
  nowMs: number;
  currency: string;
  ctaLabel?: string;
  onClick: (sale: ShopFlashSale) => void;
}

export const FlashSaleHeroBanner: React.FC<FlashSaleHeroBannerProps> = ({
  sale,
  mode,
  nowMs,
  currency,
  ctaLabel,
  onClick,
}) => {
  const targetMs = mode === 'active' ? sale.endAt : sale.startAt;
  const parts = splitCountdownParts(targetMs, nowMs);
  if (!parts) return null;

  const discountLabel =
    sale.discountType === 'percent'
      ? `−${sale.discountValue}%`
      : `−${formatPriceCents(sale.discountValue, currency)}`;

  const isUpcoming = mode === 'upcoming';
  const resolvedCta =
    ctaLabel ||
    (isUpcoming
      ? 'Voir les produits & activer l’alerte'
      : sale.targetType === 'products' && (sale.productIds?.length || 0) === 1
      ? 'Voir le produit'
      : 'Voir la sélection');

  const mobileShortCta = isUpcoming ? 'Alerte' : 'Voir';

  return (
    <button
      type="button"
      onClick={() => onClick(sale)}
      className={`group relative w-full text-left overflow-hidden rounded-2xl border-2 px-3 sm:px-5 py-2.5 sm:py-3.5 text-white shadow-md hover:shadow-lg hover:-translate-y-[1px] transition-all duration-200 cursor-pointer ${
        isUpcoming
          ? 'bg-gradient-to-r from-[#193B30] via-[#21463A] to-[#17362C] border-[#C99A3B]/70 hover:border-[#FBE192]'
          : 'bg-gradient-to-r from-[#A91F2E] via-[#C62839] to-[#8F1926] border-[#F3D27A]/75 hover:border-[#FBE192]'
      }`}
    >
      {/* Animated subtle diagonal gloss sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-flash-shimmer"
      />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-3">
        {/* Top Row (Mobile) / Left Side (Desktop): Icon + Title + Discount */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div
            className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isUpcoming
                ? 'bg-[#FBE192]/15 border-[#FBE192]/45 text-[#FBE192]'
                : 'bg-black/20 border-[#FBE192]/50 text-[#FBE192]'
            }`}
          >
            {isUpcoming ? (
              <BellRing className="w-4 h-4 sm:w-5 sm:h-5 animate-flash-flame" />
            ) : (
              <Flame className="w-4 h-4 sm:w-5 sm:h-5 animate-flash-flame" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[9.5px] sm:text-[10px] font-black uppercase tracking-wider whitespace-nowrap ${
                  isUpcoming
                    ? 'bg-[#FBE192] text-[#1D3B31]'
                    : 'bg-[#FBE192] text-[#8F1926]'
                }`}
              >
                <Zap className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                <span>{isUpcoming ? 'Flash à venir' : 'Vente Flash'}</span>
              </span>
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-white/15 border border-white/25 text-[11px] sm:text-xs font-extrabold tabular-nums whitespace-nowrap">
                {discountLabel}
              </span>
            </div>
            <p className="font-editorial text-[13.5px] sm:text-base font-bold text-white leading-snug truncate">
              {sale.name}
            </p>
          </div>
        </div>

        {/* Bottom Row (Mobile) / Right Side (Desktop): Live Countdown + Single-Line Clickable CTA */}
        <div className="flex items-center justify-between md:justify-end gap-2 sm:gap-3 pt-2 border-t border-white/15 md:border-t-0 md:pt-0 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="hidden sm:inline text-[11px] font-semibold uppercase tracking-wide text-white/85 whitespace-nowrap">
              {isUpcoming ? 'Début dans' : 'Termine dans'}
            </span>
            <span className="sm:hidden text-[10px] font-bold uppercase tracking-wide text-white/85 whitespace-nowrap">
              {isUpcoming ? 'Dans' : 'Fin'}
            </span>
            <AnimatedCountdownBoxes
              targetMs={targetMs}
              nowMs={nowMs}
              variant="banner"
              tone={isUpcoming ? 'upcoming' : 'active'}
            />
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white text-[#1E1B18] group-hover:bg-[#FBE192] text-[11px] sm:text-xs font-extrabold shadow-xs transition-colors whitespace-nowrap shrink-0">
            <span className="sm:hidden">{mobileShortCta}</span>
            <span className="hidden sm:inline">{resolvedCta}</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform group-hover:translate-x-0.5 shrink-0" />
          </span>
        </div>
      </div>
    </button>
  );
};

interface ProductCardFlashNoticeProps {
  sale: ShopFlashSale;
  mode: 'active' | 'upcoming';
  nowMs: number;
  currency: string;
  normalPriceCents: number;
  hasVariablePrices?: boolean;
}

export const ProductCardFlashNotice: React.FC<ProductCardFlashNoticeProps> = ({
  sale,
  mode,
  nowMs,
  currency,
  normalPriceCents,
  hasVariablePrices,
}) => {
  const targetMs = mode === 'active' ? sale.endAt : sale.startAt;
  const parts = splitCountdownParts(targetMs, nowMs);
  if (!parts) return null;

  const isUpcoming = mode === 'upcoming';
  const discountLabel =
    sale.discountType === 'percent'
      ? `−${sale.discountValue}%`
      : `−${formatPriceCents(sale.discountValue, currency)}`;
  const previewCents = computeFlashSalePreviewPriceCents(normalPriceCents, sale);

  return (
    <div
      className={`rounded-lg sm:rounded-xl px-1.5 py-1.5 sm:px-2 sm:py-1.5 border space-y-1 ${
        isUpcoming
          ? 'bg-[#EEF6F3] border-[#21463A]/25 text-[#1D3B31]'
          : 'bg-[#FFF3F4] border-[#F5C2C7] text-[#9E2434]'
      }`}
    >
      <div className="flex items-center justify-between gap-1 text-[9.5px] sm:text-[10.5px] font-extrabold leading-tight">
        <span className="inline-flex items-center gap-1 min-w-0 truncate">
          {isUpcoming ? (
            <Bell className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#B82E3D] shrink-0" />
          ) : (
            <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#C62839] shrink-0 animate-flash-flame" />
          )}
          <span className="truncate">
            {isUpcoming
              ? `${discountLabel} · ${hasVariablePrices ? 'dès ' : ''}${formatPriceCents(
                  previewCents,
                  currency
                )}`
              : `Flash ${discountLabel}`}
          </span>
        </span>
        <span className="sm:hidden text-[8.5px] font-bold opacity-80 whitespace-nowrap shrink-0">
          {isUpcoming ? 'Début' : 'Fin'}
        </span>
      </div>
      <div className="flex items-center justify-center sm:justify-between gap-1">
        <span className="hidden sm:inline text-[9.5px] font-bold opacity-85 whitespace-nowrap">
          {isUpcoming ? 'Début :' : 'Fin :'}
        </span>
        <AnimatedCountdownBoxes
          targetMs={targetMs}
          nowMs={nowMs}
          variant="compact"
          tone={isUpcoming ? 'upcoming' : 'active'}
        />
      </div>
    </div>
  );
};

interface UpcomingFlashSaleAlertBoxProps {
  sale: ShopFlashSale;
  productId: string;
  productName: string;
  productSlug: string;
  normalPriceCents: number;
  currency: string;
  nowMs: number;
  defaultEmail?: string;
}

const SUBSCRIBED_STORAGE_KEY = 'sk_flash_sale_alert_keys';

function getStoredAlertKeys(): string[] {
  try {
    const raw = localStorage.getItem(SUBSCRIBED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const UpcomingFlashSaleAlertBox: React.FC<UpcomingFlashSaleAlertBoxProps> = ({
  sale,
  productId,
  productName,
  productSlug,
  normalPriceCents,
  currency,
  nowMs,
  defaultEmail = '',
}) => {
  const alertKey = `${sale.id}:${productId}`;
  const [email, setEmail] = useState(defaultEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState<boolean>(() =>
    getStoredAlertKeys().includes(alertKey)
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (defaultEmail && !email) setEmail(defaultEmail);
  }, [defaultEmail]);

  useEffect(() => {
    setSubscribed(getStoredAlertKeys().includes(alertKey));
    setError(null);
    setStatusMessage(null);
  }, [alertKey]);

  const parts = splitCountdownParts(sale.startAt, nowMs);
  if (!parts) return null;

  const discountLabel =
    sale.discountType === 'percent'
      ? `−${sale.discountValue}%`
      : `−${formatPriceCents(sale.discountValue, currency)}`;
  const previewPriceCents = computeFlashSalePreviewPriceCents(normalPriceCents, sale);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await subscribeFlashSaleAlert({
        flashSaleId: sale.id,
        flashSaleName: sale.name,
        productId,
        productName,
        productSlug,
        email,
        startAt: sale.startAt,
      });
      if (!res.ok) {
        setError(res.error || 'Impossible d’enregistrer ton alerte.');
        return;
      }
      setSubscribed(true);
      setStatusMessage(
        res.alreadySubscribed
          ? 'Tu es déjà inscrit·e ! Tu recevras ton e-mail dès le démarrage de la vente flash.'
          : 'Alerte activée ! Tu recevras un e-mail dès que la promotion commencera.'
      );
      try {
        const existing = getStoredAlertKeys();
        if (!existing.includes(alertKey)) {
          localStorage.setItem(SUBSCRIBED_STORAGE_KEY, JSON.stringify([...existing, alertKey]));
        }
      } catch {
        // ignore storage quota errors
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-3.5 sm:p-5 rounded-2xl bg-gradient-to-br from-[#EEF6F3] via-[#FAFDFB] to-[#FFFDF7] border-2 border-[#21463A]/35 shadow-xs space-y-3 sm:space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#21463A] text-[#FBE192] text-[10px] font-black uppercase tracking-wider">
            <BellRing className="w-3.5 h-3.5 animate-flash-flame shrink-0" />
            <span>Bientôt en vente flash · {discountLabel}</span>
          </div>
          <p className="font-editorial text-sm sm:text-base font-bold text-[#1D3B31]">
            {sale.name}
          </p>
          <p className="text-xs text-[#4F5D57] leading-relaxed">
            Début le <strong>{formatParisDateTime(sale.startAt)}</strong>
            {previewPriceCents > 0 && previewPriceCents < normalPriceCents && (
              <>
                {' '}· Prix promo prévu :{' '}
                <strong className="text-[#B82E3D]">
                  {formatPriceCents(previewPriceCents, currency)}
                </strong>
              </>
            )}
          </p>
        </div>

        <div className="space-y-1 w-full sm:w-auto pt-2 sm:pt-0 border-t border-[#D4E0DC] sm:border-t-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#21463A] text-center sm:text-right">
            Commence dans
          </p>
          <AnimatedCountdownBoxes
            targetMs={sale.startAt}
            nowMs={nowMs}
            variant="detail"
            tone="upcoming"
          />
        </div>
      </div>

      {subscribed ? (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            {statusMessage ||
              'Tu es inscrit·e à l’alerte ! Tu recevras un e-mail dès que cette vente flash démarrera.'}
          </span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-2 pt-2 border-t border-[#D4E0DC]">
          <p className="text-xs font-bold text-[#1D3B31] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C99A3B] shrink-0" />
            <span>Recevoir une alerte par e-mail dès le début de la promo :</span>
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Mail className="w-4 h-4 text-[#7D746A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ton.email@exemple.fr"
                className="w-full min-h-[44px] pl-9 pr-3 py-2.5 bg-white border border-[#CBE0D8] focus:border-[#21463A] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#B82E3D] hover:bg-[#962230] disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-xs transition-colors"
            >
              <Bell className="w-4 h-4 text-[#FBE192] shrink-0" />
              <span>{submitting ? 'Inscription…' : 'M’alerter au lancement'}</span>
            </button>
          </div>
          {error && <p className="text-[11px] font-bold text-[#B82E3D]">{error}</p>}
        </form>
      )}
    </div>
  );
};
