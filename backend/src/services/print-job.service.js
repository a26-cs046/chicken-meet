import { prisma } from '../config/prisma.js';
import ClientError from '../errors/client.error.js';

const printOrderselect = {
  id: true,
  queueNumber: true,
  orderType: true,
  tableNumber: true,
  customerName: true,
  whatsappNumber: true,
  paymentMethod: true,
  rawNote: true,
  extractedNoteJson: true,
  totalPrice: true,
  createdAt: true,
  orderItems: {
    select: {
      id: true,
      menuNameSnapshot: true,
      quantity: true,
      selectedVariantJson: true,
      unitPrice: true,
      subtotal: true,
    },
  },
};

// a function fe will call every few seconds
export const listPendingJobs = () =>
  prisma.printJob.findMany({
    where: { status: 'PENDING' },
    include: { order: { select: printOrderselect } },
    orderBy: { queuedAt: 'asc' },
  });

// will claim a print job entry 
const claim = async (id) => {
  const result = await prisma.printJob.updateMany({
    where: { id, status: 'PENDING' },
    data: { status: 'PRINTING' },
  });
  if (result.count === 0) throw new ClientError('Job already claimed or not pending', 409);
  return prisma.printJob.findUnique({ where: { id } });
};

const reportOutcome = async (id, data) => {
  const result = await prisma.printJob.updateMany({ where: { id, status: 'PRINTING' }, data });
  if (result.count === 0) throw new ClientError('Job is not currently PRINTING', 409);
  return prisma.printJob.findUnique({ where: { id } });
};

export const updateStatus = async (id, { status, retryCount, errorMessage, printedAt }) => {
  if (status === 'PRINTING') return claim(id);

  if (status === 'PENDING') {
    return reportOutcome(id, {
      status: 'PENDING',
      retryCount: retryCount ?? { increment: 1 },
      errorMessage: errorMessage ?? null,
    });
  }

  if (status === 'PRINTED') {
    return reportOutcome(id, {
      status: 'PRINTED',
      ...(retryCount === undefined ? {} : { retryCount }),
      printedAt: printedAt ?? new Date(),
      errorMessage: errorMessage ?? null,
    });
  }

  if (status === 'ERROR') {
    return reportOutcome(id, {
      status: 'ERROR',
      retryCount: retryCount ?? { increment: 1 },
      errorMessage: errorMessage || 'Unknown error',
    });
  }

  throw new ClientError('status must be PENDING, PRINTING, PRINTED, or ERROR');
};

// cetak ulang here
export const reprint = (id) =>
  prisma.printJob.update({
    where: { id },
    data: { status: 'PENDING', retryCount: 0, errorMessage: null, printedAt: null, queuedAt: new Date() },
  });