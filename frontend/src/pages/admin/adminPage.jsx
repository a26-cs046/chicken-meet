import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Flame,
  LogOut,
  Package,
  Printer,
  Search,
  ShieldCheck,
  Store,
  Volume2,
  VolumeX
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthContext } from '../../context/authContext';
import { useOrderContext } from '../../context/orderContext';
import { useOrderAlertSound } from '../../hooks/useOrderAlertSound';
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
    ordersSource,
    catalogMenus,
    catalogSource,
    printerHardware,
    refreshAdminOrders,
    adminReprintOrder,
    toggleOrderComplete,
    toggleMenuAvailability,
    showToast
  } = useOrderContext();
  const { playOrderChime } = useOrderAlertSound();

  useEffect(() => {
    refreshAdminOrders();
    const pollInterval = window.setInterval(() => {
      refreshAdminOrders();
    }, 5000);
    return () => window.clearInterval(pollInterval);
  }, [refreshAdminOrders]);

  const [activeSection, setActiveSection] = useState('orders'); // 'orders' | 'menus'
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState('Semua');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [modalOrderId, setModalOrderId] = useState(null);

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
    const totalRevenue = orders.reduce((sum, order) => sum + Number(order.totalPrice || 0), 0);
    const printedOrders = orders.filter(
      (order) => order.printStatus === 'PRINTED' && order.printDuration
    );
    const avgPrintTime =
      printedOrders.length > 0
        ? (
            printedOrders.reduce((acc, order) => acc + order.printDuration, 0) /
            printedOrders.length
          )
            .toFixed(1)
            .replace('.', ',')
        : '2,4';
    const pendingCount = orders.filter(
      (order) => order.printStatus === 'PENDING' || order.printStatus === 'ERROR'
    ).length;
    const soldOutCount = catalogMenus.filter((menu) => menu.isAvailable === false).length;

    return { totalOrders, totalRevenue, avgPrintTime, pendingCount, soldOutCount };
  }, [orders, catalogMenus]);

  const hardwareStatusMeta = useMemo(() => {
    if (printerHardware === 'NORMAL') {
      return {
        text: 'Online',
        sub: 'RawBT Terhubung • 58mm',
        color: 'text-emerald-600',
        bg: 'bg-emerald-50 border-emerald-200',
        dot: 'bg-emerald-500 animate-pulse'
      };
    }
    if (printerHardware === 'OFFLINE') {
      return {
        text: 'Offline',
        sub: 'Printer Tidak Terhubung',
        color: 'text-mercon',
        bg: 'bg-red-50 border-red-200',
        dot: 'bg-mercon'
      };
    }
    return {
      text: 'Error',
      sub: 'Kertas Habis / Tutup Terbuka',
      color: 'text-amber-700',
      bg: 'bg-amber-50 border-amber-200',
      dot: 'bg-amber-500'
    };
  }, [printerHardware]);

  const filterOptions = [
    { id: 'ALL', label: `Semua (${metrics.totalOrders})` },
    { id: 'PRINTED', label: 'Tercetak' },
    { id: 'PENDING_ERROR', label: `Pending/Error (${metrics.pendingCount})` },
    { id: 'COMPLETED', label: 'Selesai' }
  ];

  const filteredOrders = useMemo(() => {
    const query = orderSearchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (activeFilter === 'PRINTED' && order.printStatus !== 'PRINTED') return false;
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
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-mercon via-flame to-ambercrispy flex items-center justify-center text-white shadow-sm shrink-0">
              <Flame className="w-4 h-4" strokeWidth={2.4} />
            </div>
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 animateFade">
        {/* Banner Judul + Switcher Bagian */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-stone-200/80 shadow-card flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-bold text-mercon">
                Akses Pemilik &amp; Karyawan Warung
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  catalogSource === 'api'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {catalogSource === 'api' ? 'Menu: Database Live' : 'Menu: Fallback'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  ordersSource === 'api'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {ordersSource === 'api'
                  ? 'Order: Database Live'
                  : 'Order: Menunggu Endpoint /admin/orders'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-charcoal">
              Dashboard Pemantauan Pesanan Real-Time
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
              Pantau antrean masuk, cetak ulang 1 klik, serta atur ketersediaan menu secara langsung.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-stone-100 border border-stone-200 self-start lg:self-center">
            <button
              type="button"
              onClick={() => setActiveSection('orders')}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                activeSection === 'orders'
                  ? 'bg-charcoal text-white shadow-sm'
                  : 'text-stone-600 hover:text-charcoal'
              }`}
            >
              Pesanan Masuk ({metrics.totalOrders})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('menus')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                activeSection === 'menus'
                  ? 'bg-charcoal text-white shadow-sm'
                  : 'text-stone-600 hover:text-charcoal'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Kelola Menu</span>
              {metrics.soldOutCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-mercon text-white font-mono text-[10px]">
                  {metrics.soldOutCount} Habis
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-card">
            <div className="text-xs font-bold text-stone-500">Total Pesanan &amp; Omzet</div>
            <div className="flex items-end justify-between mt-2">
              <span className="font-mono text-3xl font-extrabold text-charcoal">
                {metrics.totalOrders}
              </span>
              <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-full bg-red-50 text-mercon">
                {formatRupiah(metrics.totalRevenue)}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-card">
            <div className="text-xs font-bold text-stone-500">Rata-rata Waktu Cetak</div>
            <div className="flex items-end justify-between mt-2">
              <span className="font-mono text-3xl font-extrabold text-charcoal">
                {metrics.avgPrintTime}{' '}
                <span className="text-base font-bold text-stone-400">dtk</span>
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                Target ≤15 dtk
              </span>
            </div>
          </div>

          <div
            className={`rounded-2xl p-5 border shadow-card ${
              metrics.pendingCount > 0
                ? 'border-amber-300 bg-amber-50/40'
                : 'bg-white border-stone-200/80'
            }`}
          >
            <div className="text-xs font-bold text-stone-500">Menunggu Cetak (Pending/Error)</div>
            <div className="flex items-end justify-between mt-2">
              <span
                className={`font-mono text-3xl font-extrabold ${
                  metrics.pendingCount > 0 ? 'text-mercon' : 'text-charcoal'
                }`}
              >
                {metrics.pendingCount}
              </span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  metrics.pendingCount > 0
                    ? 'bg-red-100 text-mercon'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                {metrics.pendingCount > 0 ? 'Perlu Tindakan' : 'Antrean Bersih'}
              </span>
            </div>
          </div>

          <div className={`rounded-2xl p-5 border shadow-card ${hardwareStatusMeta.bg}`}>
            <div className="text-xs font-bold text-stone-600">Status Printer</div>
            <div className="flex items-center gap-2 mt-2">
              <span className={`w-3 h-3 rounded-full ${hardwareStatusMeta.dot}`} />
              <span className={`text-2xl font-extrabold ${hardwareStatusMeta.color}`}>
                {hardwareStatusMeta.text}
              </span>
            </div>
            <div className="text-[11px] font-semibold text-stone-600 mt-1">
              {hardwareStatusMeta.sub}
            </div>
          </div>
        </div>

        {/* BAGIAN 1: DAFTAR PESANAN MASUK */}
        {activeSection === 'orders' ? (
          <div className="bg-white rounded-2xl border border-stone-200/80 shadow-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-stone-100 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-charcoal">Daftar Pesanan Masuk</h3>
                  <p className="text-xs text-stone-500">
                    Daftar antrean aktif dan status pencetakan struk 58 mm secara real-time.
                  </p>
                </div>

                {/* Kolom Pencarian Pesanan */}
                <div className="relative flex items-center w-full md:w-72">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={orderSearchQuery}
                    onChange={(event) => setOrderSearchQuery(event.target.value)}
                    placeholder="Cari #A004 atau nama pemesan..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-mercon/30 focus:border-mercon"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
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
            </div>

            <div className="divide-y divide-stone-100">
              {filteredOrders.length === 0 ? (
                <div className="p-10 text-center text-sm text-stone-500 font-semibold">
                  Tidak ada pesanan yang cocok dengan filter atau pencarian ini.
                </div>
              ) : (
                filteredOrders.map((order) => {
                  const isCompleted = order.orderStatus === 'COMPLETED';
                  return (
                    <div
                      key={order.id}
                      className={`p-4 sm:p-5 hover:bg-cream/60 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                        order.isNew ? 'bg-red-50/30' : ''
                      }`}
                    >
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-base font-extrabold text-charcoal">
                            {order.queueNumber}
                          </span>
                          {order.isNew && (
                            <span className="px-2 py-0.5 rounded-full bg-mercon text-white text-[10px] font-extrabold">
                              BARU
                            </span>
                          )}
                          <span className="text-sm font-extrabold text-charcoal">
                            {order.customerName}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-bold">
                            {order.orderType === 'TAKE_AWAY'
                              ? 'Take Away'
                              : `Dine-In${order.tableNumber ? ` • ${order.tableNumber}` : ''}`}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-mono font-bold">
                            {order.paymentMethod === 'QRIS' ? 'QRIS' : 'TUNAI'}
                          </span>
                          <PrintStatusBadge order={order} />
                          {isCompleted && (
                            <span className="px-2 py-0.5 rounded-full bg-charcoal text-white text-[10px] font-bold">
                              ✓ SELESAI
                            </span>
                          )}
                          {order.isTimestampAnomaly && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-900 border border-orange-300 text-[10px] font-extrabold">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Anomali Timestamp</span>
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-stone-700 leading-relaxed">
                          {order.items.map((item, idx) => (
                            <span key={`${item.name}-${idx}`} className="inline-block mr-3 mb-1">
                              <strong>
                                {item.qty}x {item.name}
                              </strong>
                              {item.addRice && (
                                <>
                                  {' '}
                                  + <span className="text-flame font-bold">Nasi</span>
                                </>
                              )}
                              {item.sauce && (
                                <span className="text-stone-500"> ({item.sauce})</span>
                              )}
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {order.nlpTags && order.nlpTags.length > 0 ? (
                            <>
                              <span className="text-[10px] font-extrabold text-sky-700">NLP:</span>
                              {order.nlpTags.map((tag, idx) => (
                                <span
                                  key={`${tag.label}-${idx}`}
                                  className="px-2 py-0.5 rounded bg-charcoal text-ambercrispy font-mono text-[10px] font-bold"
                                >
                                  [{tag.label}: {tag.value}]
                                </span>
                              ))}
                            </>
                          ) : (
                            <span className="text-[11px] text-stone-400">Tanpa catatan khusus</span>
                          )}
                          <span className="text-[11px] font-mono text-stone-400 ml-auto lg:ml-2">
                            Masuk: {order.createdAt}
                            {order.printedAt ? ` • Cetak: ${order.printedAt}` : ''}
                            {order.completedAt ? ` • Selesai: ${order.completedAt}` : ''}
                          </span>
                        </div>

                        {order.errorMessage && (
                          <div className="text-[11px] font-bold text-mercon bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg inline-block">
                            ⚠ {order.errorMessage}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-stone-100">
                        <div className="font-mono text-base font-extrabold text-mercon">
                          {formatRupiah(order.totalPrice)}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => adminReprintOrder(order.id)}
                            className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-300 text-xs font-bold hover:bg-amber-100 transition cursor-pointer"
                          >
                            🖨️ Cetak Ulang
                          </button>
                          <button
                            type="button"
                            onClick={() => setModalOrderId(order.id)}
                            className="px-3 py-1.5 rounded-xl bg-white text-charcoal border border-stone-300 text-xs font-bold hover:border-charcoal transition cursor-pointer"
                          >
                            Lihat Struk
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleOrderComplete(order.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                              isCompleted
                                ? 'bg-stone-200 text-stone-700 hover:bg-stone-300'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                            }`}
                          >
                            {isCompleted ? 'Batal Selesai' : '✓ Selesai'}
                          </button>
                        </div>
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
                      <div
                        className={`w-11 h-11 rounded-xl bg-gradient-to-br ${menu.gradient} flex items-center justify-center text-xl shrink-0`}
                      >
                        {menu.emoji}
                      </div>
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
                    adminReprintOrder(targetId);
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
      </main>
    </div>
  );
}
