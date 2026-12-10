import express from 'express';
import * as menuController from '../controllers/menu.controller.js';
import * as orderController from '../controllers/order.controller.js';
import { searchQuerySchema } from '../validators/menu.validation.js';
import { checkoutPayloadSchema, recommendationPayloadSchema } from '../validators/order.validaton.js';
import validateQuery from '../middleware/validate-query.js';
import validate from '../middleware/validate.js';

const router = express.Router();

router.get('/', (_, res) => {
  res.json({ message: 'Mercon API is now listening...' });
});

/**
 * Menu
 */
router.get('/menus', menuController.getMenus);
router.get('/menus/search', validateQuery(searchQuerySchema), menuController.searchMenus);

/**
 * Order
 */
router.get('/orders/:orderId', orderController.get);
router.post('/orders', validate(checkoutPayloadSchema), orderController.store);

/**
 * Recommendations
 */
router.post('/recommendations', validate(recommendationPayloadSchema), orderController.getRecommendations);

export default router;
