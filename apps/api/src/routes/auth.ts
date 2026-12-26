import { FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { config as appConfig } from '../config';
import { canRequestOTP, createOTP, sendOTP, verifyOTP } from '../services/sms.service';
import { sendOTPSchema, verifyOTPSchema, updateProfileSchema, loginPasswordSchema, registerSchema } from '../schemas';
import { parse, apiResponse } from '../lib/validation';
import { ApiError, badRequest, conflict, forbidden, notFound, rateLimited } from '../lib/errors';
import { verifyWpPassword } from '../lib/phpass';
import { serializeUser } from '../lib/serialize';
import type { JWTPayload } from '../types/fastify.d';

const OTP_EXPIRES_IN = 120;
// Precomputed valid bcrypt hash used to equalize login timing when a username does not exist.
const DUMMY_BCRYPT_HASH = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /auth/send-otp
  fastify.post('/send-otp', { config: { rateLimit: appConfig.rateLimit.otp } }, async (request, reply) => {
    const { phoneNumber } = parse(sendOTPSchema, request.body);

    const cooldown = await canRequestOTP(phoneNumber);
    if (!cooldown.canRequest) {
      throw rateLimited(`لطفاً ${cooldown.waitSeconds} ثانیه صبر کنید و دوباره تلاش کنید`);
    }

    const code = await createOTP(phoneNumber);
    try {
      await sendOTP(phoneNumber, code);
    } catch (error) {
      request.log.error({ err: error }, 'OTP delivery failed');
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

    const payload: JWTPayload = { id: user.id, phoneNumber: user.phoneNumber, role: user.role };
    const token = fastify.jwt.sign(payload);

    return apiResponse.success(reply, { token, user: serializeUser(user) });
  });

  // POST /auth/register — username + password account (alongside OTP login)
  // Public self-registration NEVER grants admin privileges without OTP verification.
  fastify.post('/register', { config: { rateLimit: appConfig.rateLimit.otp } }, async (request, reply) => {
    const input = parse(registerSchema, request.body);

    if (input.phoneNumber === appConfig.adminPhone) {
      throw conflict('نام کاربری یا شماره موبایل قبلاً ثبت شده است یا مجاز به ثبت مستقیم نیست');
    }

    const [usernameTaken, phoneTaken] = await Promise.all([
      prisma.user.findUnique({ where: { username: input.username }, select: { id: true } }),
      prisma.user.findUnique({ where: { phoneNumber: input.phoneNumber }, select: { id: true } }),
    ]);
    if (usernameTaken || phoneTaken) {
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

    const payload: JWTPayload = { id: user.id, phoneNumber: user.phoneNumber, role: user.role };
    const token = fastify.jwt.sign(payload);
    return apiResponse.success(reply, { token, user: serializeUser(user) }, 201);
  });

  // POST /auth/login — username (or phone) + password. Migrated WordPress users
  // log in with their old password via wpPassHash and are upgraded to bcrypt.
  fastify.post('/login', { config: { rateLimit: appConfig.rateLimit.otp } }, async (request, reply) => {
    const { username, password } = parse(loginPasswordSchema, request.body);

    const user = await prisma.user.findFirst({
      where: { OR: [{ username }, { phoneNumber: username }] },
    });
    if (!user) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      throw badRequest('نام کاربری یا رمز عبور اشتباه است');
    }

    let valid = false;
    let upgradedFromWp = false;
    if (user.passwordHash) {
      valid = await bcrypt.compare(password, user.passwordHash);
    } else if (user.wpPassHash) {
      valid = verifyWpPassword(password, user.wpPassHash);
      if (valid) upgradedFromWp = true;
    }
    if (!valid) throw badRequest('نام کاربری یا رمز عبور اشتباه است');
    if (!user.isActive) throw forbidden('حساب کاربری شما غیرفعال شده است');

    if (upgradedFromWp) {
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await bcrypt.hash(password, 10), wpPassHash: null },
      });
    }

    const payload: JWTPayload = { id: user.id, phoneNumber: user.phoneNumber, role: user.role };
    const token = fastify.jwt.sign(payload);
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

  // POST /auth/logout (stateless JWT — the client discards the token)
  fastify.post('/logout', { preHandler: [fastify.authenticate] }, async (_request, reply) => {
    return apiResponse.success(reply, { message: 'با موفقیت خارج شدید' });
  });

  // POST /auth/refresh
  fastify.post('/refresh', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const user = await prisma.user.findUnique({ where: { id: request.user.id } });
    if (!user || !user.isActive) throw new ApiError(401, 'UNAUTHORIZED', 'کاربر یافت نشد');

    const payload: JWTPayload = { id: user.id, phoneNumber: user.phoneNumber, role: user.role };
    const token = fastify.jwt.sign(payload);
    return apiResponse.success(reply, { token });
  });
};
