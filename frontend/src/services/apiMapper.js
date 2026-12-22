import { detectTimestampAnomaly } from '../utils/orderValidation.js';
import { menuItems as staticMenuMetadata } from '../utils/menuCatalog.js';

const menuUiMetaById = new Map(staticMenuMetadata.map((item) => [item.id, item]));

function parseRawExtractedTag(tag) {
  if (!tag) return null;
  if (typeof tag !== 'string') return tag;
  const trimmed = tag.trim();
  if (!trimmed) return null;

  const colonIdx = trimmed.indexOf(':');
  if (colonIdx > 0) {
    const formatToken = (token) =>
      token
        .trim()
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
    const label = formatToken(trimmed.slice(0, colonIdx));
    const value = formatToken(trimmed.slice(colonIdx + 1));
    if (label && value) return { label, value };
  }

  return { label: 'Catatan', value: trimmed };
}

function formatClockIfIso(value) {
  if (!value) return null;
  const text = String(value);
  if (/^\d{2}:\d{2}:\d{2}$/.test(text)) return text;
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return text;
  return parsed.toTimeString().slice(0, 8);
}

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

  const variants =
    Array.isArray(variantObj?.sauces) && variantObj.sauces.length > 0
      ? variantObj.sauces
      : Array.isArray(apiMenu.variants) && apiMenu.variants.length > 0
        ? apiMenu.variants
        : uiMeta.variants || [];

  const canAddRice = Boolean(
    variantObj?.can_add_rice ?? variantObj?.canAddRice ?? apiMenu.canAddRice ?? uiMeta.canAddRice ?? false
  );

  const hasRiceVariant = Boolean(
    variantObj?.has_rice_variant ??
      variantObj?.hasRiceVariant ??
      apiMenu.hasRiceVariant ??
      uiMeta.hasRiceVariant ??
      false
  );

  const riceOpts =
    Array.isArray(variantObj?.rice_options) && variantObj.rice_options.length > 0
      ? variantObj.rice_options
      : Array.isArray(variantObj?.riceOptions) && variantObj.riceOptions.length > 0
        ? variantObj.riceOptions
        : uiMeta.riceOptions || [];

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
    hasRiceVariant,
    riceOptions: riceOpts,
    isAvailable: apiMenu.isAvailable ?? apiMenu.is_available ?? true,
    imageUrl: apiMenu.imageUrl || apiMenu.image_url || uiMeta.imageUrl || null,
    variantImages: uiMeta.variantImages || null,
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
 * Mengonversi payload pembuatan pesanan Frontend ke kontrak Joi Backend POST /api/v1/orders:
 * - Memakai camelCase (customerName, whatsappNumber, orderType, paymentMethod, items[].menuId, selectedVariant)
 * - tableNumber HANYA dikirim saat Dine-In + CASH (Joi.forbidden saat QRIS!)
 */
export function mapOrderToCreatePayload(checkoutPayload, cartItems) {
  const isTakeAway = checkoutPayload.orderType === 'TAKE_AWAY';
  const resolvedPaymentMethod = isTakeAway ? 'QRIS' : checkoutPayload.paymentMethod;
  const cleanNote = String(checkoutPayload.note || '').trim().slice(0, 100);

  const payload = {
    customerName: String(checkoutPayload.name || '').trim(),
    whatsappNumber: isTakeAway ? String(checkoutPayload.whatsapp || '').trim() : '',
    orderType: checkoutPayload.orderType,
    paymentMethod: resolvedPaymentMethod,
    paymentProofName: checkoutPayload.qrisProofObjectKey || checkoutPayload.qrisProofName || null,
    rawNote: cleanNote || null,
    items: cartItems.map((item) => ({
      menuId: item.menuId,
      quantity: item.qty,
      selectedVariant: {
        sauce: item.sauce || null,
        addRice: Boolean(item.addRice),
        ...(item.riceType ? { riceType: item.riceType } : {})
      }
    }))
  };

  if (!isTakeAway && resolvedPaymentMethod === 'CASH') {
    payload.tableNumber = String(checkoutPayload.tableNumber || '').trim();
  }

  return payload;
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
    ? rawExtracted.tags.map(parseRawExtractedTag).filter(Boolean)
    : Array.isArray(rawExtracted?.items)
      ? rawExtracted.items.map(parseRawExtractedTag).filter(Boolean)
      : Array.isArray(rawExtracted?.extracted_tags)
        ? rawExtracted.extracted_tags.map(parseRawExtractedTag).filter(Boolean)
        : Array.isArray(apiOrder.nlpTags)
          ? apiOrder.nlpTags.map(parseRawExtractedTag).filter(Boolean)
          : [];

  const createdAtRaw = apiOrder.createdAt || apiOrder.created_at || '';
  const queuedAtRaw = rawPrintJob?.queuedAt || rawPrintJob?.queued_at || apiOrder.queuedAt || null;
  const printedAtRaw =
    rawPrintJob?.printedAt || rawPrintJob?.printed_at || apiOrder.printedAt || null;
  const completedAtRaw = apiOrder.completedAt || apiOrder.completed_at || null;

  const anomalyDetected = detectTimestampAnomaly({
    isTimestampAnomaly: Boolean(apiOrder.isTimestampAnomaly ?? apiOrder.is_timestamp_anomaly),
    createdAt: createdAtRaw,
    queuedAt: queuedAtRaw,
    printedAt: printedAtRaw,
    completedAt: completedAtRaw
  });

  return {
    id: apiOrder.id || rawQueue.replace(/^#/, ''),
    printJobId: rawPrintJob?.id || apiOrder.printJobId || null,
    queueNumber: normalizedQueue,
    customerName: apiOrder.customerName || apiOrder.customer_name || 'Pelanggan',
    whatsapp: apiOrder.whatsappNumber || apiOrder.whatsapp_number || apiOrder.whatsapp || '',
    orderType: apiOrder.orderType || apiOrder.order_type || 'TAKE_AWAY',
    tableNumber: apiOrder.tableNumber ?? apiOrder.table_number ?? null,
    paymentMethod: apiOrder.paymentMethod || apiOrder.payment_method || 'QRIS',
    paymentProofName: apiOrder.paymentProofName ?? apiOrder.payment_proof_name ?? null,
    items: rawItems.map((item) => {
      const variant = item.selectedVariantJson || item.selected_variant_json || null;
      return {
        name: item.menuNameSnapshot || item.menu_name_snapshot || item.name || 'Menu',
        qty: Number(item.quantity ?? item.qty ?? 1),
        sauce: variant?.sauce ?? item.sauce ?? null,
        addRice: Boolean(variant?.add_rice ?? variant?.addRice ?? item.addRice),
        riceType: variant?.riceType ?? variant?.rice_type ?? item.riceType ?? null,
        subtotal: Number(item.subtotal || 0)
      };
    }),
    totalPrice: Number(apiOrder.totalPrice ?? apiOrder.total_price ?? 0),
    rawNote: apiOrder.rawNote ?? apiOrder.raw_note ?? '',
    nlpTags: extractedTags,
    printStatus: rawPrintJob?.status || apiOrder.printStatus || 'PENDING',
    orderStatus: apiOrder.status || apiOrder.orderStatus || 'PREPARING',
    printDuration: apiOrder.printDuration ?? apiOrder.print_duration ?? null,
    createdAt: formatClockIfIso(createdAtRaw) || '',
    queuedAt: formatClockIfIso(queuedAtRaw),
    printedAt: formatClockIfIso(printedAtRaw),
    completedAt: formatClockIfIso(completedAtRaw),
    errorMessage:
      rawPrintJob?.errorMessage ?? rawPrintJob?.error_message ?? apiOrder.errorMessage ?? null,
    retryCount: Number(
      rawPrintJob?.retryCount ?? rawPrintJob?.retry_count ?? apiOrder.retryCount ?? 0
    ),
    isNew: Boolean(apiOrder.isNew),
    isTimestampAnomaly: anomalyDetected
  };
}
