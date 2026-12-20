import { prisma } from '../config/prisma.js';
import NotFoundError from '../errors/not-found.error.js';

function resolveAiSearchUrl () {
  const base = String(process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
  if (base.endsWith('/api/v1')) return `${base}/search`;
  return `${base}/api/v1/search`;
}

export const listMenus = () =>
  prisma.menu.findMany({ where: { isAvailable: true }, orderBy: { category: 'asc' } });

export const searchMenus = async (q) => {
  const cleanQuery = String(q || '').trim();
  if (!cleanQuery) return [];

  // Coba AI Smart Search (RapidFuzz + TF-IDF) terlebih dahulu agar toleran typo
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    Math.min(Number(process.env.AI_TIMEOUT_MS) || 2500, 3000)
  );

  try {
    const aiRes = await fetch(resolveAiSearchUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: cleanQuery,
        cart_items: [],
        top_k_search: 20,
        top_k_rec: 3,
        model: 'hybrid'
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (aiRes.ok) {
      const aiData = await aiRes.json();
      const aiNames = (aiData?.search_results || [])
        .map((item) => String(item?.menu || '').trim())
        .filter(Boolean);

      if (aiNames.length > 0) {
        const allAvailable = await prisma.menu.findMany({
          where: { isAvailable: true }
        });
        const matchedMenus = [];
        const seenIds = new Set();

        for (const aiName of aiNames) {
          const lowerAi = aiName.toLowerCase();
          const candidates = allAvailable.filter(
            (menu) =>
              !seenIds.has(menu.id) &&
              (menu.name.toLowerCase() === lowerAi ||
                menu.name.toLowerCase().includes(lowerAi) ||
                lowerAi.includes(menu.name.toLowerCase()))
          );
          for (const menu of candidates) {
            seenIds.add(menu.id);
            matchedMenus.push(menu);
          }
        }

        if (matchedMenus.length > 0) {
          return matchedMenus;
        }
      }
    }
  } catch {
    clearTimeout(timer);
    // Fallback diam-diam ke pencarian Prisma jika AI Service tidak aktif
  }

  return prisma.menu.findMany({
    where: { isAvailable: true, name: { contains: cleanQuery, mode: 'insensitive' } },
  });
};

export const updateMenuAvailability = async (menuId, isAvailable) => {
  const menu = await prisma.menu.findUnique({ where: { id: menuId } });
  if (!menu) {
    throw new NotFoundError('Menu not found');
  }

  return prisma.menu.update({ where: { id: menuId }, data: { isAvailable } });
};