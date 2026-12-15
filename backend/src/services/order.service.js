import { prisma } from '../config/prisma.js';
import InvariantError from '../errors/invariant.error.js';
import NotFoundError from '../errors/not-found.error.js';
import { generateQueueNumber } from '../utils/service.js';
import { todayDate } from '../utils/time.js';

const riceAddonPrice = 5000;
const maxNoteLength = 100;

function resolveAiRecommendUrl () {
  const base = String(process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
  if (base.endsWith('/api/ai')) return `${base}/recommend`;
  return `${base}/api/ai/recommend`;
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

    const res = await fetch(resolveAiRecommendUrl(), {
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
