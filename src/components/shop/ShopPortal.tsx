import React, { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import {
  ShopCartItem,
  ShopOrder,
  ShopProduct,
  ShopStoreSettings,
} from '../../types';
import { isAdminEmail } from '../../utils/categoriesAndUrls';
import { ShopTabRoute } from '../../utils/appRouter';
import { OfficialShopHeader } from '../OfficialShopHeader';
import { Footer } from '../Footer';
import { ScrollToTopButton } from '../ScrollToTopButton';
import { ShopCatalogFilter, ShopCatalogView } from './ShopCatalogView';
import { ShopCartAndCheckout } from './ShopCartAndCheckout';
import { ShopAdminBV, ShopBVTab } from './ShopAdminBV';

export interface ShopPortalProps {
  products: ShopProduct[];
  settings: ShopStoreSettings;
  orders: ShopOrder[];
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
  onSwitchToHome: () => void;
  onSwitchToMailClub: () => void;
  onSwitchToPostOffice: () => void;
  onSwitchToGames: () => void;
  onSwitchToAdvent?: () => void;
  onSwitchToContact: () => void;
  onAdminAccess?: () => void;
}

export const ShopPortal: React.FC<ShopPortalProps> = ({
  products,
  settings,
  orders,
  cart,
  activeTab,
  selectedProductSlug,
  currentUserEmail,
  isSubscriber,
  isFirebaseAuthed,
  isWinterTheme = false,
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
  onSwitchToHome,
  onSwitchToMailClub,
  onSwitchToPostOffice,
  onSwitchToGames,
  onSwitchToAdvent,
  onSwitchToContact,
  onAdminAccess,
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
        (p) => p.slug === selectedProductSlug || p.id === selectedProductSlug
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

  return (
    <div
      className={`min-h-screen font-postal-sans text-[#1E1B18] flex flex-col overflow-x-clip ${
        isWinterTheme
          ? 'bg-gradient-to-b from-[#EDF4F8] via-[#FAF6F4] to-[#F6EFE9]'
          : 'bg-[#F5EEFE]'
      }`}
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
      />

      {/* BOUTIQUE & ADMIN SUB-MENU BAR */}
      <div className="bg-[#FAF7F2] border-b border-[#E5DDD0] sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2" aria-label="Navigation boutique">
            {(
              [
                { id: 'all', label: 'Tous les produits' },
                { id: 'collections_actuelles', label: 'Collections actuelles' },
                { id: 'anciennes_collections', label: 'Anciennes collections' },
                { id: 'hors_collections', label: 'Hors collections' },
              ] as { id: ShopTabRoute; label: string }[]
            ).map((navItem) => {
              const isCurrent =
                activeTab === navItem.id ||
                (activeTab === 'product' && selectedProduct?.category === navItem.id);
              return (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => onChangeTab(navItem.id, null)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isCurrent
                      ? 'bg-[#C83E4D] text-white'
                      : 'text-[#5C534A] hover:text-[#1E1B18] hover:bg-white'
                  }`}
                >
                  {navItem.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={onSwitchToContact}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#5C534A] hover:text-[#1E1B18] hover:bg-white transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5 text-[#C83E4D]" />
              <span>Contact</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onChangeTab('cart', null)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums ${
                activeTab === 'cart' || activeTab === 'checkout'
                  ? 'bg-[#C83E4D] text-white border-[#C83E4D]'
                  : 'bg-white text-[#1E1B18] border-[#D6CEC2] hover:border-[#C83E4D]'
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
                    ? 'bg-[#1E1B18] text-white border-[#1E1B18]'
                    : 'bg-white text-[#532989] border-[#D6CEC2] hover:border-[#532989]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Bureau Admin (BV)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* MAIN SHOP CONTENT */}
      <main className="flex-1 w-full">
        {activeTab === 'bv' && isAdmin ? (
          <ShopAdminBV
            products={products}
            orders={orders}
            settings={settings}
            isFirebaseAuthed={isFirebaseAuthed}
            initialTab={bvInitialTab}
            onSaveProduct={onSaveProduct}
            onBulkImportProducts={onBulkImportProducts}
            onDeleteProduct={onDeleteProduct}
            onSaveSettings={onSaveSettings}
            onUpdateOrder={onUpdateOrder}
            onDeleteOrder={onDeleteOrder}
            onBackToShop={() => onChangeTab('all', null)}
          />
        ) : activeTab === 'cart' || activeTab === 'checkout' ? (
          <ShopCartAndCheckout
            mode={activeTab}
            cart={cart}
            products={products}
            settings={settings}
            prefillEmail={currentUserEmail}
            isAdmin={isAdmin}
            onUpdateQty={onUpdateCartQty}
            onRemoveItem={onRemoveFromCart}
            onProceedToCheckout={() => onChangeTab('checkout', null)}
            onBackToCart={() => onChangeTab('cart', null)}
            onContinueShopping={() => onChangeTab('all', null)}
            onOrderConfirmed={onOrderConfirmed}
            onOpenBV={(t) => openBVTab(t || 'orders')}
          />
        ) : (
          <ShopCatalogView
            products={products}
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

      <Footer onAdminClick={onAdminAccess} />
      <ScrollToTopButton />
    </div>
  );
};
