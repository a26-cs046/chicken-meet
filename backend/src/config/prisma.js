import { PrismaClient } from '@prisma/client';

const logPrisma = process.env.NODE_ENV === 'development' ? [{ level: 'query', emit: 'event' }, { level: 'info', emit: 'event' }, { level: 'error', emit: 'event' }] : [];

const prisma = new PrismaClient({
  log: logPrisma
});

prisma.$on('query', (e) => {
  const eParams = JSON.parse(e.params);
  const eParamsLength = eParams.length;
  const eParamsPlaceholder = Array.from({ length: eParamsLength }, (_, i) => `$${i + 1}`).join(', ');

  console.log('\n==== Prisma query event ====');
  console.log(`Prisma query: ${e.query}`);
  console.log(`Prisma params placeholder: [${eParamsPlaceholder}] --> ${JSON.stringify(eParams)}`);
  console.log(`Prisma duration: ${e.duration}ms`);
  console.log('==== Prisma query event ====\n');
});

prisma.$on('info', (e) => {
  console.log('\n==== Prisma info event ====');
  console.log(`Prisma info: ${e.message}`);
  console.log('==== Prisma info event ====\n');
});

prisma.$on('error', (e) => {
  console.error('\n==== Prisma error event ====');
  console.error(`Prisma error: ${e.message}`);
  console.error('==== Prisma error event ====\n');
});

export { prisma };