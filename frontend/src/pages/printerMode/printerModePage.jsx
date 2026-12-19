import { useMemo, useState } from 'react';
import {
  Activity,
  Bluetooth,
  BluetoothConnected,
  BluetoothOff,
  ChevronDown,
  ChevronUp,
  Download,
  LayoutDashboard,
  LogOut,
  PlugZap,
  Printer,
  RefreshCw,
  Settings2,
  Sun
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthContext } from '../../context/authContext';
import { useOrderContext } from '../../context/orderContext';
import { usePrinterContext } from '../../context/printerContext';
import { formatRupiah } from '../../utils/formatUtils';
import { saveReceiptAsImage } from '../../utils/receiptImageExporter';
import PrintStatusBadge from '../../components/printStatusBadge';
import ThermalReceipt from '../../components/thermalReceipt';

const hardwareModes = [
  {
    id: 'NORMAL',
    title: 'Normal (Siap Cetak)',
    desc: 'Pesanan masuk otomatis tercetak tanpa klik manual.',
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
    title: 'Simulasi Kertas Habis',
    desc: 'Status menjadi ERROR, printer tidak hang.',
    icon: '🟠'
  }
];

const transportModes = [
  {
    id: 'bluetooth',
    label: 'Bluetooth Langsung',
    desc: 'Paling praktis — 0 klik tanpa aplikasi tambahan'
  },
  {
    id: 'websocket',
    label: 'RawBT WebSocket',
    desc: 'Otomatis lewat Server for RawBT (port 40213)'
  },
  {
    id: 'intent',
    label: 'RawBT Intent',
    desc: 'Buka aplikasi RawBT tiap cetak (perlu konfirmasi)'
  },
  {
    id: 'simulation',
    label: 'Simulasi UI',
    desc: 'Uji antrean di laptop tanpa printer fisik'
  }
];

export default function PrinterModePage() {
  const navigate = useNavigate();
  const { logoutPrinter } = useAuthContext();
  const {
    orders,
    printerHardware,
    selectedReceiptId,
    printAnimationTick,
    setSelectedReceiptId,
    setPrinterHardwareState,
    flushPendingPrintQueue,
    triggerReceiptFeedAnimation,
    showToast
  } = useOrderContext();

  const {
    isAutoPrintEnabled,
    setIsAutoPrintEnabled,
    setKeepScreenAwake,
    transportMode,
    setTransportMode,
    wsUrl,
    setWsUrl,
    wsStatus,
    bleStatus,
    webBluetoothAvailable,
    isConnectingBle,
    isSendingDirect,
    isWakeLockSupported,
    isWakeLockActive,
    isPollingNow,
    pollCount,
    lastPollAt,
    pollerSource,
    lastError,
    isSessionExpired,
    connectPrinter,
    reconnectPrinter,
    disconnectPrinter,
    testWebSocket,
    triggerManualPoll,
    printOrderNow,
    sendTestPrint
  } = usePrinterContext();

  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);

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
    showToast('Sesi Mode Printer telah diakhiri.', 'info');
    navigate('/printer-mode/login', { replace: true });
  };

  const isPrinterReady =
    printerHardware === 'NORMAL' &&
    isAutoPrintEnabled &&
    (transportMode !== 'bluetooth' || bleStatus.hasPairedDevice);

  return (
    <div className="min-h-screen bg-cream">
      {/* Header Simpel Mode Printer */}
      <header className="sticky top-0 z-30 bg-charcoal text-white border-b border-stone-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/images/chickenMeetLogo.jpg"
              alt="Logo Chicken Meet"
              className="w-9 h-9 rounded-full object-cover bg-white ring-1 ring-ambercrispy/50 shrink-0"
            />
            <div className="min-w-0">
              <span className="text-sm font-extrabold block truncate">Printer Struk Warung</span>
              <p className="text-[11px] text-stone-400 truncate">
                Cetak Otomatis Pesanan Masuk • 58 mm
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 text-white hover:bg-white/25 text-xs font-extrabold transition"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Kelola Pesanan</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/20 text-red-200 border border-red-400/30 text-xs font-extrabold hover:bg-mercon hover:text-white transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 animateFade">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* KOLOM KIRI: Kontrol Utama 1-Klik + Antrean + Pengaturan Lanjutan */}
          <div className="lg:col-span-7 space-y-5">
            {/* 1. Kartu Utama Printer (Sederhana untuk Penjual) */}
            <div className="bg-charcoal text-white rounded-2xl p-5 sm:p-6 shadow-card relative overflow-hidden space-y-4">
              <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-mercon/20 blur-2xl pointer-events-none" />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      bleStatus.connected
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-ambercrispy/20 text-ambercrispy border border-ambercrispy/40'
                    }`}
                  >
                    {bleStatus.connected ? (
                      <BluetoothConnected className="w-6 h-6" />
                    ) : (
                      <Printer className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold">
                      {bleStatus.connected
                        ? `Terhubung: ${bleStatus.deviceName}`
                        : bleStatus.reconnecting
                          ? `Menyambung ke ${bleStatus.deviceName || 'Printer'}...`
                          : bleStatus.hasPairedDevice
                            ? `Printer Siaga: ${bleStatus.deviceName}`
                            : transportMode === 'bluetooth'
                              ? 'Hubungkan Printer Struk'
                              : `Mode Aktif: ${transportMode.toUpperCase()}`}
                    </h2>
                    <p className="text-xs text-stone-300 mt-0.5">
                      {isPrinterReady
                        ? 'Pesanan baru otomatis tercetak. Anda tetap bisa buka menu Kelola Pesanan tanpa memutus printer.'
                        : 'Nyalakan printer Bluetooth 58 mm lalu tekan tombol di bawah 1x saja.'}
                    </p>
                  </div>
                </div>

                {isPrinterReady ? (
                  <span className="self-start sm:self-center inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-extrabold shrink-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    SIAP CETAK
                  </span>
                ) : (
                  <span className="self-start sm:self-center inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 text-stone-300 border border-white/15 text-xs font-extrabold shrink-0">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    BELUM TERHUBUNG
                  </span>
                )}
              </div>

              {/* Tombol Aksi Utama Penjual */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1 relative z-10">
                {!bleStatus.hasPairedDevice ? (
                  <button
                    type="button"
                    onClick={connectPrinter}
                    disabled={isConnectingBle || !webBluetoothAvailable}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-mercon text-white text-sm font-extrabold hover:bg-red-700 disabled:opacity-50 shadow-sm transition cursor-pointer"
                  >
                    <Bluetooth className="w-4 h-4" />
                    <span>{isConnectingBle ? 'Mencari Printer...' : 'Hubungkan Printer'}</span>
                  </button>
                ) : (
                  <>
                    {!bleStatus.connected && (
                      <button
                        type="button"
                        onClick={reconnectPrinter}
                        disabled={isConnectingBle || bleStatus.reconnecting}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-extrabold hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-4 h-4 ${bleStatus.reconnecting ? 'animate-spin' : ''}`}
                        />
                        <span>Sambungkan Ulang</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={sendTestPrint}
                      disabled={isSendingDirect}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-ambercrispy text-charcoal text-xs sm:text-sm font-extrabold hover:bg-amber-400 disabled:opacity-60 transition cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>{isSendingDirect ? 'Mencetak...' : 'Tes Cetak Struk'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={connectPrinter}
                      disabled={isConnectingBle}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 text-stone-100 text-xs font-bold hover:bg-white/20 transition cursor-pointer"
                    >
                      <span>Ganti Printer</span>
                    </button>
                    <button
                      type="button"
                      onClick={disconnectPrinter}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 text-red-200 border border-red-400/30 text-xs font-bold hover:bg-mercon hover:text-white transition cursor-pointer"
                    >
                      <BluetoothOff className="w-3.5 h-3.5" />
                      <span>Putuskan</span>
                    </button>
                  </>
                )}

                {!bleStatus.hasPairedDevice && transportMode !== 'bluetooth' && (
                  <button
                    type="button"
                    onClick={sendTestPrint}
                    disabled={isSendingDirect}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/15 text-ambercrispy text-xs sm:text-sm font-extrabold hover:bg-white/25 transition cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Tes Cetak ({transportMode})</span>
                  </button>
                )}
              </div>

              {!webBluetoothAvailable && transportMode === 'bluetooth' && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-100 leading-relaxed relative z-10">
                  <strong>Bluetooth langsung belum aktif di alamat HTTP ini.</strong> Untuk tes lokal
                  di Chrome HP, buka{' '}
                  <code className="font-mono font-bold">
                    chrome://flags/#unsafely-treat-insecure-origin-as-secure
                  </code>
                  , tambahkan{' '}
                  <code className="font-mono font-bold">
                    {typeof window !== 'undefined' ? window.location.origin : 'http://IP:5173'}
                  </code>
                  , aktifkan, lalu Relaunch Chrome. Atau buka <strong>Pengaturan Lanjutan</strong>{' '}
                  di bawah untuk pakai RawBT.
                </div>
              )}

              {lastError && (
                <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/40 text-xs font-bold text-red-100 relative z-10 flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="flex-1">⚠ {lastError}</span>
                  {isSessionExpired && (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-white text-mercon text-xs font-extrabold hover:bg-red-50 transition cursor-pointer"
                    >
                      Login Ulang
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Peringatan cepat jika ada antrean tertunda */}
            {pendingJobs.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-950 font-bold">
                  Ada <strong>{pendingJobs.length} struk</strong> menunggu dicetak.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (printerHardware !== 'NORMAL') {
                      setPrinterHardwareState('NORMAL');
                    } else if (bleStatus.hasPairedDevice) {
                      triggerManualPoll();
                    } else {
                      flushPendingPrintQueue();
                    }
                  }}
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 transition cursor-pointer"
                >
                  Cetak Antrean Sekarang
                </button>
              </div>
            )}

            {/* 2. Daftar Antrean & Riwayat Struk */}
            <div className="bg-white rounded-2xl border border-stone-200/80 shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-charcoal">Riwayat Cetak Struk</h3>
                  <p className="text-[11px] text-stone-500">
                    Pilih pesanan untuk melihat atau mencetak ulang struknya.
                  </p>
                </div>
                <span className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-stone-100 text-stone-600 font-bold shrink-0">
                  {orders.length} Pesanan
                </span>
              </div>

              <div className="divide-y divide-stone-100 max-h-[380px] overflow-y-auto phoneScroll">
                {orders.length === 0 ? (
                  <div className="p-8 text-center text-xs font-semibold text-stone-500">
                    Belum ada pesanan masuk hari ini.
                  </div>
                ) : (
                  orders.map((order) => {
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
                  })
                )}
              </div>
            </div>

            {/* 3. Pengaturan Lanjutan (Tertutup secara default agar UI tetap simpel bagi penjual) */}
            <div className="bg-white rounded-2xl border border-stone-200/80 shadow-card overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvancedSettings((prev) => !prev)}
                className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-stone-50 transition cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Settings2 className="w-4 h-4 text-stone-500" />
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-charcoal">
                      Pengaturan Lanjutan (Untuk Teknisi / RawBT)
                    </div>
                    <div className="text-[11px] text-stone-500">
                      Ganti jalur RawBT, cek polling, layar tetap nyala, atau simulasi gangguan.
                    </div>
                  </div>
                </div>
                {showAdvancedSettings ? (
                  <ChevronUp className="w-4 h-4 text-stone-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-stone-500 shrink-0" />
                )}
              </button>

              {showAdvancedSettings && (
                <div className="px-5 pb-5 pt-2 border-t border-stone-100 space-y-5">
                  {/* Status Teknis Singkat */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAutoPrintEnabled((prev) => !prev)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        isAutoPrintEnabled
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-stone-100 text-stone-600 border-stone-300'
                      }`}
                    >
                      {isAutoPrintEnabled ? '● Cetak Otomatis: ON' : '○ Cetak Otomatis: OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setKeepScreenAwake((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 text-charcoal hover:bg-stone-200 transition cursor-pointer"
                    >
                      <Sun className="w-3.5 h-3.5 text-amber-600" />
                      <span>
                        Layar Tetap Nyala:{' '}
                        {!isWakeLockSupported
                          ? 'Tidak Didukung'
                          : isWakeLockActive
                            ? 'ON'
                            : 'OFF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={triggerManualPoll}
                      disabled={isPollingNow}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-charcoal transition cursor-pointer"
                    >
                      <Activity className={`w-3.5 h-3.5 ${isPollingNow ? 'animate-pulse' : ''}`} />
                      <span>
                        Cek Antrean ({pollerSource === 'api' ? `#${pollCount}` : 'Idle'} •{' '}
                        {lastPollAt || '-'})
                      </span>
                    </button>
                  </div>

                  {/* Pilihan Jalur Koneksi */}
                  <div className="space-y-2">
                    <div className="text-xs font-extrabold text-charcoal">Jalur Koneksi Printer</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                              <span className="text-xs font-extrabold text-charcoal">
                                {mode.label}
                              </span>
                              {isSelected && (
                                <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-mercon text-white">
                                  Dipilih
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-stone-500 mt-1 leading-snug">
                              {mode.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {transportMode === 'websocket' && (
                      <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex flex-col sm:flex-row sm:items-center gap-2">
                        <input
                          type="text"
                          value={wsUrl}
                          onChange={(event) => setWsUrl(event.target.value)}
                          placeholder="ws://127.0.0.1:40213/"
                          className="flex-1 px-3 py-2 rounded-lg bg-white border border-stone-300 font-mono text-xs font-semibold text-charcoal"
                        />
                        <button
                          type="button"
                          onClick={testWebSocket}
                          disabled={wsStatus === 'checking'}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-charcoal text-ambercrispy text-xs font-extrabold hover:bg-stone-800 transition cursor-pointer shrink-0"
                        >
                          <PlugZap className="w-3.5 h-3.5" />
                          <span>
                            {wsStatus === 'checking' ? 'Mengecek...' : 'Cek WebSocket'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Simulasi Gangguan Hardware (untuk uji coba) */}
                  <div className="space-y-2">
                    <div className="text-xs font-extrabold text-charcoal">
                      Simulasi Kondisi Hardware (Pengujian)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {hardwareModes.map((mode) => {
                        const isActive = printerHardware === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setPrinterHardwareState(mode.id)}
                            className={`text-left p-3 rounded-xl border-2 transition cursor-pointer ${
                              isActive
                                ? 'border-charcoal bg-stone-50'
                                : 'border-stone-200 bg-white hover:border-stone-300'
                            }`}
                          >
                            <div className="text-xs font-extrabold text-charcoal">
                              {mode.icon} {mode.title}
                            </div>
                            <p className="text-[11px] text-stone-500 mt-1 leading-snug">
                              {mode.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* KOLOM KANAN: Preview Struk Thermal 58mm */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="w-full bg-stone-100/90 border border-stone-200 rounded-3xl p-5 sm:p-7 flex flex-col items-center relative">
              <div className="w-full flex items-center justify-between gap-2 mb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase text-stone-500">
                    Preview Struk
                  </span>
                  <h3 className="text-base font-extrabold text-charcoal">Kertas Thermal 58 mm</h3>
                </div>
              </div>

              <div className="w-full max-w-[336px] h-5 bg-charcoal rounded-t-xl border-b-4 border-stone-700 flex items-center justify-center relative z-10 shadow-md">
                <div className="w-[88%] h-1.5 bg-black rounded-full" />
              </div>

              <div className="w-full max-w-[310px] pt-2 pb-5 px-1 overflow-hidden">
                {selectedOrder ? (
                  <ThermalReceipt order={selectedOrder} animateKey={printAnimationTick} />
                ) : (
                  <div className="bg-white rounded-b-xl border border-stone-200 px-5 py-10 text-center text-xs font-semibold text-stone-400">
                    Belum ada struk pesanan untuk ditampilkan.
                  </div>
                )}
              </div>

              <div className="w-full max-w-[310px] mt-1 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => printOrderNow(selectedOrder)}
                  disabled={isSendingDirect || !selectedOrder}
                  className="w-full py-2.5 px-4 rounded-xl bg-charcoal text-white text-xs font-extrabold hover:bg-stone-800 transition cursor-pointer disabled:opacity-60"
                >
                  {isSendingDirect ? 'Sedang Mencetak...' : '🖨️ Cetak Struk Ini'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveReceiptImage}
                  disabled={!selectedOrder}
                  className="w-full py-2.5 px-4 rounded-xl bg-white border border-stone-300 text-charcoal text-xs font-extrabold hover:border-mercon hover:text-mercon transition flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Simpan Gambar (PNG)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
