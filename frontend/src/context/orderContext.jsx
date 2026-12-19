import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { initialOrders, menuItems as fallbackMenuItems, riceAddonPrice } from '../utils/menuCatalog';
import { formatDurationLabel, formatTimeNow } from '../utils/formatUtils';
import { extractNlpNote } from '../utils/nlpExtractor';
import { loadCatalogMenus } from '../services/menuService';
import { fetchStoreStatus, updateStoreStatusApi } from '../services/apiClient';
import {
  createOrderWithAdapter,
  fetchAdminOrdersWithAdapter,
  triggerReprintWithAdapter,
  updateMenuAvailabilityWithAdapter,
  updateOrderStatusWithAdapter
} from '../services/orderService';
import {
  getSavedCustomerOrderIds,
  normalizeQueueCode,
  saveCustomerOrderId,
  trackOrderStatus
} from '../services/orderTrackingService';
import { detectTimestampAnomaly } from '../utils/orderValidation';

const storeOpenStorageKey = 'chickenMeetStoreOpen';
const OrderContext = createContext(null);

function readLocalStoreOpen() {
  try {
    const raw = window.localStorage.getItem(storeOpenStorageKey);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function saveLocalStoreOpen(isOpen) {
  try {
    window.localStorage.setItem(storeOpenStorageKey, isOpen ? 'true' : 'false');
  } catch {
    // Abaikan error localStorage
  }
}

export function OrderProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [isStoreOpen, setIsStoreOpen] = useState(() => readLocalStoreOpen());
  const [isUpdatingStoreStatus, setIsUpdatingStoreStatus] = useState(false);
  const [catalogMenus, setCatalogMenus] = useState([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);
  const [catalogSource, setCatalogSource] = useState('loading'); // 'loading' | 'api' | 'fallback'
  const [catalogError, setCatalogError] = useState(null);

  const [orders, setOrders] = useState(initialOrders);
  const [ordersSource, setOrdersSource] = useState('fallback'); // 'api' | 'fallback'
  const [customerOrderIds, setCustomerOrderIds] = useState(() => getSavedCustomerOrderIds());
  const [printerHardware, setPrinterHardware] = useState('NORMAL');
  const [latestOrderId, setLatestOrderId] = useState(initialOrders[0]?.id || 'A004');
  const [selectedReceiptId, setSelectedReceiptId] = useState(initialOrders[0]?.id || 'A004');
  const [printAnimationTick, setPrintAnimationTick] = useState(0);
  const [toasts, setToasts] = useState([]);

  const nextQueueNumRef = useRef(5);
  const printerHardwareRef = useRef('NORMAL');
  const ordersRef = useRef(orders);
  const catalogMenusRef = useRef(catalogMenus);
  const toastCounterRef = useRef(1);

  ordersRef.current = orders;
  catalogMenusRef.current = catalogMenus;
  printerHardwareRef.current = printerHardware;

  const dismissToast = useCallback((toastId) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== toastId));
  }, []);

  const showToast = useCallback((message, type = 'info') => {
    const id = toastCounterRef.current++;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3800);
  }, []);

  const refreshCatalogMenus = useCallback(async () => {
    setIsCatalogLoading(true);
    const result = await loadCatalogMenus(fallbackMenuItems);
    setCatalogMenus(result.items);
    setCatalogSource(result.source);
    setCatalogError(result.error);
    setIsCatalogLoading(false);
    return result;
  }, []);

  const refreshStoreStatus = useCallback(async () => {
    try {
      const response = await fetchStoreStatus();
      const data = response?.data ?? response;
      if (typeof data?.isOpen === 'boolean') {
        setIsStoreOpen(data.isOpen);
        saveLocalStoreOpen(data.isOpen);
        return data.isOpen;
      }
    } catch {
      // Gunakan state lokal jika backend belum menyediakan /store/status
    }
    return readLocalStoreOpen();
  }, []);

  const toggleStoreOpen = useCallback(async () => {
    const nextIsOpen = !isStoreOpen;
    setIsUpdatingStoreStatus(true);
    try {
      const response = await updateStoreStatusApi(nextIsOpen);
      const data = response?.data ?? response;
      const confirmedOpen = typeof data?.isOpen === 'boolean' ? data.isOpen : nextIsOpen;
      setIsStoreOpen(confirmedOpen);
      saveLocalStoreOpen(confirmedOpen);
      showToast(
        confirmedOpen
          ? '🟢 Warung dibuka kembali — pelanggan sudah bisa memesan.'
          : '🔴 Warung ditutup — tombol pesan pada halaman pelanggan dinonaktifkan.',
        confirmedOpen ? 'success' : 'warning'
      );
      return confirmedOpen;
    } catch (error) {
      const status = error?.response?.status;
      if (status === 401 || status === 403) {
        showToast('Sesi admin habis, silakan login ulang.', 'error');
        return isStoreOpen;
      }
      // Fallback lokal jika endpoint /admin/store/status belum dideploy di server backend
      setIsStoreOpen(nextIsOpen);
      saveLocalStoreOpen(nextIsOpen);
      showToast(
        nextIsOpen
          ? '🟢 Warung dibuka (mode lokal — pastikan backend sudah diperbarui).'
          : '🔴 Warung ditutup (mode lokal — pastikan backend sudah diperbarui).',
        'warning'
      );
      return nextIsOpen;
    } finally {
      setIsUpdatingStoreStatus(false);
    }
  }, [isStoreOpen, showToast]);

  useEffect(() => {
    refreshCatalogMenus();
    refreshStoreStatus();
    const statusInterval = window.setInterval(() => {
      refreshStoreStatus();
    }, 15000);
    return () => window.clearInterval(statusInterval);
  }, [refreshCatalogMenus, refreshStoreStatus]);

  const refreshAdminOrders = useCallback(async () => {
    const result = await fetchAdminOrdersWithAdapter();
    if (result.source === 'api' && Array.isArray(result.orders)) {
      setOrders(result.orders);
      setOrdersSource('api');
      if (result.orders[0]) {
        setSelectedReceiptId((prev) => prev || result.orders[0].id);
      }
      return result;
    }
    setOrdersSource('fallback');
    return result;
  }, []);

  const refreshCustomerOrders = useCallback(async () => {
    const savedIds = getSavedCustomerOrderIds();
    if (savedIds.length === 0) return;

    const fetched = await Promise.all(
      savedIds.map((id) => trackOrderStatus(id, ordersRef.current))
    );
    const apiOrders = fetched
      .filter((entry) => entry.source === 'api' && entry.order)
      .map((entry) => entry.order);

    if (apiOrders.length > 0) {
      setOrders((prev) => {
        const merged = new Map(prev.map((order) => [normalizeQueueCode(order.id), order]));
        apiOrders.forEach((order) => {
          merged.set(normalizeQueueCode(order.id), order);
        });
        return Array.from(merged.values());
      });
      setOrdersSource('api');
    }
  }, []);

  const triggerReceiptFeedAnimation = useCallback(
    (withToast = false) => {
      setPrintAnimationTick((prev) => prev + 1);
      if (withToast) {
        showToast('Preview animasi kertas struk 58mm dijalankan.', 'info');
      }
    },
    [showToast]
  );

  const dispatchPrintJob = useCallback(
    (orderId, isReprint = false) => {
      setSelectedReceiptId(orderId);
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? {
                ...order,
                printStatus: 'PRINTING',
                errorMessage: null,
                retryCount: isReprint ? order.retryCount + 1 : order.retryCount
              }
            : order
        )
      );

      const currentHardware = printerHardwareRef.current;

      if (currentHardware === 'OFFLINE') {
        window.setTimeout(() => {
          setOrders((prev) =>
            prev.map((order) =>
              order.id === orderId
                ? {
                    ...order,
                    printStatus: 'PENDING',
                    errorMessage: 'Printer Bluetooth mati / koneksi RawBT terputus'
                  }
                : order
            )
          );
          showToast(`⚠️ Printer mati! #${orderId} aman masuk antrean PENDING.`, 'warning');
        }, 1000);
        return;
      }

      if (currentHardware === 'PAPER_OUT') {
        window.setTimeout(() => {
          setOrders((prev) =>
            prev.map((order) =>
              order.id === orderId
                ? {
                    ...order,
                    printStatus: 'ERROR',
                    errorMessage: 'Tutup kertas thermal 58mm terbuka / kertas habis'
                  }
                : order
            )
          );
          showToast(`⚠️ Kertas habis! #${orderId} berstatus ERROR (tidak hang).`, 'error');
        }, 1000);
        return;
      }

      const duration = isReprint ? 1.9 : 2.3;
      window.setTimeout(() => {
        const liveHardware = printerHardwareRef.current;
        if (liveHardware !== 'NORMAL') {
          setOrders((prev) =>
            prev.map((order) =>
              order.id === orderId
                ? {
                    ...order,
                    printStatus: liveHardware === 'OFFLINE' ? 'PENDING' : 'ERROR',
                    errorMessage:
                      liveHardware === 'OFFLINE'
                        ? 'Koneksi terputus saat mencetak'
                        : 'Kertas habis saat mencetak'
                  }
                : order
            )
          );
          return;
        }

        setOrders((prev) =>
          prev.map((order) =>
            order.id === orderId
              ? {
                  ...order,
                  printStatus: 'PRINTED',
                  printDuration: duration,
                  printedAt: formatTimeNow(),
                  errorMessage: null
                }
              : order
          )
        );
        triggerReceiptFeedAnimation(false);
        showToast(
          `🖨️ Struk #${orderId} tercetak otomatis (${formatDurationLabel(duration)} detik)!`,
          'success'
        );
      }, 2300);
    },
    [showToast, triggerReceiptFeedAnimation]
  );

  const flushPendingPrintQueue = useCallback(() => {
    const pendingJobs = ordersRef.current.filter(
      (order) => order.printStatus === 'PENDING' || order.printStatus === 'ERROR'
    );
    if (pendingJobs.length === 0) return;

    showToast(
      `Memproses ulang ${pendingJobs.length} antrean cetak tertunda secara otomatis...`,
      'info'
    );
    pendingJobs.forEach((order, index) => {
      window.setTimeout(() => {
        dispatchPrintJob(order.id, true);
      }, index * 700);
    });
  }, [dispatchPrintJob, showToast]);

  const setPrinterHardwareState = useCallback(
    (nextMode) => {
      const previousMode = printerHardwareRef.current;
      printerHardwareRef.current = nextMode;
      setPrinterHardware(nextMode);

      if (nextMode === 'OFFLINE') {
        showToast('Simulasi aktif: Thermal Printer dimatikan (Bluetooth terputus).', 'warning');
      } else if (nextMode === 'PAPER_OUT') {
        showToast('Simulasi aktif: Tutup kertas printer terbuka / kertas habis.', 'error');
      } else {
        showToast('Printer kembali NORMAL (Terhubung ke RawBT).', 'success');
        if (previousMode !== 'NORMAL') {
          window.setTimeout(() => {
            flushPendingPrintQueue();
          }, 120);
        }
      }
    },
    [flushPendingPrintQueue, showToast]
  );

  const addCartItem = useCallback(
    (menuItem, { sauce = null, addRice = false, riceType = null, qty = 1 }) => {
      if (!isStoreOpen) {
        showToast('Maaf, warung sedang tutup. Pemesanan sementara dinonaktifkan.', 'warning');
        return;
      }
      if (menuItem.isAvailable === false) {
        showToast(`${menuItem.name} sedang habis, silakan pilih menu lain.`, 'warning');
        return;
      }
      const resolvedRiceType =
        addRice || menuItem.hasRiceVariant ? riceType || 'Nasi Putih' : null;
      const uid = `${menuItem.id}|${sauce || ''}|${addRice ? 'rice' : 'norice'}|${resolvedRiceType || ''}`;
      setCart((prev) => {
        const existingIndex = prev.findIndex((item) => item.uid === uid);
        if (existingIndex !== -1) {
          return prev.map((item, idx) =>
            idx === existingIndex ? { ...item, qty: item.qty + qty } : item
          );
        }
        return [
          ...prev,
          {
            uid,
            menuId: menuItem.id,
            name: menuItem.name,
            category: menuItem.category,
            basePrice: menuItem.price,
            sauce,
            addRice,
            riceType: resolvedRiceType,
            qty
          }
        ];
      });
      showToast(`${menuItem.name} ditambahkan ke keranjang!`, 'success');
    },
    [isStoreOpen, showToast]
  );

  const quickAddRecommendation = useCallback(
    (menuId) => {
      if (!isStoreOpen) {
        showToast('Maaf, warung sedang tutup. Pemesanan sementara dinonaktifkan.', 'warning');
        return;
      }
      const drink = catalogMenusRef.current.find((item) => item.id === menuId);
      if (!drink || drink.isAvailable === false) return;
      const resolvedRiceType = drink.hasRiceVariant ? 'Nasi Putih' : null;
      const uid = `${drink.id}||norice|${resolvedRiceType || ''}`;
      setCart((prev) => {
        const existingIndex = prev.findIndex((item) => item.uid === uid);
        if (existingIndex !== -1) {
          return prev.map((item, idx) =>
            idx === existingIndex ? { ...item, qty: item.qty + 1 } : item
          );
        }
        return [
          ...prev,
          {
            uid,
            menuId: drink.id,
            name: drink.name,
            category: drink.category,
            basePrice: drink.price,
            sauce: null,
            addRice: false,
            riceType: resolvedRiceType,
            qty: 1
          }
        ];
      });
      showToast(`${drink.name} ditambahkan ke keranjang!`, 'success');
    },
    [isStoreOpen, showToast]
  );

  const updateCartQty = useCallback((uid, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.uid === uid ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  }, []);

  const updateCartItemOptions = useCallback((uid, { sauce, addRice, riceType }) => {
    setCart((prev) => {
      const targetIndex = prev.findIndex((item) => item.uid === uid);
      if (targetIndex === -1) return prev;

      const targetItem = prev[targetIndex];
      const menuDef = catalogMenusRef.current.find((menu) => menu.id === targetItem.menuId);
      const nextSauce = sauce !== undefined ? sauce : targetItem.sauce;
      const nextAddRice = addRice !== undefined ? Boolean(addRice) : targetItem.addRice;
      const needsRiceType = nextAddRice || Boolean(menuDef?.hasRiceVariant);
      const nextRiceType = needsRiceType
        ? riceType !== undefined
          ? riceType || 'Nasi Putih'
          : targetItem.riceType || 'Nasi Putih'
        : null;
      const nextUid = `${targetItem.menuId}|${nextSauce || ''}|${nextAddRice ? 'rice' : 'norice'}|${nextRiceType || ''}`;

      if (nextUid === uid) return prev;

      const duplicateIndex = prev.findIndex(
        (item, idx) => idx !== targetIndex && item.uid === nextUid
      );

      if (duplicateIndex !== -1) {
        return prev
          .map((item, idx) =>
            idx === duplicateIndex ? { ...item, qty: item.qty + targetItem.qty } : item
          )
          .filter((_, idx) => idx !== targetIndex);
      }

      return prev.map((item, idx) =>
        idx === targetIndex
          ? {
              ...item,
              uid: nextUid,
              sauce: nextSauce,
              addRice: nextAddRice,
              riceType: nextRiceType
            }
          : item
      );
    });
  }, []);

  const removeCartItem = useCallback((uid) => {
    setCart((prev) => prev.filter((item) => item.uid !== uid));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    showToast('Keranjang belanja telah dikosongkan.', 'info');
  }, [showToast]);

  const submitCustomerOrder = useCallback(
    async (checkoutPayload) => {
      const apiResult = await createOrderWithAdapter(
        checkoutPayload,
        cart,
        checkoutPayload.idempotencyKey
      );

      if (apiResult.source === 'api' && apiResult.order) {
        const dbOrder = apiResult.order;
        setOrders((prev) => [dbOrder, ...prev.filter((item) => item.id !== dbOrder.id)]);
        setOrdersSource('api');
        setCustomerOrderIds(saveCustomerOrderId(dbOrder.id));
        setLatestOrderId(dbOrder.id);
        setSelectedReceiptId(dbOrder.id);
        setCart([]);
        showToast(`Pesanan ${dbOrder.queueNumber} berhasil tersimpan ke database!`, 'success');
        return dbOrder;
      }

      // Fallback in-memory hanya jika endpoint POST /api/v1/orders belum tersedia di backend
      const queueCode = `A${String(nextQueueNumRef.current).padStart(3, '0')}`;
      nextQueueNumRef.current += 1;

      const cleanNote = String(checkoutPayload.note || '').trim().slice(0, 100);
      const nlpTags = extractNlpNote(cleanNote);
      const isTakeAway = checkoutPayload.orderType === 'TAKE_AWAY';

      const orderItems = cart.map((item) => ({
        name: item.name,
        qty: item.qty,
        sauce: item.sauce,
        addRice: item.addRice,
        riceType: item.riceType || null,
        subtotal: (item.basePrice + (item.addRice ? riceAddonPrice : 0)) * item.qty
      }));

      const totalPrice = orderItems.reduce((sum, item) => sum + item.subtotal, 0);

      const fallbackOrder = {
        id: queueCode,
        queueNumber: `#${queueCode}`,
        customerName: checkoutPayload.name.trim(),
        whatsapp: isTakeAway ? checkoutPayload.whatsapp.trim() : '',
        orderType: checkoutPayload.orderType,
        tableNumber:
          !isTakeAway && checkoutPayload.paymentMethod === 'CASH'
            ? checkoutPayload.tableNumber.trim()
            : null,
        paymentMethod: isTakeAway ? 'QRIS' : checkoutPayload.paymentMethod,
        items: orderItems,
        totalPrice,
        rawNote: cleanNote,
        nlpTags,
        printStatus: 'PRINTING',
        orderStatus: 'PREPARING',
        printDuration: null,
        createdAt: formatTimeNow(),
        printedAt: null,
        completedAt: null,
        errorMessage: null,
        retryCount: 0,
        isNew: true
      };

      setOrders((prev) => [fallbackOrder, ...prev]);
      setOrdersSource('fallback');
      setCustomerOrderIds(saveCustomerOrderId(fallbackOrder.id));
      setLatestOrderId(fallbackOrder.id);
      setSelectedReceiptId(fallbackOrder.id);
      setCart([]);

      if (apiResult.endpointMissing) {
        showToast(
          'Endpoint POST /api/v1/orders belum aktif di backend; pesanan disimpan sementara di sesi aktif.',
          'warning'
        );
      }

      dispatchPrintJob(fallbackOrder.id, false);
      return fallbackOrder;
    },
    [cart, dispatchPrintJob, showToast]
  );

  const upsertSyncedOrder = useCallback((syncedOrder) => {
    if (!syncedOrder?.id) return;
    setOrders((prev) => {
      const exists = prev.some((item) => item.id === syncedOrder.id);
      if (exists) {
        return prev.map((item) => (item.id === syncedOrder.id ? { ...item, ...syncedOrder } : item));
      }
      return [syncedOrder, ...prev];
    });
    setSelectedReceiptId(syncedOrder.id);
  }, []);

  const createQuickPrinterTestOrder = useCallback(() => {
    const queueCode = `A${String(nextQueueNumRef.current).padStart(3, '0')}`;
    nextQueueNumRef.current += 1;

    const sampleOrder = {
      id: queueCode,
      queueNumber: `#${queueCode}`,
      customerName: 'Uji Dapur (Gen Z)',
      whatsapp: '081234567890',
      orderType: 'TAKE_AWAY',
      tableNumber: null,
      paymentMethod: 'QRIS',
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
      nlpTags: extractNlpNote('ayamnya dipisah, tanpa daun jeruk'),
      printStatus: 'PRINTING',
      orderStatus: 'PREPARING',
      printDuration: null,
      createdAt: formatTimeNow(),
      printedAt: null,
      completedAt: null,
      errorMessage: null,
      retryCount: 0,
      isNew: true
    };

    setOrders((prev) => [sampleOrder, ...prev]);
    setLatestOrderId(sampleOrder.id);
    setSelectedReceiptId(sampleOrder.id);
    dispatchPrintJob(sampleOrder.id, false);
  }, [dispatchPrintJob]);

  const adminReprintOrder = useCallback(
    async (orderId) => {
      const targetOrder = ordersRef.current.find((order) => order.id === orderId);
      const targetPrintJobId = targetOrder?.printJobId || orderId;
      const label = targetOrder?.queueNumber || `#${orderId}`;

      showToast(`Memicu cetak ulang untuk ${label}...`, 'info');
      const apiResult = await triggerReprintWithAdapter(targetPrintJobId);
      if (apiResult.source === 'api' && apiResult.ok) {
        await refreshAdminOrders();
        showToast(`Permintaan cetak ulang ${label} terkirim ke antrean database.`, 'success');
        return;
      }
      dispatchPrintJob(orderId, true);
    },
    [dispatchPrintJob, refreshAdminOrders, showToast]
  );

  const toggleOrderComplete = useCallback(
    async (orderId) => {
      const targetOrder = ordersRef.current.find((order) => order.id === orderId);
      if (!targetOrder) return;
      const nextStatus = targetOrder.orderStatus === 'COMPLETED' ? 'PREPARING' : 'COMPLETED';

      const apiResult = await updateOrderStatusWithAdapter(orderId, nextStatus);
      if (apiResult.source === 'api' && apiResult.ok) {
        setOrders((prev) =>
          prev.map((order) =>
            order.id === orderId
              ? apiResult.order || {
                  ...order,
                  orderStatus: nextStatus,
                  completedAt: nextStatus === 'COMPLETED' ? formatTimeNow() : null,
                  isNew: false
                }
              : order
          )
        );
      } else {
        setOrders((prev) =>
          prev.map((order) =>
            order.id === orderId
              ? {
                  ...order,
                  orderStatus: nextStatus,
                  completedAt: nextStatus === 'COMPLETED' ? formatTimeNow() : null,
                  isNew: false
                }
              : order
          )
        );
      }

      showToast(
        `${targetOrder.queueNumber} ditandai ${nextStatus === 'COMPLETED' ? 'Selesai' : 'Sedang Disiapkan'}.`,
        'success'
      );
    },
    [showToast]
  );

  const toggleMenuAvailability = useCallback(
    async (menuId) => {
      const targetMenu = catalogMenusRef.current.find((item) => item.id === menuId);
      if (!targetMenu) return;

      const nextAvailable = targetMenu.isAvailable === false;
      await updateMenuAvailabilityWithAdapter(menuId, nextAvailable);

      setCatalogMenus((prev) =>
        prev.map((item) => (item.id === menuId ? { ...item, isAvailable: nextAvailable } : item))
      );

      showToast(
        `${targetMenu.name} ditandai ${nextAvailable ? 'Tersedia' : 'Habis'}.`,
        nextAvailable ? 'success' : 'warning'
      );
    },
    [showToast]
  );

  const cartStats = useMemo(() => {
    let totalQty = 0;
    let totalPrice = 0;
    let hasSpicyOrChicken = false;

    cart.forEach((item) => {
      totalQty += item.qty;
      const unitPrice = item.basePrice + (item.addRice ? riceAddonPrice : 0);
      totalPrice += unitPrice * item.qty;
      if (item.category !== 'Minuman' && item.menuId !== 'M29') {
        hasSpicyOrChicken = true;
      }
    });

    return { totalQty, totalPrice, hasSpicyOrChicken };
  }, [cart]);

  const normalizedOrders = useMemo(
    () =>
      orders.map((order) => ({
        ...order,
        isTimestampAnomaly: detectTimestampAnomaly(order)
      })),
    [orders]
  );

  const customerOrders = useMemo(() => {
    const idSet = new Set(customerOrderIds.map((id) => normalizeQueueCode(id)));
    return normalizedOrders.filter((order) => idSet.has(normalizeQueueCode(order.id)));
  }, [normalizedOrders, customerOrderIds]);

  const activeCustomerOrderCount = useMemo(
    () => customerOrders.filter((order) => order.orderStatus !== 'COMPLETED').length,
    [customerOrders]
  );

  const findOrderByCode = useCallback(
    (code) => {
      const normalized = normalizeQueueCode(code);
      if (!normalized) return null;
      return (
        normalizedOrders.find(
          (order) =>
            normalizeQueueCode(order.id) === normalized ||
            normalizeQueueCode(order.queueNumber) === normalized
        ) || null
      );
    },
    [normalizedOrders]
  );

  const rememberCustomerOrder = useCallback((orderId) => {
    setCustomerOrderIds(saveCustomerOrderId(orderId));
  }, []);

  const contextValue = useMemo(
    () => ({
      cart,
      cartStats,
      catalogMenus,
      isStoreOpen,
      isUpdatingStoreStatus,
      isCatalogLoading,
      catalogSource,
      catalogError,
      orders: normalizedOrders,
      ordersSource,
      customerOrders,
      activeCustomerOrderCount,
      printerHardware,
      latestOrderId,
      selectedReceiptId,
      printAnimationTick,
      toasts,
      setSelectedReceiptId,
      refreshCatalogMenus,
      refreshStoreStatus,
      toggleStoreOpen,
      refreshAdminOrders,
      refreshCustomerOrders,
      addCartItem,
      quickAddRecommendation,
      updateCartQty,
      updateCartItemOptions,
      removeCartItem,
      clearCart,
      submitCustomerOrder,
      dispatchPrintJob,
      setPrinterHardwareState,
      flushPendingPrintQueue,
      createQuickPrinterTestOrder,
      upsertSyncedOrder,
      adminReprintOrder,
      toggleOrderComplete,
      toggleMenuAvailability,
      triggerReceiptFeedAnimation,
      findOrderByCode,
      rememberCustomerOrder,
      showToast,
      dismissToast
    }),
    [
      cart,
      cartStats,
      catalogMenus,
      isStoreOpen,
      isUpdatingStoreStatus,
      isCatalogLoading,
      catalogSource,
      catalogError,
      normalizedOrders,
      ordersSource,
      customerOrders,
      activeCustomerOrderCount,
      printerHardware,
      latestOrderId,
      selectedReceiptId,
      printAnimationTick,
      toasts,
      refreshCatalogMenus,
      refreshStoreStatus,
      toggleStoreOpen,
      refreshAdminOrders,
      refreshCustomerOrders,
      addCartItem,
      quickAddRecommendation,
      updateCartQty,
      updateCartItemOptions,
      removeCartItem,
      clearCart,
      submitCustomerOrder,
      dispatchPrintJob,
      setPrinterHardwareState,
      flushPendingPrintQueue,
      createQuickPrinterTestOrder,
      upsertSyncedOrder,
      adminReprintOrder,
      toggleOrderComplete,
      toggleMenuAvailability,
      triggerReceiptFeedAnimation,
      findOrderByCode,
      rememberCustomerOrder,
      showToast,
      dismissToast
    ]
  );

  return <OrderContext.Provider value={contextValue}>{children}</OrderContext.Provider>;
}

export function useOrderContext() {
  const ctx = useContext(OrderContext);
  if (!ctx) {
    throw new Error('useOrderContext harus digunakan di dalam OrderProvider.');
  }
  return ctx;
}
