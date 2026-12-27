import { PrismaClient } from '../generated/client/index.js';

const globalForPrisma = globalThis;

/**
 * Create or reuse a singleton PrismaClient instance across hot reloads.
 */
export function getPrismaClient() {
  if (!globalForPrisma.__gymPortalPrismaClient) {
    globalForPrisma.__gymPortalPrismaClient = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }
  return globalForPrisma.__gymPortalPrismaClient;
}

export const prisma = getPrismaClient();
