import Joi from 'joi';

export const checkoutPayloadSchema = Joi.object({
  customerName: Joi.string().required(),
  whatsappNumber: Joi.string().allow('').required(),
  orderType: Joi.string().valid('DINE_IN', 'TAKE_AWAY').required(),
  tableNumber: Joi.string().allow('', null).optional(),
  paymentMethod: Joi.string().valid('CASH', 'QRIS').required(),
  paymentProofName: Joi.string().allow('', null).optional(),
  rawNote: Joi.string().allow('', null).optional(),
  items: Joi.array()
    .items(
      Joi.object({
        menuId: Joi.string().required(),
        quantity: Joi.number().integer().min(1).required(),
        selectedVariant: Joi.object().optional(),
      })
    )
    .min(1)
    .required(),
});

export const recommendationPayloadSchema = Joi.object({
  cartItems: Joi.array().min(1).required(),
});