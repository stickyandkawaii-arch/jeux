import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Gift,
  Heart,
  Mail,
  Package,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  ShopCartItem,
  ShopProduct,
  ShopStoreSettings,
  ShopWishlistItem,
} from '../../types';
import { formatPriceCents } from '../../data/defaultShopSettings';
import { resolveProductPricing } from '../../utils/shopPricingEngine';
import { useSiteTheme } from '../../utils/siteTheme';
import { isBeforeChristmasOrderCutoff } from '../../utils/seasonalNotices';
import {
  buildCatalogProductMap,
  resolveVariantDisplayLabel,
  resolveVariantImageUrl,
} from '../../utils/illustrationVariants';

export interface SantaWishlistModalProps {
  isOpen: boolean;
  wishlist: ShopWishlistItem[];
  cart: ShopCartItem[];
  products: ShopProduct[];
  settings: ShopStoreSettings;
  defaultFirstName?: string;
  defaultEmail?: string;
  initialRecipientType?: 'other' | 'self';
  onClose: () => void;
  onRemoveWishlistItem: (productId: string, variantId?: string) => void;
  onAddCartToWishlist: () => void;
  onMoveWishlistToCart: (productId: string, variantId?: string) => void;
}

interface ResolvedWishlistEntry {
  item: ShopWishlistItem;
  product: ShopProduct;
  variantLabel?: string;
  priceCents: number;
  imageUrl?: string;
}

type MailboxStage = 'idle' | 'posting' | 'sent';

const SantaMailboxScene: React.FC<{
  stage: MailboxStage;
  senderFirstName: string;
  itemCount: number;
  isNoel: boolean;
}> = ({ stage, senderFirstName, itemCount, isNoel }) => {
  const displaySender = senderFirstName.trim() || 'Toi';

  return (
    <div className="relative w-full flex flex-col items-center justify-center py-3 select-none overflow-hidden">
      {/* Subtle snowy night/atelier backdrop */}
      <div
        className={`relative w-full max-w-[300px] h-[255px] rounded-3xl border flex items-center justify-center overflow-hidden ${
          isNoel
            ? 'bg-gradient-to-b from-[#17362C] via-[#1E4538] to-[#285546] border-[#C99A3B]/50'
            : 'bg-gradient-to-b from-[#3E285B] via-[#513476] to-[#65448E] border-[#D8C8EC]/60'
        }`}
      >
        {/* Soft falling snowflakes / ambient dots */}
        <svg
          viewBox="0 0 300 255"
          className="w-full h-full"
          role="img"
          aria-label={
            isNoel
              ? 'Boîte aux lettres du Père Noël avec enveloppe animée'
              : 'Boîte aux lettres de liste de souhaits animée'
          }
        >
          <defs>
            {/* Clip region so the letter cleanly disappears INSIDE the mailbox slot */}
            <clipPath id="santa-slot-clip">
              <rect x="0" y="0" width="300" height="123" />
            </clipPath>
            <linearGradient id="mailbox-body-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={isNoel ? '#991F2E' : '#6A3F94'} />
              <stop offset="28%" stopColor={isNoel ? '#C83E4D' : '#8A5EB0'} />
              <stop offset="76%" stopColor={isNoel ? '#B52B3B' : '#774B9E'} />
              <stop offset="100%" stopColor={isNoel ? '#841926' : '#58327D'} />
            </linearGradient>
            <linearGradient id="mailbox-cap-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={isNoel ? '#D84B59' : '#9B71C0'} />
              <stop offset="100%" stopColor={isNoel ? '#A82635' : '#6F4496'} />
            </linearGradient>
            <linearGradient id="brass-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5DC93" />
              <stop offset="55%" stopColor="#D4A646" />
              <stop offset="100%" stopColor="#A97B23" />
            </linearGradient>
            <linearGradient id="post-wood" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#5C3D28" />
              <stop offset="50%" stopColor="#7A5236" />
              <stop offset="100%" stopColor="#4A301F" />
            </linearGradient>
          </defs>

          {/* Subtle ambient stars / snow */}
          <g fill="#FFFDF7" opacity="0.55">
            <circle cx="34" cy="34" r="2" />
            <circle cx="62" cy="64" r="1.4" />
            <circle cx="252" cy="40" r="2.2" />
            <circle cx="272" cy="86" r="1.5" />
            <circle cx="44" cy="118" r="1.6" />
            <circle cx="236" cy="110" r="1.3" />
            <circle cx="102" cy="24" r="1.4" />
            <circle cx="204" cy="26" r="1.8" />
          </g>

          {/* Snowy hill ground */}
          <path
            d="M0 228 Q75 212 150 223 T300 222 L300 255 L0 255 Z"
            fill="#F6F9FC"
          />
          <path
            d="M0 236 Q95 224 185 234 T300 231 L300 255 L0 255 Z"
            fill="#FFFFFF"
          />

          {/* Wooden mounting post */}
          <rect x="137" y="182" width="26" height="62" rx="3" fill="url(#post-wood)" />
          <rect x="131" y="179" width="38" height="8" rx="3" fill="#6D482E" />
          {/* Little snow cushion at base of post */}
          <ellipse cx="150" cy="241" rx="28" ry="6" fill="#E6EEF5" />

          {/* MAILBOX ASSEMBLY (bounces when letter drops in) */}
          <g className={stage === 'posting' ? 'animate-santa-mailbox-bounce' : ''}>
            {/* Side postal flag (raises when posted or sent) */}
            <g
              className={stage === 'posting' ? 'animate-santa-flag-raise' : ''}
              style={
                stage === 'sent'
                  ? {
                      transformBox: 'fill-box',
                      transformOrigin: 'left bottom',
                      transform: 'rotate(-82deg)',
                    }
                  : undefined
              }
            >
              <rect x="206" y="128" width="28" height="4.5" rx="2.2" fill="url(#brass-grad)" />
              <path
                d="M224 128 L240 128 L240 116 L224 116 Z"
                fill={isNoel ? '#F3D27A' : '#E7D4FA'}
                stroke="#8A6118"
                strokeWidth="1"
              />
              <circle cx="208" cy="130" r="4" fill="#F3D27A" stroke="#8A6118" strokeWidth="1" />
            </g>

            {/* Mailbox main red body */}
            <rect
              x="92"
              y="98"
              width="116"
              height="86"
              rx="14"
              fill="url(#mailbox-body-grad)"
              stroke="#6F1521"
              strokeWidth="1.5"
            />

            {/* Domed Christmas roof cap */}
            <path
              d="M86 104 C86 74, 214 74, 214 104 Z"
              fill="url(#mailbox-cap-grad)"
              stroke="#6F1521"
              strokeWidth="1.5"
            />
            {/* Roof gold trim rim */}
            <rect
              x="84"
              y="99"
              width="132"
              height="7"
              rx="3.5"
              fill="url(#brass-grad)"
            />

            {/* Snow cap resting on top of the dome */}
            <path
              d="M100 88 C112 76, 145 73, 174 79 C188 82, 198 87, 202 92 C192 94, 186 89, 177 92 C166 95, 158 88, 145 92 C134 95, 125 89, 115 92 C107 94, 102 92, 100 88 Z"
              fill="#FFFFFF"
              opacity="0.96"
            />

            {/* Pine sprig & holly berries on roof edge (Noël) */}
            {isNoel && (
              <g transform="translate(94, 96)">
                <ellipse cx="4" cy="4" rx="9" ry="4" transform="rotate(-24 4 4)" fill="#1E5643" />
                <ellipse cx="14" cy="7" rx="8" ry="3.8" transform="rotate(18 14 7)" fill="#276B53" />
                <circle cx="9" cy="5" r="2.8" fill="#E63946" />
                <circle cx="13" cy="2.5" r="2.4" fill="#D62828" />
                <circle cx="6.5" cy="8" r="2.2" fill="#E63946" />
              </g>
            )}

            {/* Mail Slot Opening (dark interior slit) */}
            <rect
              x="108"
              y="114"
              width="84"
              height="12"
              rx="4"
              fill="#3B0B11"
              stroke="#D4A646"
              strokeWidth="1.5"
            />

            {/* Brass Hinged Mail-Slot Flap */}
            <rect
              x="110"
              y="115.5"
              width="80"
              height="9"
              rx="3"
              fill="url(#brass-grad)"
              className={stage === 'posting' ? 'animate-santa-slot-flap' : ''}
            />

            {/* Decorative Gold Plaque: PÈRE NOËL */}
            <rect
              x="108"
              y="135"
              width="84"
              height="36"
              rx="7"
              fill="#FFFDF7"
              stroke="#D4A646"
              strokeWidth="1.6"
            />
            <rect
              x="111.5"
              y="138.5"
              width="77"
              height="29"
              rx="4.5"
              fill="none"
              stroke={isNoel ? '#C83E4D' : '#774B9E'}
              strokeWidth="0.9"
              strokeDasharray="2.5 2"
            />
            <text
              x="150"
              y="150"
              textAnchor="middle"
              fontSize="7.2"
              fontWeight="800"
              letterSpacing="1.2"
              fill="#21463A"
            >
              {isNoel ? 'POSTE PÔLE NORD' : 'LISTE DE SOUHAITS'}
            </text>
            <text
              x="150"
              y="162"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="900"
              fill={isNoel ? '#B82E3D' : '#5D3B82'}
            >
              {isNoel ? 'PÈRE NOËL' : 'MES ENVIES'}
            </text>
          </g>

          {/* THE LETTER (clipped right at the bottom of the mail slot so it slides INSIDE!) */}
          {stage !== 'sent' && (
            <g clipPath="url(#santa-slot-clip)">
              <g
                className={
                  stage === 'posting'
                    ? 'animate-santa-letter-post'
                    : 'animate-santa-letter-idle'
                }
              >
                {/* Parchment Envelope */}
                <g transform="translate(106, 24)">
                  <rect
                    x="0"
                    y="0"
                    width="88"
                    height="56"
                    rx="6"
                    fill="#FFFDF6"
                    stroke="#D6B882"
                    strokeWidth="1.6"
                  />
                  {/* Envelope flap fold */}
                  <path
                    d="M2 3 L44 31 L86 3"
                    fill="#F7EFE0"
                    stroke="#D6B882"
                    strokeWidth="1.3"
                  />
                  {/* Festive airmail stripes along bottom */}
                  <rect x="6" y="49" width="10" height="3" rx="1" fill="#C83E4D" />
                  <rect x="20" y="49" width="10" height="3" rx="1" fill="#21463A" />
                  <rect x="34" y="49" width="10" height="3" rx="1" fill="#C83E4D" />
                  <rect x="48" y="49" width="10" height="3" rx="1" fill="#21463A" />
                  <rect x="62" y="49" width="10" height="3" rx="1" fill="#C83E4D" />

                  {/* Stamp top-right */}
                  <rect
                    x="69"
                    y="6"
                    width="13"
                    height="15"
                    rx="1.5"
                    fill="#EEF6F3"
                    stroke="#21463A"
                    strokeWidth="0.9"
                    strokeDasharray="1.5 1"
                  />
                  <text x="75.5" y="16" textAnchor="middle" fontSize="8">
                    {isNoel ? '🎄' : '💝'}
                  </text>

                  {/* Wax Seal in center */}
                  <circle cx="44" cy="29" r="7.5" fill={isNoel ? '#B82E3D' : '#6A3F94'} />
                  <circle
                    cx="44"
                    cy="29"
                    r="5.5"
                    fill="none"
                    stroke="#F3D27A"
                    strokeWidth="0.9"
                  />
                  <text
                    x="44"
                    y="32"
                    textAnchor="middle"
                    fontSize="7"
                    fontWeight="900"
                    fill="#F3D27A"
                  >
                    ★
                  </text>

                  {/* Sender label on envelope */}
                  <text
                    x="44"
                    y="45"
                    textAnchor="middle"
                    fontSize="7.4"
                    fontWeight="800"
                    fill="#21463A"
                  >
                    {`Liste de ${displaySender.slice(0, 14)} (${itemCount})`}
                  </text>
                </g>
              </g>
            </g>
          )}

          {/* Burst of golden stars when posted */}
          {stage === 'posting' && (
            <g transform="translate(150, 92)">
              {[
                { sx: '-56px', sy: '-42px', c: '#F8DF8C' },
                { sx: '-24px', sy: '-60px', c: '#FFFFFF' },
                { sx: '18px', sy: '-62px', c: '#F3D27A' },
                { sx: '54px', sy: '-40px', c: '#F8DF8C' },
                { sx: '-40px', sy: '-18px', c: '#F4A261' },
                { sx: '42px', sy: '-16px', c: '#FFFFFF' },
              ].map((s, idx) => (
                <text
                  key={idx}
                  x="0"
                  y="0"
                  textAnchor="middle"
                  fontSize="14"
                  fill={s.c}
                  className="animate-santa-star-pop"
                  style={
                    {
                      '--sx': s.sx,
                      '--sy': s.sy,
                    } as React.CSSProperties
                  }
                >
                  ✦
                </text>
              ))}
            </g>
          )}

          {/* Cozy confirmation glow banner above mailbox once sent */}
          {stage === 'sent' && (
            <g>
              <rect
                x="56"
                y="22"
                width="188"
                height="34"
                rx="17"
                fill="#FFFDF7"
                stroke="#D4A646"
                strokeWidth="1.5"
              />
              <text
                x="150"
                y="43"
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                fill="#21463A"
              >
                ✦ Lettre glissée dans la boîte ! ✦
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};

export const SantaWishlistModal: React.FC<SantaWishlistModalProps> = ({
  isOpen,
  wishlist,
  cart,
  products,
  settings,
  defaultFirstName = '',
  defaultEmail = '',
  initialRecipientType = 'other',
  onClose,
  onRemoveWishlistItem,
  onAddCartToWishlist,
  onMoveWishlistToCart,
}) => {
  const siteTheme = useSiteTheme();
  const isNoel = siteTheme === 'noel';
  const currency = settings.currency || 'EUR';

  const [recipientType, setRecipientType] = useState<'other' | 'self'>(initialRecipientType);
  const [senderFirstName, setSenderFirstName] = useState(defaultFirstName);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [personalMessage, setPersonalMessage] = useState('');
  const [stage, setStage] = useState<MailboxStage>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastSentEmail, setLastSentEmail] = useState<string>('');
  const [lastSentType, setLastSentType] = useState<'other' | 'self'>('other');
  const [providerNotice, setProviderNotice] = useState<string | null>(null);

  useEffect(() => {
    if (defaultFirstName && !senderFirstName) {
      setSenderFirstName(defaultFirstName);
    }
  }, [defaultFirstName, senderFirstName]);

  useEffect(() => {
    if (!isOpen) return;
    setRecipientType(initialRecipientType);
    if (initialRecipientType === 'self' && defaultEmail) {
      setRecipientEmail((prev) => prev.trim() || defaultEmail);
    } else if (
      initialRecipientType === 'other' &&
      defaultEmail &&
      recipientEmail.trim().toLowerCase() === defaultEmail.trim().toLowerCase()
    ) {
      setRecipientEmail('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialRecipientType]);

  const handleSelectRecipientType = (nextType: 'other' | 'self') => {
    setRecipientType(nextType);
    if (nextType === 'self' && defaultEmail && !recipientEmail.trim()) {
      setRecipientEmail(defaultEmail);
    } else if (nextType === 'other' && defaultEmail && recipientEmail.trim().toLowerCase() === defaultEmail.trim().toLowerCase()) {
      setRecipientEmail('');
    }
  };

  useEffect(() => {
    if (!isOpen) {
      // Reset transient status when closed cleanly
      const timer = setTimeout(() => {
        setStage('idle');
        setErrorMsg(null);
        setProviderNotice(null);
      }, 220);
      return () => clearTimeout(timer);
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stage !== 'posting') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, stage, onClose]);

  const catalogProductMap = useMemo(() => buildCatalogProductMap(products), [products]);

  const resolvedWishlist = useMemo<ResolvedWishlistEntry[]>(() => {
    const nowMs = Date.now();
    const out: ResolvedWishlistEntry[] = [];
    wishlist.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId && p.status === 'active');
      if (!prod) return;
      const variant =
        item.variantId && Array.isArray(prod.variants)
          ? prod.variants.find((v) => v.id === item.variantId)
          : undefined;
      const pricing = resolveProductPricing(prod, {
        variantId: variant?.id,
        flashSales: settings.flashSales || [],
        nowMs,
      });
      out.push({
        item,
        product: prod,
        variantLabel: variant
          ? resolveVariantDisplayLabel(variant, prod, catalogProductMap)
          : undefined,
        priceCents: pricing.finalPriceCents,
        imageUrl: variant
          ? resolveVariantImageUrl(variant, prod, catalogProductMap)
          : prod.imageUrl,
      });
    });
    return out;
  }, [wishlist, products, settings.flashSales, catalogProductMap]);

  const totalWishlistCents = useMemo(
    () => resolvedWishlist.reduce((sum, entry) => sum + entry.priceCents, 0),
    [resolvedWishlist]
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setProviderNotice(null);

    const cleanName = senderFirstName.trim();
    const cleanEmail = recipientEmail.trim().toLowerCase();

    if (!cleanName) {
      setErrorMsg('Indique ton prénom pour signer ta lettre au Père Noël.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg("Merci de renseigner une adresse e-mail valide pour le destinataire.");
      return;
    }
    if (resolvedWishlist.length === 0) {
      setErrorMsg('Ajoute au moins un article à ta liste de souhaits avant de poster ta lettre.');
      return;
    }

    setStage('posting');

    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://stickyandkawaii.eu';

    const payloadItems = resolvedWishlist.map((entry) => {
      const slug = entry.product.slug || entry.product.id;
      const absoluteImg =
        entry.imageUrl && entry.imageUrl.startsWith('/')
          ? `${origin}${entry.imageUrl}`
          : entry.imageUrl || '';
      return {
        productId: entry.product.id,
        variantId: entry.item.variantId,
        name: entry.product.name,
        variantLabel: entry.variantLabel || '',
        priceCents: entry.priceCents,
        imageUrl: absoluteImg,
        productUrl: `${origin}/produit/${encodeURIComponent(slug)}`,
      };
    });

    const animationDelay = new Promise((resolve) => setTimeout(resolve, 1650));

    try {
      const [res] = await Promise.all([
        fetch('/api/shop/send-wishlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderFirstName: cleanName,
            recipientEmail: cleanEmail,
            recipientType,
            personalMessage: personalMessage.trim(),
            items: payloadItems,
            currency,
            siteTheme,
            storeName: settings.storeName || 'Sticky & Kawaii',
            storeUrl: `${origin}/boutique`,
          }),
        }),
        animationDelay,
      ]);

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setStage('idle');
        setErrorMsg(data?.error || "Impossible d'envoyer ta liste pour le moment.");
        return;
      }

      setLastSentEmail(cleanEmail);
      setLastSentType(recipientType);
      if (data?.sent === false && data?.provider === 'none') {
        setProviderNotice(
          "Aperçu local : l'envoi d'e-mail réel s'active dès que Brevo ou SMTP est configuré sur le serveur."
        );
      }
      setStage('sent');
    } catch (err: any) {
      await animationDelay;
      setStage('idle');
      setErrorMsg(err?.message || 'Erreur réseau lors de l’envoi de ta lettre.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#1E1B18]/60 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="santa-wishlist-modal-title"
      onClick={() => {
        if (stage !== 'posting') onClose();
      }}
    >
      <div
        className="w-full max-w-[820px] bg-[#FDFBF7] border-2 border-[#C99A3B]/70 rounded-[28px] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`px-5 sm:px-7 py-4 flex items-center justify-between gap-3 text-white shrink-0 border-b-2 border-[#DFB342]/70 ${
            isNoel
              ? 'bg-gradient-to-r from-[#A82433] via-[#C13242] to-[#981D2B]'
              : 'bg-gradient-to-r from-[#5D3B82] to-[#8A5EB0]'
          }`}
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider uppercase text-[#F8E7B9]">
              {isNoel
                ? 'Édition de Noël · Poste du Pôle Nord'
                : 'Partage de souhaits · Atelier Sticky & Kawaii'}
            </p>
            <h2
              id="santa-wishlist-modal-title"
              className="font-editorial text-lg sm:text-2xl font-bold leading-tight truncate"
            >
              {isNoel
                ? 'La Boîte aux Lettres du Père Noël'
                : 'Envoyer ma liste de souhaits'}
            </h2>
          </div>

          <button
            type="button"
            disabled={stage === 'posting'}
            onClick={onClose}
            aria-label="Fermer la boîte aux lettres"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer disabled:opacity-40 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* LEFT: Animated Santa Mailbox & Letter */}
            <div className="md:col-span-5 flex flex-col items-center space-y-3">
              <SantaMailboxScene
                stage={stage}
                senderFirstName={senderFirstName}
                itemCount={resolvedWishlist.length}
                isNoel={isNoel}
              />

              <div className="w-full p-3.5 rounded-2xl bg-white border border-[#E5DDD0] text-xs text-[#5C534A] leading-relaxed">
                {stage === 'posting' ? (
                  <p className="font-bold text-[#21463A] text-center">
                    Ta lettre glisse dans la boîte du Père Noël…
                  </p>
                ) : stage === 'sent' ? (
                  <p className="font-semibold text-[#21463A] text-center">
                    {lastSentType === 'self'
                      ? 'Le petit drapeau est levé ! Ton mémo de souhaits vient de partir dans ta boîte mail.'
                      : 'Le petit drapeau est levé ! Ton proche vient de recevoir tes idées cadeaux par e-mail.'}
                  </p>
                ) : (
                  <p className="text-center">
                    {recipientType === 'self'
                      ? "Envoie-toi ta liste par e-mail pour la garder précieusement sous la main ou la transférer plus tard."
                      : isNoel
                      ? "Indique ton prénom et l'adresse e-mail de la personne à qui tu souhaites souffler tes idées cadeaux : ta lettre part aussitôt !"
                      : "Indique ton prénom et l'adresse e-mail de ton proche pour lui partager tes créations préférées."}
                  </p>
                )}
              </div>
            </div>

            {/* RIGHT: Form or Sent Confirmation + Wishlist items */}
            <div className="md:col-span-7 space-y-5">
              {stage === 'sent' ? (
                <div className="p-6 rounded-2xl bg-emerald-50/90 border border-emerald-200 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-editorial text-lg font-bold text-[#21463A]">
                        {lastSentType === 'self'
                          ? 'Ta liste t’a bien été envoyée !'
                          : isNoel
                          ? 'Lettre postée au Père Noël !'
                          : 'Liste de souhaits envoyée !'}
                      </h3>
                      <p className="text-sm text-[#3E4C46] leading-relaxed">
                        {lastSentType === 'self' ? (
                          <>
                            Ton récapitulatif ({resolvedWishlist.length} article
                            {resolvedWishlist.length > 1 ? 's' : ''}) a bien été envoyé sur ton adresse{' '}
                            <strong className="break-all">{lastSentEmail}</strong>.
                          </>
                        ) : (
                          <>
                            Ta liste signée <strong>{senderFirstName.trim()}</strong> ({resolvedWishlist.length}{' '}
                            article{resolvedWishlist.length > 1 ? 's' : ''}) a bien été envoyée à{' '}
                            <strong className="break-all">{lastSentEmail}</strong>.
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {providerNotice && (
                    <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                      {providerNotice}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStage('idle');
                        setRecipientEmail('');
                        setErrorMsg(null);
                      }}
                      className="px-4 py-2.5 rounded-full bg-[#21463A] hover:bg-[#19362C] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Envoyer à un autre proche</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#D6CEC2] text-[#1E1B18] text-xs font-bold cursor-pointer"
                    >
                      Revenir au panier
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Wishlist items preview */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#21463A] inline-flex items-center gap-1.5">
                        <Heart className="w-3.5 h-3.5 fill-[#C83E4D] text-[#C83E4D]" />
                        <span>
                          Dans ta lettre ({resolvedWishlist.length} article
                          {resolvedWishlist.length > 1 ? 's' : ''})
                        </span>
                      </span>
                      {resolvedWishlist.length > 0 && (
                        <span className="text-xs font-bold text-[#5C534A] tabular-nums">
                          Total : {formatPriceCents(totalWishlistCents, currency)}
                        </span>
                      )}
                    </div>

                    {resolvedWishlist.length === 0 ? (
                      <div className="p-4 rounded-2xl bg-white border border-dashed border-[#D6CEC2] text-center space-y-2.5">
                        <p className="text-xs text-[#5C534A]">
                          Ta liste de souhaits est encore vide.
                        </p>
                        {cart.length > 0 && (
                          <button
                            type="button"
                            onClick={onAddCartToWishlist}
                            className="px-4 py-2 rounded-full bg-[#EEF6F3] hover:bg-[#21463A] text-[#21463A] hover:text-white border border-[#CBE0D8] text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Heart className="w-3.5 h-3.5" />
                            <span>Copier mon panier ({cart.length}) dans ma liste de souhaits</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="max-h-44 overflow-y-auto divide-y divide-[#EFE8DC] bg-white border border-[#E5DDD0] rounded-2xl">
                        {resolvedWishlist.map((entry) => (
                          <div
                            key={`${entry.product.id}-${entry.item.variantId || 'base'}`}
                            className="p-2.5 flex items-center gap-3"
                          >
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#F8F5EE] border border-[#E5DDD0] shrink-0">
                              {entry.imageUrl ? (
                                <img
                                  src={entry.imageUrl}
                                  alt={entry.product.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#8E8478]">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-[#1E1B18] truncate">
                                {entry.product.name}
                              </p>
                              <p className="text-[11px] text-[#5C534A] truncate tabular-nums">
                                {entry.variantLabel ? `${entry.variantLabel} · ` : ''}
                                {formatPriceCents(entry.priceCents, currency)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  onMoveWishlistToCart(entry.product.id, entry.item.variantId)
                                }
                                title="Ajouter au panier"
                                className="p-1.5 rounded-lg text-[#21463A] hover:bg-[#EEF6F3] transition-colors cursor-pointer"
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={stage === 'posting'}
                                onClick={() =>
                                  onRemoveWishlistItem(entry.product.id, entry.item.variantId)
                                }
                                title="Retirer de la liste"
                                className="p-1.5 rounded-lg text-[#8E8478] hover:text-[#C83E4D] hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Recipient type selector: to someone else vs to self */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-[#1E1B18]">
                      À qui envoies-tu cette liste ? *
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={stage === 'posting'}
                        onClick={() => handleSelectRecipientType('other')}
                        className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2.5 disabled:opacity-60 ${
                          recipientType === 'other'
                            ? 'bg-[#FFF5F6] border-[#C83E4D] text-[#1E1B18] shadow-2xs'
                            : 'bg-white border-[#D6CEC2] text-[#5C534A] hover:border-[#C83E4D]/60'
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            recipientType === 'other'
                              ? 'bg-[#C83E4D] text-white'
                              : 'bg-[#F5F1E9] text-[#5C534A]'
                          }`}
                        >
                          <Gift className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs font-bold leading-tight">
                            À quelqu’un d’autre
                          </span>
                          <span className="block text-[10px] text-[#6E645B] truncate">
                            {isNoel ? 'Mon « Père Noël » / un proche' : 'Souffler des idées cadeaux'}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={stage === 'posting'}
                        onClick={() => handleSelectRecipientType('self')}
                        className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2.5 disabled:opacity-60 ${
                          recipientType === 'self'
                            ? 'bg-[#EEF6F3] border-[#21463A] text-[#1E1B18] shadow-2xs'
                            : 'bg-white border-[#D6CEC2] text-[#5C534A] hover:border-[#21463A]/60'
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            recipientType === 'self'
                              ? 'bg-[#21463A] text-white'
                              : 'bg-[#F5F1E9] text-[#5C534A]'
                          }`}
                        >
                          <User className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs font-bold leading-tight">
                            À moi-même
                          </span>
                          <span className="block text-[10px] text-[#6E645B] truncate">
                            Garder ma liste par e-mail
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Sender & Recipient Form */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        Ton prénom *
                      </span>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        disabled={stage === 'posting'}
                        value={senderFirstName}
                        onChange={(e) => setSenderFirstName(e.target.value)}
                        placeholder="Ex : Camille"
                        className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text disabled:opacity-60"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[#1E1B18]">
                        {recipientType === 'self'
                          ? 'Ton adresse e-mail *'
                          : isNoel
                          ? 'E-mail de ton « Père Noël » *'
                          : 'E-mail du destinataire *'}
                      </span>
                      <input
                        type="email"
                        required
                        maxLength={254}
                        disabled={stage === 'posting'}
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        placeholder={
                          recipientType === 'self' ? 'toi@exemple.fr' : 'maman@exemple.fr'
                        }
                        className="w-full px-3.5 py-2.5 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text disabled:opacity-60"
                      />
                    </label>
                  </div>

                  <p className="text-[11px] text-[#6E645B] -mt-1.5">
                    {recipientType === 'self'
                      ? 'L’e-mail sera rédigé pour toi afin que tu puisses retrouver ta liste plus tard ou la transférer.'
                      : 'L’e-mail sera rédigé comme une lettre signée de ton prénom pour lui partager tes envies cadeaux.'}
                  </p>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-[#1E1B18]">
                      {recipientType === 'self'
                        ? 'Une petite note mémo (optionnel)'
                        : 'Un petit mot doux (optionnel)'}
                    </span>
                    <textarea
                      rows={2}
                      maxLength={600}
                      disabled={stage === 'posting'}
                      value={personalMessage}
                      onChange={(e) => setPersonalMessage(e.target.value)}
                      placeholder={
                        recipientType === 'self'
                          ? isBeforeChristmasOrderCutoff()
                            ? 'Ex : Idées à commander avant le 15 décembre…'
                            : 'Ex : Mes petites envies cadeaux à garder de côté…'
                          : isNoel
                          ? 'Coucou ! Voici les petites créations qui me feraient trop plaisir sous le sapin…'
                          : 'Voici ma petite sélection coup de cœur du moment…'
                      }
                      className="w-full px-3.5 py-2 bg-white border border-[#D6CEC2] focus:border-[#C83E4D] rounded-xl text-sm text-[#1E1B18] focus:outline-none select-text disabled:opacity-60"
                    />
                  </label>

                  {errorMsg && (
                    <p className="text-xs font-semibold text-[#C83E4D] bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={stage === 'posting' || resolvedWishlist.length === 0}
                    className={`w-full py-3.5 px-5 rounded-full text-white text-sm font-bold shadow-[0_3px_0_#8B2235] transition-all cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                      isNoel
                        ? 'bg-[#C83E4D] hover:bg-[#A9313F]'
                        : 'bg-[#5D3B82] hover:bg-[#4B2D6B]'
                    }`}
                  >
                    {stage === 'posting' ? (
                      <>
                        <Sparkles className="w-4 h-4 animate-spin" />
                        <span>Envoi dans la boîte du Père Noël…</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>
                          {isNoel
                            ? 'Glisser ma lettre dans la boîte du Père Noël'
                            : 'Envoyer ma liste de souhaits par e-mail'}
                        </span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
