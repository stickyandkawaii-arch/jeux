import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Package,
  ShieldCheck,
  ShoppingCart,
  User,
} from 'lucide-react';
import {
  ShopCartItem,
  ShopCustomerProfile,
  ShopLegalPageSlug,
  ShopNewsletterSubscriber,
  ShopOrder,
  ShopProduct,
  ShopReturnCase,
  ShopStoreSettings,
  ShopSupportTicket,
} from '../../types';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { ShopTabRoute } from '../../utils/appRouter';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import { CHRISTMAS_PAGE_BG, FestivePineGarland } from '../common/ChristmasThemeDecor';
import { ShopCatalogFilter, ShopCatalogView } from './ShopCatalogView';
import { ShopCartAndCheckout } from './ShopCartAndCheckout';
import { ShopAdminBV, ShopBVTab } from './ShopAdminBV';
import { ShopNewsletterBlock } from './ShopNewsletterBlock';

export interface ShopPortalProps {
  products: ShopProduct[];
  settings: ShopStoreSettings;
  orders: ShopOrder[];
  customers?: ShopCustomerProfile[];
  newsletterSubscribers?: ShopNewsletterSubscriber[];
  supportTickets?: ShopSupportTicket[];
  returnCases?: ShopReturnCase[];
  cart: ShopCartItem[];
  activeTab: ShopTabRoute;
  selectedProductSlug: string | null;
  currentUserEmail: string;
  isSubscriber: boolean;
  isFirebaseAuthed: boolean;
  isWinterTheme?: boolean;
  onChangeTab: (tab: ShopTabRoute, productSlug?: string | null) => void;
  onAddToCart: (productId: string, variantId?: string, quantity?: number) => void;
  onUpdateCartQty: (productId: string, variantId: string | undefined, quantity: number) => void;
  onRemoveFromCart: (productId: string, variantId: string | undefined) => void;
  onOrderConfirmed: (order: ShopOrder) => Promise<void> | void;
  onSaveProduct: (product: ShopProduct) => Promise<void> | void;
  onBulkImportProducts: (items: ShopProduct[]) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onSaveSettings: (next: ShopStoreSettings) => Promise<void> | void;
  onUpdateOrder: (orderId: string, updates: Partial<ShopOrder>) => Promise<void> | void;
  onDeleteOrder?: (orderId: string) => Promise<void> | void;
  onSaveCustomer?: (customer: ShopCustomerProfile) => Promise<void> | void;
  onSaveNewsletterSubscriber?: (sub: ShopNewsletterSubscriber) => Promise<void> | void;
  onSaveSupportTicket?: (ticket: ShopSupportTicket) => Promise<void> | void;
  onDeleteSupportTicket?: (ticketId: string) => Promise<void> | void;
  onSaveReturnCase?: (rc: ShopReturnCase) => Promise<void> | void;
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
  orders,
  customers = [],
  newsletterSubscribers = [],
  supportTickets = [],
  returnCases = [],
  cart,
  activeTab,
  selectedProductSlug,
  currentUserEmail,
  isSubscriber,
  isFirebaseAuthed,
  isWinterTheme = true,
  onChangeTab,
  onAddToCart,
  onUpdateCartQty,
  onRemoveFromCart,
  onOrderConfirmed,
  onSaveProduct,
  onBulkImportProducts,
  onDeleteProduct,
  onSaveSettings,
  onUpdateOrder,
  onDeleteOrder,
  onSaveCustomer,
  onSaveNewsletterSubscriber,
  onSaveSupportTicket,
  onDeleteSupportTicket,
  onSaveReturnCase,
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
  const [bvInitialTab, setBvInitialTab] = useState<ShopBVTab>('orders');

  const cartItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + Math.max(0, item.quantity || 0), 0),
    [cart]
  );

  const selectedProduct = useMemo(() => {
    if (activeTab !== 'product' || !selectedProductSlug) return null;
    return (
      products.find(
        (p) =>
          p.slug === selectedProductSlug ||
          p.id === selectedProductSlug ||
          (Array.isArray(p.seo?.previousSlugs) && p.seo.previousSlugs.includes(selectedProductSlug))
      ) || null
    );
  }, [activeTab, selectedProductSlug, products]);

  // If a non-admin navigates to #bv, redirect cleanly to catalog
  useEffect(() => {
    if (activeTab === 'bv' && !isAdmin) {
      onChangeTab('all', null);
    }
  }, [activeTab, isAdmin, onChangeTab]);

  const openBVTab = (subTab: ShopBVTab = 'orders') => {
    setBvInitialTab(subTab);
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
        onOpenShop={(tab) => onChangeTab(tab || 'all', null)}
      />

      {/* COMPACT UTILITY BAR SEAMLESS UNDER HEADER */}
      <div className="bg-white/95 backdrop-blur-sm border-b border-[#D4E0DC] sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            {!isCatalogGrid && (
              <button
                type="button"
                onClick={() => onChangeTab('all', null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#21463A] hover:text-[#B82E3D] hover:bg-[#EEF6F3] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Retour à la boutique</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenTracking && (
              <button
                type="button"
                onClick={onOpenTracking}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white text-[#5C534A] border border-[#E5DDD0] hover:border-[#C83E4D] hover:text-[#1E1B18] transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Package className="w-3.5 h-3.5 text-[#C83E4D]" />
                <span className="hidden sm:inline">Suivre ma commande</span>
              </button>
            )}

            {onOpenAccount && (
              <button
                type="button"
                onClick={onOpenAccount}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white text-[#5C534A] border border-[#D4E0DC] hover:border-[#B82E3D] hover:text-[#1E1B18] transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <User className="w-3.5 h-3.5 text-[#21463A]" />
                <span>{currentUserEmail ? 'Mon compte' : 'Connexion'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onChangeTab('cart', null)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums ${
                activeTab === 'cart' || activeTab === 'checkout'
                  ? 'bg-[#B82E3D] text-white border-[#B82E3D]'
                  : 'bg-white text-[#21463A] border-[#D4E0DC] hover:border-[#B82E3D]'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Panier ({cartItemsCount})</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openBVTab('orders')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'bv'
                    ? 'bg-[#21463A] text-white border-[#21463A]'
                    : 'bg-white text-[#21463A] border-[#D4E0DC] hover:border-[#21463A]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Bureau Admin (BV)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* GARLAND INTEGRATED DIRECTLY INTO THE CONTENT AREA BELOW (LIKE MENTIONS LÉGALES) */}
      <FestivePineGarland />

      {/* MAIN SHOP CONTENT */}
      <main className="flex-1 w-full">
        {activeTab === 'bv' && isAdmin ? (
          <ShopAdminBV
            products={products}
            orders={orders}
            customers={customers}
            newsletterSubscribers={newsletterSubscribers}
            supportTickets={supportTickets}
            returnCases={returnCases}
            settings={settings}
            isFirebaseAuthed={isFirebaseAuthed}
            initialTab={bvInitialTab}
            onSaveProduct={onSaveProduct}
            onBulkImportProducts={onBulkImportProducts}
            onDeleteProduct={onDeleteProduct}
            onSaveSettings={onSaveSettings}
            onUpdateOrder={onUpdateOrder}
            onDeleteOrder={onDeleteOrder}
            onSaveCustomer={onSaveCustomer}
            onSaveNewsletterSubscriber={onSaveNewsletterSubscriber}
            onSaveSupportTicket={onSaveSupportTicket}
            onDeleteSupportTicket={onDeleteSupportTicket}
            onSaveReturnCase={onSaveReturnCase}
            onBackToShop={() => onChangeTab('all', null)}
          />
        ) : activeTab === 'cart' || activeTab === 'checkout' ? (
          <ShopCartAndCheckout
            mode={activeTab}
            cart={cart}
            products={products}
            settings={settings}
            orders={orders}
            prefillEmail={currentUserEmail}
            isAdmin={isAdmin}
            onUpdateQty={onUpdateCartQty}
            onRemoveItem={onRemoveFromCart}
            onProceedToCheckout={() => onChangeTab('checkout', null)}
            onBackToCart={() => onChangeTab('cart', null)}
            onContinueShopping={() => onChangeTab('all', null)}
            onOrderConfirmed={onOrderConfirmed}
            onOpenBV={(t) => openBVTab(t || 'orders')}
            onOpenLegalPage={onOpenLegalPage}
            onOpenTracking={onOpenTracking}
            onOpenRetraction={onOpenRetraction}
          />
        ) : (
          <ShopCatalogView
            products={products}
            flashSales={settings.flashSales || []}
            activeFilter={catalogFilter}
            selectedProduct={selectedProduct}
            currency={settings.currency || 'EUR'}
            isAdmin={isAdmin}
            isWinterTheme={isWinterTheme}
            onChangeFilter={(filter) => onChangeTab(filter, null)}
            onSelectProduct={(prod) =>
              onChangeTab(prod ? 'product' : catalogFilter, prod ? prod.slug || prod.id : null)
            }
            onAddToCart={onAddToCart}
            onOpenBV={(t) => openBVTab(t || 'products')}
            onOpenCart={() => onChangeTab('cart', null)}
          />
        )}
      </main>

      {activeTab !== 'bv' && (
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

      <Footer />
      <ScrollToTopButton />
    </div>
  );
};
