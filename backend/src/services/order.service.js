import { prisma } from '../config/prisma.js';
import ClientError from '../errors/client.error.js';
import InvariantError from '../errors/invariant.error.js';
import NotFoundError from '../errors/not-found.error.js';
import { getStoreStatus } from './store.service.js';
import { generateQueueNumber } from '../utils/service.js';
import { todayDate } from '../utils/time.js';
import storageService from './storage.service.js';
import { extractNote, fetchRecommendations } from './ai.service.js';

const riceAddonPrice = 5000;
const maxNoteLength = 100;

// ── Incoming schema helpers (from development) ──────────────────────────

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
        ? cleanedNote.split('|').map((p) => p.trim()).filter(Boolean)
        : [];

  if (receiptItems.length === 0 && !hasCleanedNote) return null;

  return {
    cleanedNote: hasCleanedNote ? cleanedNote : null,
    items: receiptItems,
    tags: parsedTags,
    extracted_tags: rawTags,
    sourceEngine: aiResponse?.source_engine || 'ai-service',
    isFallback: Boolean(result.is_fallback)
  };
}

// ── End schema helpers ──────────────────────────────────────────────────

export const createOrder = async (payload, idempotencyKey) => {
  const existing = await prisma.order.findUnique({
    where: { idempotencyKey },
    include: { orderItems: true, printJob: true },
  });
  if (existing) return { order: existing, isCreated: false };

  const storeStatus = await getStoreStatus();
  if (!storeStatus.isOpen) {
    throw new ClientError(
      storeStatus.closedMessage ||
        'Maaf, Warung Mercon & Chicken Meet sedang tutup. Pemesanan sementara dinonaktifkan.',
      403
    );
  }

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
  const rawNote = /[\p{L}\p{N}]/u.test(trimmedNote) ? trimmedNote : null;

  let totalPrice = 0;
  const orderItemsData = payload.items.map((item) => {
    const menu = menuMap[item.menuId];
    if (!menu) throw new NotFoundError(`Menu with ID ${item.menuId} not found`);
    if (menu.isAvailable === false) throw new InvariantError(`Menu ${menu.name} sedang habis`);
    if (!item.quantity || item.quantity <= 0) throw new InvariantError(`Invalid quantity for menu ID ${item.menuId}`);

    const requestedRice = Boolean(item.selectedVariant?.addRice ?? item.selectedVariant?.add_rice);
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
        extractedNoteJson: null,
        totalPrice,
        status: 'RECEIVED',
        orderItems: { create: orderItemsData },
        printJob: { create: { status: 'PENDING' } },
      },
      include: { orderItems: true, printJob: true },
    });

    // Fire-and-forget: normalize with incoming schema before persisting
    if (rawNote) {
      extractNote({
        orderId: newOrder.id,
        itemName: '',
        quantity: 1,
        rawNote,
      })
        .then((response) => {
          const normalized = normalizeAiExtractedNote(response);
          return prisma.order.update({
            where: { id: newOrder.id },
            data: { extractedNoteJson: normalized },
          });
        })
        .catch((error) => {
          console.error(`Failed to extract note for order ${newOrder.id}:`, error);
        });
    }

    return { order: newOrder, isCreated: true };
  } catch (error) {
    if (error.code === 'P2002') {
      const winner = await prisma.order.findUnique({
        where: { idempotencyKey },
        include: { orderItems: true, printJob: true },
      });
      return { order: winner, isCreated: false };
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

export const getRecommendedMenus = async (cartItems) => {
  const { data, fallback } = await fetchRecommendations(cartItems);
  return { recommendedMenus: data.recommendations, isFallback: fallback };
};   

export const uploadPaymentProof = (file) => storageService.writeFile(file);

export const getPaymentProofUrl = async (orderId) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { paymentProofName: true },
  });
  if (!order) throw new NotFoundError('Order not found');
  if (!order.paymentProofName) throw new NotFoundError('Payment proof not found');

  return storageService.createViewLink({ key: order.paymentProofName });
};