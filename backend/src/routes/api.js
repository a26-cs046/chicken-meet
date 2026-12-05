import express from 'express';
import getHealth from './health.routes.js';
import * as menuController from '../controllers/menu.controller.js';
import validateQuery from '../middleware/validate-query.js';
import { searchQuerySchema } from '../validators/menu.validation.js';

const router = express.Router();

router.get('/', (_, res) => {
  res.json({ message: 'Mercon API is now listening...' });
});

router.get('/health', getHealth);

/**
 * Menu
 */
router.get('/menus', menuController.getMenus);
router.get('/menus/search', validateQuery(searchQuerySchema), menuController.searchMenus);

export default router;
