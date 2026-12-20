import NotFoundError from "../errors/not-found.error.js";
import * as adminOrderService from "../services/admin-order.service.js";
import { resSuccess } from "../utils/response.js";

export const index = async (req, res, next) => {
  try {
    const { status, date, printFilter, search } = req.query;
    const filters = { status, date, printFilter, search };

    const orders = await adminOrderService.lsitOrders(filters);

    return resSuccess(res, { orders }, 'Get admin orders succeeded');
  } catch (error) {
    next(error);
  }
};

// export const get = async (req, res, next) => {
//   try {
//     const { orderId } = req.params;
//     const order = await adminOrderService.getOrderDetail(orderId);
//     if (!order) throw new NotFoundError("Order not found");
//     return resSuccess(res, order, 'Get admin order detail succeeded');
//   } catch (error) {
//     next(error);
//   }
// };

export const updateStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    const updatedOrder = await adminOrderService.updateOrderStatus(orderId, status);

    return resSuccess(res, updatedOrder, 'Order status updated successfully');
  } catch (error) {
    next(error);
  }
};