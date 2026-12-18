import { prisma } from '../config/prisma.js';
import InvariantError from '../errors/invariant.error.js';
import NotFoundError from '../errors/not-found.error.js';
import { generateQueueNumber } from '../utils/service.js';
import { todayDate } from '../utils/time.js';

const riceAddonPrice = 5000;
const maxNoteLength = 100;

function resolveAiEndpoint (endpointPath) {
  const cleanPath = String(endpointPath || '').replace(/^\/+/, '');
  const base = String(process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
  if (base.endsWith('/api/v1')) return `${base}/${cleanPath}`;
  return `${base}/api/v1/${cleanPath}`;
}

function formatReadableToken (rawToken) {
  return String(rawToken || '')
    .trim()
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function normalizeAiExtractedNote (aiResponse) {
  const result = aiResponse?.result || aiResponse;
  if (!result) return null;

  const rawTags = Array.isArray(result.extracted_tags) ? result.extracted_tags : [];
  const parsedTags = rawTags
    .map((entry) => {
      const text = String(entry || '').trim();
      if (!text) return null;
      const colonIdx = text.indexOf(':');
      if (colonIdx > 0) {
        const label = formatReadableToken(text.slice(0, colonIdx));
        const value = formatReadableToken(text.slice(colonIdx + 1));
        return label && value ? { label, value } : null;
      }
      return { label: 'Catatan', value: formatReadableToken(text) };
    })
    .filter(Boolean);

  const cleanedNote = String(result.cleaned_note || '').trim();
  const hasCleanedNote =
    Boolean(cleanedNote) && cleanedNote.toUpperCase() !== 'TIDAK ADA CATATAN';

  const receiptItems =
    parsedTags.length > 0
      ? parsedTags.map((tag) => `${tag.label}: ${tag.value}`)
      : hasCleanedNote
        ? cleanedNote
            .split('|')
            .map((part) => part.trim())
            .filter(Boolean)
        : [];

  if (receiptItems.length === 0 && !hasCleanedNote) {
    return null;
  }

  return {
    cleanedNote: hasCleanedNote ? cleanedNote : null,
    items: receiptItems,
    tags: parsedTags,
    extracted_tags: rawTags,
    sourceEngine: aiResponse?.source_engine || 'ai-service',
    isFallback: Boolean(result.is_fallback)
  };
}

async function extractOrderNoteFromAi ({ orderId, itemName, quantity, rawNote }) {
  if (!rawNote) return null;

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    Number(process.env.AI_TIMEOUT_MS) || 4500
  );

  try {
    const res = await fetch(resolveAiEndpoint('extract-note'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: orderId,
        item_name: itemName,
        quantity: Math.max(1, Number(quantity) || 1),
        raw_note: rawNote
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (!res.ok) {
      return null;
    }

    const aiData = await res.json();
    return normalizeAiExtractedNote(aiData);
  } catch (error) {
    clearTimeout(timer);
    console.warn('AI NLP extract-note fallback:', error?.message || error);
    return null;
  }
}

export const createOrder = async (payload, idempotencyKey) => {
  const existing = await prisma.order.findUnique({
    where: { idempotencyKey },
    include: { orderItems: true, printJob: true },
  });
  if (existing) return { order: existing, isCreated: false };

  const menuIds = payload.items.map((i) => i.menuId);
  const menus = await prisma.menu.findMany({ where: { id: { in: menuIds } } });
  const menuMap = Object.fromEntries(menus.map((m) => [m.id, m]));

  const customerName = payload.customerName.trim();
  const whatsappNumber = payload.whatsappNumber.trim();
  const orderType = payload.orderType;
  const tableNumber = payload.tableNumber || null;
  const paymentMethod = payload.paymentMethod;
  const paymentProofName = payload.paymentProofName || null;
  const trimmedNote = String(payload.rawNote || '').trim().slice(0, maxNoteLength);
  const rawNote = trimmedNote && !/^[?\W]+$/.test(trimmedNote) ? trimmedNote : null;

  let totalPrice = 0;
  const orderItemsData = payload.items.map((item) => {
    const menu = menuMap[item.menuId];
    if (!menu) {
      throw new NotFoundError(`Menu with ID ${item.menuId} not found`);
    }

    if (menu.isAvailable === false) {
      throw new InvariantError(`Menu ${menu.name} sedang habis`);
    }

    if (!item.quantity || item.quantity <= 0) {
      throw new InvariantError(`Invalid quantity for menu ID ${item.menuId}`);
    }

    const requestedRice = Boolean(
      item.selectedVariant?.addRice ?? item.selectedVariant?.add_rice
    );
    const allowRiceAddon = Boolean(menu.variantsJson?.can_add_rice);
    const unitPrice = menu.price + (requestedRice && allowRiceAddon ? riceAddonPrice : 0);
    const subtotal = unitPrice * item.quantity;
    totalPrice += subtotal;

    return {
      menuId: menu.id,
      menuNameSnapshot: menu.name,
      quantity: item.quantity,
      unitPrice,
      subtotal,
      selectedVariantJson: item.selectedVariant || null,
    };
  });

  const queueDate = todayDate();
  const queueNumber = await generateQueueNumber(prisma, queueDate);

  const primaryItem = orderItemsData[0];
  const totalQuantity = orderItemsData.reduce((sum, item) => sum + item.quantity, 0);
  const extractedNoteJson = rawNote
    ? await extractOrderNoteFromAi({
        orderId: queueNumber,
        itemName: primaryItem?.menuNameSnapshot || 'Pesanan Chicken Meet',
        quantity: totalQuantity,
        rawNote
      })
    : null;

  try {
    const newOrder = await prisma.order.create({
      data: {
        idempotencyKey,
        queueNumber,
        queueDate,
        customerName,
        whatsappNumber,
        orderType,
        tableNumber,
        paymentMethod,
        paymentProofName,
        rawNote,
        extractedNoteJson,
        totalPrice,
        status: 'RECEIVED',
        orderItems: { create: orderItemsData },
        printJob: { create: { status: 'PENDING' } },
      },
      include: { orderItems: true, printJob: true },
    });

    return { order: newOrder, isCreated: true };
  } catch (error) {
    if (error.code === 'P2002') {
      const winnerOrderInPayload = await prisma.order.findUnique({
        where: { idempotencyKey },
        include: { orderItems: true, printJob: true },
      });

      return { order: winnerOrderInPayload, isCreated: false };
    }
    throw error;
  }
};

export const getOrderById = async (orderId) => {
  const byId = await prisma.order.findUnique({
    where: { id: orderId },
    include: { orderItems: true, printJob: true },
  });
  if (byId) return byId;

  const cleanCode = String(orderId || '').trim().replace(/^#/, '');
  if (!cleanCode) return null;

  return prisma.order.findFirst({
    where: {
      OR: [
        { queueNumber: { equals: cleanCode, mode: 'insensitive' } },
        { queueNumber: { equals: `#${cleanCode}`, mode: 'insensitive' } }
      ]
    },
    include: { orderItems: true, printJob: true },
    orderBy: { createdAt: 'desc' },
  });
};

export const fetchRecommendations = async (cartItems) => {
  try {
    if (!cartItems?.length) {
      return { data: [], fallback: false };
    }

    const payload = {
      items: cartItems.map((m) => ({
        menu: m.name,
        varian: m.sauce ?? '-',
        qty: m.qty,
        notes: m.notes || m.rawNote || '',
      })),
      top_k: 3,
    };

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      Number(process.env.AI_TIMEOUT_MS) || 5000
    );

    const res = await fetch(resolveAiEndpoint('recommend'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new InvariantError(`AI service returned ${res.status}`);
    }

    const { recommendations = [] } = await res.json();

    return { data: recommendations, fallback: false };
  } catch (error) {
    console.error('AI Recommendation error:', error);
    return { data: [], fallback: true };
  }
};
