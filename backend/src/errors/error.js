import { ClientError, NotFoundError, InvariantError, UnauthorizedError, ForbiddenError, ExternalServiceError } from './index.js';
import { resError } from '../utils/response.js';

export default function errorHandler (error, req, res, next) {
  if (res.headersSent) return next(error);

  // Database & Prisma error code
  if (error.code === 'P2002' || error.code === '23505') {
    error = new ClientError('Record already exists', 409);
  } else if (error.code === 'P2025') {
    error = new NotFoundError('Resource not found');
  } else if (error.code === 'P1001') {
    error = new InvariantError('Database unavailable', 503);
  }

  if (error.isJoi) {
    const details = error.details.map(({ message, path }) => ({
      message,
      path,
    }));

    return resError(res, 400, 'Validation failed', details);
  }

  if (
    error instanceof ClientError ||
    error instanceof NotFoundError ||
    error instanceof InvariantError ||
    error instanceof UnauthorizedError ||
    error instanceof ForbiddenError ||
    error instanceof ExternalServiceError
  ) {
    return resError(res, error.statusCode, error.message, error.details);
  }

  console.error('Unknown   error:', error);
  return resError(res, 500, 'Internal server error');
}
