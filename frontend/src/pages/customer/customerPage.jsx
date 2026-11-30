import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useOrderContext } from '../../context/orderContext';
import { menuItems } from '../../utils/menuCatalog';
import { filterMenuItems } from '../../utils/fuzzySearch';
import { formatRupiah } from '../../utils/formatUtils';
import VariantBottomSheet from '../../components/variantBottomSheet';
import CatalogScreen from './catalogScreen';
import CartScreen from './cartScreen';
import CheckoutScreen from './checkoutScreen';
import ConfirmationScreen from './confirmationScreen';

export default function CustomerPage() {
  const navigate = useNavigate();
  const {
    cart,
    cartStats,
    orders,
    activeCustomerOrderCount,
    latestOrderId,
    addCartItem,
    quickAddRecommendation,
    updateCartQty,
    removeCartItem,
    submitCustomerOrder,
    showToast
  } = useOrderContext();

  const [activeScreen, setActiveScreen] = useState('catalog');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [activeVariantItem, setActiveVariantItem] = useState(null);

  const filteredItems = useMemo(
    () => filterMenuItems(menuItems, searchQuery, selectedCategory),
    [searchQuery, selectedCategory]
  );

  const latestOrder = useMemo(
    () => orders.find((order) => order.id === latestOrderId) || orders[0],
    [orders, latestOrderId]
  );

  const navigateScreen = (screenName) => {
    setActiveScreen(screenName);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearFilter = () => {
    setSearchQuery('');
    setSelectedCategory('Semua');
  };

  const handleConfirmAddVariant = (menuItem, options) => {
    addCartItem(menuItem, options);
    setActiveVariantItem(null);
  };

  const handleCheckoutSubmit = (payload) => {
    const createdOrder = submitCustomerOrder(payload);
    navigate(`/order/${createdOrder.id}`);
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      {/* Konten Utama Responsif (Full Width di Mobile, Container Lebar di Desktop) */}
      <main className="flex-1 w-full">
        {activeScreen === 'catalog' && (
          <CatalogScreen
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            onClearFilter={handleClearFilter}
            filteredItems={filteredItems}
            totalQty={cartStats.totalQty}
            activeOrderCount={activeCustomerOrderCount}
            onOpenCart={() => navigateScreen('cart')}
            onSelectMenu={(item) => setActiveVariantItem(item)}
          />
        )}

        {activeScreen === 'cart' && (
          <CartScreen
            cart={cart}
            cartStats={cartStats}
            onBackToCatalog={() => navigateScreen('catalog')}
            onProceedToCheckout={() => navigateScreen('checkout')}
            onUpdateQty={updateCartQty}
            onRemoveItem={removeCartItem}
            onQuickAddRecommendation={quickAddRecommendation}
          />
        )}

        {activeScreen === 'checkout' && (
          <CheckoutScreen
            cart={cart}
            totalPrice={cartStats.totalPrice}
            onBackToCart={() => navigateScreen('cart')}
            onBackToCatalog={() => navigateScreen('catalog')}
            onSubmitSuccess={handleCheckoutSubmit}
            onShowToast={showToast}
          />
        )}

        {activeScreen === 'confirmation' && (
          <ConfirmationScreen
            order={latestOrder}
            onNewOrder={() => navigateScreen('catalog')}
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

      {/* Floating Bottom Cart Bar (Responsif di Mobile & Desktop) */}
      {activeScreen === 'catalog' && cartStats.totalQty > 0 && (
        <div className="fixed bottom-4 left-0 right-0 z-20 px-4 pointer-events-none">
          <div className="max-w-lg mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => navigateScreen('cart')}
              className="w-full bg-charcoal text-white rounded-2xl px-4 sm:px-5 py-3.5 shadow-xl shadow-charcoal/30 flex items-center justify-between hover:bg-stone-800 transition animateFade cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-mercon font-mono text-xs font-extrabold flex items-center justify-center">
                  {cartStats.totalQty}
                </span>
                <div className="text-left">
                  <div className="text-[10px] text-stone-400 font-semibold leading-none">
                    Total Keranjang
                  </div>
                  <div className="font-mono text-sm sm:text-base font-extrabold text-white mt-0.5">
                    {formatRupiah(cartStats.totalPrice)}
                  </div>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-ambercrispy">
                <span>Lihat Keranjang</span>
                <span>→</span>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Modal Pilihan Varian (Bottom Sheet di Mobile, Dialog di Desktop) */}
      <VariantBottomSheet
        item={activeVariantItem}
        onClose={() => setActiveVariantItem(null)}
        onConfirmAdd={handleConfirmAddVariant}
      />
    </div>
  );
}
