import { extractNote } from '../services/ai.service.js';
import { resSuccess } from '../utils/response.js';

export const extractOrderNote = async (req, res, next) => {
  try {
    const { order_id, item_name, quantity, raw_note } = req.validated;
    const response = await extractNote({
      orderId: order_id,
      itemName: item_name,
      quantity,
      rawNote: raw_note,
    });
    resSuccess(res, response, 'OK');
  } catch (error) {
    next(error);
  }
};
