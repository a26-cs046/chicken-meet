import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuthContext } from './authContext';
import { useOrderContext } from './orderContext';
import { useAutoPrintPoller } from '../hooks/useAutoPrintPoller';
import { useScreenWakeLock } from '../hooks/useScreenWakeLock';
import { formatDurationLabel, formatTimeNow } from '../utils/formatUtils';
import {
  connectBluetoothPrinter,
  defaultRawBtWsUrl,
  disconnectBluetoothPrinter,
  getBluetoothPrinterStatus,
  isWebBluetoothSupported,
  reconnectBluetoothPrinter,
  sendReceiptToRawBt,
  testRawBtWebSocket
} from '../utils/rawBtBridge';

const transportModeStorageKey = 'chickenMeetPrinterTransportMode';
const PrinterContext = createContext(null);

export function PrinterProvider({ children }) {
  const location = useLocation();
  const { isAdminAuthenticated, isPrinterAuthenticated } = useAuthContext();
  const {
    printerHardware,
    upsertSyncedOrder,
    triggerReceiptFeedAnimation,
    showToast
  } = useOrderContext();

  const [isAutoPrintEnabled, setIsAutoPrintEnabled] = useState(true);
  const [keepScreenAwake, setKeepScreenAwake] = useState(true);
  const [transportMode, setTransportMode] = useState(() => {
    try {
      const saved = window.localStorage.getItem(transportModeStorageKey);
      if (saved && ['bluetooth', 'websocket', 'intent', 'simulation'].includes(saved)) {
        return saved;
      }
    } catch {
      // Abaikan error akses localStorage
    }
    return 'bluetooth';
  });
  const [wsUrl, setWsUrl] = useState(defaultRawBtWsUrl);
  const [wsStatus, setWsStatus] = useState('untested');
  const [bleStatus, setBleStatus] = useState(() => getBluetoothPrinterStatus());
  const [isConnectingBle, setIsConnectingBle] = useState(false);
  const [isSendingDirect, setIsSendingDirect] = useState(false);

  const webBluetoothAvailable = isWebBluetoothSupported();

  useEffect(() => {
    try {
      window.localStorage.setItem(transportModeStorageKey, transportMode);
    } catch {
      // Abaikan error tulis localStorage
    }
  }, [transportMode]);

  const isOnAdminRoute = location.pathname.startsWith('/admin') && !location.pathname.includes('/login');
  const isOnPrinterRoute =
    location.pathname.startsWith('/printer-mode') && !location.pathname.includes('/login');
  const isStaffSessionActive =
    (isOnAdminRoute && isAdminAuthenticated) || (isOnPrinterRoute && isPrinterAuthenticated);

  // Di /admin, auto-print hanya aktif jika printer Bluetooth sudah dihubungkan pada perangkat ini
  // agar laptop admin yang tidak terhubung printer tidak mengambil alih antrean cetak HP kasir.
  const shouldPollPrintJobs = useMemo(() => {
    if (!isStaffSessionActive || !isAutoPrintEnabled) return false;
    if (isOnPrinterRoute) return true;
    if (isOnAdminRoute) {
      return transportMode === 'bluetooth' && bleStatus.hasPairedDevice;
    }
    return false;
  }, [
    isStaffSessionActive,
    isAutoPrintEnabled,
    isOnPrinterRoute,
    isOnAdminRoute,
    transportMode,
    bleStatus.hasPairedDevice
  ]);

  const shouldKeepWakeLock =
    keepScreenAwake && (isOnPrinterRoute || (isOnAdminRoute && bleStatus.hasPairedDevice));

  const { isSupported: isWakeLockSupported, isWakeLockActive } =
    useScreenWakeLock(shouldKeepWakeLock);

  const handleJobPrinted = useCallback(() => {
    triggerReceiptFeedAnimation(false);
  }, [triggerReceiptFeedAnimation]);

  const {
    isPollingNow,
    pollCount,
    lastPollAt,
    pollerSource,
    lastError,
    isSessionExpired,
    triggerManualPoll
  } = useAutoPrintPoller({
    enabled: shouldPollPrintJobs,
    printerHardware,
    transportMode,
    wsUrl,
    pollIntervalMs: 3000,
    onOrderSynced: upsertSyncedOrder,
    onJobPrinted: handleJobPrinted,
    onToast: showToast
  });

  const connectPrinter = useCallback(async () => {
    setIsConnectingBle(true);
    try {
      const nextStatus = await connectBluetoothPrinter((updatedState) => {
        setBleStatus(updatedState);
      });
      setBleStatus(nextStatus);
      setTransportMode('bluetooth');
      showToast(
        `Printer "${nextStatus.deviceName}" terhubung! Struk otomatis tercetak saat pesanan masuk.`,
        'success'
      );
      window.setTimeout(() => {
        triggerManualPoll();
      }, 250);
      return nextStatus;
    } catch (error) {
      if (error?.name === 'NotFoundError') {
        showToast('Pemilihan printer dibatalkan.', 'info');
      } else {
        showToast(error?.message || 'Gagal menghubungkan printer Bluetooth.', 'error');
      }
      return null;
    } finally {
      setIsConnectingBle(false);
    }
  }, [showToast, triggerManualPoll]);

  const reconnectPrinter = useCallback(async () => {
    setIsConnectingBle(true);
    try {
      const nextStatus = await reconnectBluetoothPrinter();
      setBleStatus(nextStatus);
      showToast(`Printer "${nextStatus.deviceName}" tersambung kembali.`, 'success');
      window.setTimeout(() => {
        triggerManualPoll();
      }, 250);
      return nextStatus;
    } catch (error) {
      showToast(
        error?.message || 'Gagal menyambung ulang. Pastikan printer menyala lalu coba lagi.',
        'error'
      );
      return null;
    } finally {
      setIsConnectingBle(false);
    }
  }, [showToast, triggerManualPoll]);

  const disconnectPrinter = useCallback(() => {
    const nextStatus = disconnectBluetoothPrinter();
    setBleStatus(nextStatus);
    showToast('Koneksi printer diputuskan.', 'info');
    return nextStatus;
  }, [showToast]);

  const testWebSocket = useCallback(async () => {
    setWsStatus('checking');
    const result = await testRawBtWebSocket(wsUrl);
    if (result.connected) {
      setWsStatus('connected');
      setTransportMode('websocket');
      showToast(`RawBT WebSocket terhubung (${wsUrl})!`, 'success');
    } else {
      setWsStatus('disconnected');
      showToast(result.error, 'warning');
    }
    return result;
  }, [wsUrl, showToast]);

  const printOrderNow = useCallback(
    async (targetOrder, modeOverride = null) => {
      if (!targetOrder) return false;
      const activeTransport = modeOverride || transportMode;
      setIsSendingDirect(true);

      try {
        upsertSyncedOrder({ ...targetOrder, printStatus: 'PRINTING', errorMessage: null });

        if (printerHardware === 'OFFLINE') {
          const errMsg = 'Printer sedang mati / tidak terhubung';
          upsertSyncedOrder({ ...targetOrder, printStatus: 'PENDING', errorMessage: errMsg });
          showToast(`⚠️ ${targetOrder.queueNumber} tertunda (${errMsg}).`, 'warning');
          return false;
        }

        if (printerHardware === 'PAPER_OUT') {
          const errMsg = 'Kertas thermal habis atau tutup terbuka';
          upsertSyncedOrder({ ...targetOrder, printStatus: 'ERROR', errorMessage: errMsg });
          showToast(`⚠️ ${targetOrder.queueNumber} gagal cetak (${errMsg}).`, 'error');
          return false;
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
          `🖨️ Struk ${targetOrder.queueNumber} berhasil dicetak (${formatDurationLabel(result.durationSec)} dtk).`,
          'success'
        );
        return true;
      } catch (error) {
        const errMsg = error?.message || 'Gagal mencetak struk ke printer.';
        upsertSyncedOrder({ ...targetOrder, printStatus: 'ERROR', errorMessage: errMsg });
        showToast(`⚠️ ${errMsg}`, 'error');
        return false;
      } finally {
        setIsSendingDirect(false);
      }
    },
    [transportMode, printerHardware, wsUrl, upsertSyncedOrder, triggerReceiptFeedAnimation, showToast]
  );

  const sendTestPrint = useCallback(async () => {
    const testId = `T${String(Date.now()).slice(-3)}`;
    const testOrder = {
      id: testId,
      queueNumber: `#${testId}`,
      customerName: 'Tes Cetak Struk',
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
    return printOrderNow(testOrder);
  }, [upsertSyncedOrder, printOrderNow]);

  const contextValue = useMemo(
    () => ({
      isAutoPrintEnabled,
      setIsAutoPrintEnabled,
      keepScreenAwake,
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
      shouldPollPrintJobs,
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
    }),
    [
      isAutoPrintEnabled,
      keepScreenAwake,
      transportMode,
      wsUrl,
      wsStatus,
      bleStatus,
      webBluetoothAvailable,
      isConnectingBle,
      isSendingDirect,
      isWakeLockSupported,
      isWakeLockActive,
      shouldPollPrintJobs,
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
    ]
  );

  return <PrinterContext.Provider value={contextValue}>{children}</PrinterContext.Provider>;
}

export function usePrinterContext() {
  const ctx = useContext(PrinterContext);
  if (!ctx) {
    throw new Error('usePrinterContext harus digunakan di dalam PrinterProvider.');
  }
  return ctx;
}
