import Joi from 'joi';

export const checkoutPayloadSchema = Joi.object({
  customerName: Joi.string().required(),
  whatsappNumber: Joi.string()
    .required()
    .when('orderType', {
      is: 'TAKE_AWAY',
      then: Joi.string().min(1),
      otherwise: Joi.string().allow(''),
    }), 
  orderType: Joi.string().valid('DINE_IN', 'TAKE_AWAY').required(),
  tableNumber: Joi.string().allow('', null).optional()
    .when('paymentMethod', {
      is: 'CASH',
      then: Joi.string().min(1).required(),
      otherwise: Joi.forbidden(),
    }),
  paymentMethod: Joi.string().valid('CASH', 'QRIS').required()
    .when('orderType', {
      is: 'TAKE_AWAY',
      then: Joi.valid('QRIS'),
      otherwise: Joi.valid('CASH', 'QRIS'),
    }),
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