import { randomUUID } from 'node:crypto';
import { prisma } from '../config/prisma.js';
import UnauthorizedError from '../errors/unauthorized.error.js';
import InvariantError from '../errors/invariant.error.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyPassword,
  verifyRefreshToken
} from '../utils/auth.js';

function generateTokens (user) {
  const payload = { id: user.id, role: user.role, jti: randomUUID() };
  return {
    accessToken: generateAccessToken(payload),
    refreshToken: generateRefreshToken(payload)
  };
}

function getRefreshPayload (token) {
  try {
    const payload = verifyRefreshToken(token);
    if (typeof payload !== 'object' || typeof payload.id !== 'string') {
      throw new UnauthorizedError('Invalid or expired token');
    }
    return payload;
  } catch (error) {
    if (error instanceof InvariantError) {
      throw new UnauthorizedError('Invalid or expired token');
    }
    throw error;
  }
}

function userObj (user) {
  return { id: user.id, name: user.name, role: user.role };
}

export async function login ({ name, password }) {
  const user = await prisma.user.findUnique({ where: { name } });
  if (!user || !(['admin', 'printer'].includes(user.role)) || !(await verifyPassword(password, user.passwordHash))) {
    throw new UnauthorizedError('Invalid name or password');
  }

  const tokens = generateTokens(user);
  await prisma.authentication.create({
    data: { userId: user.id, ...tokens }
  });
  return { ...tokens, user: userObj(user) };
}

export async function refresh ({ refreshToken }) {
  const payload = getRefreshPayload(refreshToken);
  const session = await prisma.authentication.findFirst({
    where: { refreshToken, userId: payload.id, revokedAt: null },
    include: { user: true }
  });

  if (!session || !(['admin', 'printer'].includes(session.user.role))) {
    throw new UnauthorizedError('Invalid or expired token');
  }

  const tokens = generateTokens(session.user);
  const updated = await prisma.authentication.updateMany({
    where: { id: session.id, refreshToken, revokedAt: null },
    data: tokens
  });
  if (updated.count !== 1) {
    throw new UnauthorizedError('Invalid or expired token');
  }
  return { ...tokens, user: userObj(session.user) };
}

export async function logout ({ refreshToken }) {
  const payload = getRefreshPayload(refreshToken);
  const session = await prisma.authentication.findFirst({
    where: { refreshToken, userId: payload.id, revokedAt: null }
  });
  if (!session) {
    throw new UnauthorizedError('Invalid or expired token');
  }

  const revoked = await prisma.authentication.updateMany({
    where: {
      id: session.id,
      userId: payload.id,
      refreshToken,
      revokedAt: null
    },
    data: { revokedAt: new Date() }
  });
  if (revoked.count !== 1) {
    throw new UnauthorizedError('Invalid or expired token');
  }
  return { loggedOut: true };
}
