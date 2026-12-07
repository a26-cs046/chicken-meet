import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { initialOrders, menuItems, riceAddonPrice } from '../utils/menuCatalog';
import { formatDurationLabel, formatTimeNow } from '../utils/formatUtils';
import { extractNlpNote } from '../utils/nlpExtractor';
import {
  getSavedCustomerOrderIds,
  normalizeQueueCode,
  saveCustomerOrderId
} from '../services/orderTrackingService';
import { detectTimestampAnomaly } from '../utils/orderValidation';

const ordersStorageKey = 'chickenMeetOrdersState';
const customerOrderIdsStorageKey = 'chickenMeetCustomerOrderIds';
const unavailableMenusStorageKey = 'chickenMeetUnavailableMenus';

function loadUnavailableMenuIds() {
  try {
    const raw = localStorage.getItem(unavailableMenusStorageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStoredOrders() {
  try {
    const raw = localStorage.getItem(ordersStorageKey);
    if (!raw) return initialOrders;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : initialOrders;
  } catch {
    return initialOrders;
  }
}

const OrderContext = createContext(null);

export function OrderProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState(() => loadStoredOrders());
  const [customerOrderIds, setCustomerOrderIds] = useState(() => getSavedCustomerOrderIds());
  const [unavailableMenuIds, setUnavailableMenuIds] = useState(() => loadUnavailableMenuIds());
  const [printerHardware, setPrinterHardware] = useState('NORMAL');
  const [latestOrderId, setLatestOrderId] = useState(() => loadStoredOrders()[0]?.id || 'A004');
  const [selectedReceiptId, setSelectedReceiptId] = useState(
    () => loadStoredOrders()[0]?.id || 'A004'
  );
  const [printAnimationTick, setPrintAnimationTick] = useState(0);
  const [toasts, setToasts] = useState([]);

  const nextQueueNumRef = useRef(
    Math.max(
      5,
      ...loadStoredOrders().map((order) => Number(String(order.id).replace(/\D/g, '')) + 1 || 5)
    )
  );
  const printerHardwareRef = useRef('NORMAL');
  const ordersRef = useRef(orders);
  const toastCounterRef = useRef(1);

  ordersRef.current = orders;
  printerHardwareRef.current = printerHardware;

  useEffect(() => {
    try {
      localStorage.setItem(ordersStorageKey, JSON.stringify(orders));
    } catch {
      // Abaikan jika storage penuh / mode privasi
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(unavailableMenusStorageKey, JSON.stringify(unavailableMenuIds));
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }, [unavailableMenuIds]);

  useEffect(() => {
    const handleStorageSync = (event) => {
      if (event.key === ordersStorageKey && event.newValue) {
        try {
          const syncedOrders = JSON.parse(event.newValue);
          if (Array.isArray(syncedOrders)) {
            setOrders(syncedOrders);
          }
        } catch {
          // Abaikan payload rusak
        }
      }
      if (event.key === customerOrderIdsStorageKey && event.newValue) {
        try {
          const syncedIds = JSON.parse(event.newValue);
          if (Array.isArray(syncedIds)) {
            setCustomerOrderIds(syncedIds);
          }
        } catch {
          // Abaikan payload rusak
        }
      }
      if (event.key === unavailableMenusStorageKey && event.newValue) {
        try {
          const syncedUnavailable = JSON.parse(event.newValue);
          if (Array.isArray(syncedUnavailable)) {
            setUnavailableMenuIds(syncedUnavailable);
          }
        } catch {
          // Abaikan payload rusak
        }
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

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
    (menuItem, { sauce = null, addRice = false, qty = 1 }) => {
      if (menuItem.isAvailable === false) {
        showToast(`${menuItem.name} sedang habis, silakan pilih menu lain.`, 'warning');
        return;
      }
      const uid = `${menuItem.id}|${sauce || ''}|${addRice ? 'rice' : 'norice'}`;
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
            qty
          }
        ];
      });
      showToast(`${menuItem.name} ditambahkan ke keranjang!`, 'success');
    },
    [showToast]
  );

  const quickAddRecommendation = useCallback(
    (menuId) => {
      const drink = menuItems.find((item) => item.id === menuId);
      if (!drink) return;
      const uid = `${drink.id}||norice`;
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
            qty: 1
          }
        ];
      });
      showToast(`✨ ${drink.name} ditambahkan dari Rekomendasi AI!`, 'success');
    },
    [showToast]
  );

  const updateCartQty = useCallback((uid, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.uid === uid ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  }, []);

  const removeCartItem = useCallback((uid) => {
    setCart((prev) => prev.filter((item) => item.uid !== uid));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const fillDemoCart = useCallback(() => {
    const sayap = menuItems.find((item) => item.id === 'M06');
    if (!sayap) return;
    const uid = `${sayap.id}||rice`;
    setCart((prev) => {
      if (prev.some((item) => item.uid === uid)) return prev;
      return [
        ...prev,
        {
          uid,
          menuId: sayap.id,
          name: sayap.name,
          category: sayap.category,
          basePrice: sayap.price,
          sauce: null,
          addRice: true,
          qty: 1
        }
      ];
    });
    showToast(`${sayap.name} + Nasi dimasukkan ke keranjang!`, 'success');
  }, [showToast]);

  const submitCustomerOrder = useCallback(
    (checkoutPayload) => {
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
        subtotal: (item.basePrice + (item.addRice ? riceAddonPrice : 0)) * item.qty
      }));

      const totalPrice = orderItems.reduce((sum, item) => sum + item.subtotal, 0);

      const newOrder = {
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

      setOrders((prev) => [newOrder, ...prev]);
      setCustomerOrderIds(saveCustomerOrderId(newOrder.id));
      setLatestOrderId(newOrder.id);
      setSelectedReceiptId(newOrder.id);
      setCart([]);

      dispatchPrintJob(newOrder.id, false);
      return newOrder;
    },
    [cart, dispatchPrintJob]
  );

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
    (orderId) => {
      showToast(`Memicu cetak ulang (Fallback) untuk #${orderId}...`, 'info');
      dispatchPrintJob(orderId, true);
    },
    [dispatchPrintJob, showToast]
  );

  const toggleOrderComplete = useCallback(
    (orderId) => {
      const targetOrder = ordersRef.current.find((order) => order.id === orderId);
      if (!targetOrder) return;
      const nextStatus = targetOrder.orderStatus === 'COMPLETED' ? 'PREPARING' : 'COMPLETED';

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
      showToast(
        `${targetOrder.queueNumber} ditandai ${nextStatus === 'COMPLETED' ? 'Selesai' : 'Sedang Disiapkan'}.`,
        'success'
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

  const catalogMenus = useMemo(() => {
    const unavailableSet = new Set(unavailableMenuIds);
    return menuItems.map((item) => ({
      ...item,
      isAvailable: !unavailableSet.has(item.id)
    }));
  }, [unavailableMenuIds]);

  const toggleMenuAvailability = useCallback(
    (menuId) => {
      const targetMenu = menuItems.find((item) => item.id === menuId);
      if (!targetMenu) return;

      setUnavailableMenuIds((prev) => {
        const currentlyUnavailable = prev.includes(menuId);
        const nextList = currentlyUnavailable
          ? prev.filter((id) => id !== menuId)
          : [...prev, menuId];

        showToast(
          `${targetMenu.name} ditandai ${currentlyUnavailable ? 'Tersedia' : 'Habis'}.`,
          currentlyUnavailable ? 'success' : 'warning'
        );
        return nextList;
      });
    },
    [showToast]
  );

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
      orders: normalizedOrders,
      customerOrders,
      activeCustomerOrderCount,
      printerHardware,
      latestOrderId,
      selectedReceiptId,
      printAnimationTick,
      toasts,
      setSelectedReceiptId,
      addCartItem,
      quickAddRecommendation,
      updateCartQty,
      removeCartItem,
      clearCart,
      fillDemoCart,
      submitCustomerOrder,
      dispatchPrintJob,
      setPrinterHardwareState,
      flushPendingPrintQueue,
      createQuickPrinterTestOrder,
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
      normalizedOrders,
      customerOrders,
      activeCustomerOrderCount,
      printerHardware,
      latestOrderId,
      selectedReceiptId,
      printAnimationTick,
      toasts,
      addCartItem,
      quickAddRecommendation,
      updateCartQty,
      removeCartItem,
      clearCart,
      fillDemoCart,
      submitCustomerOrder,
      dispatchPrintJob,
      setPrinterHardwareState,
      flushPendingPrintQueue,
      createQuickPrinterTestOrder,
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
