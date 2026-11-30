import { formatRupiah } from '../../utils/formatUtils';
import OrderProgressTracker from '../../components/orderProgressTracker';

export default function ConfirmationScreen({ order, onNewOrder }) {
  if (!order) return null;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-4 animateFade">
      {/* Hero Queue Card */}
      <div className="bg-gradient-to-br from-charcoal to-stone-800 text-white rounded-3xl p-6 sm:p-8 text-center relative overflow-hidden shadow-lg">
        <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-mercon/30 blur-2xl pointer-events-none" />
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold mb-2">
          <span>🎉 Pesanan Berhasil Diterima</span>
        </div>
        <div className="text-xs text-stone-400 font-semibold uppercase tracking-wider">
          Nomor Antrean Kamu
        </div>
        <div className="font-mono text-5xl sm:text-6xl font-extrabold text-ambercrispy tracking-wider my-2">
          {order.queueNumber}
        </div>
        <div className="text-xs sm:text-sm text-stone-300 font-semibold">
          Atas nama <strong className="text-white">{order.customerName}</strong> •{' '}
          {order.orderType === 'TAKE_AWAY'
            ? 'Take Away'
            : `Dine-In${order.tableNumber ? ` • ${order.tableNumber}` : ''}`}
        </div>
      </div>

      {/* Progress Pesanan Real-Time */}
      <OrderProgressTracker order={order} />

      {/* Ringkasan Pesanan */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-card space-y-3.5">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <span className="text-sm font-extrabold text-charcoal">Ringkasan Pesanan</span>
          <span className="font-mono text-xs text-stone-500">{order.createdAt}</span>
        </div>

        <div className="space-y-3">
          {order.items.map((item, idx) => (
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

        {order.nlpTags && order.nlpTags.length > 0 && (
          <div className="pt-3 border-t border-stone-100">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-700 mb-2">
              ✨ Catatan Khusus untuk Dapur
            </div>
            <div className="flex flex-wrap gap-1.5">
              {order.nlpTags.map((tag, idx) => (
                <span
                  key={`${tag.label}-${idx}`}
                  className="px-2.5 py-1 rounded-lg bg-charcoal text-ambercrispy font-mono text-xs font-bold"
                >
                  [{tag.label}: {tag.value}]
                </span>
              ))}
            </div>
            {order.rawNote && (
              <div className="text-[11px] text-stone-400 mt-1.5 italic">
                Asli: &ldquo;{order.rawNote}&rdquo;
              </div>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
          <div>
            <div className="text-xs text-stone-500 font-bold">
              Metode: {order.paymentMethod === 'QRIS' ? 'QRIS (Terverifikasi)' : 'Bayar di Kasir'}
            </div>
            <div className="text-sm font-extrabold text-charcoal">Total Bayar</div>
          </div>
          <span className="font-mono text-xl font-extrabold text-mercon">
            {formatRupiah(order.totalPrice)}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onNewOrder}
        className="w-full py-3.5 rounded-xl bg-red-50 text-mercon border border-red-200 text-xs sm:text-sm font-extrabold hover:bg-mercon hover:text-white transition cursor-pointer"
      >
        + Buat Pesanan Baru
      </button>
    </div>
  );
}
