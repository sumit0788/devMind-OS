import { Redis } from 'ioredis';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
});

redis.on('connect', () => {
  logger.info('Redis cache connection established.');
});

redis.on('error', (err) => {
  logger.warn(`Redis connection warning: ${err.message}`);
});
