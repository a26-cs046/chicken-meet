import { formatReceiptNumber, normalizeReceiptOrder } from '../utils/escPosBuilder';

const doubleDivider = '='.repeat(32);
const singleDivider = '-'.repeat(32);

export default function ThermalReceipt({ order, animateKey = 0 }) {
  const receipt = normalizeReceiptOrder(order);
  if (!receipt) return null;

  return (
    <div
      key={animateKey}
      className={`receiptPaper px-4 py-5 font-mono text-charcoal text-[11px] leading-[1.4] select-text ${
        animateKey > 0 ? 'animatePrint' : ''
      }`}
    >
      {/* 1. HEADER TOKO */}
      <div className="text-center">
        <div className="font-extrabold text-[12px] tracking-tight">WARUNG MERCON</div>
        <div className="font-extrabold text-[12px] tracking-tight">&amp; CHICKEN MEET</div>
        <div className="text-[11px] mt-0.5">Jl. Warakas V Gg. 2 No.120</div>
        <div className="text-[11px]">IG: @chicken.meet</div>
      </div>

      <div className="text-center text-[10px] tracking-tighter overflow-hidden whitespace-nowrap my-1.5 text-stone-700">
        {doubleDivider}
      </div>

      {/* 2. NOMOR ANTREAN (2x2) & TIPE ORDER (Tinggi 2x) */}
      <div className="text-center py-1">
        <div className="font-extrabold text-[20px] leading-tight tracking-wide">
          ANTREAN #{receipt.queueNumber}
        </div>
        <div className="font-extrabold text-[12px] tracking-tight scale-y-125 origin-center mt-1 mb-1">
          {receipt.orderTypeLabel}
        </div>
      </div>

      <div className="text-center text-[10px] tracking-tighter overflow-hidden whitespace-nowrap my-1.5 text-stone-500">
        {singleDivider}
      </div>

      {/* 3. INFO TRANSAKSI, KASIR & PELANGGAN */}
      <div className="text-[11px] space-y-0.5 whitespace-pre">
        <div className="truncate">Waktu : {receipt.createdAtFormatted}</div>
        <div className="truncate">Kasir : {receipt.cashierName}</div>
        <div className="truncate">Nama  : {receipt.customerName}</div>
        {receipt.whatsappNumber && (
          <div className="truncate">WA    : {receipt.whatsappNumber}</div>
        )}
        <div className="truncate">Order : #{receipt.id}</div>
      </div>

      <div className="text-center text-[10px] tracking-tighter overflow-hidden whitespace-nowrap my-1.5 text-stone-700">
        {doubleDivider}
      </div>

      {/* 4. DAFTAR MENU */}
      <div>
        <div className="font-extrabold mb-1">PESANAN:</div>
        <div className="space-y-1.5">
          {receipt.items.map((item, idx) => (
            <div key={`${item.name}-${idx}`}>
              <div className="flex justify-between gap-2">
                <span className="min-w-0 break-words">
                  {item.quantity}x {item.name}
                </span>
                <span className="shrink-0">{formatReceiptNumber(item.subtotal)}</span>
              </div>
              {item.sauce && (
                <div className="pl-3 text-[11px]">+ Saus : {item.sauce}</div>
              )}
              {item.addons.length > 0 && (
                <div className="pl-3 font-extrabold text-[11px]">
                  {item.addons.map((addon, addonIdx) => (
                    <div key={`${addon}-${addonIdx}`}>+ [+] {String(addon).toUpperCase()}</div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="text-center text-[10px] tracking-tighter overflow-hidden whitespace-nowrap my-1.5 text-stone-500">
        {singleDivider}
      </div>

      {/* 5. CATATAN KHUSUS (Tebal, tanpa label NLP) */}
      {receipt.extractedNotes.length > 0 ? (
        <>
          <div className="font-extrabold space-y-0.5">
            <div>*** CATATAN KHUSUS ***</div>
            {receipt.extractedNotes.map((note, idx) => (
              <div key={`${note}-${idx}`}>- {note}</div>
            ))}
          </div>
          <div className="text-center text-[10px] tracking-tighter overflow-hidden whitespace-nowrap my-1.5 text-stone-500">
            {singleDivider}
          </div>
        </>
      ) : receipt.rawNote ? (
        <>
          <div className="font-extrabold space-y-0.5">
            <div>*** CATATAN KHUSUS ***</div>
            <div className="break-words">{receipt.rawNote}</div>
          </div>
          <div className="text-center text-[10px] tracking-tighter overflow-hidden whitespace-nowrap my-1.5 text-stone-500">
            {singleDivider}
          </div>
        </>
      ) : null}

      {/* 6. TOTAL (Tinggi 2x Tebal) & PEMBAYARAN (Normal Tebal) */}
      <div className="font-extrabold">
        <div className="flex justify-between items-baseline text-[13px] scale-y-125 origin-left py-0.5">
          <span>TOTAL</span>
          <span>Rp {formatReceiptNumber(receipt.totalPrice)}</span>
        </div>
        <div className="mt-1">Bayar : {receipt.paymentLabel}</div>
      </div>

      <div className="text-center text-[10px] tracking-tighter overflow-hidden whitespace-nowrap my-1.5 text-stone-700">
        {doubleDivider}
      </div>

      {/* 7. FOOTER */}
      <div className="text-center text-[11px] space-y-0.5 pt-0.5">
        <div>Terima kasih telah memesan!</div>
        <div>Harap simpan nomor ini</div>
      </div>
    </div>
  );
}
