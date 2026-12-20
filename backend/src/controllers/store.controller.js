import ClientError from '../errors/client.error.js';
import * as storeService from '../services/store.service.js';
import { resSuccess } from '../utils/response.js';

export const getStatus = async (_req, res, next) => {
  try {
    const status = await storeService.getStoreStatus();
    return resSuccess(res, status, 'Store status retrieved');
  } catch (err) {
    next(err);
  }
};

export const updateStatus = async (req, res, next) => {
  try {
    const { isOpen, closedMessage } = req.body || {};
    if (typeof isOpen !== 'boolean') {
      throw new ClientError('isOpen harus berupa boolean (true/false)', 400);
    }

    const updated = await storeService.setStoreStatus({ isOpen, closedMessage });
    return resSuccess(
      res,
      updated,
      updated.isOpen ? 'Warung dibuka kembali' : 'Warung berhasil ditutup'
    );
  } catch (err) {
    next(err);
  }
};
