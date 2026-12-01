import { useState } from 'react';
import { ArrowLeft, CheckCircle2, ChefHat, ClipboardList, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useOrderContext } from '../../context/orderContext';
import { formatRupiah } from '../../utils/formatUtils';
import { normalizeQueueCode } from '../../services/orderTrackingService';

export default function MyOrdersPage() {
  const navigate = useNavigate();
  const { customerOrders, findOrderByCode, rememberCustomerOrder, showToast } = useOrderContext();
  const [queueInput, setQueueInput] = useState('');

  const activeOrders = customerOrders.filter((order) => order.orderStatus !== 'COMPLETED');
  const completedOrders = customerOrders.filter((order) => order.orderStatus === 'COMPLETED');

  const handleTrackByQueue = (event) => {
    event.preventDefault();
    const cleaned = normalizeQueueCode(queueInput);
    if (!cleaned) {
      showToast('Masukkan nomor antrean terlebih dahulu, misalnya A004.', 'warning');
      return;
    }

    const foundOrder = findOrderByCode(cleaned);
    if (!foundOrder) {
      showToast(`Pesanan dengan nomor antrean #${cleaned} tidak ditemukan.`, 'error');
      return;
    }

    rememberCustomerOrder(foundOrder.id);
    navigate(`/order/${foundOrder.id}`);
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-stone-200/80 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="w-9 h-9 rounded-xl bg-stone-100 flex items-center justify-center text-charcoal hover:bg-stone-200 transition"
              aria-label="Kembali ke Katalog"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-charcoal leading-tight">
                Pesanan Saya
              </h1>
              <p className="text-xs text-stone-500">
                Pantau progress pesanan tanpa login (tersimpan di perangkat ini)
              </p>
            </div>
          </div>

          <Link
            to="/"
            className="px-3.5 py-2 rounded-xl bg-mercon text-white text-xs font-extrabold hover:bg-red-700 transition shrink-0"
          >
            + Pesan Lagi
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 animateFade">
        {/* Form Lacak dengan Nomor Antrean */}
        <section className="bg-white rounded-2xl border border-stone-200/80 shadow-card p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="text-sm font-extrabold text-charcoal">Lacak dengan Nomor Antrean</h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Buka dari perangkat lain atau ingin cek status cepat? Masukkan nomor antrean kamu.
            </p>
          </div>
          <form onSubmit={handleTrackByQueue} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                value={queueInput}
                onChange={(event) => setQueueInput(event.target.value)}
                placeholder="Contoh: A004 atau #A005"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-200 font-mono text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-mercon/30 focus:border-mercon"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-charcoal text-white text-xs sm:text-sm font-extrabold hover:bg-stone-800 transition cursor-pointer shrink-0"
            >
              Cek Status
            </button>
          </form>
        </section>

        {/* Daftar Pesanan Tersimpan di Perangkat Ini */}
        {customerOrders.length === 0 ? (
          <section className="bg-white rounded-3xl border border-stone-200/80 shadow-card p-8 text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <ClipboardList className="w-8 h-8" />
            </div>
            <h2 className="text-base font-extrabold text-charcoal">
              Belum Ada Pesanan di Perangkat Ini
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto">
              Setelah kamu membuat pesanan, nomor antrean dan status masakanmu akan tersimpan
              otomatis di sini. Kamu juga bisa melacak pesanan contoh seperti{' '}
              <strong className="font-mono text-charcoal">#A004</strong> lewat kolom pencarian di
              atas.
            </p>
            <div className="pt-2">
              <Link
                to="/"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-mercon text-white text-xs font-extrabold hover:bg-red-700 transition"
              >
                Lihat Daftar Menu
              </Link>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            {/* Pesanan Aktif */}
            {activeOrders.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-ambercrispy animate-pulse" />
                  <h2 className="text-sm font-extrabold text-charcoal">
                    Sedang Diproses ({activeOrders.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {activeOrders.map((order) => (
                    <Link
                      key={order.id}
                      to={`/order/${order.id}`}
                      className="block bg-white rounded-2xl border-2 border-amber-200 hover:border-mercon p-4 shadow-card transition space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-base sm:text-lg font-extrabold text-charcoal truncate">
                            {order.customerName}
                          </div>
                          <div className="text-xs text-stone-500 font-semibold mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-extrabold text-charcoal">
                              {order.queueNumber}
                            </span>
                            <span>•</span>
                            <span>
                              {order.orderType === 'TAKE_AWAY'
                                ? 'Take Away'
                                : `Dine-In${order.tableNumber ? ` • ${order.tableNumber}` : ''}`}
                            </span>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold shrink-0">
                          <ChefHat className="w-3.5 h-3.5" />
                          <span>Sedang Dimasak</span>
                        </span>
                      </div>

                      <div className="text-xs text-stone-600 line-clamp-2">
                        {order.items.map((item) => `${item.qty}x ${item.name}`).join(', ')}
                      </div>

                      <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between">
                        <span className="font-mono text-sm font-extrabold text-mercon">
                          {formatRupiah(order.totalPrice)}
                        </span>
                        <span className="text-xs font-extrabold text-charcoal">
                          Lihat Progress →
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* Pesanan Selesai / Siap Diambil */}
            {completedOrders.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <h2 className="text-sm font-extrabold text-charcoal">
                    Siap Diambil / Selesai ({completedOrders.length})
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {completedOrders.map((order) => (
                    <Link
                      key={order.id}
                      to={`/order/${order.id}`}
                      className="block bg-white rounded-2xl border border-emerald-200 hover:border-emerald-500 p-4 shadow-card transition space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-base sm:text-lg font-extrabold text-charcoal truncate">
                            {order.customerName}
                          </div>
                          <div className="text-xs text-stone-500 font-semibold mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-extrabold text-charcoal">
                              {order.queueNumber}
                            </span>
                            <span>•</span>
                            <span>
                              {order.orderType === 'TAKE_AWAY'
                                ? 'Take Away'
                                : `Dine-In${order.tableNumber ? ` • ${order.tableNumber}` : ''}`}
                            </span>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Siap / Selesai</span>
                        </span>
                      </div>

                      <div className="text-xs text-stone-600 line-clamp-2">
                        {order.items.map((item) => `${item.qty}x ${item.name}`).join(', ')}
                      </div>

                      <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between">
                        <span className="font-mono text-sm font-extrabold text-charcoal">
                          {formatRupiah(order.totalPrice)}
                        </span>
                        <span className="text-xs font-bold text-emerald-700">Lihat Detail →</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Info Placeholder Backend */}
        <div className="p-3.5 rounded-xl bg-stone-100/80 border border-stone-200 text-[11px] text-stone-600 leading-relaxed">
          <strong className="text-charcoal">Mode Placeholder Lokal:</strong> Status pesanan saat ini
          tersimpan di browser (<code className="font-mono">localStorage</code>) dan sinkron antar
          tab dengan <code className="font-mono">/admin</code>. Saat backend aktif, pelacakan akan
          otomatis membaca <code className="font-mono">GET /api/v1/orders/:id</code>.
        </div>
      </main>
    </div>
  );
}
