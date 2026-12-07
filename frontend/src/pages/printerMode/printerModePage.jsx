import { useMemo } from 'react';
import { Download, LayoutDashboard, LogOut, Printer, RefreshCw, Smartphone } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthContext } from '../../context/authContext';
import { useOrderContext } from '../../context/orderContext';
import { formatRupiah } from '../../utils/formatUtils';
import { buildEscPosReceipt, buildRawBtIntentUrl } from '../../utils/escPosBuilder';
import { saveReceiptAsImage } from '../../utils/receiptImageExporter';
import PrintStatusBadge from '../../components/printStatusBadge';
import ThermalReceipt from '../../components/thermalReceipt';

const hardwareModes = [
  {
    id: 'NORMAL',
    title: 'Normal (Terhubung RawBT)',
    desc: 'Cetak otomatis ≤15 dtk tanpa klik manual.',
    icon: '🟢'
  },
  {
    id: 'OFFLINE',
    title: 'Simulasi Printer Mati',
    desc: 'Bluetooth putus; pesanan aman masuk antrean PENDING.',
    icon: '🔴'
  },
  {
    id: 'PAPER_OUT',
    title: 'Simulasi Kertas Habis/Terbuka',
    desc: 'Status menjadi ERROR, printer tidak hang.',
    icon: '🟠'
  }
];

export default function PrinterModePage() {
  const navigate = useNavigate();
  const { printerSession, logoutPrinter } = useAuthContext();
  const {
    orders,
    printerHardware,
    selectedReceiptId,
    printAnimationTick,
    setSelectedReceiptId,
    setPrinterHardwareState,
    flushPendingPrintQueue,
    createQuickPrinterTestOrder,
    triggerReceiptFeedAnimation,
    showToast
  } = useOrderContext();

  const pendingJobs = useMemo(
    () =>
      orders.filter((order) => order.printStatus === 'PENDING' || order.printStatus === 'ERROR'),
    [orders]
  );

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === selectedReceiptId) || orders[0],
    [orders, selectedReceiptId]
  );

  const handleSelectReceipt = (orderId) => {
    setSelectedReceiptId(orderId);
    triggerReceiptFeedAnimation(false);
  };

  const handleOpenRawBt = () => {
    if (!selectedOrder) return;
    const escPosPayload = buildEscPosReceipt(selectedOrder);
    const rawBtUrl = buildRawBtIntentUrl(escPosPayload);
    showToast(
      `Payload ESC/POS 58mm untuk ${selectedOrder.queueNumber} siap dikirim ke RawBT.`,
      'info'
    );
    window.location.href = rawBtUrl;
  };

  const handleSaveReceiptImage = async () => {
    if (!selectedOrder) return;
    try {
      const fileName = await saveReceiptAsImage(selectedOrder);
      showToast(`Struk disimpan sebagai gambar (${fileName}).`, 'success');
    } catch {
      showToast('Gagal menyimpan gambar struk.', 'error');
    }
  };

  const handleLogout = () => {
    logoutPrinter();
    showToast('Sesi perangkat Mode Printer telah diakhiri.', 'info');
    navigate('/printer-mode/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-cream">
      {/* Header Khusus Perangkat Mode Printer */}
      <header className="sticky top-0 z-30 bg-charcoal text-white border-b border-stone-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-ambercrispy/15 border border-ambercrispy/30 flex items-center justify-center text-ambercrispy shrink-0">
              <Printer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold truncate">Mode Printer RawBT</span>
                <span className="px-2 py-0.5 rounded bg-white/15 font-mono text-[10px] font-bold text-ambercrispy">
                  /printer-mode
                </span>
              </div>
              <p className="text-[11px] text-stone-400 truncate">
                Konsol Auto-Printing Thermal 58 mm
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 text-stone-200 hover:bg-white/20 text-xs font-bold transition"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Dashboard Admin</span>
            </Link>
            <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 text-xs font-mono font-bold text-ambercrispy">
              <Smartphone className="w-3.5 h-3.5" />
              <span>{printerSession?.deviceId || 'ANDROID-KASIR'}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/20 text-red-200 border border-red-400/30 text-xs font-extrabold hover:bg-mercon hover:text-white transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 animateFade">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* KOLOM KIRI: Konsol RawBT & Antrean Cetak */}
          <div className="lg:col-span-7 space-y-5">
            {/* Status Header Card */}
            <div className="bg-charcoal text-white rounded-2xl p-5 sm:p-6 shadow-card relative overflow-hidden">
              <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-mercon/20 blur-2xl pointer-events-none" />
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 relative z-10">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="px-2 py-0.5 rounded bg-white/15 font-mono text-[11px] font-bold text-ambercrispy">
                      {printerSession?.deviceId || 'ANDROID-KASIR'}
                    </span>
                    <span className="text-xs text-stone-300 font-semibold">
                      RawBT ESC/POS Bridge
                    </span>
                  </div>
                  <h2 className="text-xl font-extrabold">Zero-Touch Auto-Printing Console</h2>
                </div>

                <div>
                  {printerHardware === 'NORMAL' ? (
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-extrabold">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      ONLINE • AUTO-PRINT AKTIF
                    </span>
                  ) : printerHardware === 'OFFLINE' ? (
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-500/20 text-red-300 border border-red-400/40 text-xs font-extrabold">
                      <span className="w-2 h-2 rounded-full bg-red-400" />
                      OFFLINE • PRINTER MATI
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 text-xs font-extrabold">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      ERROR • KERTAS HABIS
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">
                    Bluetooth Printer
                  </div>
                  <div
                    className={`font-mono font-bold mt-1 ${
                      printerHardware === 'NORMAL'
                        ? 'text-emerald-400'
                        : printerHardware === 'OFFLINE'
                          ? 'text-red-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {printerHardware === 'NORMAL'
                      ? 'RPP02N-58mm (Terhubung)'
                      : printerHardware === 'OFFLINE'
                        ? 'Disconnected (Menunggu...)'
                        : 'Cover Open / Paper Out'}
                  </div>
                </div>

                <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">
                    Polling Endpoint
                  </div>
                  <div className="font-mono font-bold mt-1 text-stone-200 truncate">
                    /api/v1/print-jobs
                  </div>
                </div>

                <div className="bg-white/5 rounded-xl p-3 border border-white/10 col-span-2 sm:col-span-1">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">Daya HP Toko</div>
                  <div className="font-mono font-bold mt-1 text-ambercrispy">
                    ⚡ Charger Terpasang (100%)
                  </div>
                </div>
              </div>
            </div>

            {/* Kontrol Status & Uji Keandalan Hardware */}
            <div className="bg-white rounded-2xl border border-stone-200/80 shadow-card p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-mercon">
                    Kontrol Perangkat Thermal 58mm
                  </span>
                  <h3 className="text-base font-extrabold text-charcoal">
                    Status &amp; Uji Keandalan Hardware
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={createQuickPrinterTestOrder}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-mercon border border-red-200 hover:bg-mercon hover:text-white transition cursor-pointer"
                >
                  <span>+ Kirim Tes Cetak</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                {hardwareModes.map((mode) => {
                  const isActive = printerHardware === mode.id;
                  const activeClass =
                    mode.id === 'NORMAL'
                      ? 'border-emerald-500 bg-emerald-50/70'
                      : mode.id === 'OFFLINE'
                        ? 'border-mercon bg-red-50/70'
                        : 'border-amber-500 bg-amber-50/70';

                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPrinterHardwareState(mode.id)}
                      className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                        isActive ? activeClass : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm">{mode.icon}</span>
                        {isActive && (
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-charcoal text-white">
                            Aktif
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-extrabold text-charcoal">{mode.title}</div>
                      <p className="text-[11px] text-stone-500 mt-1 leading-snug">{mode.desc}</p>
                    </button>
                  );
                })}
              </div>

              {pendingJobs.length > 0 && printerHardware !== 'NORMAL' ? (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-mercon font-bold">
                    ⚠ Terdapat <strong>{pendingJobs.length} pesanan tertunda</strong> di antrean
                    karena hardware sedang{' '}
                    {printerHardware === 'OFFLINE' ? 'Mati/Offline' : 'Kertas Habis'}.
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrinterHardwareState('NORMAL')}
                    className="shrink-0 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 transition cursor-pointer"
                  >
                    Pulihkan ke Normal &amp; Cetak Otomatis
                  </button>
                </div>
              ) : pendingJobs.length > 0 && printerHardware === 'NORMAL' ? (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="text-xs text-emerald-900 font-bold">
                    ✓ Printer normal! Sedang memproses {pendingJobs.length} antrean tertunda...
                  </div>
                  <button
                    type="button"
                    onClick={flushPendingPrintQueue}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition cursor-pointer"
                  >
                    Cetak Sekarang
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 text-[11px] text-stone-600 font-semibold">
                  Semua antrean cetak telah diproses. Perangkat melakukan polling otomatis setiap 3
                  detik ke <code className="font-mono font-bold">/api/v1/print-jobs</code>.
                </div>
              )}
            </div>

            {/* Print Queue Log */}
            <div className="bg-white rounded-2xl border border-stone-200/80 shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-charcoal">
                    Antrean Cetak (Print Queue Log)
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Klik baris pesanan untuk melihat preview kertas struk 58 mm di sebelah kanan.
                  </p>
                </div>
                <span className="font-mono text-[11px] px-2 py-1 rounded-md bg-stone-100 text-stone-600 font-bold shrink-0">
                  Auto-Poll: 3s
                </span>
              </div>

              <div className="divide-y divide-stone-100 max-h-[360px] overflow-y-auto phoneScroll">
                {orders.map((order) => {
                  const isSelected = selectedOrder && selectedOrder.id === order.id;
                  return (
                    <div
                      key={order.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectReceipt(order.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          handleSelectReceipt(order.id);
                        }
                      }}
                      className={`px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition ${
                        isSelected
                          ? 'bg-amber-50/70 border-l-4 border-l-mercon'
                          : 'hover:bg-stone-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-extrabold text-charcoal">
                            {order.queueNumber}
                          </span>
                          <span className="text-xs font-bold text-charcoal truncate">
                            {order.customerName}
                          </span>
                          <PrintStatusBadge order={order} />
                        </div>
                        <div className="text-[11px] text-stone-500 mt-0.5 truncate">
                          {order.items.map((item) => `${item.qty}x ${item.name}`).join(', ')}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-xs font-extrabold text-charcoal">
                          {formatRupiah(order.totalPrice)}
                        </div>
                        <div className="font-mono text-[10px] text-stone-400">
                          {order.printedAt || order.createdAt}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* KOLOM KANAN: Live Output Preview Kertas Struk Thermal 58mm */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="w-full bg-stone-100/90 border border-stone-200 rounded-3xl p-6 sm:p-8 flex flex-col items-center relative">
              <div className="w-full flex items-center justify-between gap-2 mb-5">
                <div>
                  <span className="text-[11px] font-mono font-bold uppercase text-stone-500">
                    Live Output Preview
                  </span>
                  <h3 className="text-base font-extrabold text-charcoal">
                    Kertas Struk Thermal 58mm
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => triggerReceiptFeedAnimation(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-stone-300 text-charcoal hover:border-mercon hover:text-mercon transition shadow-sm cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Simulasi Keluar</span>
                </button>
              </div>

              <div className="w-full max-w-[336px] h-5 bg-charcoal rounded-t-xl border-b-4 border-stone-700 flex items-center justify-center relative z-10 shadow-md">
                <div className="w-[88%] h-1.5 bg-black rounded-full" />
              </div>

              <div className="w-full max-w-[310px] pt-2 pb-5 px-1 overflow-hidden">
                <ThermalReceipt order={selectedOrder} animateKey={printAnimationTick} />
              </div>

              <div className="w-full max-w-[310px] mt-1 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveReceiptImage}
                  className="w-full py-2.5 px-4 rounded-xl bg-white border border-stone-300 text-charcoal text-xs font-extrabold hover:border-mercon hover:text-mercon transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Simpan sebagai Gambar (PNG)</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenRawBt}
                  className="w-full py-2.5 px-4 rounded-xl bg-charcoal text-white text-xs font-extrabold hover:bg-stone-800 transition cursor-pointer"
                >
                  🖨️ Kirim ESC/POS ke RawBT (Android)
                </button>
                <p className="text-[11px] text-stone-500 text-center">
                  Format ESC/POS 32 karakter/baris • Font{' '}
                  <span className="font-mono font-semibold text-charcoal">JetBrains Mono</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
