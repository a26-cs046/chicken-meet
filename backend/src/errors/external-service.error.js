class ExternalServiceError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = "ExternalServiceError";
    this.statusCode = statusCode;
  }
}
  
export default ExternalServiceError;