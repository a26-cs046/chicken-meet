import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { riceAddonPrice, riceOptions, sauceOptions } from '../../utils/menuCatalog';
import { formatRupiah } from '../../utils/formatUtils';
import { getCompanionRecommendations } from '../../services/menuService';

export default function CartScreen({
  cart,
  cartStats,
  catalogMenus = [],
  isStoreOpen = true,
  onBackToCatalog,
  onProceedToCheckout,
  onUpdateQty,
  onUpdateItemOptions,
  onRemoveItem,
  onClearCart,
  onQuickAddRecommendation
}) {
  const { totalQty, totalPrice, hasSpicyOrChicken } = cartStats;
  const [recommendationDrinks, setRecommendationDrinks] = useState([]);
  const [recommendationReason, setRecommendationReason] = useState(
    'Cocok buat redain pedas Mercon 🧊'
  );

  useEffect(() => {
    let isCancelled = false;
    if (!hasSpicyOrChicken || cart.length === 0) {
      setRecommendationDrinks([]);
      return undefined;
    }

    getCompanionRecommendations(cart, catalogMenus).then((result) => {
      if (!isCancelled) {
        setRecommendationDrinks(result.items || []);
        if (result.reason) {
          setRecommendationReason(result.reason);
        }
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [cart, catalogMenus, hasSpicyOrChicken]);

  if (cart.length === 0) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col animateFade">
        {/* Top Bar */}
        <div className="bg-white border-b border-stone-200/80 sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToCatalog}
              className="w-9 h-9 rounded-xl bg-stone-100 flex items-center justify-center text-charcoal font-bold hover:bg-stone-200 cursor-pointer"
            >
              ←
            </button>
            <h2 className="text-base sm:text-lg font-extrabold text-charcoal">Keranjang Belanja</h2>
          </div>
        </div>

        {/* Empty State */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
          <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200/80 shadow-card p-6 sm:p-8 text-center">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-50 border border-amber-200 flex items-center justify-center text-4xl mb-4">
              🛒
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-charcoal">
              Keranjang Masih Kosong
            </h3>
            <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-mercon text-xs font-bold leading-relaxed">
              ⚠ Keranjang masih kosong, silakan pilih menu terlebih dahulu
            </div>
            <button
              type="button"
              onClick={onBackToCatalog}
              className="mt-5 w-full py-3 rounded-xl bg-charcoal text-white text-xs font-extrabold hover:bg-stone-800 transition cursor-pointer"
            >
              ← Pilih Menu Sekarang
            </button>
            <button
              type="button"
              disabled
              className="mt-2.5 w-full py-3 rounded-xl bg-stone-200 text-stone-400 text-xs font-extrabold cursor-not-allowed"
            >
              Checkout (Dinonaktifkan — Keranjang Kosong)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col pb-24 lg:pb-10 animateFade">
      {/* Top Bar */}
      <div className="bg-white border-b border-stone-200/80 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToCatalog}
              className="w-9 h-9 rounded-xl bg-stone-100 flex items-center justify-center text-charcoal font-bold hover:bg-stone-200 cursor-pointer"
            >
              ←
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-charcoal leading-tight">
                Keranjang Belanja
              </h2>
              <p className="text-xs text-stone-500">{totalQty} item dipilih</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToCatalog}
              className="text-xs sm:text-sm font-extrabold text-mercon hover:underline cursor-pointer px-2 py-1.5"
            >
              + Tambah Menu
            </button>
            {onClearCart && (
              <button
                type="button"
                onClick={onClearCart}
                title="Kosongkan Keranjang"
                aria-label="Kosongkan Keranjang"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-red-50 text-mercon border border-red-200 hover:bg-mercon hover:text-white text-xs font-extrabold transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kosongkan</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Konten Keranjang: 1 Kolom Mobile, 2 Kolom Desktop */}
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kiri: Daftar Item Keranjang */}
        <div className="lg:col-span-7 space-y-3">
          {cart.map((item) => {
            const menuDef = catalogMenus.find((menu) => menu.id === item.menuId);
            const availableSauces = menuDef?.variants?.length ? menuDef.variants : sauceOptions;
            const availableRiceOptions = menuDef?.riceOptions?.length
              ? menuDef.riceOptions
              : riceOptions;
            const canSelectSauce = Boolean(menuDef?.hasSauce || item.sauce);
            const canToggleRice = Boolean(menuDef?.canAddRice || item.addRice);
            const canSelectRiceType = Boolean(menuDef?.hasRiceVariant || item.addRice);
            const activeRiceType = item.riceType || 'Nasi Putih';
            const unitPrice = item.basePrice + (item.addRice ? riceAddonPrice : 0);
            const subtotal = unitPrice * item.qty;

            return (
              <div
                key={item.uid}
                className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-card"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-3 min-w-0">
                    {menuDef?.imageUrl && (
                      <div className="w-12 h-12 rounded-xl bg-white border border-stone-200 overflow-hidden shrink-0">
                        <img
                          src={
                            (item.sauce && menuDef.variantImages?.[item.sauce]) || menuDef.imageUrl
                          }
                          alt={item.name}
                          className={`w-full h-full ${
                            menuDef.category === 'Minuman' ? 'object-contain p-0.5' : 'object-cover'
                          }`}
                        />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-sm sm:text-base font-extrabold text-charcoal">
                        {item.name}
                      </h4>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {item.sauce && (
                          <span className="px-2 py-0.5 rounded-md bg-red-50 text-mercon text-[11px] font-bold border border-red-200/60">
                            Saus: {item.sauce}
                          </span>
                        )}
                        {item.addRice && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 text-[11px] font-bold border border-amber-200">
                            + {activeRiceType}
                          </span>
                        )}
                        {!item.addRice && menuDef?.hasRiceVariant && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200">
                            {activeRiceType}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.uid)}
                    title="Hapus item"
                    aria-label={`Hapus ${item.name}`}
                    className="text-stone-400 hover:text-mercon text-xs font-bold p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {/* Kustomisasi Varian Saus, Jenis Nasi & Tambahan Nasi langsung di Keranjang */}
                {(canSelectSauce || canToggleRice || canSelectRiceType) && onUpdateItemOptions && (
                  <div className="mt-3 pt-3 border-t border-stone-100 space-y-2.5">
                    {canSelectSauce && (
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wide text-stone-400 mb-1.5">
                          Varian Saus / Bumbu
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {availableSauces.map((sauce) => {
                            const isSelected = item.sauce === sauce;
                            return (
                              <button
                                key={sauce}
                                type="button"
                                onClick={() => onUpdateItemOptions(item.uid, { sauce })}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-red-50 border-mercon text-mercon'
                                    : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
                                }`}
                              >
                                {sauce}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {canToggleRice && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateItemOptions(item.uid, { addRice: !item.addRice })
                        }
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                          item.addRice
                            ? 'bg-amber-50 border-ambercrispy text-charcoal'
                            : 'bg-stone-50/70 border-stone-200 text-stone-600 hover:border-stone-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-extrabold">
                          <span>+ Tambah Nasi</span>
                          <span className="font-mono text-[11px] text-flame">
                            +{formatRupiah(riceAddonPrice)}
                          </span>
                        </div>
                        <div
                          className={`w-9 h-5 rounded-full p-0.5 transition flex items-center shrink-0 ${
                            item.addRice ? 'bg-mercon' : 'bg-stone-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white shadow transform transition ${
                              item.addRice ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </div>
                      </button>
                    )}

                    {canSelectRiceType && (
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-wide text-stone-400 mb-1.5">
                          Pilihan Jenis Nasi
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {availableRiceOptions.map((riceOption) => {
                            const isSelected = activeRiceType === riceOption;
                            return (
                              <button
                                key={riceOption}
                                type="button"
                                onClick={() =>
                                  onUpdateItemOptions(item.uid, { riceType: riceOption })
                                }
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                                    : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
                                }`}
                              >
                                {riceOption}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between mt-3.5 pt-3 border-t border-stone-100">
                  <span className="font-mono text-sm sm:text-base font-extrabold text-charcoal">
                    {formatRupiah(subtotal)}
                  </span>
                  <div className="flex items-center gap-1 bg-stone-100 rounded-lg p-0.5 border border-stone-200">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.uid, -1)}
                      className="w-8 h-8 rounded-md bg-white text-charcoal font-extrabold text-xs shadow-sm hover:text-mercon cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-8 text-center font-mono text-xs font-extrabold">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.uid, 1)}
                      className="w-8 h-8 rounded-md bg-white text-charcoal font-extrabold text-xs shadow-sm hover:text-mercon cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Kanan: Rekomendasi Gen AI & Ringkasan Pembayaran (Sticky di Desktop) */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          {hasSpicyOrChicken && recommendationDrinks.length > 0 && (
            <div className="rounded-2xl bg-gradient-to-br from-amber-50 via-orange-50/70 to-red-50/50 border border-amber-300/80 p-4 space-y-3 shadow-card">
              <div>
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[10px] font-extrabold uppercase tracking-wide">
                  <span>Rekomendasi Pelengkap</span>
                </div>
                <p className="text-xs sm:text-sm font-extrabold text-charcoal mt-1.5">
                  {recommendationReason}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {recommendationDrinks.map((drink) => {
                  const alreadyInCart = cart.some((item) => item.menuId === drink.id);
                  return (
                    <div
                      key={drink.id}
                      className="bg-white rounded-xl p-3 border border-amber-200/80 flex items-center justify-between gap-2.5 shadow-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {drink.imageUrl ? (
                          <div className="w-11 h-11 rounded-lg bg-white border border-stone-200 overflow-hidden shrink-0">
                            <img
                              src={drink.imageUrl}
                              alt={drink.name}
                              className="w-full h-full object-contain p-0.5"
                            />
                          </div>
                        ) : (
                          <div
                            className={`w-10 h-10 rounded-lg bg-gradient-to-br ${drink.gradient} flex items-center justify-center text-lg shrink-0`}
                          >
                            {drink.emoji}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-extrabold text-charcoal truncate">
                            {drink.name}
                          </div>
                          <div className="font-mono text-xs font-bold text-mercon">
                            {formatRupiah(drink.price)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickAddRecommendation(drink.id)}
                        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                          alreadyInCart
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-mercon text-white hover:bg-red-700 shadow-sm'
                        }`}
                      >
                        {alreadyInCart ? '+ Tambah Lagi' : '+ Tambah'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Kartu Ringkasan Desktop */}
          <div className="hidden lg:block bg-white rounded-2xl border border-stone-200/80 shadow-card p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-charcoal">Ringkasan Belanja</h3>
            <div className="space-y-2 text-xs text-stone-600 border-b border-stone-100 pb-3">
              <div className="flex justify-between">
                <span>Jumlah Item</span>
                <span className="font-mono font-bold text-charcoal">{totalQty} item</span>
              </div>
              <div className="flex justify-between">
                <span>Pemesanan</span>
                <span className="font-bold text-emerald-700">Tanpa Login (Guest)</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-stone-600">Total Pembayaran</span>
              <span className="font-mono text-xl font-extrabold text-mercon">
                {formatRupiah(totalPrice)}
              </span>
            </div>
            <button
              type="button"
              disabled={!isStoreOpen}
              onClick={onProceedToCheckout}
              className={`w-full py-3.5 rounded-xl text-sm font-extrabold transition ${
                isStoreOpen
                  ? 'bg-mercon text-white shadow-md shadow-mercon/30 hover:bg-red-700 cursor-pointer'
                  : 'bg-stone-200 text-stone-500 cursor-not-allowed'
              }`}
            >
              {isStoreOpen ? 'Lanjut ke Checkout →' : 'Warung Sedang Tutup'}
            </button>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Checkout CTA (Khusus Mobile / Tablet) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-stone-200 z-20 space-y-2.5 shadow-lg">
        <div className="flex items-center justify-between text-sm">
          <span className="font-bold text-stone-600">Total Pembayaran</span>
          <span className="font-mono text-lg font-extrabold text-mercon">
            {formatRupiah(totalPrice)}
          </span>
        </div>
        <button
          type="button"
          disabled={!isStoreOpen}
          onClick={onProceedToCheckout}
          className={`w-full py-3.5 rounded-xl text-xs font-extrabold transition ${
            isStoreOpen
              ? 'bg-mercon text-white shadow-md shadow-mercon/30 hover:bg-red-700 cursor-pointer'
              : 'bg-stone-200 text-stone-500 cursor-not-allowed'
          }`}
        >
          {isStoreOpen ? 'Lanjut ke Checkout →' : 'Warung Sedang Tutup'}
        </button>
      </div>
    </div>
  );
}
