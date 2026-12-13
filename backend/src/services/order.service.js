import { prisma } from '../config/prisma.js';
import InvariantError from '../errors/invariant.error.js';
import NotFoundError from '../errors/not-found.error.js';
import { generateQueueNumber } from '../utils/service.js';
import { todayDate } from '../utils/time.js';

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
  const rawNote = payload.rawNote || null;

  let totalPrice = 0;
  const orderItemsData = payload.items.map((item) => {
    // simple validation on each menu entry
    const menu = menuMap[item.menuId];
    if (!menu) {
      throw new NotFoundError(`Menu with ID ${item.menuId} not found`);
    }

    if (!item.quantity || item.quantity <= 0) {
      throw new InvariantError(`Invalid quantity for menu ID ${item.menuId}`);
    }

    const subtotal = menu.price * item.quantity;
    totalPrice += subtotal;

    return {
      menuId: menu.id,
      menuNameSnapshot: menu.name,
      quantity: item.quantity,
      unitPrice: menu.price,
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

    return { order: newOrder, isCreated: true }
  } catch (error) {
    if (error.code === 'P2002') {
      // first ever request sent
      const winnerOrderInPalyoad = await prisma.order.findUnique({
        where: { idempotencyKey },
        include: { orderItems: true, printJob: true },
      });

      return { order: winnerOrderInPalyoad, isCreated: false };
    }
    throw error;
  }
};

export const getOrderById = (orderId) =>
  prisma.order.findUnique({
    where: { id: orderId },
    include: { orderItems: true, printJob: true },
  });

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
        notes: cartItems.rawNote || '',
      })),
      top_k: 3,
    };

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      Number(process.env.AI_TIMEOUT_MS) || 5000
    );

    const res = await fetch(`${process.env.AI_SERVICE_URL}/recommend`, {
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