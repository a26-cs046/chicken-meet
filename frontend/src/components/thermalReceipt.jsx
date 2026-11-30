import { formatDurationLabel, formatRupiah } from '../utils/formatUtils';

export default function ThermalReceipt({ order, animateKey = 0 }) {
  if (!order) return null;

  const statusStamp =
    order.printStatus === 'PRINTED'
      ? `TERCETAK OTOMATIS (${formatDurationLabel(order.printDuration)} dtk)`
      : `STATUS ANTREAN: ${order.printStatus}`;

  return (
    <div
      key={animateKey}
      className={`receiptPaper px-5 py-6 font-mono text-charcoal text-[12px] leading-snug ${
        animateKey > 0 ? 'animatePrint' : ''
      }`}
    >
      <div className="text-center border-b border-dashed border-charcoal pb-3 mb-3">
        <div className="font-extrabold text-[13px] tracking-tight">WARUNG MERCON &amp;</div>
        <div className="font-extrabold text-[13px] tracking-tight">CHICKEN MEET</div>
        <div className="text-[10px] text-stone-600 mt-0.5">Jl. Warakas V Gg.2 No.120, Jakut</div>
        <div className="text-[10px] text-stone-600">IG: @chicken.meet</div>
      </div>

      {/* Nomor Antrean Besar */}
      <div className="text-center py-2 mb-3 border-2 border-charcoal rounded">
        <div className="text-[10px] font-bold tracking-widest">NOMOR ANTREAN</div>
        <div className="text-3xl font-extrabold tracking-wider leading-tight">
          {order.queueNumber}
        </div>
        <div className="text-[10px] font-extrabold mt-0.5 bg-charcoal text-white inline-block px-2 py-0.5">
          {order.orderType === 'TAKE_AWAY'
            ? 'TAKE AWAY'
            : `DINE-IN${order.tableNumber ? ` • ${order.tableNumber.toUpperCase()}` : ''}`}
        </div>
      </div>

      {/* Metadata Pemesan */}
      <div className="text-[11px] space-y-0.5 pb-2.5 mb-2.5 border-b border-dashed border-charcoal">
        <div className="flex justify-between gap-2">
          <span>PEMESAN:</span>
          <span className="font-bold text-right">{order.customerName}</span>
        </div>
        {order.whatsapp && (
          <div className="flex justify-between gap-2">
            <span>WA&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:</span>
            <span className="font-bold">{order.whatsapp}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span>WAKTU&nbsp;&nbsp;:</span>
          <span>{order.createdAt} WIB</span>
        </div>
      </div>

      {/* Rincian Item Pesanan */}
      <div className="space-y-2 pb-2.5 mb-2.5 border-b border-dashed border-charcoal">
        {order.items.map((item, idx) => (
          <div key={`${item.name}-${idx}`}>
            <div className="flex justify-between gap-2 font-bold">
              <span>
                {item.qty}x {item.name}
              </span>
              <span className="shrink-0">{Number(item.subtotal).toLocaleString('id-ID')}</span>
            </div>
            {item.sauce && (
              <div className="pl-3 text-[10px] text-stone-700">• Saus: {item.sauce}</div>
            )}
            {item.addRice && (
              <div className="pl-3 text-[10px] font-extrabold">• + NASI</div>
            )}
          </div>
        ))}
      </div>

      {/* Blok Catatan Khusus NLP */}
      {order.nlpTags && order.nlpTags.length > 0 && (
        <div className="mb-3 border-2 border-charcoal bg-stone-100 p-2">
          <div className="bg-charcoal text-white text-center text-[10px] font-extrabold py-0.5 mb-1.5 tracking-wide">
            *** CATATAN KHUSUS (NLP) ***
          </div>
          <div className="space-y-1">
            {order.nlpTags.map((tag, idx) => (
              <div key={`${tag.label}-${idx}`} className="text-[11px] font-extrabold leading-tight">
                ► {tag.label.toUpperCase()}: {tag.value.toUpperCase()}
              </div>
            ))}
          </div>
          {order.rawNote && (
            <div className="text-[9px] text-stone-600 mt-1.5 pt-1 border-t border-dotted border-stone-400">
              Note: &ldquo;{order.rawNote}&rdquo;
            </div>
          )}
        </div>
      )}

      {/* Total & Pembayaran */}
      <div className="space-y-1 pb-3 mb-3 border-b border-dashed border-charcoal">
        <div className="flex justify-between text-sm font-extrabold">
          <span>TOTAL</span>
          <span>{formatRupiah(order.totalPrice)}</span>
        </div>
        <div className="flex justify-between text-[11px] font-bold">
          <span>BAYAR:</span>
          <span>{order.paymentMethod === 'QRIS' ? 'QRIS (LUNAS)' : 'BAYAR DI KASIR'}</span>
        </div>
      </div>

      {/* Footer Telemetri */}
      <div className="text-center text-[10px] space-y-1">
        <div className="font-bold">{statusStamp}</div>
        <div className="text-stone-500">Zero-Touch Auto-Print • RawBT 58mm</div>
        <div className="pt-1 font-bold">-- TERIMA KASIH --</div>
      </div>
    </div>
  );
}
