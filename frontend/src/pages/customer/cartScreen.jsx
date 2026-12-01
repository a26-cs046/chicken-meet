import { riceAddonPrice } from '../../utils/menuCatalog';
import { formatRupiah } from '../../utils/formatUtils';

export default function CartScreen({
  cart,
  cartStats,
  catalogMenus = [],
  onBackToCatalog,
  onProceedToCheckout,
  onUpdateQty,
  onRemoveItem,
  onQuickAddRecommendation
}) {
  const { totalQty, totalPrice, hasSpicyOrChicken } = cartStats;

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

  const recommendationDrinks = ['M34', 'M30', 'M35']
    .map((id) => catalogMenus.find((item) => item.id === id && item.isAvailable !== false))
    .filter(Boolean);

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
          <button
            type="button"
            onClick={onBackToCatalog}
            className="text-xs sm:text-sm font-extrabold text-mercon hover:underline cursor-pointer"
          >
            + Tambah Menu
          </button>
        </div>
      </div>

      {/* Konten Keranjang: 1 Kolom Mobile, 2 Kolom Desktop */}
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kiri: Daftar Item Keranjang */}
        <div className="lg:col-span-7 space-y-3">
          {cart.map((item) => {
            const unitPrice = item.basePrice + (item.addRice ? riceAddonPrice : 0);
            const subtotal = unitPrice * item.qty;

            return (
              <div
                key={item.uid}
                className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm sm:text-base font-extrabold text-charcoal">
                      {item.name}
                    </h4>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {item.sauce && (
                        <span className="px-2 py-0.5 rounded-md bg-red-50 text-mercon text-[11px] font-bold border border-red-200/60">
                          Saus: {item.sauce}
                        </span>
                      )}
                      {item.addRice && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 text-[11px] font-bold border border-amber-200">
                          + Nasi
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.uid)}
                    title="Hapus"
                    className="text-stone-400 hover:text-mercon text-xs font-bold p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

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
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-extrabold uppercase tracking-wide">
                  <span>✨ Rekomendasi Menu Pendamping (Gen AI)</span>
                </div>
                <p className="text-xs sm:text-sm font-extrabold text-charcoal mt-1.5">
                  Cocok buat redain pedas Mercon 🧊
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
                        <div
                          className={`w-10 h-10 rounded-lg bg-gradient-to-br ${drink.gradient} flex items-center justify-center text-lg shrink-0`}
                        >
                          {drink.emoji}
                        </div>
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
              onClick={onProceedToCheckout}
              className="w-full py-3.5 rounded-xl bg-mercon text-white text-sm font-extrabold shadow-md shadow-mercon/30 hover:bg-red-700 transition cursor-pointer"
            >
              Lanjut ke Checkout →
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
          onClick={onProceedToCheckout}
          className="w-full py-3.5 rounded-xl bg-mercon text-white text-xs font-extrabold shadow-md shadow-mercon/30 hover:bg-red-700 transition cursor-pointer"
        >
          Lanjut ke Checkout →
        </button>
      </div>
    </div>
  );
}
