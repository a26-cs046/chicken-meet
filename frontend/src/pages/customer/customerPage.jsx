import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useOrderContext } from '../../context/orderContext';
import { searchCatalogMenus } from '../../services/menuService';
import { filterMenuItems } from '../../utils/fuzzySearch';
import { formatRupiah } from '../../utils/formatUtils';
import VariantBottomSheet from '../../components/variantBottomSheet';
import CatalogScreen from './catalogScreen';
import CartScreen from './cartScreen';
import CheckoutScreen from './checkoutScreen';

export default function CustomerPage() {
  const navigate = useNavigate();
  const {
    cart,
    cartStats,
    catalogMenus,
    isStoreOpen,
    isCatalogLoading,
    activeCustomerOrderCount,
    addCartItem,
    quickAddRecommendation,
    updateCartQty,
    updateCartItemOptions,
    removeCartItem,
    clearCart,
    submitCustomerOrder,
    showToast
  } = useOrderContext();

  const [activeScreen, setActiveScreen] = useState('catalog');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [filteredItems, setFilteredItems] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activeVariantItem, setActiveVariantItem] = useState(null);

  useEffect(() => {
    const cleanQuery = searchQuery.trim();
    if (!cleanQuery) {
      setFilteredItems(filterMenuItems(catalogMenus, '', selectedCategory));
      setIsSearching(false);
      return undefined;
    }

    let isCancelled = false;
    setIsSearching(true);

    const timer = window.setTimeout(async () => {
      const result = await searchCatalogMenus(cleanQuery, selectedCategory, catalogMenus);
      if (!isCancelled) {
        setFilteredItems(result.items);
        setIsSearching(false);
      }
    }, 250);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [catalogMenus, searchQuery, selectedCategory]);

  const navigateScreen = (screenName) => {
    setActiveScreen(screenName);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearFilter = () => {
    setSearchQuery('');
    setSelectedCategory('Semua');
  };

  const handleQuickAddMenu = (menuItem) => {
    if (!isStoreOpen) {
      showToast('Maaf, warung sedang tutup. Pemesanan sementara dinonaktifkan.', 'warning');
      return;
    }
    addCartItem(menuItem, {
      sauce: menuItem.hasSauce ? menuItem.variants?.[0] || 'Saus' : null,
      addRice: false,
      riceType: menuItem.hasRiceVariant ? menuItem.riceOptions?.[0] || 'Nasi Putih' : null,
      qty: 1
    });
  };

  const handleConfirmAddVariant = (menuItem, options) => {
    if (!isStoreOpen) {
      showToast('Maaf, warung sedang tutup. Pemesanan sementara dinonaktifkan.', 'warning');
      setActiveVariantItem(null);
      return;
    }
    addCartItem(menuItem, options);
    setActiveVariantItem(null);
  };

  const handleOrderNow = (menuItem, options) => {
    if (!isStoreOpen) {
      showToast('Maaf, warung sedang tutup. Pemesanan sementara dinonaktifkan.', 'warning');
      setActiveVariantItem(null);
      return;
    }
    addCartItem(menuItem, options);
    setActiveVariantItem(null);
    navigateScreen('checkout');
  };

  const handleCheckoutSubmit = async (payload) => {
    const createdOrder = await submitCustomerOrder(payload);
    if (createdOrder?.id) {
      navigate(`/order/${createdOrder.id}`);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      {/* Konten Utama Responsif */}
      <main className="flex-1 w-full">
        {activeScreen === 'catalog' && (
          <CatalogScreen
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onClearFilter={handleClearFilter}
            filteredItems={filteredItems}
            isLoading={isCatalogLoading || isSearching}
            isStoreOpen={isStoreOpen}
            totalQty={cartStats.totalQty}
            activeOrderCount={activeCustomerOrderCount}
            onOpenCart={() => navigateScreen('cart')}
            onSelectMenu={(item) => {
              if (!isStoreOpen) return;
              setActiveVariantItem(item);
            }}
            onQuickAddMenu={handleQuickAddMenu}
          />
        )}

        {activeScreen === 'cart' && (
          <CartScreen
            cart={cart}
            cartStats={cartStats}
            catalogMenus={catalogMenus}
            isStoreOpen={isStoreOpen}
            onBackToCatalog={() => navigateScreen('catalog')}
            onProceedToCheckout={() => {
              if (!isStoreOpen) {
                showToast('Maaf, warung sedang tutup. Pemesanan sementara dinonaktifkan.', 'warning');
                return;
              }
              navigateScreen('checkout');
            }}
            onUpdateQty={updateCartQty}
            onUpdateItemOptions={updateCartItemOptions}
            onRemoveItem={removeCartItem}
            onClearCart={clearCart}
            onQuickAddRecommendation={quickAddRecommendation}
          />
        )}

        {activeScreen === 'checkout' && (
          <CheckoutScreen
            cart={cart}
            catalogMenus={catalogMenus}
            isStoreOpen={isStoreOpen}
            totalPrice={cartStats.totalPrice}
            hasSpicyOrChicken={cartStats.hasSpicyOrChicken}
            onQuickAddRecommendation={quickAddRecommendation}
            onBackToCart={() => navigateScreen('cart')}
            onBackToCatalog={() => navigateScreen('catalog')}
            onSubmitSuccess={handleCheckoutSubmit}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Footer Ringkas + Tautan Akses Admin */}
      <footer className="border-t border-stone-200/80 bg-white/80 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500">
          <div className="text-center sm:text-left">
            <span className="font-bold text-charcoal">Warung Mercon &amp; Chicken Meet</span> • Jl.
            Warakas V Gg.2 No.120, Jakut
          </div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-stone-500 hover:text-mercon font-bold transition"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Portal Admin</span>
          </Link>
        </div>
      </footer>

      {/* Floating Bottom Cart Bar */}
      {activeScreen === 'catalog' && cartStats.totalQty > 0 && (
        <div className="fixed bottom-4 left-0 right-0 z-20 px-4 pointer-events-none">
          <div className="max-w-lg mx-auto pointer-events-auto bg-charcoal text-white rounded-2xl p-2 pl-4 shadow-xl shadow-charcoal/30 flex items-center justify-between gap-2 animateFade">
            <button
              type="button"
              onClick={() => navigateScreen('cart')}
              className="flex items-center gap-3 text-left flex-1 min-w-0 py-1.5 cursor-pointer"
            >
              <span className="w-8 h-8 rounded-lg bg-mercon font-mono text-xs font-extrabold flex items-center justify-center shrink-0">
                {cartStats.totalQty}
              </span>
              <div className="min-w-0">
                <div className="text-[10px] text-stone-400 font-semibold leading-none">
                  Keranjang ({cartStats.totalQty} item)
                </div>
                <div className="font-mono text-sm sm:text-base font-extrabold text-white mt-0.5 truncate">
                  {formatRupiah(cartStats.totalPrice)}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => navigateScreen('cart')}
                className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-stone-200 transition cursor-pointer"
              >
                Keranjang
              </button>
              <button
                type="button"
                disabled={!isStoreOpen}
                onClick={() => navigateScreen('checkout')}
                className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold shadow-sm transition ${
                  isStoreOpen
                    ? 'bg-mercon hover:bg-red-700 text-white cursor-pointer'
                    : 'bg-stone-600 text-stone-300 cursor-not-allowed'
                }`}
              >
                {isStoreOpen ? 'Checkout →' : 'Warung Tutup'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pilihan Varian */}
      <VariantBottomSheet
        item={activeVariantItem}
        onClose={() => setActiveVariantItem(null)}
        onConfirmAdd={handleConfirmAddVariant}
        onOrderNow={handleOrderNow}
      />
    </div>
  );
}
