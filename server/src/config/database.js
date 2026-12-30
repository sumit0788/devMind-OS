import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger.js';

export const prisma = new PrismaClient({
  log: ['error', 'warn'],
});

export const connectDatabase = async () => {
  try {
    await prisma.$connect();
    logger.info('PostgreSQL Prisma database connected successfully.');
  } catch (error) {
    logger.error('PostgreSQL Prisma connection error:', error);
  }
};
