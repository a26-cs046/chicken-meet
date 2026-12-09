import { fetchMenus, fetchRecommendations, searchMenus } from './apiClient';
import { extractMenuListFromResponse, mapMenuFromApi } from './apiMapper';
import { filterMenuItems } from '../utils/fuzzySearch';

// API-first secara default; hanya nonaktif jika VITE_USE_BACKEND_API="false"
const useBackendApi = import.meta.env.VITE_USE_BACKEND_API !== 'false';

export async function loadCatalogMenus(fallbackCatalog = []) {
  if (useBackendApi) {
    try {
      const response = await fetchMenus();
      const rawList = extractMenuListFromResponse(response);
      if (Array.isArray(rawList)) {
        return {
          items: rawList.map(mapMenuFromApi).filter(Boolean),
          source: 'api',
          error: null
        };
      }
    } catch (error) {
      return {
        items: fallbackCatalog,
        source: 'fallback',
        error: error?.response?.data?.message || error?.message || 'Gagal memuat menu dari database.'
      };
    }
  }

  return {
    items: fallbackCatalog,
    source: 'fallback',
    error: null
  };
}

export async function searchCatalogMenus(query, selectedCategory, currentCatalog = []) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) {
    return {
      items: filterMenuItems(currentCatalog, '', selectedCategory),
      source: 'catalog'
    };
  }

  if (useBackendApi) {
    try {
      const response = await searchMenus(cleanQuery);
      const rawList = extractMenuListFromResponse(response);
      if (Array.isArray(rawList) && rawList.length > 0) {
        const mapped = rawList
          .map(mapMenuFromApi)
          .filter(Boolean)
          .filter(
            (item) => selectedCategory === 'Semua' || item.category === selectedCategory
          );
        return { items: mapped, source: 'api' };
      }
    } catch (error) {
      // Backend mengembalikan 404 saat kata kunci typo belum memakai RapidFuzz;
      // lanjutkan fallback fuzzy search pada katalog hasil database.
      if (error?.response?.status && error.response.status !== 404) {
        console.warn('Search API fallback:', error.message);
      }
    }
  }

  return {
    items: filterMenuItems(currentCatalog, cleanQuery, selectedCategory),
    source: 'fuzzy-fallback'
  };
}

export async function getCompanionRecommendations(cartItems = [], catalog = []) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return { items: [], reason: null, source: 'fallback' };
  }

  const hasMainDish = cartItems.some(
    (item) => item.category !== 'Minuman' && item.menuId !== 'M29'
  );
  if (!hasMainDish) {
    return { items: [], reason: null, source: 'fallback' };
  }

  if (useBackendApi) {
    try {
      const menuIds = cartItems.map((item) => item.menuId);
      const response = await fetchRecommendations(menuIds);
      const data = response?.data || response;
      const recommendedIds = data?.recommended_menu_ids || data?.recommendedMenuIds || [];
      if (Array.isArray(recommendedIds) && recommendedIds.length > 0) {
        const matched = recommendedIds
          .map((id) => catalog.find((item) => item.id === id && item.isAvailable !== false))
          .filter(Boolean);
        if (matched.length > 0) {
          return {
            items: matched,
            reason: data?.reason || 'Cocok buat redain pedas Mercon 🧊',
            source: 'api'
          };
        }
      }
    } catch {
      // Fallback ke rekomendasi rule-based saat endpoint /recommendations belum aktif
    }
  }

  const defaultDrinkIds = ['M34', 'M30', 'M35'];
  const localDrinks = defaultDrinkIds
    .map((id) => catalog.find((item) => item.id === id && item.isAvailable !== false))
    .filter(Boolean);

  return {
    items: localDrinks,
    reason: 'Cocok buat redain pedas Mercon 🧊',
    source: 'fallback'
  };
}
