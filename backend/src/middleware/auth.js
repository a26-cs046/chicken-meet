import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';
import { ForbiddenError, UnauthorizedError } from '../errors/index.js';

export async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Bearer access token required'));
  }

  const token = authHeader.split(' ')[1];
  let payload;
  
  try {
    payload = jwt.verify(token, process.env.ACCESS_TOKEN_KEY);
  } catch {
    return next(new UnauthorizedError('Invalid or expired access token'));
  }

  if (typeof payload !== 'object' || typeof payload.id !== 'string') {
    return next(new UnauthorizedError('Invalid or expired access token'));
  }

  try {
    const session = await prisma.authentication.findFirst({
      where: {
        accessToken: token,
        userId: payload.id,
        revokedAt: null
      },
      include: { user: true }
    });
    if (!session) {
      return next(new UnauthorizedError('Invalid or expired access token'));
    }

    req.user = {
      id: session.user.id,
      name: session.user.name,
      role: session.user.role
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

export function authorize(...roles) {
  const allowedRoles = roles.map((role) => role.toLowerCase());
  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role.toLowerCase())) {
      return next(new ForbiddenError('You do not have permission to access this resource'));
    }

    return next();
  };
}
