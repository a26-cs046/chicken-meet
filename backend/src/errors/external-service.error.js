class ExternalServiceError extends Error {
  constructor(message, statusCode, details = null) {
    super(message);
    this.name = "ExternalServiceError";
    this.statusCode = statusCode;
    this.details = details;
  }
}
  
export default ExternalServiceError;