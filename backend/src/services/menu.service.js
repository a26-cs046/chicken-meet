import { prisma } from '../config/prisma.js';

export const listMenus = () =>
  prisma.menu.findMany({ where: { isAvailable: true }, orderBy: { category: 'asc' } });

export const searchMenus = (q) =>
  prisma.menu.findMany({
    where: { isAvailable: true, name: { contains: q, mode: 'insensitive' } },
  });
