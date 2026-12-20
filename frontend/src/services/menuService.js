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
      const normalizedCartItems = cartItems.map((item) => ({
        menuId: item.menuId,
        name: item.name,
        sauce: item.sauce || null,
        qty: item.qty
      }));
      const response = await fetchRecommendations(normalizedCartItems);
      const data = response?.data ?? response;
      const rawRecommendations = Array.isArray(data)
        ? data
        : Array.isArray(data?.recommendations)
          ? data.recommendations
          : Array.isArray(data?.recommended_menu_ids || data?.recommendedMenuIds)
            ? data.recommended_menu_ids || data.recommendedMenuIds
            : [];

      if (rawRecommendations.length > 0) {
        const seenIds = new Set();
        const matched = rawRecommendations
          .map((entry) => {
            if (typeof entry === 'string') {
              return catalog.find(
                (item) =>
                  item.isAvailable !== false &&
                  (item.id === entry || item.name.toLowerCase() === entry.toLowerCase())
              );
            }
            const candidateId = entry?.menu_id || entry?.menuId || entry?.id;
            const candidateName = String(entry?.menu || entry?.name || '').toLowerCase();
            return catalog.find(
              (item) =>
                item.isAvailable !== false &&
                ((candidateId && item.id === candidateId) ||
                  (candidateName &&
                    (item.name.toLowerCase() === candidateName ||
                      item.name.toLowerCase().includes(candidateName))))
            );
          })
          .filter((item) => {
            if (!item || seenIds.has(item.id)) return false;
            seenIds.add(item.id);
            return true;
          });

        if (matched.length > 0) {
          const rawReason =
            data?.reason ||
            rawRecommendations.find((entry) => typeof entry?.reason === 'string' && entry.reason)
              ?.reason ||
            '';
          const cleanReason = rawReason
            .replace(/\s*\([^)]*(confidence|lift)[^)]*\)/gi, '')
            .replace(/\.+$/, '')
            .trim();
          return {
            items: matched,
            reason: cleanReason || 'Cocok buat redain pedas Mercon 🧊',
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
