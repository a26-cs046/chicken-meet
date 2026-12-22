import Joi from 'joi';

export const updatePrintJobStatusSchema = Joi.object({
  status: Joi.string().valid('PENDING', 'PRINTING', 'PRINTED', 'ERROR').required(),
  retryCount: Joi.number().integer().min(0),
  retry_count: Joi.number().integer().min(0),
  errorMessage: Joi.string().allow('', null),
  error_message: Joi.string().allow('', null),
  printedAt: Joi.date().iso().allow(null),
  printed_at: Joi.date().iso().allow(null),
});
