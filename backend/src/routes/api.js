import express from 'express';
import * as authController from '../controllers/auth.controller.js';
import * as aiController from '../controllers/ai.controller.js';
import * as menuController from '../controllers/menu.controller.js';
import * as orderController from '../controllers/order.controller.js';
import * as adminOrderController from '../controllers/admin-order.controller.js';
import * as printJobController from '../controllers/print-job.controller.js';
import * as storeController from '../controllers/store.controller.js';
import { loginSchema, refreshSchema, logoutSchema } from '../validators/auth.validation.js';
import { availabilityPayloadSchema, searchQuerySchema } from '../validators/menu.validation.js';
import { checkoutPayloadSchema, recommendationPayloadSchema } from '../validators/order.validaton.js';
import { updatePrintJobStatusSchema } from '../validators/print-job.validation.js';
import { extractNoteSchema } from '../validators/ai.validation.js';
import validateQuery from '../middleware/validate-query.js';
import validate from '../middleware/validate.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { upload } from '../config/multer.js';

const router = express.Router();

router.get('/', (_, res) => {
  res.json({ message: 'Mercon API is now listening...' });
});

/**
 * Authentication
 */
router.post('/auth/login', validate(loginSchema), authController.login);
router.put('/auth/refresh', validate(refreshSchema), authController.refresh);
router.delete('/auth/logout', validate(logoutSchema), authController.logout);

/**
 * Store Status (Buka / Tutup Warung)
 */
router.get('/store/status', storeController.getStatus);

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
router.get('/orders/:orderId/payment-proof', authenticate, authorize('admin'), orderController.getProofment);

/**
 * Upload proof
 */
router.post('/image/proofment', upload.single('proof'), orderController.uploadProofment);

/**
 * Recommendations and note extraction
 */
router.post('/recommendations', validate(recommendationPayloadSchema), orderController.getRecommendations);
router.post('/extract-note', validate(extractNoteSchema), aiController.extractOrderNote);

/**
 * Admin protected routes
 * 
 */
router.get('/admin/orders', authenticate, authorize('admin'), adminOrderController.index);
router.patch('/admin/orders/:orderId/status', authenticate, authorize('admin'), adminOrderController.updateStatus);
router.patch('/admin/menus/:menuId/availability', authenticate, authorize('admin'), validate(availabilityPayloadSchema), menuController.updateMenuAvailability);
router.patch('/admin/store/status', authenticate, authorize('admin'), storeController.updateStatus);

/**
 * Printer
 */
router.get('/print-jobs', authenticate, authorize('printer', 'admin'), printJobController.getPendingJobs);
router.patch('/print-jobs/:printJobId/status', authenticate, authorize('printer', 'admin'), validate(updatePrintJobStatusSchema), printJobController.updatePrintJobStatus);
router.post('/print-jobs/:printJobId/reprint', authenticate, authorize('admin'), printJobController.postReprintJob);


export default router;
