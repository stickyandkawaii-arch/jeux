import {
  NewsletterCampaignType,
  NewsletterHighlightCard,
  NewsletterVisualTheme,
  ShopNewsletterCampaign,
  ShopProduct,
  ShopStoreSettings,
  SiteThemeMode,
} from '../types';
import { formatPriceCents } from '../data/defaultShopSettings';
import {
  SITE_THEMES_META,
  getEmailThemeTokens,
  normalizeSiteThemeMode,
} from './siteTheme';

export const NEWSLETTER_TYPE_META: Record<
  NewsletterCampaignType,
  {
    id: NewsletterCampaignType;
    label: string;
    shortLabel: string;
    description: string;
    defaultBadge: string;
  }
> = {
  news: {
    id: 'news',
    label: 'Gazette & Nouvelles de l’atelier',
    shortLabel: 'Actualités / Gazette',
    description: 'Coulisses de création, dates de conventions, articles du blog et mot doux.',
    defaultBadge: 'Gazette de l’atelier',
  },
  products: {
    id: 'products',
    label: 'Nouveautés & Coups de Cœur Boutique',
    shortLabel: 'Produits & Réassort',
    description: 'Grille illustrée avec photos, prix et liens directs vers tes créations.',
    defaultBadge: 'Nouveautés Boutique',
  },
  promo: {
    id: 'promo',
    label: 'Offre Spéciale & Code Promo',
    shortLabel: 'Promo / Vente privée',
    description: 'Coupon exclusif mis en valeur, date limite et sélection d’articles.',
    defaultBadge: 'Offre Privilège',
  },
  mail_club: {
    id: 'mail_club',
    label: 'Édition du Mail Club Sticky',
    shortLabel: 'Mail Club',
    description: 'Aperçu de l’enveloppe du mois, formules Voyageur & Résident et avantages.',
    defaultBadge: 'Mail Club Sticky',
  },
  seasonal: {
    id: 'seasonal',
    label: 'Spécial Fêtes, Coffrets & Idées Cadeaux',
    shortLabel: 'Saisonnier / Fêtes',
    description: 'Sélection cadeaux, délais d’expédition postaux et carte cadeau.',
    defaultBadge: 'Édition Saisonnière',
  },
};

export const NEWSLETTER_SHOP_THEME_ORDER: SiteThemeMode[] = ['noel', 'hiver', 'classique'];

const THEME_LOGO_URLS: Record<SiteThemeMode, string> = {
  noel: 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_noel_logo_transparent.png',
  hiver: 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_winter_logo_transparent.png',
  classique: 'https://stickyandkawaii.eu/assets/images/sticky_kawaii_violet_logo_transparent.png',
};

const THEME_PREVIEW_LOGO_URLS: Record<SiteThemeMode, string> = {
  noel: '/assets/images/sticky_kawaii_noel_logo_transparent.png',
  hiver: '/assets/images/sticky_kawaii_winter_logo_transparent.png',
  classique: '/assets/images/sticky_kawaii_violet_logo_transparent.png',
};

const THEME_DECORATION_TOKENS: Record<
  SiteThemeMode,
  {
    bannerBg: string;
    bannerText: string;
    bannerLabel: string;
    heroStageBg: string;
    heroStageBorder: string;
    letterLabel: string;
    promoRibbonLabel: string;
    signatureTitle: string;
    signatureLine: string;
  }
> = {
  noel: {
    bannerBg: '#1D3B31',
    bannerText: '#F8E7B9',
    bannerLabel: 'STICKY &amp; KAWAII · ÉDITION DE NOËL',
    heroStageBg: '#F6EDE0',
    heroStageBorder: '#D4AF37',
    letterLabel: 'Lettre de l’atelier de Noël',
    promoRibbonLabel: 'Cadeau de Noël Exclusif',
    signatureTitle: 'Douces fêtes depuis mon atelier',
    signatureLine: 'Chaque création, sticker et enveloppe est préparé à la main avec magie et tendresse.',
  },
  hiver: {
    bannerBg: '#2B5B7A',
    bannerText: '#E8F4FC',
    bannerLabel: 'STICKY &amp; KAWAII · ÉDITION D’HIVER',
    heroStageBg: '#EAF4FA',
    heroStageBorder: '#8BB8D4',
    letterLabel: 'Nouvelles givrées de l’atelier',
    promoRibbonLabel: 'Douceur d’Hiver Exclusive',
    signatureTitle: 'Préparé bien au chaud à l’atelier',
    signatureLine: 'Chaque illustration et commande est emballée avec soin pour égayer votre hiver.',
  },
  classique: {
    bannerBg: '#5D3B82',
    bannerText: '#F5ECFF',
    bannerLabel: 'STICKY &amp; KAWAII · ATELIER ILLUSTRÉ',
    heroStageBg: '#F4ECFA',
    heroStageBorder: '#B896D8',
    letterLabel: 'Un petit mot de l’atelier',
    promoRibbonLabel: 'Avantage Abonné(e)',
    signatureTitle: 'Merci pour votre soutien créatif',
    signatureLine: 'Chaque sticker, marque-page et carte est imaginé et préparé à la main avec amour.',
  },
};

export function getNewsletterThemePalette(theme?: unknown) {
  const mode = normalizeSiteThemeMode(theme);
  const tokens = getEmailThemeTokens(mode);
  const meta = SITE_THEMES_META[mode];
  const decor = THEME_DECORATION_TOKENS[mode];
  return {
    id: mode,
    label: meta.label,
    shortLabel: meta.shortLabel,
    description: meta.description,
    previewSwatches: meta.previewSwatches,
    pageBg: tokens.pageBg,
    cardBg: tokens.cardBg,
    softBoxBg: tokens.bulletsBg,
    softBoxBorder: tokens.bulletsBorder,
    primaryText: tokens.primaryTextColor,
    bodyText: tokens.bodyTextColor,
    mutedText: tokens.mutedTextColor,
    accentColor: tokens.accentColor,
    accentDark: tokens.accentBorderColor,
    goldTrim: tokens.trimGoldColor,
    borderColor: tokens.borderColor,
    awningColors: tokens.awningColors,
    footerBg: tokens.footerBg,
    footerAccent: tokens.footerAccentText,
    footerMuted: tokens.footerMutedText,
    logoUrl: THEME_LOGO_URLS[mode],
    previewLogoUrl: THEME_PREVIEW_LOGO_URLS[mode],
    decor,
  };
}

export const NEWSLETTER_THEME_PALETTES: Record<
  NewsletterVisualTheme,
  ReturnType<typeof getNewsletterThemePalette>
> = {
  noel: getNewsletterThemePalette('noel'),
  hiver: getNewsletterThemePalette('hiver'),
  classique: getNewsletterThemePalette('classique'),
};

function escHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolvePublicEmailAssetUrl(
  rawUrl?: string,
  options?: { isPreview?: boolean }
): string {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  if (clean.startsWith('data:')) {
    return options?.isPreview ? clean : '';
  }
  if (clean.startsWith('/')) {
    return options?.isPreview ? clean : `https://stickyandkawaii.eu${clean}`;
  }
  return `https://stickyandkawaii.eu/${clean}`;
}

export function resolveVisualThemeFromSettings(settings?: ShopStoreSettings): NewsletterVisualTheme {
  return normalizeSiteThemeMode(settings?.siteTheme);
}

export function createNewsletterPresetCampaign(
  type: NewsletterCampaignType,
  products: ShopProduct[] = [],
  settings?: ShopStoreSettings
): ShopNewsletterCampaign {
  const now = Date.now();
  const activeProducts = products.filter((p) => p.status === 'active');
  const promoProducts = activeProducts.filter(
    (p) =>
      (p.compareAtPriceCents && p.compareAtPriceCents > p.priceCents) ||
      Boolean(p.promoActive && p.promoPriceCents && p.promoPriceCents < p.priceCents)
  );
  const featuredIds = (promoProducts.length >= 2 && type === 'promo'
    ? promoProducts
    : activeProducts
  )
    .slice(0, 4)
    .map((p) => p.id);

  const activePromo = (settings?.promoCodes || []).find((c) => c.active !== false && !c.isGiftCard);
  const visualTheme = resolveVisualThemeFromSettings(settings);
  const firstProductWithImg = activeProducts.find((p) => p.imageUrl);

  const monthLabel = new Date().toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
  });

  if (type === 'products') {
    return {
      id: `nl_${now}`,
      name: `Nouveautés Boutique · ${monthLabel}`,
      type,
      visualTheme,
      subject: '✨ Les nouvelles créations viennent d’arriver à l’atelier !',
      previewText: 'Stickers, papeterie illustrée et coups de cœur préparés à la main.',
      eyebrow: 'Nouveautés Boutique · Sticky & Kawaii',
      headline: 'Fraîchement sorties de l’atelier !',
      introParagraph:
        'Coucou {prenom},\n\nVoici une sélection de mes dernières créations tout juste mises en ligne sur la boutique. Chaque commande est préparée avec soin et accompagnée d’un petit mot de l’atelier.',
      heroImageUrl: firstProductWithImg?.imageUrl || '',
      heroImageLink: 'https://stickyandkawaii.eu/boutique',
      heroImageAlt: firstProductWithImg?.name || 'Créations Sticky & Kawaii',
      showProductsSection: true,
      productsSectionTitle: 'Mes créations à découvrir dès maintenant',
      selectedProductIds: featuredIds,
      showPromoSection: false,
      promoBadge: '',
      promoCode: '',
      promoTitle: '',
      promoDescription: '',
      promoExpiryText: '',
      showHighlightsSection: true,
      highlightsTitle: 'Bon à savoir pour ta commande',
      highlights: [
        {
          id: `hl_${now}_1`,
          eyebrow: 'Expédition suivie',
          title: 'Envoi soigné en Lettre Verte Suivie',
          body: 'Livraison suivie dès 1,80 € et offerte automatiquement dès 45 € d’achats en France.',
          linkLabel: 'Voir la boutique →',
          linkUrl: 'https://stickyandkawaii.eu/boutique',
        },
      ],
      closingNote: 'Merci infiniment pour ton soutien qui fait vivre mes illustrations jour après jour.',
      ctaLabel: 'Découvrir toute la boutique',
      ctaUrl: 'https://stickyandkawaii.eu/boutique',
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
  }

  if (type === 'promo') {
    const codeText = activePromo?.code || 'ATELIER15';
    const promoDiscountType = activePromo?.discountType || activePromo?.type;
    const discountDesc =
      promoDiscountType === 'percent'
        ? `${activePromo!.value}% de remise sur ta commande`
        : promoDiscountType === 'fixed'
        ? `${formatPriceCents(activePromo!.value)} offerts sur ta commande`
        : '-15% sur toute la papeterie et les stickers';

    return {
      id: `nl_${now}`,
      name: `Offre Spéciale ${codeText}`,
      type,
      visualTheme,
      subject: `🎁 Ton code privilège ${codeText} est actif sur la boutique !`,
      previewText: `Profite de ${discountDesc} pendant quelques jours seulement.`,
      eyebrow: 'Vente Privée · Abonnés Newsletter',
      headline: 'Une petite attention rien que pour toi !',
      introParagraph:
        'Coucou {prenom},\n\nPour te remercier de ta fidélité et célébrer les nouvelles créations, j’ai glissé un petit coupon privilège dans ta boîte mail.',
      heroImageUrl: '',
      heroImageLink: 'https://stickyandkawaii.eu/boutique',
      heroImageAlt: 'Offre Spéciale Sticky & Kawaii',
      showProductsSection: featuredIds.length > 0,
      productsSectionTitle: 'Mes coups de cœur pour utiliser ton code',
      selectedProductIds: featuredIds,
      showPromoSection: true,
      promoBadge: 'Code Privilège Abonné(e)',
      promoCode: codeText,
      promoTitle: discountDesc,
      promoDescription:
        activePromo?.minSubtotalCents && activePromo.minSubtotalCents > 0
          ? `Valable dès ${formatPriceCents(activePromo.minSubtotalCents)} d’achats dans ton panier.`
          : 'À saisir directement dans ton panier avant le paiement.',
      promoExpiryText: 'Offre valable jusqu’à dimanche minuit · Stock limité à l’atelier',
      showHighlightsSection: false,
      highlightsTitle: '',
      highlights: [],
      closingNote: 'À très vite sur la boutique !',
      ctaLabel: 'Profiter de l’offre maintenant',
      ctaUrl: 'https://stickyandkawaii.eu/boutique',
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
  }

  if (type === 'mail_club') {
    return {
      id: `nl_${now}`,
      name: `Mail Club · Édition ${monthLabel}`,
      type,
      visualTheme,
      subject: '💌 Le nouveau pli illustré du Mail Club Sticky est prêt !',
      previewText: 'Découvre le thème du mois, les stickers exclusifs et les bonus abonnés.',
      eyebrow: 'Valbrume Post · Mail Club Sticky',
      headline: 'Une enveloppe pleine de magie arrive bientôt !',
      introParagraph:
        'Coucou {prenom},\n\nL’édition du mois du Mail Club Sticky se prépare tout doucement sur ma table à dessin. Si tu aimes recevoir du courrier illustré et des stickers exclusifs introuvables en boutique, c’est le moment parfait pour rejoindre l’aventure.',
      heroImageUrl: '',
      heroImageLink: 'https://stickyandkawaii.eu/mailclub',
      heroImageAlt: 'Mail Club Sticky',
      showProductsSection: false,
      productsSectionTitle: '',
      selectedProductIds: [],
      showPromoSection: false,
      promoBadge: '',
      promoCode: '',
      promoTitle: '',
      promoDescription: '',
      promoExpiryText: '',
      showHighlightsSection: true,
      highlightsTitle: 'Deux formules sans engagement',
      highlights: [
        {
          id: `hl_${now}_mc1`,
          eyebrow: 'Formule Voyageur · 12 € / mois',
          title: 'L’enveloppe illustrée essentielle',
          body: 'Lettre d’histoire illustrée, planche de stickers exclusifs du mois et carte postale collector.',
          linkLabel: 'Voir la formule →',
          linkUrl: 'https://stickyandkawaii.eu/mailclub',
        },
        {
          id: `hl_${now}_mc2`,
          eyebrow: 'Formule Résident · 16 € / mois',
          title: 'Le pli complet + accès privé',
          body: 'Tout le contenu Voyageur + goodies exclusif supplémentaire, accès au Bureau de Poste et jeux bonus.',
          linkLabel: 'Rejoindre le Club →',
          linkUrl: 'https://stickyandkawaii.eu/mailclub',
        },
      ],
      closingNote: 'Sans engagement : pause ou résiliation en 1 clic depuis ton Espace Client.',
      ctaLabel: 'Découvrir le Mail Club Sticky',
      ctaUrl: 'https://stickyandkawaii.eu/mailclub',
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
  }

  if (type === 'seasonal') {
    return {
      id: `nl_${now}`,
      name: `Édition Fêtes & Cadeaux · ${monthLabel}`,
      type: 'seasonal',
      visualTheme: 'noel',
      subject: '🎄 Idées cadeaux illustrées & magie de Noël à l’atelier',
      previewText: 'Petits trésors à glisser sous le sapin, cartes cadeaux et calendriers.',
      eyebrow: 'Édition Fêtes · Sticky & Kawaii',
      headline: 'La magie des fêtes s’installe à l’atelier !',
      introParagraph:
        'Coucou {prenom},\n\nLes guirlandes brillent dans l’atelier et les petits plis de fête partent chaque semaine ! Que tu cherches un petit cadeau à glisser dans une chaussette de Noël ou une carte cadeau prête à offrir, voici mes idées favorites.',
      heroImageUrl: firstProductWithImg?.imageUrl || '',
      heroImageLink: 'https://stickyandkawaii.eu/boutique',
      heroImageAlt: 'Sélection de Noël Sticky & Kawaii',
      showProductsSection: featuredIds.length > 0,
      productsSectionTitle: 'Idées cadeaux à glisser sous le sapin',
      selectedProductIds: featuredIds,
      showPromoSection: Boolean(activePromo),
      promoBadge: activePromo ? 'Cadeau de Noël' : '',
      promoCode: activePromo?.code || '',
      promoTitle: activePromo ? 'Code avantage actif sur ta commande' : '',
      promoDescription: activePromo ? 'À saisir dans ton panier avant validation.' : '',
      promoExpiryText: '',
      showHighlightsSection: true,
      highlightsTitle: 'Animations & services de fin d’année',
      highlights: [
        {
          id: `hl_${now}_s1`,
          eyebrow: 'Calendrier de l’Avent',
          title: 'Une boule surprise à chercher chaque jour',
          body: 'Rendez-vous sur la page d’accueil pour dénicher la boule du jour sur le sapin de l’atelier !',
          linkLabel: 'Aller voir le sapin →',
          linkUrl: 'https://stickyandkawaii.eu/',
        },
        {
          id: `hl_${now}_s2`,
          eyebrow: 'Liste au Père Noël & Carte Cadeau',
          title: 'Envoie ta wishlist ou offre une carte instantanée',
          body: 'Ajoute tes favoris en cœur pour envoyer ta liste par e-mail à tes proches en un clic.',
          linkLabel: 'Voir la boutique →',
          linkUrl: 'https://stickyandkawaii.eu/boutique',
        },
      ],
      closingNote: 'Très belles fêtes de fin d’année remplies de douceur !',
      ctaLabel: 'Explorer les idées cadeaux',
      ctaUrl: 'https://stickyandkawaii.eu/boutique',
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
  }

  // Default: 'news' (Gazette & Nouvelles)
  return {
    id: `nl_${now}`,
    name: `Gazette de l’atelier · ${monthLabel}`,
    type: 'news',
    visualTheme,
    subject: '✨ Les nouvelles de l’atelier Sticky & Kawaii',
    previewText: 'Coulisses, prochains salons, nouveautés du blog et petits projets en cours.',
    eyebrow: `Gazette de l’atelier · ${monthLabel}`,
    headline: 'Quoi de neuf sur ma table à dessin ?',
    introParagraph:
      'Coucou {prenom},\n\nJe prends quelques minutes autour d’un thé chaud pour te partager les dernières nouvelles de l’atelier, mes prochains déplacements en convention et les projets sur lesquels je travaille en ce moment.',
    heroImageUrl: '',
    heroImageLink: 'https://stickyandkawaii.eu/blog',
    heroImageAlt: 'Les nouvelles de l’atelier',
    showProductsSection: false,
    productsSectionTitle: 'À retrouver aussi en boutique',
    selectedProductIds: featuredIds.slice(0, 2),
    showPromoSection: false,
    promoBadge: '',
    promoCode: '',
    promoTitle: '',
    promoDescription: '',
    promoExpiryText: '',
    showHighlightsSection: true,
    highlightsTitle: 'Dans ce numéro',
    highlights: [
      {
        id: `hl_${now}_n1`,
        eyebrow: 'Le Journal / Blog',
        title: 'Les derniers articles de l’atelier',
        body: 'Retrouve les coulisses de fabrication, les retours de conventions et mes conseils papeterie sur le blog.',
        linkLabel: 'Lire le blog →',
        linkUrl: 'https://stickyandkawaii.eu/blog',
      },
      {
        id: `hl_${now}_n2`,
        eyebrow: 'En préparation',
        title: 'Prochaines créations & réassorts',
        body: 'De nouvelles planches de stickers et créations illustrées arrivent très vite sur la boutique.',
        linkLabel: 'Visiter la boutique →',
        linkUrl: 'https://stickyandkawaii.eu/boutique',
      },
    ],
    closingNote: 'Merci d’être là et à très bientôt à l’atelier !',
    ctaLabel: 'Lire les actualités sur le blog',
    ctaUrl: 'https://stickyandkawaii.eu/blog',
    status: 'draft',
    createdAt: now,
    updatedAt: now,
  };
}

export function buildNewsletterCampaignHtml(
  campaign: ShopNewsletterCampaign,
  products: ShopProduct[] = [],
  options?: { isPreview?: boolean; recipientFirstName?: string }
): string {
  const palette = getNewsletterThemePalette(campaign.visualTheme);
  const isPreview = Boolean(options?.isPreview);
  const logoSrc = isPreview ? palette.previewLogoUrl : palette.logoUrl;
  const heroImg = resolvePublicEmailAssetUrl(campaign.heroImageUrl, { isPreview });

  const personalize = (txt: string) => {
    if (!options?.recipientFirstName && !isPreview) return txt;
    const first = options?.recipientFirstName || 'Karine';
    return txt.replace(/\{prenom\}/gi, first);
  };

  const formatParagraphs = (raw: string) => {
    const clean = personalize(String(raw || '').trim());
    if (!clean) return '';
    return clean
      .split(/\n\s*\n/)
      .map((para) => {
        const lines = para
          .split(/\r?\n/)
          .map((l) => escHtml(l.trim()))
          .filter(Boolean);
        return `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.7;color:${palette.bodyText};">${lines.join('<br/>')}</p>`;
      })
      .join('');
  };

  const selectedProducts = (campaign.selectedProductIds || [])
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is ShopProduct => Boolean(p));

  // Build 2-column rows for email client compatibility
  let productsHtml = '';
  if (campaign.showProductsSection && selectedProducts.length > 0) {
    const rows: string[] = [];
    for (let i = 0; i < selectedProducts.length; i += 2) {
      const pair = [selectedProducts[i], selectedProducts[i + 1]];
      const cells = pair
        .map((prod) => {
          if (!prod) {
            return `<td width="50%" style="padding:8px;">&nbsp;</td>`;
          }
          const imgUrl = resolvePublicEmailAssetUrl(prod.imageUrl, { isPreview });
          const prodUrl = `https://stickyandkawaii.eu/produit/${encodeURIComponent(prod.slug || prod.id)}`;
          const activePrice =
            prod.promoActive && prod.promoPriceCents && prod.promoPriceCents < prod.priceCents
              ? prod.promoPriceCents
              : prod.priceCents;
          const strikePrice =
            prod.promoActive && prod.promoPriceCents && prod.promoPriceCents < prod.priceCents
              ? prod.priceCents
              : prod.compareAtPriceCents && prod.compareAtPriceCents > prod.priceCents
              ? prod.compareAtPriceCents
              : null;
          return `
            <td width="50%" valign="top" style="padding:8px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#FFFFFF;border:1px solid ${palette.borderColor};border-radius:16px;overflow:hidden;">
                ${
                  imgUrl
                    ? `<tr>
                  <td style="padding:0;">
                    <a href="${prodUrl}" target="_blank" rel="noopener noreferrer" style="display:block;text-decoration:none;border:0;">
                      <img src="${escHtml(imgUrl)}" alt="${escHtml(prod.name)}" width="260" height="175" style="width:100%;max-width:260px;height:175px;object-fit:cover;display:block;border:0;outline:none;text-decoration:none;" />
                    </a>
                  </td>
                </tr>`
                    : ''
                }
                <tr>
                  <td style="padding:14px 14px 16px 14px;">
                    <div style="font-size:14px;font-weight:bold;line-height:1.35;color:${palette.primaryText};margin-bottom:6px;">
                      <a href="${prodUrl}" target="_blank" rel="noopener noreferrer" style="color:${palette.primaryText};text-decoration:none;">
                        ${escHtml(prod.name)}
                      </a>
                    </div>
                    <div style="margin-bottom:10px;">
                      <span style="font-size:15px;font-weight:bold;color:${palette.accentColor};">
                        ${escHtml(formatPriceCents(activePrice))}
                      </span>
                      ${
                        strikePrice
                          ? `&nbsp;<span style="font-size:12px;color:${palette.mutedText};text-decoration:line-through;">${escHtml(
                              formatPriceCents(strikePrice)
                            )}</span>`
                          : ''
                      }
                    </div>
                    <a href="${prodUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${palette.softBoxBg};border:1px solid ${palette.softBoxBorder};color:${palette.primaryText};font-size:12px;font-weight:bold;text-decoration:none;padding:7px 14px;border-radius:999px;">
                      Voir l’article →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          `;
        })
        .join('');
      rows.push(`<tr>${cells}</tr>`);
    }

    productsHtml = `
      <div style="margin:22px 0;">
        ${
          campaign.productsSectionTitle
            ? `<h2 style="margin:0 0 12px 0;font-family:Georgia,'Times New Roman',serif;font-size:18px;color:${palette.primaryText};text-align:center;">
                ${escHtml(campaign.productsSectionTitle)}
              </h2>`
            : ''
        }
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          ${rows.join('')}
        </table>
      </div>
    `;
  }

  let promoHtml = '';
  if (campaign.showPromoSection && (campaign.promoCode || campaign.promoTitle)) {
    promoHtml = `
      <div style="margin:24px 0;background-color:${palette.decor.heroStageBg};border:2px dashed ${palette.accentColor};border-radius:18px;overflow:hidden;text-align:center;">
        <div style="background-color:${palette.accentColor};color:#FFFFFF;font-size:11px;font-weight:bold;letter-spacing:0.08em;text-transform:uppercase;padding:7px 14px;">
          ${escHtml(campaign.promoBadge || palette.decor.promoRibbonLabel)}
        </div>
        <div style="padding:18px 18px 20px 18px;">
          ${
            campaign.promoTitle
              ? `<div style="font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:${palette.primaryText};margin-bottom:10px;">
                  ${escHtml(campaign.promoTitle)}
                </div>`
              : ''
          }
          ${
            campaign.promoCode
              ? `<div style="display:inline-block;background-color:#FFFFFF;border:2px solid ${palette.goldTrim};border-radius:12px;padding:10px 24px;font-family:'Courier New',monospace;font-size:22px;font-weight:bold;letter-spacing:0.12em;color:${palette.accentColor};margin:6px 0 10px 0;">
                  ${escHtml(campaign.promoCode)}
                </div>`
              : ''
          }
          ${
            campaign.promoDescription
              ? `<p style="margin:8px 0 0 0;font-size:13px;line-height:1.5;color:${palette.bodyText};">
                  ${escHtml(campaign.promoDescription)}
                </p>`
              : ''
          }
          ${
            campaign.promoExpiryText
              ? `<p style="margin:6px 0 0 0;font-size:12px;font-weight:bold;color:${palette.mutedText};">
                  ${escHtml(campaign.promoExpiryText)}
                </p>`
              : ''
          }
        </div>
      </div>
    `;
  }

  let highlightsHtml = '';
  if (campaign.showHighlightsSection && campaign.highlights && campaign.highlights.length > 0) {
    highlightsHtml = `
      <div style="margin:22px 0;">
        ${
          campaign.highlightsTitle
            ? `<h2 style="margin:0 0 12px 0;font-family:Georgia,'Times New Roman',serif;font-size:18px;color:${palette.primaryText};">
                ${escHtml(campaign.highlightsTitle)}
              </h2>`
            : ''
        }
        ${campaign.highlights
          .map(
            (hl) => `
          <div style="margin:0 0 12px 0;background-color:${palette.softBoxBg};border:1px solid ${palette.softBoxBorder};border-radius:14px;padding:14px 18px;">
            ${
              hl.eyebrow
                ? `<div style="font-size:11px;font-weight:bold;letter-spacing:0.06em;text-transform:uppercase;color:${palette.accentColor};margin-bottom:4px;">
                    ${escHtml(hl.eyebrow)}
                  </div>`
                : ''
            }
            <div style="font-size:15px;font-weight:bold;color:${palette.primaryText};margin-bottom:4px;">
              ${escHtml(hl.title)}
            </div>
            <div style="font-size:13px;line-height:1.6;color:${palette.bodyText};">
              ${escHtml(hl.body)}
            </div>
            ${
              hl.linkLabel && hl.linkUrl
                ? `<div style="margin-top:8px;">
                    <a href="${escHtml(hl.linkUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:12px;font-weight:bold;color:${palette.accentColor};text-decoration:underline;">
                      ${escHtml(hl.linkLabel)}
                    </a>
                  </div>`
                : ''
            }
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  const awningCells = Array.from({ length: 16 })
    .map(
      (_, i) =>
        `<td width="6.25%" height="15" style="background-color:${
          palette.awningColors[i % palette.awningColors.length]
        };font-size:0;line-height:0;">&nbsp;</td>`
    )
    .join('');

  const unsubHref = isPreview ? '#desinscription' : '{{ unsubscribe }}';
  const mirrorHref = isPreview ? '#apercu-navigateur' : '{{ mirror }}';

  const introBlockHtml = formatParagraphs(campaign.introParagraph);

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(campaign.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:${palette.pageBg};font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:${palette.bodyText};">
  ${
    campaign.previewText
      ? `<div style="display:none;max-height:0px;max-width:0px;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${palette.pageBg};">
          ${escHtml(campaign.previewText)}
        </div>`
      : ''
  }
  <div style="background-color:${palette.pageBg};padding:24px 12px;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;margin:0 auto;background-color:${palette.cardBg};border:2px solid ${palette.borderColor};border-radius:22px;overflow:hidden;box-shadow:0 10px 28px rgba(40,30,60,0.10);">
      <tr>
        <td style="padding:0;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>${awningCells}</tr>
          </table>
          <div style="height:4px;background-color:${palette.goldTrim};font-size:0;line-height:0;">&nbsp;</div>
          <div style="background-color:${palette.decor.bannerBg};color:${palette.decor.bannerText};padding:10px 16px;text-align:center;font-size:11px;font-weight:bold;letter-spacing:0.08em;border-bottom:2px solid ${palette.goldTrim};">
            ${palette.decor.bannerLabel}
          </div>
        </td>
      </tr>

      <tr>
        <td align="center" style="padding:22px 22px 20px 22px;background-color:${palette.decor.heroStageBg};border-bottom:2px dashed ${palette.decor.heroStageBorder};">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:${palette.cardBg};border:1px solid ${palette.decor.heroStageBorder};border-radius:18px;">
            <tr>
              <td align="center" style="padding:20px 18px 18px 18px;">
                <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto;">
                  <tr>
                    <td align="center" style="padding:0;">
                      <img src="${escHtml(logoSrc)}" alt="Sticky &amp; Kawaii" width="230" height="154" border="0" style="display:block;width:230px;height:154px;margin:0 auto;border:0;outline:none;text-decoration:none;" />
                    </td>
                  </tr>
                </table>
                ${
                  campaign.eyebrow
                    ? `<div style="margin-top:14px;display:inline-block;background-color:${palette.decor.heroStageBg};border:1px solid ${palette.decor.heroStageBorder};border-radius:999px;padding:4px 14px;font-size:11px;font-weight:bold;letter-spacing:0.06em;text-transform:uppercase;color:${palette.accentColor};">
                        ${escHtml(campaign.eyebrow)}
                      </div>`
                    : ''
                }
                <h1 style="margin:12px 0 4px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;color:${palette.primaryText};font-weight:bold;">
                  ${escHtml(campaign.headline || campaign.subject)}
                </h1>
                <div style="width:90px;height:2px;background-color:${palette.goldTrim};margin:12px auto 0 auto;font-size:0;line-height:0;">&nbsp;</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      ${
        heroImg
          ? `<tr>
        <td style="padding:20px 24px 0 24px;background-color:${palette.cardBg};">
          <a href="${escHtml(campaign.heroImageLink || campaign.ctaUrl || 'https://stickyandkawaii.eu')}" target="_blank" rel="noopener noreferrer" style="display:block;text-decoration:none;border:0;">
            <img src="${escHtml(heroImg)}" alt="${escHtml(campaign.heroImageAlt || campaign.headline)}" width="572" style="width:100%;max-width:572px;height:auto;max-height:290px;object-fit:cover;border-radius:16px;display:block;border:2px solid ${palette.decor.heroStageBorder};outline:none;text-decoration:none;" />
          </a>
        </td>
      </tr>`
          : ''
      }

      <tr>
        <td style="padding:22px 26px 20px 26px;background-color:${palette.cardBg};">
          ${
            introBlockHtml
              ? `<div style="background-color:${palette.softBoxBg};border:1px solid ${palette.softBoxBorder};border-radius:16px;padding:18px 20px 6px 20px;margin-bottom:20px;">
                  <div style="font-size:11px;font-weight:bold;letter-spacing:0.06em;text-transform:uppercase;color:${palette.accentColor};margin-bottom:10px;border-bottom:1px dashed ${palette.softBoxBorder};padding-bottom:8px;">
                    ${palette.decor.letterLabel}
                  </div>
                  ${introBlockHtml}
                </div>`
              : ''
          }
          ${promoHtml}
          ${productsHtml}
          ${highlightsHtml}
          ${
            campaign.closingNote
              ? `<div style="margin:18px 0 0 0;background-color:${palette.decor.heroStageBg};border:1px dashed ${palette.decor.heroStageBorder};border-radius:14px;padding:14px 18px;text-align:center;">
                  <p style="margin:0;font-size:14px;line-height:1.65;color:${palette.primaryText};font-style:italic;font-weight:600;">
                    ${escHtml(personalize(campaign.closingNote))}
                  </p>
                </div>`
              : ''
          }

          ${
            campaign.ctaLabel && campaign.ctaUrl
              ? `<div style="text-align:center;margin:24px 0 14px 0;">
                  <a href="${escHtml(campaign.ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${palette.accentColor};color:#FFFFFF;font-size:14px;font-weight:bold;text-decoration:none;padding:13px 28px;border-radius:999px;border:2px solid ${palette.accentDark};box-shadow:0 4px 12px rgba(0,0,0,0.12);">
                    ${escHtml(campaign.ctaLabel)}
                  </a>
                </div>`
              : ''
          }

          <div style="margin-top:20px;padding:14px 18px;background-color:${palette.softBoxBg};border:1px solid ${palette.decor.heroStageBorder};border-radius:14px;text-align:center;">
            <div style="font-size:12px;font-weight:bold;color:${palette.primaryText};margin-bottom:4px;">
              ${palette.decor.signatureTitle}
            </div>
            <div style="font-size:12px;line-height:1.5;color:${palette.mutedText};">
              ${palette.decor.signatureLine}
            </div>
          </div>
        </td>
      </tr>

      <tr>
        <td style="padding:0;">
          <div style="height:4px;background-color:${palette.goldTrim};font-size:0;line-height:0;">&nbsp;</div>
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>${awningCells}</tr>
          </table>
        </td>
      </tr>

      <tr>
        <td style="background-color:${palette.footerBg};color:#FFFDF9;padding:20px 24px;text-align:center;border-top:2px solid ${palette.goldTrim};">
          <p style="margin:0 0 8px 0;font-size:12px;font-weight:bold;letter-spacing:0.05em;color:${palette.footerAccent};">
            STICKY &amp; KAWAII · ATELIER DE PAPETERIE ILLUSTRÉE
          </p>
          <p style="margin:0 0 10px 0;font-size:12px;line-height:1.6;">
            <a href="https://stickyandkawaii.eu/boutique" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Boutique</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/mailclub" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Mail Club</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/blog" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Blog</a>
            &nbsp;·&nbsp;
            <a href="https://stickyandkawaii.eu/contact" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Contact</a>
          </p>
          <p style="margin:0;font-size:11px;color:${palette.footerMuted};line-height:1.5;">
            Tu reçois cette newsletter car tu t’es inscrit(e) sur stickyandkawaii.eu.<br/>
            <a href="${unsubHref}" target="_blank" rel="noopener noreferrer" style="color:${palette.footerAccent};text-decoration:underline;">Se désinscrire en un clic</a>
            &nbsp;·&nbsp;
            <a href="${mirrorHref}" target="_blank" rel="noopener noreferrer" style="color:#FFFDF9;text-decoration:underline;">Version navigateur</a>
          </p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

export interface NewsletterJsonPayload {
  type: NewsletterCampaignType;
  visualTheme: NewsletterVisualTheme;
  name: string;
  eyebrow: string;
  subject: string;
  previewText: string;
  headline: string;
  heroImageUrl: string;
  heroImageAlt: string;
  heroImageLink: string;
  introParagraph: string;
  showPromoSection: boolean;
  promoBadge: string;
  promoCode: string;
  promoTitle: string;
  promoDescription: string;
  promoExpiryText: string;
  showProductsSection: boolean;
  productsSectionTitle: string;
  selectedProductIds: string[];
  showHighlightsSection: boolean;
  highlightsTitle: string;
  highlights: Array<{
    eyebrow: string;
    title: string;
    body: string;
    linkLabel: string;
    linkUrl: string;
  }>;
  ctaLabel: string;
  ctaUrl: string;
  closingNote: string;
}

export function serializeNewsletterCampaignToJson(
  campaign: ShopNewsletterCampaign
): NewsletterJsonPayload {
  return {
    type: campaign.type,
    visualTheme: normalizeSiteThemeMode(campaign.visualTheme),
    name: campaign.name || '',
    eyebrow: campaign.eyebrow || '',
    subject: campaign.subject || '',
    previewText: campaign.previewText || '',
    headline: campaign.headline || '',
    heroImageUrl: campaign.heroImageUrl || '',
    heroImageAlt: campaign.heroImageAlt || '',
    heroImageLink: campaign.heroImageLink || '',
    introParagraph: campaign.introParagraph || '',
    showPromoSection: Boolean(campaign.showPromoSection),
    promoBadge: campaign.promoBadge || '',
    promoCode: campaign.promoCode || '',
    promoTitle: campaign.promoTitle || '',
    promoDescription: campaign.promoDescription || '',
    promoExpiryText: campaign.promoExpiryText || '',
    showProductsSection: Boolean(campaign.showProductsSection),
    productsSectionTitle: campaign.productsSectionTitle || '',
    selectedProductIds: Array.isArray(campaign.selectedProductIds)
      ? campaign.selectedProductIds.slice(0, 6)
      : [],
    showHighlightsSection: Boolean(campaign.showHighlightsSection),
    highlightsTitle: campaign.highlightsTitle || '',
    highlights: Array.isArray(campaign.highlights)
      ? campaign.highlights.map((h) => ({
          eyebrow: h.eyebrow || '',
          title: h.title || '',
          body: h.body || '',
          linkLabel: h.linkLabel || '',
          linkUrl: h.linkUrl || '',
        }))
      : [],
    ctaLabel: campaign.ctaLabel || '',
    ctaUrl: campaign.ctaUrl || '',
    closingNote: campaign.closingNote || '',
  };
}

export function buildNewsletterJsonTemplate(
  type: NewsletterCampaignType,
  products: ShopProduct[] = [],
  settings?: ShopStoreSettings
): NewsletterJsonPayload {
  const preset = createNewsletterPresetCampaign(type, products, settings);
  return serializeNewsletterCampaignToJson(preset);
}

const VALID_NEWSLETTER_TYPES: NewsletterCampaignType[] = [
  'news',
  'products',
  'promo',
  'mail_club',
  'seasonal',
];

function resolveNewsletterTypeAlias(
  rawType: unknown,
  fallbackType: NewsletterCampaignType
): NewsletterCampaignType {
  if (typeof rawType !== 'string') return fallbackType;
  const clean = rawType.trim().toLowerCase();
  if ((VALID_NEWSLETTER_TYPES as string[]).includes(clean)) {
    return clean as NewsletterCampaignType;
  }
  if (clean.includes('prod') || clean.includes('nouveaut') || clean.includes('reassort')) {
    return 'products';
  }
  if (clean.includes('promo') || clean.includes('offre') || clean.includes('vente') || clean.includes('code')) {
    return 'promo';
  }
  if (clean.includes('mail') || clean.includes('club')) {
    return 'mail_club';
  }
  if (clean.includes('season') || clean.includes('noel') || clean.includes('fete') || clean.includes('saison')) {
    return 'seasonal';
  }
  if (clean.includes('news') || clean.includes('gazette') || clean.includes('actu')) {
    return 'news';
  }
  return fallbackType;
}

export function parseNewsletterFromJson(
  rawText: string,
  fallbackDraft: ShopNewsletterCampaign,
  products: ShopProduct[] = [],
  settings?: ShopStoreSettings
): {
  campaign: ShopNewsletterCampaign;
  senderName?: string;
  senderEmail?: string;
} {
  let cleaned = String(rawText || '').trim();
  if (!cleaned) {
    throw new Error('Colle ou importe d’abord un contenu JSON valide.');
  }

  // Strip optional markdown ```json ... ``` code fences
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('Le format JSON est invalide. Vérifie les guillemets, accolades et virgules.');
  }

  if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'object') {
    parsed = parsed[0];
  }
  if (parsed && typeof parsed === 'object') {
    if (parsed.campaign && typeof parsed.campaign === 'object') parsed = parsed.campaign;
    else if (parsed.newsletter && typeof parsed.newsletter === 'object') parsed = parsed.newsletter;
    else if (parsed.data && typeof parsed.data === 'object' && !parsed.subject && !parsed.headline) {
      parsed = parsed.data;
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Le JSON doit contenir un objet avec les champs de la newsletter.');
  }

  const resolvedType = resolveNewsletterTypeAlias(parsed.type, fallbackDraft.type);
  const presetBase = createNewsletterPresetCampaign(resolvedType, products, settings);
  const now = Date.now();

  const pickStr = (val: unknown, fallback = ''): string =>
    typeof val === 'string' ? val : typeof val === 'number' ? String(val) : fallback;

  const activeProducts = products.filter((p) => p.status === 'active');
  const rawProductInputs: unknown[] = Array.isArray(parsed.selectedProductIds)
    ? parsed.selectedProductIds
    : Array.isArray(parsed.productIds)
    ? parsed.productIds
    : Array.isArray(parsed.products)
    ? parsed.products
    : [];

  const resolvedProductIds: string[] = [];
  for (const entry of rawProductInputs) {
    const key =
      typeof entry === 'string'
        ? entry.trim()
        : entry && typeof entry === 'object'
        ? String((entry as any).id || (entry as any).slug || (entry as any).name || '').trim()
        : '';
    if (!key) continue;
    const match =
      activeProducts.find((p) => p.id === key) ||
      activeProducts.find((p) => p.slug?.toLowerCase() === key.toLowerCase()) ||
      activeProducts.find((p) => p.name.toLowerCase() === key.toLowerCase()) ||
      activeProducts.find((p) => p.name.toLowerCase().includes(key.toLowerCase())) ||
      products.find((p) => p.id === key);
    const idToUse = match ? match.id : key;
    if (!resolvedProductIds.includes(idToUse)) {
      resolvedProductIds.push(idToUse);
    }
    if (resolvedProductIds.length >= 6) break;
  }

  const rawHighlights: unknown[] | null = Array.isArray(parsed.highlights)
    ? parsed.highlights
    : Array.isArray(parsed.encarts)
    ? parsed.encarts
    : null;

  const highlights: NewsletterHighlightCard[] = rawHighlights
    ? rawHighlights
        .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
        .map((h, idx) => ({
          id: pickStr(h.id, `hl_${now}_${idx + 1}`),
          eyebrow: pickStr(h.eyebrow ?? h.badge, ''),
          title: pickStr(h.title ?? h.titre, ''),
          body: pickStr(h.body ?? h.description ?? h.texte, ''),
          linkLabel: pickStr(h.linkLabel, 'En savoir plus →'),
          linkUrl: pickStr(h.linkUrl ?? h.url, 'https://stickyandkawaii.eu/boutique'),
        }))
        .filter((h) => h.title || h.body || h.eyebrow)
    : presetBase.highlights;

  const promoCode = pickStr(parsed.promoCode, presetBase.promoCode || '');
  const promoTitle = pickStr(parsed.promoTitle, presetBase.promoTitle || '');
  const showPromoSection =
    typeof parsed.showPromoSection === 'boolean'
      ? parsed.showPromoSection
      : Boolean(promoCode || promoTitle);

  const selectedProductIds =
    rawProductInputs.length > 0 ? resolvedProductIds : presetBase.selectedProductIds;
  const showProductsSection =
    typeof parsed.showProductsSection === 'boolean'
      ? parsed.showProductsSection
      : rawProductInputs.length > 0
      ? resolvedProductIds.length > 0
      : presetBase.showProductsSection;

  const showHighlightsSection =
    typeof parsed.showHighlightsSection === 'boolean'
      ? parsed.showHighlightsSection
      : rawHighlights !== null
      ? highlights.length > 0
      : presetBase.showHighlightsSection;

  const campaign: ShopNewsletterCampaign = {
    ...presetBase,
    id: fallbackDraft.status === 'draft' ? fallbackDraft.id : `nl_${now}`,
    type: resolvedType,
    visualTheme: normalizeSiteThemeMode(
      parsed.visualTheme ?? parsed.theme ?? fallbackDraft.visualTheme ?? presetBase.visualTheme
    ),
    name: pickStr(parsed.name ?? parsed.campaignName, presetBase.name),
    eyebrow: pickStr(parsed.eyebrow ?? parsed.badge, presetBase.eyebrow),
    subject: pickStr(parsed.subject ?? parsed.objet, presetBase.subject),
    previewText: pickStr(parsed.previewText ?? parsed.preview, presetBase.previewText || ''),
    headline: pickStr(parsed.headline ?? parsed.title ?? parsed.titre, presetBase.headline),
    heroImageUrl: pickStr(parsed.heroImageUrl ?? parsed.imageUrl, presetBase.heroImageUrl || ''),
    heroImageAlt: pickStr(parsed.heroImageAlt, presetBase.heroImageAlt || ''),
    heroImageLink: pickStr(parsed.heroImageLink, presetBase.heroImageLink || ''),
    introParagraph: pickStr(
      parsed.introParagraph ?? parsed.intro ?? parsed.body ?? parsed.message,
      presetBase.introParagraph
    ),
    showPromoSection,
    promoBadge: pickStr(parsed.promoBadge, presetBase.promoBadge || ''),
    promoCode,
    promoTitle,
    promoDescription: pickStr(parsed.promoDescription, presetBase.promoDescription || ''),
    promoExpiryText: pickStr(parsed.promoExpiryText, presetBase.promoExpiryText || ''),
    showProductsSection,
    productsSectionTitle: pickStr(
      parsed.productsSectionTitle,
      presetBase.productsSectionTitle || ''
    ),
    selectedProductIds,
    showHighlightsSection,
    highlightsTitle: pickStr(parsed.highlightsTitle, presetBase.highlightsTitle || ''),
    highlights,
    ctaLabel: pickStr(parsed.ctaLabel ?? parsed.ctaText, presetBase.ctaLabel),
    ctaUrl: pickStr(parsed.ctaUrl ?? parsed.ctaLink, presetBase.ctaUrl),
    closingNote: pickStr(parsed.closingNote ?? parsed.signature, presetBase.closingNote || ''),
    senderName: fallbackDraft.senderName,
    senderEmail: fallbackDraft.senderEmail,
    brevoListIds: fallbackDraft.brevoListIds,
    status: 'draft',
    createdAt: fallbackDraft.status === 'draft' ? fallbackDraft.createdAt : now,
    updatedAt: now,
  };

  return {
    campaign,
    senderName: typeof parsed.senderName === 'string' && parsed.senderName.trim() ? parsed.senderName.trim() : undefined,
    senderEmail: typeof parsed.senderEmail === 'string' && parsed.senderEmail.includes('@') ? parsed.senderEmail.trim() : undefined,
  };
}

