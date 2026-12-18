import NotFoundError from '../errors/not-found.error.js';
import ClientError from '../errors/client.error.js';
import * as menuService from '../services/menu.service.js';
import { resSuccess } from '../utils/response.js';
import { searchWithAI } from '../services/ai.service.js';

export const getMenus = async (req, res, next) => {
  try {
    const listMenu = await menuService.listMenus();
    return resSuccess(res, { listMenu }, 'Get menu successed');
  } catch (err) { next(err); }
};

export const searchMenus = async (req, res, next) => {
  try {
    const { q } = req.validatedQuery;

    const { data, status } = await searchWithAI(q);
    if (status !== 200) throw new ClientError(`AI service failed to respond`, status);
    if (!data || !data.search_results) throw new NotFoundError(`No menu found for query: ${q}`);

    const { search_results = [], is_fallback, recommendations = [] } = data;

    const searchResults = is_fallback
      ? recommendations.map((recommendation) => ({
        ...recommendation,
        fuzzyMatched: false,
      }))
      : search_results.map((result) => ({
        ...result,
        fuzzyMatched: true,
      }));

    const total = searchResults.length;

    return resSuccess(res, { menus: { ...data, search_results: searchResults, total } }, 'Menu search executed successfully');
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
