import { detectTimestampAnomaly } from '../utils/orderValidation.js';
import { menuItems as staticMenuMetadata } from '../utils/menuCatalog.js';

const menuUiMetaById = new Map(staticMenuMetadata.map((item) => [item.id, item]));

export function extractMenuListFromResponse(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data?.listMenu)) return response.data.listMenu;
  if (Array.isArray(response?.data?.menus)) return response.data.menus;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.listMenu)) return response.listMenu;
  if (Array.isArray(response?.menus)) return response.menus;
  return null;
}

export function extractOrderFromResponse(response) {
  if (!response) return null;
  if (response?.data?.order) return response.data.order;
  if (response?.order) return response.order;
  if (response?.data && !Array.isArray(response.data)) return response.data;
  return response;
}

export function extractOrderListFromResponse(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data?.orders)) return response.data.orders;
  if (Array.isArray(response?.data?.listOrder)) return response.data.listOrder;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.orders)) return response.orders;
  return null;
}

/**
 * Mengonversi payload Menu dari Backend (mendukung Prisma camelCase & SRS snake_case)
 * serta memperkaya metadata visual (emoji, gradient, deskripsi) berdasarkan menu id.
 */
export function mapMenuFromApi(apiMenu) {
  if (!apiMenu) return null;

  const uiMeta = menuUiMetaById.get(apiMenu.id) || {};
  const variantObj = apiMenu.variantsJson || apiMenu.variants_json || null;

  const variants = Array.isArray(variantObj?.sauces)
    ? variantObj.sauces
    : Array.isArray(apiMenu.variants)
      ? apiMenu.variants
      : [];

  const canAddRice = Boolean(
    variantObj?.can_add_rice ?? variantObj?.canAddRice ?? apiMenu.canAddRice ?? false
  );

  return {
    id: apiMenu.id,
    name: apiMenu.name,
    category: apiMenu.category,
    price: Number(apiMenu.price || 0),
    desc: apiMenu.description || apiMenu.desc || uiMeta.desc || '',
    badges: Array.isArray(apiMenu.badges) ? apiMenu.badges : uiMeta.badges || [],
    variants,
    hasSauce: variants.length > 0,
    canAddRice,
    isAvailable: apiMenu.isAvailable ?? apiMenu.is_available ?? true,
    emoji: apiMenu.emoji || uiMeta.emoji || '🍗',
    gradient: apiMenu.gradient || uiMeta.gradient || 'from-red-600 to-orange-500',
    keywords: Array.isArray(apiMenu.keywords)
      ? apiMenu.keywords
      : uiMeta.keywords || [
          String(apiMenu.name || '').toLowerCase(),
          String(apiMenu.category || '').toLowerCase()
        ]
  };
}

/**
 * Mengonversi payload pembuatan pesanan Frontend (camelCase) ke kontrak Backend POST /api/v1/orders.
 */
export function mapOrderToCreatePayload(checkoutPayload, cartItems) {
  const isTakeAway = checkoutPayload.orderType === 'TAKE_AWAY';

  return {
    customer_name: String(checkoutPayload.name || '').trim(),
    whatsapp_number: isTakeAway ? String(checkoutPayload.whatsapp || '').trim() : '',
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
 * Mengonversi payload Order dari Backend (Prisma camelCase atau SRS snake_case) ke model Frontend.
 */
export function mapOrderFromApi(apiOrder) {
  if (!apiOrder) return null;

  const rawQueue = String(apiOrder.queueNumber || apiOrder.queue_number || apiOrder.id || '');
  const normalizedQueue = rawQueue.startsWith('#') ? rawQueue : `#${rawQueue}`;

  const rawItems = apiOrder.orderItems || apiOrder.order_items || apiOrder.items || [];
  const rawPrintJob = apiOrder.printJob || apiOrder.print_job || null;
  const rawExtracted = apiOrder.extractedNoteJson || apiOrder.extracted_note_json || null;

  const extractedTags = Array.isArray(rawExtracted?.tags)
    ? rawExtracted.tags
    : Array.isArray(rawExtracted?.extracted_tags)
      ? rawExtracted.extracted_tags.map((tag) =>
          typeof tag === 'string' ? { label: 'Catatan', value: tag } : tag
        )
      : Array.isArray(apiOrder.nlpTags)
        ? apiOrder.nlpTags
        : [];

  const mappedOrder = {
    id: apiOrder.id || rawQueue.replace(/^#/, ''),
    queueNumber: normalizedQueue,
    customerName: apiOrder.customerName || apiOrder.customer_name || 'Pelanggan',
    whatsapp: apiOrder.whatsappNumber || apiOrder.whatsapp_number || apiOrder.whatsapp || '',
    orderType: apiOrder.orderType || apiOrder.order_type || 'TAKE_AWAY',
    tableNumber: apiOrder.tableNumber ?? apiOrder.table_number ?? null,
    paymentMethod: apiOrder.paymentMethod || apiOrder.payment_method || 'QRIS',
    items: rawItems.map((item) => {
      const variant = item.selectedVariantJson || item.selected_variant_json || null;
      return {
        name: item.menuNameSnapshot || item.menu_name_snapshot || item.name || 'Menu',
        qty: Number(item.quantity ?? item.qty ?? 1),
        sauce: variant?.sauce ?? item.sauce ?? null,
        addRice: Boolean(variant?.add_rice ?? variant?.addRice ?? item.addRice),
        subtotal: Number(item.subtotal || 0)
      };
    }),
    totalPrice: Number(apiOrder.totalPrice ?? apiOrder.total_price ?? 0),
    rawNote: apiOrder.rawNote ?? apiOrder.raw_note ?? '',
    nlpTags: extractedTags,
    printStatus: rawPrintJob?.status || apiOrder.printStatus || 'PENDING',
    orderStatus: apiOrder.status || apiOrder.orderStatus || 'PREPARING',
    printDuration: apiOrder.printDuration ?? apiOrder.print_duration ?? null,
    createdAt: apiOrder.createdAt || apiOrder.created_at || '',
    queuedAt: rawPrintJob?.queuedAt || rawPrintJob?.queued_at || apiOrder.queuedAt || null,
    printedAt: rawPrintJob?.printedAt || rawPrintJob?.printed_at || apiOrder.printedAt || null,
    completedAt: apiOrder.completedAt || apiOrder.completed_at || null,
    errorMessage:
      rawPrintJob?.errorMessage ?? rawPrintJob?.error_message ?? apiOrder.errorMessage ?? null,
    retryCount: Number(
      rawPrintJob?.retryCount ?? rawPrintJob?.retry_count ?? apiOrder.retryCount ?? 0
    ),
    isNew: Boolean(apiOrder.isNew),
    isTimestampAnomaly: Boolean(apiOrder.isTimestampAnomaly ?? apiOrder.is_timestamp_anomaly)
  };

  mappedOrder.isTimestampAnomaly = detectTimestampAnomaly(mappedOrder);
  return mappedOrder;
}
