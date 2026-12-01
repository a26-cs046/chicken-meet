import { detectTimestampAnomaly } from '../utils/orderValidation.js';

/**
 * Mengonversi payload Menu dari Backend (snake_case sesuai SRS) ke camelCase Frontend.
 */
export function mapMenuFromApi(apiMenu) {
  if (!apiMenu) return null;
  const variants = Array.isArray(apiMenu.variants_json?.sauces)
    ? apiMenu.variants_json.sauces
    : Array.isArray(apiMenu.variants)
      ? apiMenu.variants
      : [];

  return {
    id: apiMenu.id,
    name: apiMenu.name,
    category: apiMenu.category,
    price: Number(apiMenu.price || 0),
    desc: apiMenu.description || apiMenu.desc || '',
    badges: Array.isArray(apiMenu.badges) ? apiMenu.badges : [],
    variants,
    hasSauce: variants.length > 0,
    canAddRice: Boolean(apiMenu.variants_json?.can_add_rice ?? apiMenu.canAddRice),
    isAvailable: apiMenu.is_available ?? apiMenu.isAvailable ?? true,
    emoji: apiMenu.emoji || '🍗',
    gradient: apiMenu.gradient || 'from-red-600 to-orange-500',
    keywords: Array.isArray(apiMenu.keywords) ? apiMenu.keywords : []
  };
}

/**
 * Mengonversi payload pembuatan pesanan Frontend (camelCase) ke kontrak Backend POST /api/v1/orders.
 */
export function mapOrderToCreatePayload(checkoutPayload, cartItems) {
  const isTakeAway = checkoutPayload.orderType === 'TAKE_AWAY';

  return {
    customer_name: String(checkoutPayload.name || '').trim(),
    whatsapp_number: isTakeAway ? String(checkoutPayload.whatsapp || '').trim() : null,
    order_type: checkoutPayload.orderType,
    table_number:
      !isTakeAway && checkoutPayload.paymentMethod === 'CASH'
        ? String(checkoutPayload.tableNumber || '').trim()
        : null,
    payment_method: isTakeAway ? 'QRIS' : checkoutPayload.paymentMethod,
    payment_proof_name: checkoutPayload.qrisProofName || null,
    raw_note: String(checkoutPayload.note || '').trim().slice(0, 100) || null,
    items: cartItems.map((item) => ({
      menu_id: item.menuId,
      quantity: item.qty,
      selected_variant_json: {
        sauce: item.sauce || null,
        add_rice: Boolean(item.addRice)
      }
    }))
  };
}

/**
 * Mengonversi payload Order dari Backend (snake_case) ke model Frontend (camelCase).
 */
export function mapOrderFromApi(apiOrder) {
  if (!apiOrder) return null;

  const rawQueue = String(apiOrder.queue_number || apiOrder.queueNumber || apiOrder.id || '');
  const normalizedQueue = rawQueue.startsWith('#') ? rawQueue : `#${rawQueue}`;

  const mappedOrder = {
    id: apiOrder.id || rawQueue.replace(/^#/, ''),
    queueNumber: normalizedQueue,
    customerName: apiOrder.customer_name || apiOrder.customerName || 'Pelanggan',
    whatsapp: apiOrder.whatsapp_number || apiOrder.whatsapp || '',
    orderType: apiOrder.order_type || apiOrder.orderType || 'TAKE_AWAY',
    tableNumber: apiOrder.table_number ?? apiOrder.tableNumber ?? null,
    paymentMethod: apiOrder.payment_method || apiOrder.paymentMethod || 'QRIS',
    items: (apiOrder.items || apiOrder.order_items || []).map((item) => ({
      name: item.menu_name_snapshot || item.name || 'Menu',
      qty: Number(item.quantity ?? item.qty ?? 1),
      sauce: item.selected_variant_json?.sauce ?? item.sauce ?? null,
      addRice: Boolean(item.selected_variant_json?.add_rice ?? item.addRice),
      subtotal: Number(item.subtotal || 0)
    })),
    totalPrice: Number(apiOrder.total_price ?? apiOrder.totalPrice ?? 0),
    rawNote: apiOrder.raw_note ?? apiOrder.rawNote ?? '',
    nlpTags: Array.isArray(apiOrder.extracted_note_json?.tags)
      ? apiOrder.extracted_note_json.tags
      : Array.isArray(apiOrder.nlpTags)
        ? apiOrder.nlpTags
        : [],
    printStatus: apiOrder.print_job?.status || apiOrder.printStatus || 'PENDING',
    orderStatus: apiOrder.status || apiOrder.orderStatus || 'PREPARING',
    printDuration: apiOrder.print_duration ?? apiOrder.printDuration ?? null,
    createdAt: apiOrder.created_at || apiOrder.createdAt || '',
    queuedAt: apiOrder.print_job?.queued_at || apiOrder.queuedAt || null,
    printedAt: apiOrder.print_job?.printed_at || apiOrder.printedAt || null,
    completedAt: apiOrder.completed_at || apiOrder.completedAt || null,
    errorMessage: apiOrder.print_job?.error_message ?? apiOrder.errorMessage ?? null,
    retryCount: Number(apiOrder.print_job?.retry_count ?? apiOrder.retryCount ?? 0),
    isNew: Boolean(apiOrder.isNew),
    isTimestampAnomaly: Boolean(apiOrder.is_timestamp_anomaly ?? apiOrder.isTimestampAnomaly)
  };

  mappedOrder.isTimestampAnomaly = detectTimestampAnomaly(mappedOrder);
  return mappedOrder;
}
