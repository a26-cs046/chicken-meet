import Joi from 'joi';

export const extractNoteSchema = Joi.object({
  order_id: Joi.string().required(),
  item_name: Joi.string().required(),
  quantity: Joi.number().integer().min(1).default(1),
  raw_note: Joi.string().allow('').default(''),
});
