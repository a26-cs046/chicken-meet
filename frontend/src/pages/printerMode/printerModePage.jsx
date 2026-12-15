import { useCallback, useMemo, useState } from 'react';
import {
  Activity,
  Download,
  LayoutDashboard,
  LogOut,
  PlugZap,
  Printer,
  RefreshCw,
  Smartphone,
  Sun
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthContext } from '../../context/authContext';
import { useOrderContext } from '../../context/orderContext';
import { useAutoPrintPoller } from '../../hooks/useAutoPrintPoller';
import { useScreenWakeLock } from '../../hooks/useScreenWakeLock';
import { formatDurationLabel, formatRupiah, formatTimeNow } from '../../utils/formatUtils';
import { defaultRawBtWsUrl, sendReceiptToRawBt, testRawBtWebSocket } from '../../utils/rawBtBridge';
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

const transportModes = [
  {
    id: 'websocket',
    label: 'RawBT WebSocket',
    desc: 'Zero-Touch otomatis via ws://127.0.0.1:40213 tanpa pindah tab'
  },
  {
    id: 'intent',
    label: 'RawBT Intent',
    desc: 'Langsung buka skema rawbt:base64 di aplikasi RawBT Android'
  },
  {
    id: 'simulation',
    label: 'Simulasi UI',
    desc: 'Uji antrean di laptop tanpa printer fisik terhubung'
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
    upsertSyncedOrder,
    triggerReceiptFeedAnimation,
    showToast
  } = useOrderContext();

  const [isAutoPrintEnabled, setIsAutoPrintEnabled] = useState(true);
  const [keepScreenAwake, setKeepScreenAwake] = useState(true);
  const [transportMode, setTransportMode] = useState('intent');
  const [wsUrl, setWsUrl] = useState(defaultRawBtWsUrl);
  const [wsStatus, setWsStatus] = useState('untested'); // 'untested' | 'checking' | 'connected' | 'disconnected'
  const [isSendingDirect, setIsSendingDirect] = useState(false);

  const { isSupported: isWakeLockSupported, isWakeLockActive } =
    useScreenWakeLock(keepScreenAwake);

  const handleJobPrinted = useCallback(() => {
    triggerReceiptFeedAnimation(false);
  }, [triggerReceiptFeedAnimation]);

  const { isPollingNow, pollCount, lastPollAt, pollerSource, lastError, triggerManualPoll } =
    useAutoPrintPoller({
      enabled: isAutoPrintEnabled,
      printerHardware,
      transportMode,
      wsUrl,
      pollIntervalMs: 3000,
      onOrderSynced: upsertSyncedOrder,
      onJobPrinted: handleJobPrinted,
      onToast: showToast
    });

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

  const handleTestWebSocket = async () => {
    setWsStatus('checking');
    const result = await testRawBtWebSocket(wsUrl);
    if (result.connected) {
      setWsStatus('connected');
      setTransportMode('websocket');
      showToast(`RawBT WebSocket terhubung (${wsUrl})! Mode Zero-Touch aktif.`, 'success');
    } else {
      setWsStatus('disconnected');
      showToast(result.error, 'warning');
    }
  };

  const handlePrintOrderNow = async (targetOrder, modeOverride = null) => {
    if (!targetOrder) return;
    const activeTransport = modeOverride || transportMode;
    setIsSendingDirect(true);

    try {
      upsertSyncedOrder({ ...targetOrder, printStatus: 'PRINTING', errorMessage: null });

      if (printerHardware === 'OFFLINE') {
        const errMsg = 'Printer Bluetooth mati / koneksi RawBT terputus';
        upsertSyncedOrder({ ...targetOrder, printStatus: 'PENDING', errorMessage: errMsg });
        showToast(`⚠️ ${targetOrder.queueNumber} masuk antrean PENDING (${errMsg}).`, 'warning');
        return;
      }

      if (printerHardware === 'PAPER_OUT') {
        const errMsg = 'Tutup kertas thermal 58mm terbuka / kertas habis';
        upsertSyncedOrder({ ...targetOrder, printStatus: 'ERROR', errorMessage: errMsg });
        showToast(`⚠️ ${targetOrder.queueNumber} ERROR (${errMsg}).`, 'error');
        return;
      }

      const result = await sendReceiptToRawBt(targetOrder, {
        transportMode: activeTransport,
        wsUrl
      });

      upsertSyncedOrder({
        ...targetOrder,
        printStatus: 'PRINTED',
        printDuration: result.durationSec,
        printedAt: formatTimeNow(),
        errorMessage: null
      });
      triggerReceiptFeedAnimation(false);
      showToast(
        `🖨️ Struk ${targetOrder.queueNumber} dikirim ke RawBT (${activeTransport}, ${formatDurationLabel(result.durationSec)} dtk).`,
        'success'
      );
    } catch (error) {
      const errMsg = error?.message || 'Gagal mengirim perintah ESC/POS ke RawBT.';
      upsertSyncedOrder({ ...targetOrder, printStatus: 'ERROR', errorMessage: errMsg });
      showToast(`⚠️ ${errMsg}`, 'error');
    } finally {
      setIsSendingDirect(false);
    }
  };

  const handleCreateAndAutoPrintTest = async () => {
    const testId = `T${String(Date.now()).slice(-3)}`;
    const testOrder = {
      id: testId,
      queueNumber: `#${testId}`,
      customerName: 'Tes Auto-Print',
      whatsapp: '081234567890',
      orderType: 'TAKE_AWAY',
      tableNumber: null,
      paymentMethod: 'QRIS',
      cashierName: 'Kiki',
      items: [
        {
          name: 'Sayap Mercon (3 Sayap)',
          qty: 1,
          sauce: null,
          addRice: true,
          subtotal: 29000
        },
        {
          name: 'Teh Pucuk',
          qty: 1,
          sauce: null,
          addRice: false,
          subtotal: 5000
        }
      ],
      totalPrice: 34000,
      rawNote: 'ayamnya dipisah, tanpa daun jeruk',
      nlpTags: [
        { label: 'Ayam', value: 'Dipisah' },
        { label: 'Tanpa', value: 'Daun Jeruk' }
      ],
      printStatus: 'PENDING',
      orderStatus: 'PREPARING',
      printDuration: null,
      createdAt: formatTimeNow(),
      printedAt: null,
      completedAt: null,
      errorMessage: null,
      retryCount: 0,
      isNew: true
    };

    upsertSyncedOrder(testOrder);
    await handlePrintOrderNow(testOrder);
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

  const handleLogout = async () => {
    await logoutPrinter();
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
                Konsol Zero-Touch Auto-Printing Thermal 58 mm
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
          {/* KOLOM KIRI: Konsol Auto-Print, Jembatan RawBT & Antrean Cetak */}
          <div className="lg:col-span-7 space-y-5">
            {/* 1. Status Header Card */}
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
                  {printerHardware === 'NORMAL' && isAutoPrintEnabled ? (
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-extrabold">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      ONLINE • AUTO-PRINT AKTIF
                    </span>
                  ) : !isAutoPrintEnabled ? (
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-stone-500/20 text-stone-300 border border-stone-400/30 text-xs font-extrabold">
                      <span className="w-2 h-2 rounded-full bg-stone-400" />
                      PAUSED • AUTO-PRINT MATI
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

              <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">
                    Auto-Polling (3s)
                  </div>
                  <div className="font-mono font-bold mt-1 text-emerald-400 flex items-center gap-1.5">
                    <Activity className={`w-3.5 h-3.5 ${isPollingNow ? 'animate-pulse' : ''}`} />
                    <span>
                      {pollerSource === 'api'
                        ? `API Live (#${pollCount})`
                        : `Menunggu API (#${pollCount})`}
                    </span>
                  </div>
                  <div className="text-[10px] text-stone-400 font-mono mt-0.5">
                    Terakhir: {lastPollAt || '-'}
                  </div>
                </div>

                <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">
                    Jalur Kirim RawBT
                  </div>
                  <div className="font-mono font-bold mt-1 text-stone-100 uppercase">
                    {transportMode}
                  </div>
                  <div className="text-[10px] text-stone-400 truncate mt-0.5">
                    {transportMode === 'websocket'
                      ? wsUrl
                      : transportMode === 'intent'
                        ? 'rawbt:base64,...'
                        : 'Mode simulasi UI'}
                  </div>
                </div>

                <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <div className="text-stone-400 text-[10px] uppercase font-bold">
                    Layar HP (Wake Lock)
                  </div>
                  <button
                    type="button"
                    onClick={() => setKeepScreenAwake((prev) => !prev)}
                    className="mt-1 inline-flex items-center gap-1.5 font-mono font-bold text-ambercrispy hover:underline cursor-pointer"
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>
                      {!isWakeLockSupported
                        ? 'Tidak Didukung'
                        : isWakeLockActive
                          ? 'Tetap Nyala (ON)'
                          : 'Nonaktif (OFF)'}
                    </span>
                  </button>
                  <div className="text-[10px] text-stone-400 mt-0.5">
                    Klik untuk toggle stay awake
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Panel Pengaturan Auto-Print & Koneksi RawBT */}
            <div className="bg-white rounded-2xl border border-stone-200/80 shadow-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-mercon">
                    Mesin Zero-Touch Auto-Print
                  </span>
                  <h3 className="text-base font-extrabold text-charcoal">
                    Jalur Pengiriman &amp; Polling Otomatis
                  </h3>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsAutoPrintEnabled((prev) => !prev)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                      isAutoPrintEnabled
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-stone-100 text-stone-600 border-stone-300'
                    }`}
                  >
                    {isAutoPrintEnabled ? '● Auto-Poll: ON' : '○ Auto-Poll: OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={triggerManualPoll}
                    disabled={isPollingNow}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-charcoal transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isPollingNow ? 'animate-spin' : ''}`} />
                    <span>Poll Sekarang</span>
                  </button>
                </div>
              </div>

              {/* Pilihan Jalur Transport RawBT */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {transportModes.map((mode) => {
                  const isSelected = transportMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setTransportMode(mode.id)}
                      className={`text-left p-3 rounded-xl border-2 transition cursor-pointer ${
                        isSelected
                          ? 'border-mercon bg-red-50/60'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-charcoal">{mode.label}</span>
                        {isSelected && (
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-mercon text-white">
                            Dipilih
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500 mt-1 leading-snug">{mode.desc}</p>
                    </button>
                  );
                })}
              </div>

              {/* Konfigurasi RawBT WebSocket saat dipilih */}
              {transportMode === 'websocket' && (
                <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <input
                      type="text"
                      value={wsUrl}
                      onChange={(event) => setWsUrl(event.target.value)}
                      placeholder="ws://127.0.0.1:40213/"
                      className="flex-1 px-3 py-2 rounded-lg bg-white border border-stone-300 font-mono text-xs font-semibold text-charcoal focus:outline-none focus:ring-2 focus:ring-mercon/30"
                    />
                    <button
                      type="button"
                      onClick={handleTestWebSocket}
                      disabled={wsStatus === 'checking'}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-charcoal text-ambercrispy text-xs font-extrabold hover:bg-stone-800 transition cursor-pointer shrink-0"
                    >
                      <PlugZap className="w-3.5 h-3.5" />
                      <span>
                        {wsStatus === 'checking' ? 'Mengecek...' : 'Cek Koneksi WebSocket'}
                      </span>
                    </button>
                  </div>
                  <p className="text-[11px] text-stone-500 leading-snug">
                    Untuk cetak otomatis tanpa sentuhan di latar belakang, aktifkan server lokal
                    RawBT (port <code className="font-mono font-bold">40213</code>). Jika belum
                    aktif, pilih mode <strong>RawBT Intent</strong>.
                  </p>
                </div>
              )}

              {lastError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-mercon">
                  ⚠ Error terakhir: {lastError}
                </div>
              )}
            </div>

            {/* 3. Kontrol Status & Uji Keandalan Hardware */}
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
                  onClick={handleCreateAndAutoPrintTest}
                  disabled={isSendingDirect}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-mercon border border-red-200 hover:bg-mercon hover:text-white transition cursor-pointer"
                >
                  <span>+ Kirim Tes Cetak ({transportMode})</span>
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
                    ✓ Printer normal! Terdapat {pendingJobs.length} antrean tertunda.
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
                  detik ke <code className="font-mono font-bold">/api/v1/print-jobs?status=PENDING</code>.
                </div>
              )}
            </div>

            {/* 4. Print Queue Log */}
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
                  onClick={() => handlePrintOrderNow(selectedOrder)}
                  disabled={isSendingDirect || !selectedOrder}
                  className="w-full py-2.5 px-4 rounded-xl bg-charcoal text-white text-xs font-extrabold hover:bg-stone-800 transition cursor-pointer disabled:opacity-60"
                >
                  {isSendingDirect
                    ? 'Mengirim ke RawBT...'
                    : `🖨️ Cetak via RawBT (${transportMode})`}
                </button>
                <button
                  type="button"
                  onClick={handleSaveReceiptImage}
                  className="w-full py-2.5 px-4 rounded-xl bg-white border border-stone-300 text-charcoal text-xs font-extrabold hover:border-mercon hover:text-mercon transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Simpan sebagai Gambar (PNG)</span>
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
