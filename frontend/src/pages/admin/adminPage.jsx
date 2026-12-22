import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bluetooth,
  BluetoothConnected,
  BluetoothOff,
  Check,
  Download,
  ExternalLink,
  Image as ImageIcon,
  LogOut,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Store,
  Volume2,
  VolumeX
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthContext } from '../../context/authContext';
import { useOrderContext } from '../../context/orderContext';
import { usePrinterContext } from '../../context/printerContext';
import { useOrderAlertSound } from '../../hooks/useOrderAlertSound';
import { fetchPaymentProofUrlWithAdapter } from '../../services/orderService';
import { categoryOptions } from '../../utils/menuCatalog';
import { formatRupiah } from '../../utils/formatUtils';
import { saveReceiptAsImage } from '../../utils/receiptImageExporter';
import PrintStatusBadge from '../../components/printStatusBadge';
import ThermalReceipt from '../../components/thermalReceipt';

export default function AdminPage() {
  const navigate = useNavigate();
  const { adminSession, logoutAdmin } = useAuthContext();
  const {
    orders,
    catalogMenus,
    isStoreOpen,
    isUpdatingStoreStatus,
    refreshAdminOrders,
    refreshStoreStatus,
    toggleStoreOpen,
    adminReprintOrder,
    toggleOrderComplete,
    toggleMenuAvailability,
    showToast
  } = useOrderContext();
  const {
    bleStatus,
    webBluetoothAvailable,
    isConnectingBle,
    isSendingDirect,
    connectPrinter,
    reconnectPrinter,
    disconnectPrinter,
    sendTestPrint,
    triggerManualPoll
  } = usePrinterContext();
  const { playOrderChime } = useOrderAlertSound();

  useEffect(() => {
    refreshAdminOrders();
    refreshStoreStatus();
    const pollInterval = window.setInterval(() => {
      refreshAdminOrders();
    }, 5000);
    return () => window.clearInterval(pollInterval);
  }, [refreshAdminOrders, refreshStoreStatus]);

  const [activeSection, setActiveSection] = useState('orders'); // 'orders' | 'menus'
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState('Semua');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [modalOrderId, setModalOrderId] = useState(null);
  const [proofModalState, setProofModalState] = useState(null);
  const proofRequestIdRef = useRef(0);

  const prevLatestOrderIdRef = useRef(orders[0]?.id || null);

  useEffect(() => {
    const currentLatestId = orders[0]?.id || null;
    if (
      prevLatestOrderIdRef.current &&
      currentLatestId &&
      currentLatestId !== prevLatestOrderIdRef.current
    ) {
      if (soundEnabled) {
        playOrderChime();
      }
      showToast(`🔔 Pesanan baru masuk: ${orders[0].queueNumber} (${orders[0].customerName})`, 'info');
    }
    prevLatestOrderIdRef.current = currentLatestId;
  }, [orders, soundEnabled, playOrderChime, showToast]);

  const metrics = useMemo(() => {
    const totalOrders = orders.length;
    const activeCount = orders.filter((order) => order.orderStatus !== 'COMPLETED').length;
    const completedCount = orders.filter((order) => order.orderStatus === 'COMPLETED').length;
    const pendingCount = orders.filter(
      (order) => order.printStatus === 'PENDING' || order.printStatus === 'ERROR'
    ).length;
    const printErrorCount = orders.filter((order) => order.printStatus === 'ERROR').length;
    const soldOutCount = catalogMenus.filter((menu) => menu.isAvailable === false).length;

    return { totalOrders, activeCount, completedCount, pendingCount, printErrorCount, soldOutCount };
  }, [orders, catalogMenus]);

  const filterOptions = [
    { id: 'ALL', label: `Semua (${metrics.totalOrders})` },
    { id: 'ACTIVE', label: `Belum Selesai (${metrics.activeCount})` },
    { id: 'COMPLETED', label: `Selesai (${metrics.completedCount})` },
    ...(metrics.pendingCount > 0
      ? [{ id: 'PENDING_ERROR', label: `Gagal/Pending Cetak (${metrics.pendingCount})` }]
      : [])
  ];

  const filteredOrders = useMemo(() => {
    const query = orderSearchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (activeFilter === 'ACTIVE' && order.orderStatus === 'COMPLETED') return false;
      if (
        activeFilter === 'PENDING_ERROR' &&
        order.printStatus !== 'PENDING' &&
        order.printStatus !== 'ERROR'
      ) {
        return false;
      }
      if (activeFilter === 'COMPLETED' && order.orderStatus !== 'COMPLETED') return false;

      if (!query) return true;
      const haystack = `${order.queueNumber} ${order.id} ${order.customerName} ${order.whatsapp || ''} ${order.tableNumber || ''}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [orders, activeFilter, orderSearchQuery]);

  const filteredMenus = useMemo(() => {
    const query = menuSearchQuery.trim().toLowerCase();
    return catalogMenus.filter((menu) => {
      if (menuCategoryFilter !== 'Semua' && menu.category !== menuCategoryFilter) return false;
      if (!query) return true;
      return `${menu.id} ${menu.name} ${menu.category}`.toLowerCase().includes(query);
    });
  }, [catalogMenus, menuCategoryFilter, menuSearchQuery]);

  const modalOrder = useMemo(
    () => orders.find((order) => order.id === modalOrderId) || null,
    [orders, modalOrderId]
  );

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        playOrderChime();
      }
      showToast(
        next ? 'Notifikasi suara pesanan baru diaktifkan.' : 'Notifikasi suara dimatikan.',
        'info'
      );
      return next;
    });
  };

  const handleReprintOrder = async (orderId) => {
    await adminReprintOrder(orderId);
    if (bleStatus.hasPairedDevice) {
      window.setTimeout(() => {
        triggerManualPoll();
      }, 250);
    }
  };

  const handleOpenPaymentProof = async (order) => {
    if (!order?.id) return;
    const requestId = proofRequestIdRef.current + 1;
    proofRequestIdRef.current = requestId;

    setProofModalState({
      order,
      imageUrl: null,
      isLoading: true,
      errorMessage: ''
    });

    const result = await fetchPaymentProofUrlWithAdapter(order.id);
    if (proofRequestIdRef.current !== requestId) return;

    if (result.ok && result.fileLocation) {
      setProofModalState({
        order,
        imageUrl: result.fileLocation,
        isLoading: false,
        errorMessage: ''
      });
    } else {
      const errorText = result.errorMessage || 'Gagal memuat gambar bukti pembayaran.';
      setProofModalState({
        order,
        imageUrl: null,
        isLoading: false,
        errorMessage: errorText
      });
    }
  };

  const handleClosePaymentProof = () => {
    proofRequestIdRef.current += 1;
    setProofModalState(null);
  };

  const handleLogout = async () => {
    await logoutAdmin();
    showToast('Sesi Dashboard Admin telah diakhiri.', 'info');
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-cream">
      {/* Header Khusus Admin */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200/80 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/images/chickenMeetLogo.jpg"
              alt="Logo Chicken Meet"
              className="w-10 h-10 rounded-full object-cover bg-white border border-stone-200 shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-charcoal truncate">
                  Chicken Meet Admin
                </span>
                <span className="px-2 py-0.5 rounded-md bg-charcoal text-white font-mono text-[10px] font-bold">
                  /admin
                </span>
              </div>
              <p className="text-[11px] text-stone-500 truncate">
                Pemantauan Pesanan &amp; Ketersediaan Menu
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleStoreOpen}
              disabled={isUpdatingStoreStatus}
              title={
                isStoreOpen
                  ? 'Tutup warung (nonaktifkan tombol order pelanggan)'
                  : 'Buka warung kembali agar pelanggan bisa memesan'
              }
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-extrabold transition cursor-pointer disabled:opacity-60 ${
                isStoreOpen
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-red-50 hover:border-red-300 hover:text-mercon'
                  : 'bg-mercon border-mercon text-white hover:bg-emerald-600 hover:border-emerald-600 shadow-sm'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isStoreOpen ? 'bg-emerald-500 animate-pulse' : 'bg-white'
                }`}
              />
              <span>
                {isUpdatingStoreStatus
                  ? 'Menyimpan...'
                  : isStoreOpen
                    ? 'Tutup Warung'
                    : 'Warung Tutup • Buka'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleSound}
              title={soundEnabled ? 'Matikan suara notifikasi' : 'Aktifkan suara notifikasi'}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                soundEnabled
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-stone-100 border-stone-200 text-stone-500'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden xl:inline">{soundEnabled ? 'Suara Aktif' : 'Bisu'}</span>
            </button>

            <Link
              to="/"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-600 hover:border-charcoal hover:text-charcoal transition"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Halaman Pelanggan</span>
            </Link>

            <button
              type="button"
              onClick={() => navigate('/printer-mode')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-charcoal text-ambercrispy text-xs font-extrabold hover:bg-stone-800 transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mode Printer</span>
              {bleStatus.hasPairedDevice && (
                <span
                  className={`w-2 h-2 rounded-full ${
                    bleStatus.connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
              )}
            </button>

            <div className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 text-xs font-bold text-charcoal">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>{adminSession?.username || 'Admin'}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 text-mercon border border-red-200 text-xs font-extrabold hover:bg-mercon hover:text-white transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-5 space-y-4 animateFade">
        {/* Banner Pengingat saat Warung Sedang Tutup */}
        {!isStoreOpen && (
          <div className="rounded-2xl px-4 py-3.5 bg-red-600 text-white shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Store className="w-5 h-5 shrink-0" />
              <div>
                <div className="text-sm font-extrabold">Warung Sedang Tutup</div>
                <p className="text-xs text-red-100">
                  Tombol pesan pada halaman pelanggan sedang dinonaktifkan sementara.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleStoreOpen}
              disabled={isUpdatingStoreStatus}
              className="shrink-0 px-4 py-2 rounded-xl bg-white text-mercon text-xs font-extrabold hover:bg-red-50 transition cursor-pointer disabled:opacity-60"
            >
              {isUpdatingStoreStatus ? 'Membuka...' : 'Buka Warung Kembali'}
            </button>
          </div>
        )}

        {/* Bar Kontrol Printer Ringkas 1-Klik */}
        <div
          className={`rounded-2xl px-4 py-3 border shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
            bleStatus.connected
              ? 'bg-emerald-50/80 border-emerald-200'
              : bleStatus.hasPairedDevice
                ? 'bg-amber-50/70 border-amber-200'
                : 'bg-white border-stone-200/80'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                bleStatus.connected
                  ? 'bg-emerald-600 text-white'
                  : bleStatus.hasPairedDevice
                    ? 'bg-amber-500 text-white'
                    : 'bg-charcoal text-ambercrispy'
              }`}
            >
              {bleStatus.connected ? (
                <BluetoothConnected className="w-4 h-4" />
              ) : (
                <Printer className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-extrabold text-charcoal truncate">
                  {bleStatus.connected
                    ? `Printer Aktif • ${bleStatus.deviceName}`
                    : bleStatus.reconnecting
                      ? `Menyambung ulang ${bleStatus.deviceName || 'Printer'}...`
                      : bleStatus.hasPairedDevice
                        ? `Printer Siaga • ${bleStatus.deviceName}`
                        : 'Printer Belum Terhubung'}
                </span>
                {bleStatus.connected && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    AUTO-PRINT
                  </span>
                )}
              </div>
              <p className="text-[11px] text-stone-600 truncate">
                {bleStatus.connected
                  ? 'Struk pesanan baru langsung keluar otomatis.'
                  : bleStatus.hasPairedDevice
                    ? 'Otomatis menyambung & mencetak saat pesanan masuk.'
                    : webBluetoothAvailable
                      ? 'Hubungkan 1x agar struk langsung tercetak otomatis.'
                      : 'Bluetooth langsung belum aktif di browser ini.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {!bleStatus.hasPairedDevice ? (
              webBluetoothAvailable ? (
                <button
                  type="button"
                  onClick={connectPrinter}
                  disabled={isConnectingBle}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-mercon text-white text-xs font-extrabold hover:bg-red-700 disabled:opacity-60 shadow-sm transition cursor-pointer"
                >
                  <Bluetooth className="w-3.5 h-3.5" />
                  <span>{isConnectingBle ? 'Mencari Printer...' : 'Hubungkan Printer'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/printer-mode')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-charcoal text-ambercrispy text-xs font-extrabold hover:bg-stone-800 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Pengaturan Printer</span>
                </button>
              )
            ) : (
              <>
                {!bleStatus.connected && (
                  <button
                    type="button"
                    onClick={reconnectPrinter}
                    disabled={isConnectingBle || bleStatus.reconnecting}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${bleStatus.reconnecting ? 'animate-spin' : ''}`}
                    />
                    <span>Sambungkan</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={sendTestPrint}
                  disabled={isSendingDirect}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-stone-300 text-charcoal text-xs font-bold hover:border-charcoal disabled:opacity-60 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isSendingDirect ? 'Mencetak...' : 'Tes Cetak'}</span>
                </button>
                <button
                  type="button"
                  onClick={disconnectPrinter}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/80 border border-stone-200 text-stone-500 text-xs font-bold hover:text-mercon hover:border-red-200 transition cursor-pointer"
                >
                  <BluetoothOff className="w-3.5 h-3.5" />
                  <span>Putuskan</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Switcher Ringkas: Pesanan Masuk / Kelola Menu */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex items-center p-1 rounded-xl bg-white border border-stone-200 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveSection('orders')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                activeSection === 'orders'
                  ? 'bg-charcoal text-white shadow-sm'
                  : 'text-stone-600 hover:text-charcoal'
              }`}
            >
              Pesanan ({metrics.activeCount} Aktif)
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('menus')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                activeSection === 'menus'
                  ? 'bg-charcoal text-white shadow-sm'
                  : 'text-stone-600 hover:text-charcoal'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Stok Menu</span>
              {metrics.soldOutCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-mercon text-white font-mono text-[10px] leading-none">
                  {metrics.soldOutCount}
                </span>
              )}
            </button>
          </div>

          {activeSection === 'orders' && (
            <div className="relative flex items-center flex-1 sm:flex-none sm:w-64">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={orderSearchQuery}
                onChange={(event) => setOrderSearchQuery(event.target.value)}
                placeholder="Cari #A001 atau nama..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-mercon/30 focus:border-mercon"
              />
            </div>
          )}
        </div>

        {/* BAGIAN 1: DAFTAR PESANAN MASUK (Fokus Utama) */}
        {activeSection === 'orders' ? (
          <div className="bg-white rounded-2xl border border-stone-200/80 shadow-card overflow-hidden">
            {metrics.printErrorCount > 0 && (
              <div
                role="alert"
                className="px-4 py-3 bg-red-50 border-b border-red-200 flex flex-col sm:flex-row sm:items-center gap-2"
              >
                <div className="flex items-start gap-2 flex-1 text-xs font-bold text-mercon">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {metrics.printErrorCount} struk gagal dicetak setelah 3x percobaan. Cek printer
                    (kertas, Bluetooth, HP), lalu tekan <strong>Cetak Ulang</strong>.
                  </span>
                </div>
                {activeFilter !== 'PENDING_ERROR' && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter('PENDING_ERROR')}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-mercon text-white text-xs font-extrabold hover:bg-red-700 transition cursor-pointer"
                  >
                    Lihat Struk Gagal
                  </button>
                )}
              </div>
            )}
            <div className="px-4 py-3 border-b border-stone-100 flex items-center gap-1.5 flex-wrap">
              {filterOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setActiveFilter(option.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    activeFilter === option.id
                      ? 'bg-charcoal text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="divide-y divide-stone-100">
              {filteredOrders.length === 0 ? (
                <div className="p-10 text-center text-sm text-stone-500 font-semibold">
                  Tidak ada pesanan yang cocok dengan filter ini.
                </div>
              ) : (
                filteredOrders.map((order) => {
                  const isCompleted = order.orderStatus === 'COMPLETED';
                  return (
                    <div
                      key={order.id}
                      className={`p-4 sm:p-5 transition flex items-stretch justify-between gap-3 sm:gap-5 ${
                        isCompleted
                          ? 'bg-stone-50/70'
                          : order.isNew
                            ? 'bg-red-50/35 hover:bg-red-50/50'
                            : 'hover:bg-cream/60'
                      }`}
                    >
                      {/* KIRI: Info Pesanan & Detail Pelengkap */}
                      <div className={`flex-1 min-w-0 space-y-2 ${isCompleted ? 'opacity-70' : ''}`}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-base sm:text-lg font-extrabold text-charcoal">
                            {order.queueNumber}
                          </span>
                          <span className="text-sm sm:text-base font-extrabold text-charcoal">
                            {order.customerName}
                          </span>
                          {order.isNew && !isCompleted && (
                            <span className="px-2 py-0.5 rounded-full bg-mercon text-white text-[10px] font-extrabold">
                              BARU
                            </span>
                          )}
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-bold">
                            {order.orderType === 'TAKE_AWAY'
                              ? 'Take Away'
                              : `Dine-In${order.tableNumber ? ` • Meja ${order.tableNumber}` : ''}`}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-mono font-bold">
                            {order.paymentMethod === 'QRIS' ? 'QRIS' : 'TUNAI'}
                          </span>
                        </div>

                        {/* Daftar Menu Pesanan */}
                        <div className="text-xs sm:text-sm text-stone-800 leading-relaxed space-y-0.5">
                          {order.items.map((item, idx) => (
                            <div key={`${item.name}-${idx}`}>
                              <strong>
                                {item.qty}x {item.name}
                              </strong>
                              {item.addRice && (
                                <span className="text-flame font-bold">
                                  {' '}
                                  + {item.riceType || 'Nasi'}
                                </span>
                              )}
                              {!item.addRice && item.riceType && (
                                <span className="text-emerald-700 font-bold">
                                  {' '}
                                  • {item.riceType}
                                </span>
                              )}
                              {item.sauce && (
                                <span className="text-stone-500"> ({item.sauce})</span>
                              )}
                            </div>
                          ))}
                        </div>

                        {/* Catatan Khusus (jika ada) */}
                        {((order.nlpTags && order.nlpTags.length > 0) || order.rawNote) && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {order.nlpTags && order.nlpTags.length > 0 ? (
                              order.nlpTags.map((tag, idx) => (
                                <span
                                  key={`${tag.label}-${idx}`}
                                  className="px-2 py-0.5 rounded bg-charcoal text-ambercrispy font-mono text-[10px] font-bold"
                                >
                                  {tag.label}: {tag.value}
                                </span>
                              ))
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
                                Catatan: {order.rawNote}
                              </span>
                            )}
                          </div>
                        )}

                        {order.errorMessage && (
                          <div className="text-[11px] font-bold text-mercon bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg inline-block">
                            ⚠ {order.errorMessage}
                          </div>
                        )}

                        {/* Detail Pelengkap + Aksi Sekunder Ringkas */}
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pt-1 text-[11px] text-stone-500">
                          <span className="font-mono font-extrabold text-charcoal">
                            {formatRupiah(order.totalPrice)}
                          </span>
                          <span>•</span>
                          <span className="font-mono">{order.createdAt}</span>
                          <PrintStatusBadge order={order} />
                          {order.isTimestampAnomaly && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-orange-100 text-orange-900 text-[10px] font-bold">
                              <AlertTriangle className="w-3 h-3" />
                              Anomali
                            </span>
                          )}
                          <div className="flex items-center gap-1.5 flex-wrap ml-auto sm:ml-1">
                            {(order.paymentMethod === 'QRIS' || order.paymentProofName) &&
                              (order.paymentProofName ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenPaymentProof(order)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 text-[11px] font-bold transition cursor-pointer"
                                >
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  <span>Bukti Bayar</span>
                                </button>
                              ) : (
                                <span
                                  title="Pesanan QRIS ini tidak memiliki file bukti tersimpan"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-50 text-stone-400 border border-stone-200 text-[11px] font-semibold"
                                >
                                  <ImageIcon className="w-3 h-3" />
                                  <span>Tanpa Bukti</span>
                                </span>
                              ))}
                            <button
                              type="button"
                              onClick={() => handleReprintOrder(order.id)}
                              className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-700 hover:bg-amber-100 hover:text-amber-900 text-[11px] font-bold transition cursor-pointer"
                            >
                              Cetak Ulang
                            </button>
                            <button
                              type="button"
                              onClick={() => setModalOrderId(order.id)}
                              className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 text-[11px] font-bold transition cursor-pointer"
                            >
                              Struk
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* KANAN: Tombol Utama Selesai (Besar & Mudah Dijangkau) */}
                      <div className="shrink-0 flex items-center">
                        <button
                          type="button"
                          onClick={() => toggleOrderComplete(order.id)}
                          className={`min-w-[96px] sm:min-w-[140px] min-h-[64px] sm:min-h-[72px] px-3.5 sm:px-5 rounded-2xl flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-xs sm:text-base font-extrabold transition cursor-pointer ${
                            isCompleted
                              ? 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-[0.98] shadow-md shadow-emerald-600/20'
                          }`}
                        >
                          {isCompleted ? (
                            <>
                              <RotateCcw className="w-4 h-4" />
                              <span>Batal</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-5 h-5" strokeWidth={3} />
                              <span>Selesai</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          /* BAGIAN 2: KELOLA KETERSEDIAAN MENU (39 MENU) */
          <div className="bg-white rounded-2xl border border-stone-200/80 shadow-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-stone-100 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-charcoal">
                    Kelola Ketersediaan Menu ({catalogMenus.length} Item)
                  </h3>
                  <p className="text-xs text-stone-500">
                    Nonaktifkan menu yang sedang habis agar langsung terkunci pada halaman
                    pelanggan.
                  </p>
                </div>

                <div className="relative flex items-center w-full md:w-72">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={menuSearchQuery}
                    onChange={(event) => setMenuSearchQuery(event.target.value)}
                    placeholder="Cari nama atau kode M01..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-mercon/30 focus:border-mercon"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto noScrollbar pb-1">
                {categoryOptions.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setMenuCategoryFilter(category)}
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      menuCategoryFilter === category
                        ? 'bg-charcoal text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 p-4 sm:p-5">
              {filteredMenus.map((menu) => {
                const isAvailable = menu.isAvailable !== false;
                return (
                  <div
                    key={menu.id}
                    className={`rounded-2xl p-3.5 border transition flex items-center justify-between gap-3 ${
                      isAvailable
                        ? 'bg-white border-stone-200/80'
                        : 'bg-stone-50 border-red-200/80 opacity-80'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {menu.imageUrl ? (
                        <div className="w-11 h-11 rounded-xl bg-white border border-stone-200 overflow-hidden shrink-0">
                          <img
                            src={menu.imageUrl}
                            alt={menu.name}
                            className={`w-full h-full ${
                              menu.category === 'Minuman' ? 'object-contain p-0.5' : 'object-cover'
                            }`}
                          />
                        </div>
                      ) : (
                        <div
                          className={`w-11 h-11 rounded-xl bg-gradient-to-br ${menu.gradient} flex items-center justify-center text-xl shrink-0`}
                        >
                          {menu.emoji}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-stone-400">
                            {menu.id}
                          </span>
                          <span className="text-[10px] font-bold text-stone-500 truncate">
                            • {menu.category}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-charcoal truncate">
                          {menu.name}
                        </div>
                        <div className="font-mono text-xs font-bold text-mercon">
                          {formatRupiah(menu.price)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleMenuAvailability(menu.id)}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer border ${
                        isAvailable
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-red-50 text-mercon border-red-200 hover:bg-red-100'
                      }`}
                    >
                      {isAvailable ? 'Tersedia' : 'Habis'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Modal Preview Struk Thermal 58mm */}
      {modalOrder && (
          <div
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setModalOrderId(null);
              }
            }}
            className="fixed inset-0 z-50 bg-charcoal/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md bg-stone-100 rounded-3xl border border-stone-200 shadow-2xl overflow-hidden animateFade">
              <div className="bg-white px-5 py-4 border-b border-stone-200 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-charcoal">
                  Struk Thermal 58mm — {modalOrder.queueNumber}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOrderId(null)}
                  className="w-8 h-8 rounded-full bg-stone-100 text-stone-600 hover:text-charcoal font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 max-h-[68vh] overflow-y-auto phoneScroll flex justify-center">
                <div className="w-full max-w-[300px] pt-2 pb-4">
                  <ThermalReceipt order={modalOrder} />
                </div>
              </div>

              <div className="bg-white px-5 py-3.5 border-t border-stone-200 flex items-center justify-end gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const fileName = await saveReceiptAsImage(modalOrder);
                      showToast(`Struk disimpan sebagai gambar (${fileName}).`, 'success');
                    } catch {
                      showToast('Gagal menyimpan gambar struk.', 'error');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-charcoal border border-stone-300 text-xs font-bold hover:border-mercon hover:text-mercon transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Simpan Gambar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetId = modalOrder.id;
                    setModalOrderId(null);
                    handleReprintOrder(targetId);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-50 text-amber-900 border border-amber-300 text-xs font-bold hover:bg-amber-100 transition cursor-pointer"
                >
                  🖨️ Cetak Ulang Struk
                </button>
                <button
                  type="button"
                  onClick={() => setModalOrderId(null)}
                  className="px-4 py-2 rounded-xl bg-charcoal text-white text-xs font-bold hover:bg-stone-800 transition cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Preview Bukti Pembayaran QRIS */}
        {proofModalState && (
          <div
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                handleClosePaymentProof();
              }
            }}
            className="fixed inset-0 z-50 bg-charcoal/70 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200 shadow-2xl overflow-hidden animateFade">
              <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-charcoal truncate">
                    Bukti Pembayaran QRIS — {proofModalState.order.queueNumber}
                  </h3>
                  <p className="text-xs text-stone-500 truncate">
                    {proofModalState.order.customerName} •{' '}
                    <span className="font-mono font-extrabold text-mercon">
                      {formatRupiah(proofModalState.order.totalPrice)}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClosePaymentProof}
                  className="w-8 h-8 rounded-full bg-stone-100 text-stone-600 hover:text-charcoal font-bold cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>

              <div className="p-5 bg-stone-50 flex flex-col items-center justify-center min-h-[260px]">
                {proofModalState.isLoading ? (
                  <div className="flex flex-col items-center gap-3 text-stone-500 py-8">
                    <span className="w-7 h-7 border-3 border-stone-300 border-t-mercon rounded-full animate-spin" />
                    <span className="text-xs font-bold">Memuat bukti pembayaran...</span>
                  </div>
                ) : proofModalState.errorMessage ? (
                  <div className="w-full p-4 rounded-2xl bg-red-50 border border-red-200 text-center space-y-3">
                    <div className="text-xs font-bold text-mercon">
                      ⚠ {proofModalState.errorMessage}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenPaymentProof(proofModalState.order)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-200 text-mercon text-xs font-extrabold hover:bg-red-100 transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Coba Muat Ulang</span>
                    </button>
                  </div>
                ) : (
                  <img
                    src={proofModalState.imageUrl}
                    alt={`Bukti pembayaran QRIS ${proofModalState.order.queueNumber}`}
                    onError={() =>
                      setProofModalState((prev) =>
                        prev
                          ? {
                              ...prev,
                              errorMessage:
                                'Gambar bukti pembayaran tidak dapat ditampilkan. File mungkin belum tersedia di storage.'
                            }
                          : null
                      )
                    }
                    className="w-full max-h-[60vh] object-contain rounded-2xl border border-stone-200 bg-white shadow-xs"
                  />
                )}
              </div>

              <div className="px-5 py-3.5 bg-white border-t border-stone-200 flex items-center justify-end gap-2 flex-wrap">
                {proofModalState.imageUrl && !proofModalState.errorMessage && (
                  <a
                    href={proofModalState.imageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 text-sky-800 border border-sky-200 text-xs font-extrabold hover:bg-sky-100 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Ukuran Penuh</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleClosePaymentProof}
                  className="px-4 py-2 rounded-xl bg-charcoal text-white text-xs font-bold hover:bg-stone-800 transition cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
