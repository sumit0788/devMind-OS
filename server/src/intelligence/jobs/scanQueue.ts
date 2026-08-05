import { Queue } from 'bullmq';
import { redis } from '../../config/redis.js';
import { logger } from '../../utils/logger.js';

export const repoScanQueue = new Queue('repo-scan-queue', {
  connection: redis as any,
});

logger.info('BullMQ repo-scan-queue initialized.');
