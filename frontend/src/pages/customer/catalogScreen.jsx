import { Link } from 'react-router-dom';
import { ClipboardList, Search, ShieldCheck, ShoppingCart } from 'lucide-react';
import { categoryOptions } from '../../utils/menuCatalog';
import { formatRupiah } from '../../utils/formatUtils';

export default function CatalogScreen({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  onClearFilter,
  filteredItems,
  isLoading = false,
  isStoreOpen = true,
  totalQty,
  activeOrderCount = 0,
  onOpenCart,
  onSelectMenu,
  onQuickAddMenu
}) {
  const trimmedQuery = searchQuery.trim();

  return (
    <div className="pb-28 animateFade">
      {/* Brand Hero Header dengan Foto Kuliner (Responsif Mobile -> Desktop) */}
      <header className="bg-charcoal text-white relative overflow-hidden">
        <img
          src="/images/heroBanner.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-right sm:object-center scale-[1.01] pointer-events-none select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-charcoal/90 via-charcoal/70 to-charcoal/45 sm:from-charcoal/85 sm:via-charcoal/55 sm:to-charcoal/20 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal/70 via-transparent to-mercon/15 pointer-events-none" />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6 sm:py-9 relative z-10">
          {/* Baris Atas: Logo + Aksi di mobile (judul & deskripsi full-width di bawahnya), sejajar di desktop */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
            {/* Mobile Top Bar: Logo + Status di kiri, Tombol Aksi di kanan */}
            <div className="flex items-center justify-between gap-2 sm:hidden">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/images/chickenMeetLogo.jpg"
                  alt="Logo Warung Mercon Chicken Meet"
                  className="w-11 h-11 rounded-full object-cover bg-white p-0.5 shadow-md ring-2 ring-white/40 shrink-0"
                />
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/30 backdrop-blur-sm text-[10px] font-bold truncate">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isStoreOpen ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'
                    }`}
                  />
                  <span className="truncate">
                    {isStoreOpen ? 'Buka • Tanpa Login' : 'Warung Tutup'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Link
                  to="/orders"
                  aria-label="Pesanan Saya"
                  className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl bg-black/25 hover:bg-black/35 backdrop-blur-sm border border-white/20 text-white transition"
                >
                  <ClipboardList className="w-4 h-4 shrink-0" />
                  {activeOrderCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-ambercrispy text-charcoal font-mono text-[10px] font-extrabold flex items-center justify-center">
                      {activeOrderCount}
                    </span>
                  )}
                </Link>

                <Link
                  to="/admin"
                  aria-label="Portal Admin"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-black/25 hover:bg-black/35 backdrop-blur-sm border border-white/20 text-white transition"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                </Link>

                <button
                  type="button"
                  onClick={onOpenCart}
                  aria-label="Buka Keranjang"
                  className="relative w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm border border-white/25 flex items-center justify-center hover:bg-white/30 transition cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4 text-white" strokeWidth={2.2} />
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-charcoal text-ambercrispy font-mono text-[10px] font-extrabold flex items-center justify-center border border-white/20">
                    {totalQty}
                  </span>
                </button>
              </div>
            </div>

            {/* Brand Info: Full-width ke samping di mobile, berdampingan dengan logo di desktop */}
            <div className="flex items-center gap-4 min-w-0 w-full sm:w-auto">
              <img
                src="/images/chickenMeetLogo.jpg"
                alt="Logo Warung Mercon Chicken Meet"
                className="hidden sm:block w-16 h-16 rounded-full object-cover bg-white p-0.5 shadow-md ring-2 ring-white/40 shrink-0"
              />
              <div className="min-w-0 w-full">
                <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/25 backdrop-blur-sm text-[11px] font-bold mb-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isStoreOpen ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'
                    }`}
                  />
                  <span>
                    {isStoreOpen ? 'Buka • Pesan Tanpa Login' : 'Warung Sedang Tutup'}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold leading-tight tracking-tight">
                  Warung Mercon &amp; Chicken Meet
                </h1>
                <p className="text-xs sm:text-sm text-white/90 mt-1 leading-relaxed">
                  Pedas nampol, pesan langsung dari meja atau bungkus — struk otomatis masuk dapur!
                </p>
              </div>
            </div>

            {/* Desktop Action Buttons */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <Link
                to="/orders"
                aria-label="Pesanan Saya"
                className="relative inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-black/20 hover:bg-black/30 backdrop-blur-sm border border-white/20 text-white text-xs font-extrabold transition"
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span>Pesanan Saya</span>
                {activeOrderCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-ambercrispy text-charcoal font-mono text-[10px] font-extrabold flex items-center justify-center">
                    {activeOrderCount}
                  </span>
                )}
              </Link>

              <Link
                to="/admin"
                aria-label="Portal Admin"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-black/20 hover:bg-black/30 backdrop-blur-sm border border-white/20 text-white text-xs font-extrabold transition"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline">Admin</span>
              </Link>

              <button
                type="button"
                onClick={onOpenCart}
                aria-label="Buka Keranjang"
                className="relative h-11 px-4 rounded-xl bg-white/20 backdrop-blur-sm border border-white/25 flex items-center justify-center gap-2 hover:bg-white/30 transition cursor-pointer"
              >
                <ShoppingCart className="w-5 h-5 text-white" strokeWidth={2.2} />
                <span className="hidden md:inline text-xs font-extrabold text-white">
                  Keranjang
                </span>
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-charcoal text-ambercrispy font-mono text-[10px] font-extrabold flex items-center justify-center border border-white/20">
                  {totalQty}
                </span>
              </button>
            </div>
          </div>

          {/* Kotak Pencarian Menu */}
          <div className="mt-5 max-w-2xl">
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 sm:w-5 sm:h-5 text-stone-400 absolute left-3.5 sm:left-4 pointer-events-none"
                strokeWidth={2.3}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Cari menu (ceker, sayap, wings, minuman)..."
                className="w-full pl-10 sm:pl-12 pr-4 py-2.5 sm:py-3 rounded-xl bg-white text-charcoal text-xs sm:text-sm font-semibold placeholder:text-stone-400 shadow-md focus:outline-none focus:ring-2 focus:ring-ambercrispy"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Sticky Category Filter Bar */}
      <div className="bg-cream/95 backdrop-blur-md sticky top-0 z-10 border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto noScrollbar">
            {categoryOptions.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onSelectCategory(category)}
                  className={`shrink-0 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-charcoal text-white shadow-sm'
                      : 'bg-white text-stone-600 border border-stone-200 hover:border-mercon/40 hover:text-charcoal'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <span className="hidden md:inline-block text-xs font-semibold text-stone-500 shrink-0">
            Menampilkan <strong className="text-charcoal">{filteredItems.length}</strong> menu
          </span>
        </div>
      </div>

      {/* Konten Katalog Menu (Grid 1 Kolom Mobile, 2 Kolom Tablet, 3 Kolom Desktop) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-4">
        {!isStoreOpen && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-center sm:text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
            <div>
              <div className="text-sm font-extrabold text-mercon">
                🔴 Warung Sedang Tutup
              </div>
              <p className="text-xs text-stone-600 mt-0.5">
                Kamu tetap bisa melihat daftar menu, namun pemesanan sementara dinonaktifkan sampai
                warung buka kembali.
              </p>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-card flex items-center gap-3.5 animate-pulse"
              >
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-stone-200 shrink-0" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-3 w-16 bg-stone-200 rounded" />
                  <div className="h-4 w-3/4 bg-stone-200 rounded" />
                  <div className="h-3 w-full bg-stone-100 rounded" />
                  <div className="flex items-center justify-between pt-1">
                    <div className="h-4 w-20 bg-stone-200 rounded" />
                    <div className="h-7 w-16 bg-stone-200 rounded-lg" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="max-w-md mx-auto bg-white rounded-2xl border border-stone-200 p-8 text-center my-8 shadow-card">
            <div className="text-4xl mb-2">🔍</div>
            <div className="text-base font-extrabold text-charcoal">
              Menu &ldquo;{trimmedQuery}&rdquo; tidak ditemukan
            </div>
            <p className="text-xs sm:text-sm text-stone-500 mt-1">
              Coba kata kunci lain seperti &ldquo;sayap&rdquo;, &ldquo;ceker&rdquo;, atau
              &ldquo;wings&rdquo;.
            </p>
            <button
              type="button"
              onClick={onClearFilter}
              className="mt-4 px-5 py-2.5 rounded-xl bg-mercon text-white text-xs font-bold hover:bg-red-700 transition cursor-pointer"
            >
              Reset Pencarian
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
            {filteredItems.map((item) => {
              const isSoldOut = item.isAvailable === false;
              const isDisabled = isSoldOut || !isStoreOpen;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={isDisabled ? -1 : 0}
                  aria-disabled={isDisabled}
                  onClick={() => {
                    if (!isDisabled) onSelectMenu(item);
                  }}
                  onKeyDown={(event) => {
                    if (!isDisabled && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault();
                      onSelectMenu(item);
                    }
                  }}
                  className={`bg-white rounded-2xl p-3.5 sm:p-4 border border-stone-200/80 shadow-card transition flex items-center gap-3.5 ${
                    isDisabled
                      ? 'opacity-65 grayscale-[25%] cursor-not-allowed'
                      : 'hover:border-mercon/45 hover:shadow-md cursor-pointer active:scale-[0.99]'
                  }`}
                >
                  {/* Thumbnail Visual Menu */}
                  <div
                    className={`w-20 h-20 sm:w-24 sm:h-24 rounded-xl shrink-0 relative overflow-hidden ${
                      item.imageUrl
                        ? 'bg-white border border-stone-200/80 shadow-xs'
                        : `bg-gradient-to-br ${item.gradient} flex flex-col items-center justify-center text-white shadow-inner`
                    }`}
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        loading="lazy"
                        className={`w-full h-full ${
                          item.category === 'Minuman' ? 'object-contain p-1' : 'object-cover'
                        }`}
                      />
                    ) : (
                      <>
                        <span className="text-3xl sm:text-4xl drop-shadow">{item.emoji}</span>
                        <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider bg-black/25 px-1.5 py-0.5 rounded mt-1">
                          {item.category.split(' ')[0]}
                        </span>
                      </>
                    )}
                    {isSoldOut && (
                      <div className="absolute inset-0 bg-charcoal/70 flex items-center justify-center">
                        <span className="px-2 py-0.5 rounded bg-mercon text-white text-[10px] font-extrabold uppercase tracking-wider">
                          Habis
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Informasi Menu */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch">
                    <div>
                      <div className="flex items-center gap-1 flex-wrap mb-1">
                        {isSoldOut && (
                          <span className="px-1.5 py-0.5 rounded-md bg-stone-200 text-stone-700 text-[9px] font-extrabold">
                            Stok Habis
                          </span>
                        )}
                        {item.badges.map((badge) => {
                          if (badge === 'Best Seller') {
                            return (
                              <span
                                key={badge}
                                className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[9px] font-extrabold"
                              >
                                ★ Best Seller
                              </span>
                            );
                          }
                          if (badge === 'Pedas') {
                            return (
                              <span
                                key={badge}
                                className="px-1.5 py-0.5 rounded-md bg-red-100 text-mercon text-[9px] font-extrabold"
                              >
                                🔥 Pedas
                              </span>
                            );
                          }
                          return (
                            <span
                              key={badge}
                              className="px-1.5 py-0.5 rounded-md bg-orange-100 text-flame text-[9px] font-extrabold"
                            >
                              ♥ {badge}
                            </span>
                          );
                        })}
                        {item.hasSauce && (
                          <span className="px-1.5 py-0.5 rounded-md bg-stone-100 text-stone-700 text-[9px] font-bold">
                            {item.variants.length} Varian Bumbu
                          </span>
                        )}
                        {item.hasRiceVariant && (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[9px] font-bold">
                            Bisa Nasi Daun Jeruk
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-extrabold text-charcoal truncate">
                        {item.name}
                      </h3>
                      <p className="text-[11px] sm:text-xs text-stone-500 line-clamp-2 leading-snug mt-0.5">
                        {item.desc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <span className="font-mono text-sm sm:text-base font-extrabold text-mercon">
                        {formatRupiah(item.price)}
                      </span>
                      {isSoldOut ? (
                        <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-stone-100 text-stone-400 text-[11px] sm:text-xs font-extrabold border border-stone-200">
                          Habis
                        </span>
                      ) : !isStoreOpen ? (
                        <button
                          type="button"
                          disabled
                          className="inline-flex items-center px-3 py-1.5 rounded-lg bg-stone-100 text-stone-400 text-[11px] sm:text-xs font-extrabold border border-stone-200 cursor-not-allowed"
                        >
                          Tutup
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            if (onQuickAddMenu) {
                              onQuickAddMenu(item);
                            } else {
                              onSelectMenu(item);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-mercon text-[11px] sm:text-xs font-extrabold border border-red-200/70 hover:bg-mercon hover:text-white active:scale-95 transition cursor-pointer"
                        >
                          + Pilih
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
