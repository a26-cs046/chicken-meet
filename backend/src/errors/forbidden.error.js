class ForbiddenError extends Error {
  constructor (message, statusCode = 403) {
    super(message);
    this.name = 'ForbiddenError';
    this.statusCode = statusCode;
  }
}

export default ForbiddenError;
