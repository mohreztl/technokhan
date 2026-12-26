import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import fp from 'fastify-plugin';
import type { JWTPayload } from '../types/fastify.d';
import { prisma } from '../lib/prisma';
import { forbidden, unauthorized } from '../lib/errors';

interface CachedAccountState {
  role: JWTPayload['role'];
  isActive: boolean;
  phoneNumber: string;
  tokenVersion: number;
  expiresAt: number;
}

const AUTH_STATE_TTL_MS = 15_000;
const MAX_AUTH_CACHE_ENTRIES = 2_000;
const accountCache = new Map<string, CachedAccountState>();

export function invalidateAuthUserCache(userId?: string): void {
  if (userId) accountCache.delete(userId);
  else accountCache.clear();
}

function setBoundedAccountCache(userId: string, state: CachedAccountState): void {
  accountCache.delete(userId);
  if (accountCache.size >= MAX_AUTH_CACHE_ENTRIES) {
    // Evict expired entries first, then oldest entry (LRU)
    const now = Date.now();
    for (const [key, entry] of accountCache) {
      if (entry.expiresAt <= now) accountCache.delete(key);
      if (accountCache.size < MAX_AUTH_CACHE_ENTRIES) break;
    }
    if (accountCache.size >= MAX_AUTH_CACHE_ENTRIES) {
      const oldest = accountCache.keys().next().value;
      if (oldest !== undefined) accountCache.delete(oldest);
    }
  }
  accountCache.set(userId, state);
}

async function resolveLiveAccount(userId: string): Promise<CachedAccountState | null> {
  const now = Date.now();
  const hit = accountCache.get(userId);
  if (hit && hit.expiresAt > now) {
    accountCache.delete(userId);
    accountCache.set(userId, hit);
    return hit;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, isActive: true, phoneNumber: true, tokenVersion: true },
  });
  if (!user) {
    accountCache.delete(userId);
    return null;
  }
  const state: CachedAccountState = {
    role: user.role,
    isActive: user.isActive,
    phoneNumber: user.phoneNumber,
    tokenVersion: user.tokenVersion,
    expiresAt: now + AUTH_STATE_TTL_MS,
  };
  setBoundedAccountCache(userId, state);
  return state;
}

/**
 * Authentication plugin: `authenticate` and `requireAdmin` preHandlers.
 * Verifies JWT signature/expiry AND checks live DB `isActive`, `role`, and `tokenVersion`
 * (briefly cached with bounded LRU) so logged-out, suspended, or demoted accounts lose access immediately.
 */
async function authPlugin(fastify: FastifyInstance) {
  async function verify(request: FastifyRequest): Promise<JWTPayload> {
    let decoded: JWTPayload;
    try {
      decoded = await request.jwtVerify<JWTPayload>();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : undefined;
      if (code === 'FST_JWT_AUTHORIZATION_TOKEN_EXPIRED') {
        throw unauthorized('نشست شما منقضی شده است. لطفاً دوباره وارد شوید');
      }
      throw unauthorized();
    }
    if (!decoded?.id) throw unauthorized();

    const live = await resolveLiveAccount(decoded.id);
    if (!live) throw unauthorized('نشست نامعتبر است. لطفاً دوباره وارد شوید');
    if (!live.isActive) throw forbidden('حساب کاربری شما غیرفعال شده است');
    if (decoded.tv !== undefined && decoded.tv !== live.tokenVersion) {
      throw unauthorized('نشست شما لغو شده است. لطفاً دوباره وارد شوید');
    }
    // Reject legacy pre-revocation tokens once a user has explicitly logged out / bumped tokenVersion > 0
    if (decoded.tv === undefined && live.tokenVersion > 0) {
      throw unauthorized('نشست شما منقضی یا لغو شده است. لطفاً دوباره وارد شوید');
    }

    return {
      id: decoded.id,
      phoneNumber: live.phoneNumber,
      role: live.role,
      tv: live.tokenVersion,
      iat: decoded.iat,
      exp: decoded.exp,
    };
  }

  fastify.decorate('authenticate', async function (request: FastifyRequest, _reply: FastifyReply) {
    request.user = await verify(request);
  });

  fastify.decorate('requireAdmin', async function (request: FastifyRequest, _reply: FastifyReply) {
    const user = await verify(request);
    request.user = user;
    if (user.role !== 'admin') {
      throw forbidden('دسترسی محدود به مدیران سیستم است');
    }
  });

  // Backward-compatible alias
  fastify.decorate('adminOnly', fastify.requireAdmin);
}

export default fp(authPlugin, {
  name: 'auth-plugin',
  dependencies: ['@fastify/jwt'],
});
