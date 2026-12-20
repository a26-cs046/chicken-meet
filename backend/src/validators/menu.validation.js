import Joi from 'joi';

export const menuPayloadSchema = Joi.object({
  name: Joi.string().trim().required(),
  category: Joi.string().trim().required(),
  price: Joi.number().required(),
  variants_json: Joi.object().optional(),
  is_available: Joi.boolean().optional(),
});

export const searchQuerySchema = Joi.object({
  q: Joi.string().trim().min(1).max(100).required(),
});

export const availabilityPayloadSchema = Joi.object({
  isAvailable: Joi.boolean().strict().required(),
});