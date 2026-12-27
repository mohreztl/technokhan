import { config, hasSepidarCredentials } from '../../config';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import { isSepidarSyncRunning, runSepidarSync } from './sepidar-sync';

let dailyTimer: ReturnType<typeof setTimeout> | null = null;
let startupTimer: ReturnType<typeof setTimeout> | null = null;
let nextScheduledAt: Date | null = null;

interface LocalWallClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getWallClockParts(date: Date, timeZone: string): LocalWallClockParts {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = fmt.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const val = Number(parts.find((p) => p.type === type)?.value ?? '0');
    return Number.isFinite(val) ? val : 0;
  };
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour') % 24,
    minute: read('minute'),
    second: read('second'),
  };
}

/**
 * Computes the exact UTC `Date` for the next daily run at `hour:minute` in `timeZone`
 * without drifting across restarts or requiring external cron daemons.
 */
export function computeNextDailyRun(
  now: Date,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  const local = getWallClockParts(now, timeZone);
  const targetMinutesOfDay = hour * 60 + minute;
  const nowMinutesOfDay = local.hour * 60 + local.minute;
  const addDays = targetMinutesOfDay > nowMinutesOfDay ? 0 : 1;

  // Approximate offset in minutes between UTC and target timezone at `now`
  const localAsUtcMs = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
    local.second
  );
  const tzOffsetMs = localAsUtcMs - now.getTime();

  const desiredLocalAsUtcMs = Date.UTC(
    local.year,
    local.month - 1,
    local.day + addDays,
    hour,
    minute,
    0
  );
  let candidateMs = desiredLocalAsUtcMs - tzOffsetMs;

  // One refinement pass keeps the exact wall-clock minute even across DST boundaries
  const refined = getWallClockParts(new Date(candidateMs), timeZone);
  const deltaMin = hour * 60 + minute - (refined.hour * 60 + refined.minute);
  if (Math.abs(deltaMin) <= 180 && deltaMin !== 0) {
    candidateMs += deltaMin * 60_000;
  }

  if (candidateMs <= now.getTime()) {
    candidateMs += 24 * 60 * 60_000;
  }
  return new Date(candidateMs);
}

export interface SepidarScheduleInfo {
  enabled: boolean;
  configured: boolean;
  running: boolean;
  hour: number;
  minute: number;
  timezone: string;
  autoCreateNew: boolean;
  autoActivateNew: boolean;
  staleHours: number;
  nextRunAt: string | null;
}

export function getSepidarScheduleInfo(): SepidarScheduleInfo {
  const s = config.sepidar.sync;
  return {
    enabled: s.enabled,
    configured: hasSepidarCredentials(),
    running: isSepidarSyncRunning(),
    hour: s.hour,
    minute: s.minute,
    timezone: s.timezone,
    autoCreateNew: s.autoCreateNew,
    autoActivateNew: s.autoActivateNew,
    staleHours: s.staleHours,
    nextRunAt: nextScheduledAt ? nextScheduledAt.toISOString() : null,
  };
}

function scheduleNextDailyTick(): void {
  if (dailyTimer) {
    clearTimeout(dailyTimer);
    dailyTimer = null;
  }
  const { hour, minute, timezone } = config.sepidar.sync;
  const now = new Date();
  const next = computeNextDailyRun(now, hour, minute, timezone);
  nextScheduledAt = next;
  const delayMs = Math.max(5_000, next.getTime() - now.getTime());

  dailyTimer = setTimeout(() => {
    void runSepidarSync({ trigger: 'cron' })
      .catch(() => {
        // Error is already persisted in SeoAutomationRun and logged safely
      })
      .finally(() => {
        scheduleNextDailyTick();
      });
  }, delayMs);
  dailyTimer.unref?.();

  logger.info(
    {
      nextRunAt: next.toISOString(),
      schedule: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${timezone}`,
      autoCreateNew: config.sepidar.sync.autoCreateNew,
      autoActivateNew: config.sepidar.sync.autoActivateNew,
    },
    'Sepidar daily cron scheduler armed'
  );
}

async function runCatchUpIfStale(): Promise<void> {
  try {
    const lastSuccess = await prisma.seoAutomationRun.findFirst({
      where: { jobType: 'sepidar_sync', status: 'completed' },
      orderBy: { completedAt: 'desc' },
      select: { completedAt: true },
    });
    const staleMs = config.sepidar.sync.staleHours * 60 * 60 * 1000;
    const isStale =
      !lastSuccess?.completedAt || Date.now() - lastSuccess.completedAt.getTime() >= staleMs;
    if (!isStale) return;

    logger.info(
      { lastCompletedAt: lastSuccess?.completedAt?.toISOString() ?? null },
      'Sepidar sync is stale on startup; triggering catch-up sync'
    );
    await runSepidarSync({ trigger: 'startup' });
  } catch {
    // Already logged safely by runSepidarSync
  }
}

export function startSepidarScheduler(): void {
  if (!config.sepidar.sync.enabled) {
    logger.info('Sepidar daily cron scheduler disabled via SEPIDAR_SYNC_ENABLED=false');
    return;
  }
  if (!hasSepidarCredentials()) {
    logger.warn('Sepidar daily cron scheduler skipped: SEPIDAR credentials are not configured');
    return;
  }

  scheduleNextDailyTick();

  startupTimer = setTimeout(() => {
    void runCatchUpIfStale();
  }, 45_000);
  startupTimer.unref?.();
}

export function stopSepidarScheduler(): void {
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }
  if (dailyTimer) {
    clearTimeout(dailyTimer);
    dailyTimer = null;
  }
  nextScheduledAt = null;
}
