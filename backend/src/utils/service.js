export const generateQueueNumber = async (prisma, queueDate) => {
  const count = await prisma.order.count({ where: { queueDate } });
  return `A${String(count + 1).padStart(3, '0')}`;
};
