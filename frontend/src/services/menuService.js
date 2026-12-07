import { fetchMenus, fetchRecommendations, searchMenus } from './apiClient';
import { mapMenuFromApi } from './apiMapper';
import { filterMenuItems } from '../utils/fuzzySearch';

const useBackendApi = import.meta.env.VITE_USE_BACKEND_API === 'true';

export async function loadCatalogMenus(localCatalog = []) {
  if (useBackendApi) {
    try {
      const response = await fetchMenus();
      const rawList = Array.isArray(response?.data) ? response.data : response;
      if (Array.isArray(rawList) && rawList.length > 0) {
        return {
          items: rawList.map(mapMenuFromApi).filter(Boolean),
          source: 'api'
        };
      }
    } catch {
      // Fallback ke katalog lokal saat backend belum tersedia
    }
  }

  return {
    items: localCatalog,
    source: 'local-placeholder'
  };
}

export async function searchCatalogMenus(query, selectedCategory, localCatalog = []) {
  const cleanQuery = String(query || '').trim();

  if (useBackendApi && cleanQuery) {
    try {
      const response = await searchMenus(cleanQuery);
      const rawList = Array.isArray(response?.data) ? response.data : response;
      if (Array.isArray(rawList)) {
        const mapped = rawList
          .map(mapMenuFromApi)
          .filter(Boolean)
          .filter(
            (item) => selectedCategory === 'Semua' || item.category === selectedCategory
          );
        return { items: mapped, source: 'api' };
      }
    } catch {
      // Fallback ke RapidFuzz simulator lokal
    }
  }

  return {
    items: filterMenuItems(localCatalog, cleanQuery, selectedCategory),
    source: 'local-placeholder'
  };
}

export async function getCompanionRecommendations(cartItems = [], catalog = []) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return { items: [], reason: null, source: 'local-placeholder' };
  }

  const hasMainDish = cartItems.some(
    (item) => item.category !== 'Minuman' && item.menuId !== 'M29'
  );
  if (!hasMainDish) {
    return { items: [], reason: null, source: 'local-placeholder' };
  }

  if (useBackendApi) {
    try {
      const menuIds = cartItems.map((item) => item.menuId);
      const response = await fetchRecommendations(menuIds);
      const recommendedIds = response?.recommended_menu_ids || response?.recommendedMenuIds || [];
      if (Array.isArray(recommendedIds) && recommendedIds.length > 0) {
        const matched = recommendedIds
          .map((id) => catalog.find((item) => item.id === id && item.isAvailable !== false))
          .filter(Boolean);
        if (matched.length > 0) {
          return {
            items: matched,
            reason: response?.reason || 'Cocok buat redain pedas Mercon 🧊',
            source: 'api'
          };
        }
      }
    } catch {
      // Fallback ke rekomendasi rule-based lokal
    }
  }

  const defaultDrinkIds = ['M34', 'M30', 'M35'];
  const localDrinks = defaultDrinkIds
    .map((id) => catalog.find((item) => item.id === id && item.isAvailable !== false))
    .filter(Boolean);

  return {
    items: localDrinks,
    reason: 'Cocok buat redain pedas Mercon 🧊',
    source: 'local-placeholder'
  };
}
