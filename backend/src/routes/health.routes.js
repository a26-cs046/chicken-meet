import { prisma } from '../config/prisma.js';
import { resError, resSuccess } from '../utils/response.js';

export default async function getHealth (req, res) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return resSuccess(res, { db: 'connected!' }, 'Health check successful');
  } catch {
    return resError(res, 503, 'Health check failed', { db: 'disconnected!' });
  }
}
