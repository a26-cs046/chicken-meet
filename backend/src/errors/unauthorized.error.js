class UnauthorizedError extends Error {
  constructor (message, statusCode = 401) {
    super(message);
    this.name = 'UnauthorizedError';
    this.statusCode = statusCode;
  }
}

export default UnauthorizedError;
