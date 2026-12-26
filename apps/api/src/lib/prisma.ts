import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import { config } from '../config';

/**
 * Prisma 7 talks to Postgres through `@prisma/adapter-pg`.
 * Explicit pool bounds & query/connect timeouts prevent connection-pool
 * starvation and hung requests during traffic bursts or DB lock contention.
 */
const globalForPrisma = global as unknown as { prisma: PrismaClient };

const poolMax = Math.max(5, Math.min(50, Number(process.env.DB_POOL_MAX) || 20));
const statementTimeoutMs = Math.max(3000, Number(process.env.DB_STATEMENT_TIMEOUT_MS) || 15_000);

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: config.databaseUrl,
      max: poolMax,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      options: `-c statement_timeout=${statementTimeoutMs}`,
    }),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
