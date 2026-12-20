import { prisma } from '../config/prisma.js';
import ClientError from '../errors/client.error.js';
import NotFoundError from '../errors/not-found.error.js';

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

// Job PRINTING lebih lama dari ini dianggap nyangkut (HP mati / tab ditutup saat mencetak)
export const STUCK_PRINTING_MS = 60_000;
// Setelah gagal sebanyak ini, job berhenti dicoba otomatis dan jadi ERROR (perlu Cetak Ulang admin)
export const MAX_PRINT_ATTEMPTS = 3;

const stuckTimeoutMessage = 'Printer tidak melapor dalam 60 detik (HP mati / koneksi putus)';
const maxAttemptsMessage = (reason) =>
  `Gagal cetak ${MAX_PRINT_ATTEMPTS}x: ${reason || 'Unknown error'}. Tekan Cetak Ulang.`;

// Kembalikan job PRINTING yang nyangkut ke antrean, atau jadikan ERROR kalau sudah gagal 3x
export const recoverStuckJobs = async (now = new Date()) => {
  const cutoff = new Date(now.getTime() - STUCK_PRINTING_MS);
  // claimedAt null = job lama sebelum kolom ini ada, anggap sudah nyangkut
  const stuckWhere = {
    status: 'PRINTING',
    OR: [{ claimedAt: { lt: cutoff } }, { claimedAt: null }],
  };

  const [requeued, failed] = await prisma.$transaction([
    prisma.printJob.updateMany({
      where: { ...stuckWhere, retryCount: { lt: MAX_PRINT_ATTEMPTS - 1 } },
      data: {
        status: 'PENDING',
        retryCount: { increment: 1 },
        errorMessage: stuckTimeoutMessage,
        claimedAt: null,
      },
    }),
    prisma.printJob.updateMany({
      where: { ...stuckWhere, retryCount: { gte: MAX_PRINT_ATTEMPTS - 1 } },
      data: {
        status: 'ERROR',
        retryCount: { increment: 1 },
        errorMessage: maxAttemptsMessage(stuckTimeoutMessage),
        claimedAt: null,
      },
    }),
  ]);

  return { requeued: requeued.count, failed: failed.count };
};

// a function fe will call every few seconds
export const listPendingJobs = async () => {
  await recoverStuckJobs();
  return prisma.printJob.findMany({
    where: { status: 'PENDING' },
    include: { order: { select: printOrderselect } },
    orderBy: { queuedAt: 'asc' },
  });
};

// will claim a print job entry
const claim = async (id) => {
  const result = await prisma.printJob.updateMany({
    where: { id, status: 'PENDING' },
    data: { status: 'PRINTING', claimedAt: new Date() },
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
    // Printer minta coba lagi: hormati batas MAX_PRINT_ATTEMPTS, lewat dari itu jadi ERROR
    const current = await prisma.printJob.findUnique({ where: { id }, select: { retryCount: true } });
    if (!current) throw new NotFoundError('Print job not found');
    const nextRetryCount = retryCount ?? current.retryCount + 1;
    const reachedLimit = nextRetryCount >= MAX_PRINT_ATTEMPTS;

    return reportOutcome(id, {
      status: reachedLimit ? 'ERROR' : 'PENDING',
      retryCount: nextRetryCount,
      errorMessage: reachedLimit ? maxAttemptsMessage(errorMessage) : (errorMessage ?? null),
      claimedAt: null,
    });
  }

  if (status === 'PRINTED') {
    return reportOutcome(id, {
      status: 'PRINTED',
      ...(retryCount === undefined ? {} : { retryCount }),
      printedAt: printedAt ?? new Date(),
      errorMessage: errorMessage ?? null,
      claimedAt: null,
    });
  }

  if (status === 'ERROR') {
    return reportOutcome(id, {
      status: 'ERROR',
      retryCount: retryCount ?? { increment: 1 },
      errorMessage: errorMessage || 'Unknown error',
      claimedAt: null,
    });
  }

  throw new ClientError('status must be PENDING, PRINTING, PRINTED, or ERROR');
};

// cetak ulang here
export const reprint = (id) =>
  prisma.printJob.update({
    where: { id },
    data: {
      status: 'PENDING',
      retryCount: 0,
      errorMessage: null,
      printedAt: null,
      claimedAt: null,
      queuedAt: new Date(),
    },
  });
