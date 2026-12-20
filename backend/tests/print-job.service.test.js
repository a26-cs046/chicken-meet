import { vi } from 'vitest';

// Prisma di-mock: tes ini tidak menyentuh database sungguhan
vi.mock('../src/config/prisma.js', () => {
  const printJob = {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
    update: vi.fn(),
  };
  return {
    prisma: {
      printJob,
      $transaction: vi.fn((operations) => Promise.all(operations)),
    },
  };
});

const { prisma } = await import('../src/config/prisma.js');
const {
  MAX_PRINT_ATTEMPTS,
  STUCK_PRINTING_MS,
  listPendingJobs,
  recoverStuckJobs,
  reprint,
  updateStatus,
} = await import('../src/services/print-job.service.js');

describe('print-job.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.printJob.updateMany.mockResolvedValue({ count: 1 });
    prisma.printJob.findUnique.mockResolvedValue({ id: 'job-1', retryCount: 0 });
    prisma.printJob.findMany.mockResolvedValue([]);
  });

  describe('recoverStuckJobs', () => {
    it('requeues PRINTING jobs older than the timeout and fails those at the retry limit', async () => {
      prisma.printJob.updateMany
        .mockResolvedValueOnce({ count: 2 })
        .mockResolvedValueOnce({ count: 1 });
      const now = new Date('2026-12-17T10:00:00.000Z');

      const result = await recoverStuckJobs(now);

      expect(result).toEqual({ requeued: 2, failed: 1 });
      const [requeueCall, failCall] = prisma.printJob.updateMany.mock.calls.map(([args]) => args);
      const cutoff = new Date(now.getTime() - STUCK_PRINTING_MS);

      expect(requeueCall.where).toEqual({
        status: 'PRINTING',
        OR: [{ claimedAt: { lt: cutoff } }, { claimedAt: null }],
        retryCount: { lt: MAX_PRINT_ATTEMPTS - 1 },
      });
      expect(requeueCall.data).toMatchObject({
        status: 'PENDING',
        retryCount: { increment: 1 },
        claimedAt: null,
      });

      expect(failCall.where.retryCount).toEqual({ gte: MAX_PRINT_ATTEMPTS - 1 });
      expect(failCall.data).toMatchObject({ status: 'ERROR', retryCount: { increment: 1 } });
    });

    it('runs before every poll so stuck jobs come back in the pending list', async () => {
      await listPendingJobs();

      expect(prisma.printJob.updateMany).toHaveBeenCalledTimes(2);
      expect(prisma.printJob.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'PENDING' }, orderBy: { queuedAt: 'asc' } })
      );
    });
  });

  describe('updateStatus', () => {
    it('records claimedAt when a job is claimed', async () => {
      await updateStatus('job-1', { status: 'PRINTING' });

      const [{ where, data }] = prisma.printJob.updateMany.mock.calls[0];
      expect(where).toEqual({ id: 'job-1', status: 'PENDING' });
      expect(data.status).toBe('PRINTING');
      expect(data.claimedAt).toBeInstanceOf(Date);
    });

    it('rejects a second claim of the same job with 409', async () => {
      prisma.printJob.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(updateStatus('job-1', { status: 'PRINTING' })).rejects.toMatchObject({
        statusCode: 409,
      });
    });

    it('requeues a failed attempt while under the retry limit', async () => {
      prisma.printJob.findUnique.mockResolvedValueOnce({ retryCount: 0 });

      await updateStatus('job-1', { status: 'PENDING', errorMessage: 'BLE putus' });

      const [{ where, data }] = prisma.printJob.updateMany.mock.calls[0];
      expect(where).toEqual({ id: 'job-1', status: 'PRINTING' });
      expect(data).toMatchObject({
        status: 'PENDING',
        retryCount: 1,
        errorMessage: 'BLE putus',
        claimedAt: null,
      });
    });

    it(`turns the ${MAX_PRINT_ATTEMPTS}rd failed attempt into ERROR`, async () => {
      prisma.printJob.findUnique.mockResolvedValueOnce({ retryCount: MAX_PRINT_ATTEMPTS - 1 });

      await updateStatus('job-1', { status: 'PENDING', errorMessage: 'BLE putus' });

      const [{ data }] = prisma.printJob.updateMany.mock.calls[0];
      expect(data.status).toBe('ERROR');
      expect(data.retryCount).toBe(MAX_PRINT_ATTEMPTS);
      expect(data.errorMessage).toContain('BLE putus');
      expect(data.errorMessage).toContain('Cetak Ulang');
    });

    it('honours an explicit retryCount from the printer when checking the limit', async () => {
      prisma.printJob.findUnique.mockResolvedValueOnce({ retryCount: 0 });

      await updateStatus('job-1', { status: 'PENDING', retryCount: MAX_PRINT_ATTEMPTS });

      expect(prisma.printJob.updateMany.mock.calls[0][0].data.status).toBe('ERROR');
    });

    it('returns 404 when retrying a job that does not exist', async () => {
      prisma.printJob.findUnique.mockResolvedValueOnce(null);

      await expect(updateStatus('missing', { status: 'PENDING' })).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('clears claimedAt when a job is printed', async () => {
      await updateStatus('job-1', { status: 'PRINTED' });

      expect(prisma.printJob.updateMany.mock.calls[0][0].data).toMatchObject({
        status: 'PRINTED',
        claimedAt: null,
      });
    });
  });

  it('reprint resets the job back to the queue with zero retries', async () => {
    await reprint('job-1');

    expect(prisma.printJob.update).toHaveBeenCalledWith({
      where: { id: 'job-1' },
      data: expect.objectContaining({
        status: 'PENDING',
        retryCount: 0,
        claimedAt: null,
      }),
    });
  });
});
