import NotFoundError from '../errors/not-found.error.js';
import * as menuService from '../services/menu.service.js';
import { resSuccess } from '../utils/response.js';

export const getMenus = async (req, res, next) => {
  try {
    const listMenu = await menuService.listMenus();
    return resSuccess(res, { listMenu }, 'Get menu successed');
  } catch (err) { next(err); }
};

export const searchMenus = async (req, res, next) => {
  try {
    const { q } = req.validatedQuery;

    const menus = await menuService.searchMenus(q);
    if (!menus || menus.length === 0) {
      throw new NotFoundError('No menus found');
    }

    return resSuccess(res, { menus }, 'Menu search successful');
  } catch (err) {
    next(err);
  }
};

export const updateMenuAvailability = async (req, res, next) => {
  try {
    const { menuId } = req.params;
    const { isAvailable } = req.validated;
    const updatedMenu = await menuService.updateMenuAvailability(menuId, isAvailable);
    
    return resSuccess(res, updatedMenu, 'Menu availability updated successfully');
  } catch (err) {
    next(err);
  }
};
