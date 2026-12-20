import { NotFoundError, ClientError } from '../errors/index.js'
import * as orderService from '../services/order.service.js'
import { resSuccess } from '../utils/response.js';
import path from 'path';

export const get = async (req, res, next) => {
  try {
    const { orderId } = req.params
    const order = await orderService.getOrderById(orderId);
    if (!order) throw new NotFoundError('Order not found')

    resSuccess(res, order)
  } catch (err) {
    next(err)
  }
}

export const store = async (req, res, next) => {
  try {
    const idempotencyKey = req.headers['idempotency-key'];
    if (!idempotencyKey) throw new ClientError('Idempotency-Key header required', 400);

    const order = await orderService.createOrder(req.validated, idempotencyKey);

    resSuccess(res, order, order.isCreated ? 'Order created' : 'Order already exists', 201)
  } catch (err) {
    next(err)
  }
};

export const getRecommendations = async (req, res, next) => {
  try {
    const { cartItems } = req.validated;
    const result = await orderService.getRecommendedMenus(cartItems);

    resSuccess(res, result?.recommendedMenus, result.isFallback ? 'AI unavailable' : 'OK')
  } catch (err) {
    next(err);
  }
};

export const uploadProofment = async (req, res, next) => {
  try {
    if (!req.file) throw new ClientError('No file uploaded', 400);

    const objectKey = await orderService.uploadPaymentProof(req.file);

    resSuccess(res, { objectKey }, 'Payment proof uploaded', 201);
  } catch (err) {
    next(err);
  }
};

export const getProofment = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    if (!orderId) throw new ClientError('Order ID is required', 400);

    const fileLocation = await orderService.getPaymentProofUrl(orderId);
    resSuccess(res, { fileLocation }, 'Payment proof URL generated');
  } catch (err) {
    next(err);
  }
};