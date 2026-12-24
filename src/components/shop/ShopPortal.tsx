import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Package,
  ShieldCheck,
} from 'lucide-react';
import {
  ContactPageSettings,
  HomePageSettings,
  MailClubPageSettings,
  ShopCartItem,
  ShopCustomerProfile,
  ShopLegalPageSlug,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProduct,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSubscription,
  ShopSupportTicket,
  ShopWishlistItem,
} from '../../types';
import { BVCloudBackupSnapshotData } from '../../utils/bvCloudBackupService';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { ShopTabRoute } from '../../utils/appRouter';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import { CHRISTMAS_PAGE_BG, FestivePineGarland } from '../common/ChristmasThemeDecor';
import { ShopCatalogFilter, ShopCatalogView } from './ShopCatalogView';
import { ShopCartAndCheckout } from './ShopCartAndCheckout';
import type { ShopBVTab } from './ShopAdminBV';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
const ShopAdminBV = lazyWithRetry(() =>
  import('./ShopAdminBV').then((m) => ({ default: m.ShopAdminBV }))
);
import { ShopNewsletterBlock } from './ShopNewsletterBlock';
import { ShopSlideCartDrawer } from './ShopSlideCartDrawer';
import { SantaWishlistModal } from './SantaWishlistModal';
import { WishlistAddedPopup, WishlistAddedPromptData } from './WishlistAddedPopup';
import {
  resolveVariantDisplayLabel,
  resolveVariantImageUrl,
} from '../../utils/illustrationVariants';
import { GiftCardModal } from './GiftCardModal';
import { GIFT_CARD_PRODUCT_ID, withGiftCardProduct } from '../../data/giftCardProduct';
import { isShopProductVisible } from '../../data/defaultShopSettings';
import { ShopPromoCode } from '../../types';
import { AdminBvButton, DirectEditToggleButton, DirectPageToolbar } from '../common/DirectEditPrimitives';

export interface ShopPortalProps {
  products: ShopProduct[];
  settings: ShopStoreSettings;
  homeSettings?: HomePageSettings;
  contactSettings?: ContactPageSettings;
  mailClubSettings?: MailClubPageSettings;
  orders: ShopOrder[];
  subscriptions?: ShopSubscription[];
  customers?: ShopCustomerProfile[];
  newsletterSubscribers?: ShopNewsletterSubscriber[];
  supportTickets?: ShopSupportTicket[];
  returnCases?: ShopReturnCase[];
  cart: ShopCartItem[];
  wishlist?: ShopWishlistItem[];
  activeTab: ShopTabRoute;
  selectedProductSlug: string | null;
  currentUserEmail: string;
  isSubscriber: boolean;
  isFirebaseAuthed: boolean;
  isWinterTheme?: boolean;
  bvOpenRequest?: { tab?: ShopBVTab; productId?: string | null; nonce: number } | null;
  onChangeTab: (tab: ShopTabRoute, productSlug?: string | null) => void;
  onAddToCart: (productId: string, variantId?: string, quantity?: number) => void;
  onAddBoxToCart?: (item: ShopCartItem, replaceCartLineId?: string) => void;
  onUpdateCartQty: (
    productId: string,
    variantId: string | undefined,
    quantity: number,
    cartLineId?: string
  ) => void;
  onRemoveFromCart: (
    productId: string,
    variantId: string | undefined,
    cartLineId?: string
  ) => void;
  onToggleWishlist?: (productId: string, variantId?: string) => void;
  onAddCartToWishlist?: () => void;
  onRemoveFromWishlist?: (productId: string, variantId?: string) => void;
  onOrderConfirmed: (order: ShopOrder, updatedProducts?: ShopProduct[]) => Promise<void> | void;
  onSaveProduct: (product: ShopProduct) => Promise<void> | void;
  onBulkImportProducts: (items: ShopProduct[]) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onSyncServerProducts?: (nextProducts: ShopProduct[]) => Promise<void> | void;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<void> | void;
  onSaveSubscription?: (sub: ShopSubscription) => Promise<void> | void;
  onDeleteSubscription?: (subId: string) => Promise<void> | void;
  onReloadSubscriptions?: () => Promise<void> | void;
  onSaveCustomer?: (customer: ShopCustomerProfile) => Promise<void> | void;
  onDeleteCustomerData?: (
    email: string,
    profile?: ShopCustomerProfile
  ) => Promise<{ emailSent: boolean; error?: string }>;
  onGiftCardCodesIssued?: (promoCodes: ShopPromoCode[]) => void;
  onSaveNewsletterSubscriber?: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
  onSaveSupportTicket?: (ticket: ShopSupportTicket) => Promise<void> | void;
  onDeleteSupportTicket?: (ticketId: string) => Promise<void> | void;
  onSaveReturnCase?: (rc: ShopReturnCase) => Promise<void> | void;
  onRestoreFromCloudBackup?: (
    snapshot: BVCloudBackupSnapshotData,
    onProgress?: (percent: number, label: string) => void
  ) => Promise<void>;
  allDocsWeightStats?: {
    totalBytes: number;
    totalImages: number;
    heavyImages: number;
    breakdown: {
      homeBytes: number;
      settingsBytes: number;
      productsBytes: number;
      gamesAndClubBytes: number;
    };
  };
  onOptimizeAllFirestoreDocs?: (
    onProgress?: (done: number, total: number, label: string, savedBytes: number) => void
  ) => Promise<{ updatedDocsCount: number; savedBytes: number; details: string[] }>;
  lastSyncTime?: number | null;
  isSyncingCloud?: boolean;
  isRestoringCloud?: boolean;
  onManualCloudSync?: () => Promise<void>;
  onManualCloudRestore?: () => Promise<void>;
  onExportGamesJson?: () => void;
  onImportGamesJson?: (file: File) => Promise<void>;
  onOpenAccount?: () => void;
  onOpenTracking?: () => void;
  onOpenRetraction?: () => void;
  onOpenLegalPage?: (slug: ShopLegalPageSlug) => void;
  onSwitchToHome: () => void;
  onSwitchToMailClub: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToGames: () => void;
  onSwitchToAdvent?: () => void;
  onSwitchToContact: () => void;
}

export const ShopPortal: React.FC<ShopPortalProps> = ({
  products,
  settings,
  homeSettings,
  contactSettings,
  mailClubSettings,
  orders,
  subscriptions = [],
  customers = [],
  newsletterSubscribers = [],
  supportTickets = [],
  returnCases = [],
  cart,
  wishlist = [],
  activeTab,
  selectedProductSlug,
  currentUserEmail,
  isSubscriber,
  isFirebaseAuthed,
  isWinterTheme = true,
  bvOpenRequest = null,
  onChangeTab,
  onAddToCart,
  onAddBoxToCart,
  onUpdateCartQty,
  onRemoveFromCart,
  onToggleWishlist,
  onAddCartToWishlist,
  onRemoveFromWishlist,
  onOrderConfirmed,
  onSaveProduct,
  onBulkImportProducts,
  onDeleteProduct,
  onSyncServerProducts,
  onSaveSettings,
  onUpdateOrder,
  onDeleteOrder,
  onSaveSubscription,
  onDeleteSubscription,
  onReloadSubscriptions,
  onSaveCustomer,
  onDeleteCustomerData,
  onGiftCardCodesIssued,
  onSaveNewsletterSubscriber,
  onSaveSupportTicket,
  onDeleteSupportTicket,
  onSaveReturnCase,
  onRestoreFromCloudBackup,
  allDocsWeightStats,
  onOptimizeAllFirestoreDocs,
  lastSyncTime = null,
  isSyncingCloud = false,
  isRestoringCloud = false,
  onManualCloudSync,
  onManualCloudRestore,
  onExportGamesJson,
  onImportGamesJson,
  onOpenAccount,
  onOpenTracking,
  onOpenRetraction,
  onOpenLegalPage,
  onSwitchToHome,
  onSwitchToMailClub,
  onSwitchToPostOffice,
  onSwitchToGames,
  onSwitchToAdvent,
  onSwitchToContact,
}) => {
  const isAdmin = isAdminEmail(currentUserEmail);
  const [bvInitialTab, setBvInitialTab] = useState<ShopBVTab>(bvOpenRequest?.tab || 'orders');
  const [bvInitialProductId, setBvInitialProductId] = useState<string | null>(bvOpenRequest?.productId || null);
  const [bvNavigationKey, setBvNavigationKey] = useState<number>(bvOpenRequest?.nonce || 0);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState<boolean>(false);
  const [isSantaWishlistOpen, setIsSantaWishlistOpen] = useState<boolean>(false);
  const [isGiftCardModalOpen, setIsGiftCardModalOpen] = useState<boolean>(false);
  const [santaInitialRecipientType, setSantaInitialRecipientType] = useState<'other' | 'self'>('other');
  const [wishlistAddedPrompt, setWishlistAddedPrompt] = useState<WishlistAddedPromptData | null>(null);
  const [lastAddedProductId, setLastAddedProductId] = useState<string | null>(null);
  const [editingBoxCartItem, setEditingBoxCartItem] = useState<ShopCartItem | null>(null);
  const [isCatalogDirectEditing, setIsCatalogDirectEditing] = useState<boolean>(false);
  const [savingCatalogCopy, setSavingCatalogCopy] = useState<boolean>(false);
  const [catalogCopyDraft, setCatalogCopyDraft] = useState(() => ({
    eyebrow: settings.catalogCopy?.eyebrow || '',
    heroTitle: settings.catalogCopy?.heroTitle || '',
    heroDescription: settings.catalogCopy?.heroDescription || '',
    giftCardButtonLabel: settings.catalogCopy?.giftCardButtonLabel || '',
  }));

  useEffect(() => {
    if (!isCatalogDirectEditing) {
      setCatalogCopyDraft({
        eyebrow: settings.catalogCopy?.eyebrow || '',
        heroTitle: settings.catalogCopy?.heroTitle || '',
        heroDescription: settings.catalogCopy?.heroDescription || '',
        giftCardButtonLabel: settings.catalogCopy?.giftCardButtonLabel || '',
      });
    }
  }, [settings.catalogCopy, isCatalogDirectEditing]);

  const productsWithGiftCard = useMemo(() => withGiftCardProduct(products), [products]);

  const openSantaMailbox = (mode: 'other' | 'self' = 'other') => {
    setWishlistAddedPrompt(null);
    setIsCartDrawerOpen(false);
    setSantaInitialRecipientType(mode);
    setIsSantaWishlistOpen(true);
  };

  const handleToggleWishlistWithPopup = (productId: string, variantId?: string) => {
    const alreadyWished = wishlist.some(
      (w) => w.productId === productId && (w.variantId || '') === (variantId || '')
    );
    onToggleWishlist?.(productId, variantId);
    if (!alreadyWished) {
      const prod = products.find((p) => p.id === productId);
      const variant =
        variantId && Array.isArray(prod?.variants)
          ? prod?.variants.find((v) => v.id === variantId)
          : undefined;
      setWishlistAddedPrompt({
        product: prod,
        variantLabel: variant
          ? resolveVariantDisplayLabel(variant, prod, products)
          : undefined,
        imageUrl: variant
          ? resolveVariantImageUrl(variant, prod, products)
          : prod?.imageUrl,
        addedCount: 1,
      });
    }
  };

  const handleAddCartToWishlistWithPopup = () => {
    const newItems = cart.filter(
      (c) =>
        !wishlist.some(
          (w) => w.productId === c.productId && (w.variantId || '') === (c.variantId || '')
        )
    );
    onAddCartToWishlist?.();
    const targetItem = newItems[0] || cart[0];
    if (targetItem) {
      const prod = products.find((p) => p.id === targetItem.productId);
      const variant =
        targetItem.variantId && Array.isArray(prod?.variants)
          ? prod?.variants.find((v) => v.id === targetItem.variantId)
          : undefined;
      setWishlistAddedPrompt({
        product: prod,
        variantLabel: variant
          ? resolveVariantDisplayLabel(variant, prod, products)
          : undefined,
        imageUrl: variant
          ? resolveVariantImageUrl(variant, prod, products)
          : prod?.imageUrl,
        addedCount: Math.max(1, newItems.length || cart.length),
      });
    }
  };

  const currentCustomerFirstName = useMemo(() => {
    const match = customers.find(
      (c) => c.email.toLowerCase() === (currentUserEmail || '').toLowerCase()
    );
    if (match?.firstName?.trim()) return match.firstName.trim();
    if (match?.fullName?.trim()) return match.fullName.trim().split(/\s+/)[0];
    return '';
  }, [customers, currentUserEmail]);

  const handleAddToCartWithDrawer = (productId: string, variantId?: string, quantity?: number) => {
    onAddToCart(productId, variantId, quantity);
    setLastAddedProductId(productId);
    setIsCartDrawerOpen(true);
  };

  const handleAddBoxToCartWithDrawer = (boxItem: ShopCartItem, replaceCartLineId?: string) => {
    if (onAddBoxToCart) {
      onAddBoxToCart(boxItem, replaceCartLineId);
    } else {
      onAddToCart(boxItem.productId, boxItem.variantId, boxItem.quantity);
    }
    setEditingBoxCartItem(null);
    setLastAddedProductId(boxItem.productId);
    setIsCartDrawerOpen(true);
  };

  const handleEditBoxCartItem = (cartItem: ShopCartItem) => {
    const prod = products.find((p) => p.id === cartItem.productId);
    if (!prod) return;
    setIsCartDrawerOpen(false);
    setEditingBoxCartItem(cartItem);
    onChangeTab('product', prod.slug || prod.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cartItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + Math.max(0, item.quantity || 0), 0),
    [cart]
  );

  const selectedProduct = useMemo(() => {
    if (activeTab !== 'product' || !selectedProductSlug) return null;
    const found =
      products.find(
        (p) =>
          p.slug === selectedProductSlug ||
          p.id === selectedProductSlug ||
          (Array.isArray(p.seo?.previousSlugs) && p.seo.previousSlugs.includes(selectedProductSlug))
      ) || null;
    if (!found) return null;
    if (!isAdmin && !isShopProductVisible(found)) return null;
    return found;
  }, [activeTab, selectedProductSlug, products, isAdmin]);

  // If a non-admin navigates to #bv, redirect cleanly to catalog
  useEffect(() => {
    if (activeTab === 'bv' && !isAdmin) {
      onChangeTab('all', null);
    }
  }, [activeTab, isAdmin, onChangeTab]);

  useEffect(() => {
    const handleOpenSlideCart = () => setIsCartDrawerOpen(true);
    (window as any).__onOpenSlideCart = handleOpenSlideCart;
    window.addEventListener('sk-open-slide-cart', handleOpenSlideCart);
    return () => {
      delete (window as any).__onOpenSlideCart;
      window.removeEventListener('sk-open-slide-cart', handleOpenSlideCart);
    };
  }, []);

  useEffect(() => {
    const openGiftCard = () => {
      (window as any).__pendingOpenGiftCard = false;
      setIsGiftCardModalOpen(true);
    };
    if ((window as any).__pendingOpenGiftCard) {
      openGiftCard();
    }
    window.addEventListener('sk-open-gift-card', openGiftCard);
    return () => window.removeEventListener('sk-open-gift-card', openGiftCard);
  }, []);

  useEffect(() => {
    const pendingBox = (window as any).__pendingEditBoxCartItem as ShopCartItem | undefined;
    if (pendingBox && activeTab === 'product') {
      (window as any).__pendingEditBoxCartItem = undefined;
      setEditingBoxCartItem(pendingBox);
    }
  }, [activeTab, selectedProductSlug]);

  useEffect(() => {
    if (!bvOpenRequest) return;
    setBvInitialTab(bvOpenRequest.tab || (bvOpenRequest.productId ? 'products' : 'orders'));
    setBvInitialProductId(bvOpenRequest.productId || null);
    setBvNavigationKey(bvOpenRequest.nonce);
  }, [bvOpenRequest?.nonce]);

  const openBVTab = (subTab: ShopBVTab = 'orders', productId: string | null = null) => {
    setBvInitialTab(productId ? 'products' : subTab);
    setBvInitialProductId(productId);
    setBvNavigationKey((k) => k + 1);
    onChangeTab('bv', null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const catalogFilter: ShopCatalogFilter =
    activeTab === 'collections_actuelles' ||
    activeTab === 'anciennes_collections' ||
    activeTab === 'hors_collections'
      ? activeTab
      : 'all';

  const isCatalogGrid =
    activeTab === 'all' ||
    activeTab === 'collections_actuelles' ||
    activeTab === 'anciennes_collections' ||
    activeTab === 'hors_collections';

  return (
    <div
      className={`min-h-screen font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip ${CHRISTMAS_PAGE_BG}`}
    >
      <OfficialShopHeader
        currentUserEmail={currentUserEmail}
        isSubscriber={isSubscriber}
        onOpenHome={onSwitchToHome}
        onOpenMailClub={onSwitchToMailClub}
        onOpenGames={onSwitchToGames}
        onOpenPostOffice={onSwitchToPostOffice}
        onOpenAdvent={onSwitchToAdvent}
        onOpenContact={onSwitchToContact}
        onOpenAccount={onOpenAccount}
        cartCount={cartItemsCount}
        onOpenShop={(tab) => onChangeTab(tab || 'all', null)}
        onOpenShopBV={() => onChangeTab('bv', null)}
        onOpenSlideCart={() => setIsCartDrawerOpen(true)}
      />

      {/* SOUS-MENU ÉDITORIAL UNIFIÉ (BOUTIQUE / COLLECTIONS / BV) */}
      {activeTab !== 'checkout' && activeTab !== 'bv' && (
        <div className="bg-white/95 border-b border-[#D4E0DC] font-postal-sans sticky top-0 z-30">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-3 lg:py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 lg:gap-8">
            <div className="flex items-center gap-2.5 min-w-0 flex-1 lg:flex-initial lg:shrink-0">
              <span className="font-editorial text-base sm:text-lg font-semibold text-[#21463A] truncate">
                Boutique
              </span>
              {activeTab !== 'all' && (
                <button
                  type="button"
                  onClick={() => onChangeTab('all', null)}
                  className="hidden sm:inline-flex items-center gap-1 text-xs text-[#5C534A] hover:text-[#B82E3D] transition-colors cursor-pointer"
                  title="Tous les produits"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Tous les produits</span>
                </button>
              )}
            </div>

            {isAdmin && (
              <div className="shrink-0 order-2 lg:order-3 flex items-center gap-2">
                {isCatalogGrid && !selectedProduct && (
                  <DirectEditToggleButton
                    editing={isCatalogDirectEditing}
                    onClick={() => {
                      if (isCatalogDirectEditing) {
                        setIsCatalogDirectEditing(false);
                      } else {
                        setCatalogCopyDraft({
                          eyebrow: settings.catalogCopy?.eyebrow || '',
                          heroTitle: settings.catalogCopy?.heroTitle || '',
                          heroDescription: settings.catalogCopy?.heroDescription || '',
                          giftCardButtonLabel: settings.catalogCopy?.giftCardButtonLabel || '',
                        });
                        setIsCatalogDirectEditing(true);
                      }
                    }}
                  />
                )}
                <AdminBvButton onClick={() => onChangeTab('bv', null)} />
              </div>
            )}

            <nav className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:min-w-0 flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-center gap-x-4 gap-y-2 sm:gap-x-6 pt-2.5 lg:pt-0 border-t border-[#D4E0DC]/70 lg:border-t-0 lg:overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium text-[#5C534A]">
              <button
                type="button"
                onClick={() => onChangeTab('all', null)}
                className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                  activeTab === 'all'
                    ? 'text-[#B82E3D] font-semibold border-b-2 border-[#B82E3D]'
                    : 'hover:text-[#21463A]'
                }`}
              >
                Tous les produits
              </button>
              <button
                type="button"
                onClick={() => onChangeTab('collections_actuelles', null)}
                className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                  activeTab === 'collections_actuelles'
                    ? 'text-[#B82E3D] font-semibold border-b-2 border-[#B82E3D]'
                    : 'hover:text-[#21463A]'
                }`}
              >
                Collections actuelles
              </button>
              <button
                type="button"
                onClick={() => onChangeTab('anciennes_collections', null)}
                className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                  activeTab === 'anciennes_collections'
                    ? 'text-[#B82E3D] font-semibold border-b-2 border-[#B82E3D]'
                    : 'hover:text-[#21463A]'
                }`}
              >
                Anciennes collections
              </button>
              <button
                type="button"
                onClick={() => onChangeTab('hors_collections', null)}
                className={`whitespace-nowrap shrink-0 cursor-pointer py-0.5 transition-colors ${
                  activeTab === 'hors_collections'
                    ? 'text-[#B82E3D] font-semibold border-b-2 border-[#B82E3D]'
                    : 'hover:text-[#21463A]'
                }`}
              >
                Hors collections
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Show garland only on pages without their own chalet header card */}
      {!isCatalogGrid && <FestivePineGarland />}

      {isAdmin && isCatalogGrid && !selectedProduct && isCatalogDirectEditing && (
        <DirectPageToolbar
          pageLabel="Boutique · Catalogue"
          isSaving={savingCatalogCopy}
          onCancel={() => {
            setIsCatalogDirectEditing(false);
            setCatalogCopyDraft({
              eyebrow: settings.catalogCopy?.eyebrow || '',
              heroTitle: settings.catalogCopy?.heroTitle || '',
              heroDescription: settings.catalogCopy?.heroDescription || '',
              giftCardButtonLabel: settings.catalogCopy?.giftCardButtonLabel || '',
            });
          }}
          onSave={async () => {
            setSavingCatalogCopy(true);
            try {
              await onSaveSettings({
                ...settings,
                catalogCopy: {
                  eyebrow: catalogCopyDraft.eyebrow.trim() || undefined,
                  heroTitle: catalogCopyDraft.heroTitle.trim() || undefined,
                  heroDescription: catalogCopyDraft.heroDescription.trim() || undefined,
                  giftCardButtonLabel: catalogCopyDraft.giftCardButtonLabel.trim() || undefined,
                },
                updatedAt: Date.now(),
              });
              setIsCatalogDirectEditing(false);
            } finally {
              setSavingCatalogCopy(false);
            }
          }}
          extraActions={
            <button
              type="button"
              onClick={() =>
                setCatalogCopyDraft({
                  eyebrow: '',
                  heroTitle: '',
                  heroDescription: '',
                  giftCardButtonLabel: '',
                })
              }
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-[#FAF6EE] border border-white/20 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Textes par défaut
            </button>
          }
        />
      )}

      {/* MAIN SHOP CONTENT */}
      <main className="flex-1 w-full">
        {activeTab === 'bv' && isAdmin ? (
          <Suspense
            fallback={
              <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm font-semibold text-[#5C534A]">
                Chargement du Bureau Admin…
              </div>
            }
          >
            <ShopAdminBV
              products={products}
              orders={orders}
              subscriptions={subscriptions}
              customers={customers}
              newsletterSubscribers={newsletterSubscribers}
              supportTickets={supportTickets}
              returnCases={returnCases}
              settings={settings}
              homeSettings={homeSettings}
              contactSettings={contactSettings}
              mailClubSettings={mailClubSettings}
              isFirebaseAuthed={isFirebaseAuthed}
              initialTab={bvInitialTab}
              initialProductId={bvInitialProductId}
              initialNavigationKey={bvNavigationKey}
              currentUserEmail={currentUserEmail || undefined}
              onSaveProduct={onSaveProduct}
              onBulkImportProducts={onBulkImportProducts}
              onDeleteProduct={onDeleteProduct}
              onSaveSettings={onSaveSettings}
              onUpdateOrder={onUpdateOrder}
              onDeleteOrder={onDeleteOrder}
              onSaveSubscription={onSaveSubscription}
              onDeleteSubscription={onDeleteSubscription}
              onReloadSubscriptions={onReloadSubscriptions}
              onSaveCustomer={onSaveCustomer}
              onDeleteCustomerData={onDeleteCustomerData}
              onSaveNewsletterSubscriber={onSaveNewsletterSubscriber}
              onSaveSupportTicket={onSaveSupportTicket}
              onDeleteSupportTicket={onDeleteSupportTicket}
              onSaveReturnCase={onSaveReturnCase}
              onRestoreFromCloudBackup={onRestoreFromCloudBackup}
              allDocsWeightStats={allDocsWeightStats}
              onOptimizeAllFirestoreDocs={onOptimizeAllFirestoreDocs}
              lastSyncTime={lastSyncTime}
              isSyncingCloud={isSyncingCloud}
              isRestoringCloud={isRestoringCloud}
              onManualCloudSync={onManualCloudSync}
              onManualCloudRestore={onManualCloudRestore}
              onExportGamesJson={onExportGamesJson}
              onImportGamesJson={onImportGamesJson}
              onSyncServerProducts={onSyncServerProducts}
              onPreviewProduct={(prod) => {
                onChangeTab('product', prod.slug || prod.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBackToShop={() => onChangeTab('all', null)}
            />
          </Suspense>
        ) : activeTab === 'cart' || activeTab === 'checkout' ? (
          <ShopCartAndCheckout
            mode={activeTab}
            cart={cart}
            wishlist={wishlist}
            products={productsWithGiftCard}
            settings={settings}
            orders={orders}
            customers={customers}
            prefillEmail={currentUserEmail}
            isAdmin={isAdmin}
            onUpdateQty={onUpdateCartQty}
            onRemoveItem={onRemoveFromCart}
            onEditBoxCartItem={handleEditBoxCartItem}
            onAddToCart={onAddToCart}
            onToggleWishlist={handleToggleWishlistWithPopup}
            onAddCartToWishlist={handleAddCartToWishlistWithPopup}
            onRemoveFromWishlist={onRemoveFromWishlist}
            onOpenSantaWishlist={() => {
              if (wishlist.length === 0 && cart.length > 0) {
                onAddCartToWishlist?.();
              }
              openSantaMailbox('other');
            }}
            onProceedToCheckout={() => onChangeTab('checkout', null)}
            onBackToCart={() => onChangeTab('cart', null)}
            onContinueShopping={() => onChangeTab('all', null)}
            onOrderConfirmed={onOrderConfirmed}
            onGiftCardCodesIssued={onGiftCardCodesIssued}
            onSaveCustomerProfile={onSaveCustomer}
            onSaveNewsletterSubscriber={onSaveNewsletterSubscriber}
            onOpenAccount={onOpenAccount}
            onOpenBV={(t) => openBVTab(t || 'orders')}
            onOpenLegalPage={onOpenLegalPage}
            onOpenTracking={onOpenTracking}
            onOpenRetraction={onOpenRetraction}
            onSaveSettings={onSaveSettings}
          />
        ) : (
          <ShopCatalogView
            products={products}
            settings={settings}
            flashSales={settings.flashSales || []}
            customCategories={settings.customCategories || []}
            orders={orders}
            wishlist={wishlist}
            editingBoxCartItem={editingBoxCartItem}
            currentUserEmail={currentUserEmail}
            currentUserName={
              customers.find((c) => c.email.toLowerCase() === (currentUserEmail || '').toLowerCase())?.fullName || ''
            }
            activeFilter={catalogFilter}
            selectedProduct={selectedProduct}
            currency={settings.currency || 'EUR'}
            isAdmin={isAdmin}
            isWinterTheme={isWinterTheme}
            directEditMode={isAdmin && isCatalogDirectEditing && !selectedProduct}
            catalogCopy={isCatalogDirectEditing ? catalogCopyDraft : settings.catalogCopy}
            onUpdateCatalogCopy={(patch) =>
              setCatalogCopyDraft((prev) => ({ ...prev, ...patch }))
            }
            onChangeFilter={(filter) => {
              setEditingBoxCartItem(null);
              onChangeTab(filter, null);
            }}
            onSelectProduct={(prod) => {
              setIsCatalogDirectEditing(false);
              if (!prod || prod.id !== editingBoxCartItem?.productId) {
                setEditingBoxCartItem(null);
              }
              onChangeTab(prod ? 'product' : catalogFilter, prod ? prod.slug || prod.id : null);
            }}
            onAddToCart={handleAddToCartWithDrawer}
            onAddBoxToCart={handleAddBoxToCartWithDrawer}
            onCancelEditBox={() => setEditingBoxCartItem(null)}
            onToggleWishlist={handleToggleWishlistWithPopup}
            onOpenGiftCard={() => setIsGiftCardModalOpen(true)}
            onOpenBV={(t, prodId) => openBVTab(t || 'products', prodId || null)}
            onOpenCart={() => setIsCartDrawerOpen(true)}
            onSaveProduct={onSaveProduct}
          />
        )}
      </main>

      {activeTab !== 'bv' && activeTab !== 'checkout' && (
        <ShopNewsletterBlock
          subscribers={newsletterSubscribers}
          currentUserEmail={currentUserEmail}
          settings={settings}
          isAdmin={isAdmin}
          onSaveSubscriber={onSaveNewsletterSubscriber}
          onSaveSettings={onSaveSettings}
          onOpenLegalPage={onOpenLegalPage}
        />
      )}

      <ShopSlideCartDrawer
        isOpen={isCartDrawerOpen}
        cart={cart}
        wishlist={wishlist}
        products={productsWithGiftCard}
        settings={settings}
        lastAddedProductId={lastAddedProductId}
        hideFloatingHandle={
          activeTab === 'bv' || activeTab === 'cart' || activeTab === 'checkout'
        }
        onOpen={() => setIsCartDrawerOpen(true)}
        onClose={() => setIsCartDrawerOpen(false)}
        onAddToCart={handleAddToCartWithDrawer}
        onUpdateQty={onUpdateCartQty}
        onRemoveItem={onRemoveFromCart}
        onEditBoxCartItem={handleEditBoxCartItem}
        onToggleWishlist={handleToggleWishlistWithPopup}
        onAddCartToWishlist={handleAddCartToWishlistWithPopup}
        onRemoveFromWishlist={onRemoveFromWishlist}
        onOpenSantaWishlist={() => {
          if (wishlist.length === 0 && cart.length > 0) {
            onAddCartToWishlist?.();
          }
          openSantaMailbox('other');
        }}
        onSelectProduct={(prod) => {
          if (prod.isGiftCard || prod.id === GIFT_CARD_PRODUCT_ID) {
            setIsCartDrawerOpen(false);
            setIsGiftCardModalOpen(true);
            return;
          }
          onChangeTab('product', prod.slug || prod.id);
        }}
        onOpenFullCart={() => onChangeTab('cart', null)}
        onProceedToCheckout={() => onChangeTab('checkout', null)}
      />

      <WishlistAddedPopup
        promptData={wishlistAddedPrompt}
        totalWishlistCount={wishlist.length}
        onClose={() => setWishlistAddedPrompt(null)}
        onSendToSanta={() => openSantaMailbox('other')}
        onSendToSelf={() => openSantaMailbox('self')}
      />

      <SantaWishlistModal
        isOpen={isSantaWishlistOpen}
        wishlist={wishlist}
        cart={cart}
        products={productsWithGiftCard}
        settings={settings}
        defaultFirstName={currentCustomerFirstName}
        defaultEmail={currentUserEmail}
        initialRecipientType={santaInitialRecipientType}
        onClose={() => setIsSantaWishlistOpen(false)}
        onRemoveWishlistItem={(productId, variantId) =>
          onRemoveFromWishlist?.(productId, variantId)
        }
        onAddCartToWishlist={() => onAddCartToWishlist?.()}
        onMoveWishlistToCart={(productId, variantId) => {
          onAddToCart(productId, variantId, 1);
        }}
      />

      <GiftCardModal
        isOpen={isGiftCardModalOpen}
        currency={settings.currency || 'EUR'}
        onClose={() => setIsGiftCardModalOpen(false)}
        onAddGiftCardToCart={(variantId, qty, goToCheckout) => {
          onAddToCart(GIFT_CARD_PRODUCT_ID, variantId, qty);
          setLastAddedProductId(GIFT_CARD_PRODUCT_ID);
          if (goToCheckout) {
            onChangeTab('checkout', null);
          } else {
            setIsCartDrawerOpen(true);
          }
        }}
      />

      <Footer />
      <ScrollToTopButton />
    </div>
  );
};
