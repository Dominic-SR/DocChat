import { Redis } from 'ioredis';
import { config } from '../config.ts';

export const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: null });