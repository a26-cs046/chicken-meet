import { prisma } from '../config/prisma.js';
import NotFoundError from '../errors/not-found.error.js';

export const listMenus = () =>
  prisma.menu.findMany({ where: { isAvailable: true }, orderBy: { category: 'asc' } });

export const searchMenus = (q) =>
  prisma.menu.findMany({
    where: { isAvailable: true, name: { contains: q, mode: 'insensitive' } },
  });

export const updateMenuAvailability = async (menuId, isAvailable) => {
  const menu = await prisma.menu.findUnique({ where: { id: menuId } });
  if (!menu) {
    throw new NotFoundError('Menu not found');
  }

  return prisma.menu.update({ where: { id: menuId }, data: { isAvailable } });
};