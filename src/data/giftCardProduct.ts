import { ShopProduct, ShopProductVariant } from '../types';

export const GIFT_CARD_PRODUCT_ID = 'sticky_gift_card';
export const GIFT_CARD_AMOUNTS_CENTS = [1000, 1500, 2000, 3000, 5000] as const;
export type GiftCardAmountCents = (typeof GIFT_CARD_AMOUNTS_CENTS)[number];

export const GIFT_CARD_VARIANTS: ShopProductVariant[] = GIFT_CARD_AMOUNTS_CENTS.map((cents) => {
  const euros = cents / 100;
  return {
    id: `gc_${euros}`,
    label: `Carte cadeau ${euros} €`,
    priceCents: cents,
    stock: 9999,
    sku: `KDO-${euros}EUR`,
    weightGrams: 0,
  };
});

export const GIFT_CARD_PRODUCT: ShopProduct = {
  id: GIFT_CARD_PRODUCT_ID,
  slug: 'carte-cadeau-sticky-kawaii',
  sku: 'CARTE-CADEAU',
  name: 'Carte Cadeau Sticky & Kawaii',
  collectionName: 'Cartes Cadeaux',
  shortDescription:
    'Offre une carte cadeau de 10 €, 15 €, 20 €, 30 € ou 50 € valable 1 an sur toute la boutique. Envoi automatique par e-mail avec code nominatif.',
  description:
    'Fais plaisir à coup sûr avec la Carte Cadeau officielle Sticky & Kawaii ! Choisis le montant (10 €, 15 €, 20 €, 30 € ou 50 €), renseigne l’adresse e-mail de la personne à qui tu l’offres au moment du paiement, et un code cadeau personnel valable 1 an lui sera envoyé directement par e-mail dès validation de la commande.',
  category: 'hors_collections',
  status: 'active',
  priceCents: 2000,
  imageUrl: '/assets/images/sticky_kawaii_original_chibi_logo_1796849917734.jpg',
  imageAlt: 'Carte Cadeau Sticky & Kawaii',
  weightGrams: 0,
  stock: 9999,
  isGiftCard: true,
  variants: GIFT_CARD_VARIANTS,
  createdAt: 1735689600000,
  updatedAt: 1735689600000,
};

export function isGiftCardProductId(productId?: string | null): boolean {
  return productId === GIFT_CARD_PRODUCT_ID;
}

export function getGiftCardVariantIdForAmount(amountCents: number): string {
  const matched = GIFT_CARD_VARIANTS.find((v) => v.priceCents === amountCents);
  return matched ? matched.id : 'gc_20';
}

export function withGiftCardProduct(products: ShopProduct[]): ShopProduct[] {
  if (products.some((p) => p.id === GIFT_CARD_PRODUCT_ID)) return products;
  return [...products, GIFT_CARD_PRODUCT];
}
