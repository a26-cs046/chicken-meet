import { prisma } from "../config/prisma.js";
import ClientError from "../errors/client.error.js";
import NotFoundError from "../errors/not-found.error.js";

export const lsitOrders = async (filters) => {
  let where = {}

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.printFilter === 'PRINTED') {
    where.printJob = { status: 'PRINTED' };
  } else if (filters.printFilter === 'PENDING_ERROR') {
    where.printJob = { status: { in: ['PENDING', 'PRINTING', 'ERROR'] } };
  }

  if (filters.search) {
    const queryd = filters.search.replace(/^#/, '');
    where.OR = [
      { queueNumber: { contains: queryd, mode: 'insensitive' } },
      { customerName: { contains: queryd, mode: 'insensitive' } },
    ];
  }

  return prisma.order.findMany({
    where,
    include: { orderItems: true, printJob: true },
    orderBy: { createdAt: 'desc' },
  });
};

// export const getOrderDetail = async (orderId) =>
//   prisma.order.findUnique({
//     where: { id: orderId },
//     include: { orderItems: true, printJob: true },
//   });

// export const getOrderStatus = async (orderId) => {
//   const order = await prisma.order.findUnique({
//     where: { id: orderId },
//     select: { status: true }
//   });
//   return order ? order.status : null;
// }

export const updateOrderStatus = async (orderId, nextStatus) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { status: true }
  });

  if (!order) {
    throw new NotFoundError('Order not found');
  }

  const validStatuses = ['RECEIVED', 'PREPARING', 'COMPLETED', 'CANCELLED'];
  if (!validStatuses.includes(nextStatus)) {
    throw new ClientError(`Invalid status: ${nextStatus}`);
  }
  
  return prisma.order.update({
    where: { id: orderId },
    data: { status: nextStatus, completedAt: nextStatus === 'COMPLETED' ? new Date() : null },
  });
};