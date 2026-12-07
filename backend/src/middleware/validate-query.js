export default function validateQuery (schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (error) return next(error);
    req.validatedQuery = value;
    req.query = value;
    next();
  };
}
