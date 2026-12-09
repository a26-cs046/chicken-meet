import { useEffect, useState } from 'react';
import { ArrowLeft, ClipboardList, Copy, RefreshCw } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useOrderContext } from '../../context/orderContext';
import { formatRupiah } from '../../utils/formatUtils';
import { trackOrderStatus } from '../../services/orderTrackingService';
import OrderProgressTracker from '../../components/orderProgressTracker';

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const { orders, findOrderByCode, showToast } = useOrderContext();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dataSource, setDataSource] = useState('fallback');
  const [trackedOrder, setTrackedOrder] = useState(() => findOrderByCode(orderId));

  useEffect(() => {
    let isCancelled = false;

    const syncOrderFromApi = async () => {
      const result = await trackOrderStatus(orderId, orders);
      if (!isCancelled) {
        setTrackedOrder(result.order);
        setDataSource(result.source);
      }
    };

    syncOrderFromApi();
    const intervalId = window.setInterval(syncOrderFromApi, 5000);
    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [orderId, orders]);

  const handleRefreshStatus = async () => {
    setIsRefreshing(true);
    const result = await trackOrderStatus(orderId, orders);
    setTrackedOrder(result.order);
    setDataSource(result.source);
    window.setTimeout(() => {
      setIsRefreshing(false);
      showToast(
        result.order
          ? `Status ${result.order.queueNumber}: ${
              result.order.orderStatus === 'COMPLETED'
                ? 'Sudah Jadi / Selesai'
                : 'Sedang Disiapkan Dapur'
            }`
          : 'Pesanan tidak ditemukan.',
        result.order?.orderStatus === 'COMPLETED' ? 'success' : 'info'
      );
    }, 350);
  };

  const handleCopyTrackingLink = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Tautan pelacakan pesanan disalin ke clipboard!', 'success');
    } catch {
      showToast(`Tautan pelacakan: ${shareUrl}`, 'info');
    }
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-stone-200/80 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/orders"
              className="w-9 h-9 rounded-xl bg-stone-100 flex items-center justify-center text-charcoal hover:bg-stone-200 transition"
              aria-label="Kembali ke Pesanan Saya"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-charcoal leading-tight">
                Status &amp; Progress Pesanan
              </h1>
              <p className="text-xs text-stone-500 font-mono">
                /order/{orderId} • {dataSource === 'api' ? 'Live API' : 'Local Placeholder'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefreshStatus}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-charcoal text-xs font-extrabold transition cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Perbarui Status</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5 animateFade">
        {!trackedOrder ? (
          <div className="bg-white rounded-3xl border border-stone-200/80 shadow-card p-8 text-center space-y-3">
            <div className="text-4xl">🔎</div>
            <h2 className="text-base sm:text-lg font-extrabold text-charcoal">
              Pesanan &ldquo;{orderId}&rdquo; Tidak Ditemukan
            </h2>
            <p className="text-xs sm:text-sm text-stone-500">
              Pastikan nomor antrean benar atau periksa daftar pesanan yang tersimpan di perangkat
              kamu.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <Link
                to="/orders"
                className="px-4 py-2.5 rounded-xl bg-charcoal text-white text-xs font-extrabold hover:bg-stone-800 transition"
              >
                Buka Pesanan Saya
              </Link>
              <Link
                to="/"
                className="px-4 py-2.5 rounded-xl bg-red-50 text-mercon border border-red-200 text-xs font-extrabold hover:bg-mercon hover:text-white transition"
              >
                Ke Katalog Menu
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Hero Queue Card */}
            <div className="bg-gradient-to-br from-charcoal to-stone-800 text-white rounded-3xl p-6 sm:p-8 text-center relative overflow-hidden shadow-lg">
              <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-mercon/30 blur-2xl pointer-events-none" />
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold mb-2">
                <span>
                  {trackedOrder.orderStatus === 'COMPLETED'
                    ? '✅ Pesanan Selesai'
                    : '🔥 Pesanan Aktif di Dapur'}
                </span>
              </div>
              <div className="text-xs text-stone-400 font-semibold uppercase tracking-wider">
                Nomor Antrean Kamu
              </div>
              <div className="font-mono text-5xl sm:text-6xl font-extrabold text-ambercrispy tracking-wider my-2">
                {trackedOrder.queueNumber}
              </div>
              <div className="text-xs sm:text-sm text-stone-300 font-semibold">
                Atas nama <strong className="text-white">{trackedOrder.customerName}</strong> •{' '}
                {trackedOrder.orderType === 'TAKE_AWAY'
                  ? 'Take Away'
                  : `Dine-In${trackedOrder.tableNumber ? ` • ${trackedOrder.tableNumber}` : ''}`}
              </div>

              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={handleCopyTrackingLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Link Pelacakan</span>
                </button>
              </div>
            </div>

            {/* Live Order Progress Stepper */}
            <OrderProgressTracker order={trackedOrder} />

            {/* Ringkasan Item Pesanan */}
            <div className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-card space-y-3.5">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <span className="text-sm font-extrabold text-charcoal">Ringkasan Pesanan</span>
                <span className="font-mono text-xs text-stone-500">{trackedOrder.createdAt}</span>
              </div>

              <div className="space-y-3">
                {trackedOrder.items.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-start justify-between gap-2 text-xs sm:text-sm"
                  >
                    <div>
                      <div className="font-extrabold text-charcoal">
                        {item.qty}x {item.name}
                      </div>
                      <div className="text-[11px] sm:text-xs text-stone-500">
                        {item.sauce ? `Saus: ${item.sauce}` : 'Menu standar'}
                        {item.addRice && (
                          <>
                            {' '}
                            • <strong className="text-flame">+ Nasi</strong>
                          </>
                        )}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-charcoal shrink-0">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              {trackedOrder.nlpTags && trackedOrder.nlpTags.length > 0 && (
                <div className="pt-3 border-t border-stone-100">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700 mb-2">
                    ✨ Catatan Khusus untuk Dapur
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {trackedOrder.nlpTags.map((tag, idx) => (
                      <span
                        key={`${tag.label}-${idx}`}
                        className="px-2.5 py-1 rounded-lg bg-charcoal text-ambercrispy font-mono text-xs font-bold"
                      >
                        [{tag.label}: {tag.value}]
                      </span>
                    ))}
                  </div>
                  {trackedOrder.rawNote && (
                    <div className="text-[11px] text-stone-400 mt-1.5 italic">
                      Asli: &ldquo;{trackedOrder.rawNote}&rdquo;
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                <div>
                  <div className="text-xs text-stone-500 font-bold">
                    Metode:{' '}
                    {trackedOrder.paymentMethod === 'QRIS'
                      ? 'QRIS (Terverifikasi)'
                      : 'Bayar di Kasir'}
                  </div>
                  <div className="text-sm font-extrabold text-charcoal">Total Bayar</div>
                </div>
                <span className="font-mono text-xl font-extrabold text-mercon">
                  {formatRupiah(trackedOrder.totalPrice)}
                </span>
              </div>
            </div>

            {/* Tombol Aksi Bawah */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Link
                to="/orders"
                className="py-3 px-4 rounded-xl bg-white border border-stone-300 text-charcoal text-xs sm:text-sm font-extrabold hover:border-charcoal transition flex items-center justify-center gap-2"
              >
                <ClipboardList className="w-4 h-4" />
                <span>Lihat Semua Pesanan Saya</span>
              </Link>
              <Link
                to="/"
                className="py-3 px-4 rounded-xl bg-red-50 text-mercon border border-red-200 text-xs sm:text-sm font-extrabold hover:bg-mercon hover:text-white transition text-center"
              >
                + Buat Pesanan Baru
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
