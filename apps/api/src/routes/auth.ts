import { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { config as appConfig } from '../config';
import { discardOTP, requestOTPAtomically, sendOTP, verifyOTP } from '../services/sms.service';
import { sendOTPSchema, verifyOTPSchema, updateProfileSchema, loginPasswordSchema, registerSchema } from '../schemas';
import { parse, apiResponse } from '../lib/validation';
import { ApiError, badRequest, conflict, forbidden, notFound, rateLimited } from '../lib/errors';
import { verifyWpPassword } from '../lib/phpass';
import { serializeUser } from '../lib/serialize';
import { invalidateAuthUserCache } from '../plugins/auth';
import type { JWTPayload } from '../types/fastify.d';

const OTP_EXPIRES_IN = 120;
// Precomputed valid bcrypt hash used to equalize login timing when an account does not exist or is OTP-only.
const DUMMY_BCRYPT_HASH = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

// Bounded per-account failed-login lockout tracker (mitigates distributed credential stuffing)
const LOGIN_LOCKOUT_THRESHOLD = 8;
const LOGIN_LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOCKOUT_ENTRIES = 5_000;
const loginFailures = new Map<string, { count: number; lockedUntil: number; lastSeen: number }>();

function checkAccountLockout(key: string): number {
  const entry = loginFailures.get(key);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return Math.ceil((entry.lockedUntil - now) / 1000);
  }
  if (now - entry.lastSeen > LOGIN_LOCKOUT_WINDOW_MS) {
    loginFailures.delete(key);
  }
  return 0;
}

function recordLoginFailure(key: string): void {
  const now = Date.now();
  const prev = loginFailures.get(key);
  const nextCount = prev && now - prev.lastSeen <= LOGIN_LOCKOUT_WINDOW_MS ? prev.count + 1 : 1;
  const lockedUntil = nextCount >= LOGIN_LOCKOUT_THRESHOLD ? now + LOGIN_LOCKOUT_WINDOW_MS : 0;
  if (loginFailures.size >= MAX_LOCKOUT_ENTRIES) {
    const oldest = loginFailures.keys().next().value;
    if (oldest !== undefined) loginFailures.delete(oldest);
  }
  loginFailures.delete(key);
  loginFailures.set(key, { count: nextCount, lockedUntil, lastSeen: now });
}

function clearLoginFailures(key: string): void {
  loginFailures.delete(key);
}

function signUserToken(
  fastify: Parameters<FastifyPluginAsync>[0],
  user: { id: string; phoneNumber: string; role: JWTPayload['role']; tokenVersion: number }
): string {
  const payload: JWTPayload = {
    id: user.id,
    phoneNumber: user.phoneNumber,
    role: user.role,
    tv: user.tokenVersion,
  };
  return fastify.jwt.sign(payload);
}

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /auth/send-otp
  fastify.post('/send-otp', { config: { rateLimit: appConfig.rateLimit.otp } }, async (request, reply) => {
    const { phoneNumber } = parse(sendOTPSchema, request.body);

    const reqResult = await requestOTPAtomically(phoneNumber);
    if (!reqResult.ok) {
      throw rateLimited(`لطفاً ${reqResult.waitSeconds} ثانیه صبر کنید و دوباره تلاش کنید`);
    }

    try {
      await sendOTP(phoneNumber, reqResult.code);
    } catch (error) {
      await discardOTP(reqResult.id);
      request.log.error(
        { message: error instanceof Error ? error.message : String(error) },
        'OTP delivery failed'
      );
      throw new ApiError(502, 'INTERNAL', 'ارسال پیامک با خطا مواجه شد. لطفاً دوباره تلاش کنید');
    }

    const data: { message: string; expiresIn: number; demoCode?: string } = {
      message: 'کد تایید به شماره شما ارسال شد',
      expiresIn: OTP_EXPIRES_IN,
    };
    if (appConfig.otpDevBypassCode) data.demoCode = appConfig.otpDevBypassCode;

    return apiResponse.success(reply, data);
  });

  // POST /auth/verify-otp
  fastify.post('/verify-otp', { config: { rateLimit: appConfig.rateLimit.otp } }, async (request, reply) => {
    const { phoneNumber, code } = parse(verifyOTPSchema, request.body);

    const result = await verifyOTP(phoneNumber, code);
    if (!result.valid) {
      const message =
        result.reason === 'expired'
          ? 'کد تایید منقضی شده است. کد جدید درخواست کنید'
          : result.reason === 'max_attempts'
          ? 'تعداد تلاش‌ها بیش از حد مجاز است. کد جدید درخواست کنید'
          : 'کد تایید نامعتبر است';
      throw badRequest(message);
    }

    let user = await prisma.user.findUnique({ where: { phoneNumber } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          phoneNumber,
          role: phoneNumber === appConfig.adminPhone ? 'admin' : 'customer',
        },
      });
    }

    if (!user.isActive) {
      throw forbidden('حساب کاربری شما غیرفعال شده است');
    }

    const token = signUserToken(fastify, user);
    return apiResponse.success(reply, { token, user: serializeUser(user) });
  });

  // POST /auth/register — requires a valid verified OTP for `phoneNumber`
  // Prevents pre-registration phone squatting / account takeover and ADMIN_PHONE enumeration.
  fastify.post('/register', { config: { rateLimit: appConfig.rateLimit.otp } }, async (request, reply) => {
    const input = parse(registerSchema, request.body);

    const otpResult = await verifyOTP(input.phoneNumber, input.code);
    if (!otpResult.valid) {
      const message =
        otpResult.reason === 'expired'
          ? 'کد تایید منقضی شده است. کد جدید درخواست کنید'
          : otpResult.reason === 'max_attempts'
          ? 'تعداد تلاش‌ها بیش از حد مجاز است. کد جدید درخواست کنید'
          : 'کد تایید نامعتبر است';
      throw badRequest(message);
    }

    const [usernameTaken, phoneTaken] = await Promise.all([
      prisma.user.findUnique({ where: { username: input.username }, select: { id: true } }),
      prisma.user.findUnique({ where: { phoneNumber: input.phoneNumber }, select: { id: true } }),
    ]);
    if (usernameTaken || phoneTaken || input.phoneNumber === appConfig.adminPhone) {
      throw conflict('نام کاربری یا شماره موبایل قبلاً ثبت شده است');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await prisma.user.create({
      data: {
        username: input.username,
        passwordHash,
        phoneNumber: input.phoneNumber,
        name: input.name ?? null,
        role: 'customer',
      },
    });

    const token = signUserToken(fastify, user);
    return apiResponse.success(reply, { token, user: serializeUser(user) }, 201);
  });

  // POST /auth/login — username (or phone) + password. Migrated WordPress users
  // log in with their old password via wpPassHash and are upgraded to bcrypt.
  fastify.post('/login', { config: { rateLimit: appConfig.rateLimit.otp } }, async (request, reply) => {
    const { username, password } = parse(loginPasswordSchema, request.body);
    const lockoutKey = username.toLowerCase();
    const waitSeconds = checkAccountLockout(lockoutKey);
    if (waitSeconds > 0) {
      throw rateLimited(`تعداد تلاش‌های ناموفق بیش از حد است. لطفاً ${Math.ceil(waitSeconds / 60)} دقیقه دیگر تلاش کنید`);
    }

    const user = await prisma.user.findFirst({
      where: { OR: [{ username }, { phoneNumber: username }] },
    });
    if (!user) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      recordLoginFailure(lockoutKey);
      throw badRequest('نام کاربری یا رمز عبور اشتباه است');
    }

    let valid = false;
    let upgradedFromWp = false;
    if (user.passwordHash) {
      valid = await bcrypt.compare(password, user.passwordHash);
    } else if (user.wpPassHash) {
      valid = verifyWpPassword(password, user.wpPassHash);
      if (valid) upgradedFromWp = true;
    } else {
      // Equalize timing for OTP-only accounts so phone existence cannot be inferred
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    }

    if (!valid) {
      recordLoginFailure(lockoutKey);
      throw badRequest('نام کاربری یا رمز عبور اشتباه است');
    }
    if (!user.isActive) throw forbidden('حساب کاربری شما غیرفعال شده است');

    clearLoginFailures(lockoutKey);

    if (upgradedFromWp) {
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await bcrypt.hash(password, 10), wpPassHash: null },
      });
    }

    const token = signUserToken(fastify, user);
    return apiResponse.success(reply, { token, user: serializeUser(user) });
  });

  // GET /auth/me
  fastify.get('/me', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const user = await prisma.user.findUnique({ where: { id: request.user.id } });
    if (!user) throw notFound('کاربر یافت نشد');
    return apiResponse.success(reply, serializeUser(user));
  });

  // PUT /auth/profile
  fastify.put('/profile', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const input = parse(updateProfileSchema, request.body);
    const user = await prisma.user.update({
      where: { id: request.user.id },
      data: { name: input.name, email: input.email },
    });
    return apiResponse.success(reply, serializeUser(user));
  });

  // POST /auth/logout — increments tokenVersion so stolen/discarded JWTs are revoked immediately
  fastify.post('/logout', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    await prisma.user.update({
      where: { id: request.user.id },
      data: { tokenVersion: { increment: 1 } },
      select: { id: true },
    });
    invalidateAuthUserCache(request.user.id);
    return apiResponse.success(reply, { message: 'با موفقیت خارج شدید' });
  });

  // POST /auth/refresh (rate-limited; requires non-revoked active account)
  fastify.post(
    '/refresh',
    { preHandler: [fastify.authenticate], config: { rateLimit: { max: 20, timeWindow: '15 minutes' } } },
    async (request, reply) => {
      const user = await prisma.user.findUnique({ where: { id: request.user.id } });
      if (!user || !user.isActive) throw new ApiError(401, 'UNAUTHORIZED', 'کاربر یافت نشد');

      const token = signUserToken(fastify, user);
      return apiResponse.success(reply, { token });
    }
  );
};
