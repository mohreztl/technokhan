import { config, hasBasalamCredentials, hasSepidarCredentials } from '../config';
import { logger } from '../lib/logger';
import { computeNextDailyRun } from './accounting/sepidar-scheduler';
import { isBasalamSyncRunning, runBasalamSync } from './basalam-sync';

let dailyTimer: ReturnType<typeof setTimeout> | null = null;
let nextScheduledAt: Date | null = null;

export interface BasalamScheduleInfo {
  enabled: boolean;
  configured: boolean;
  sepidarConfigured: boolean;
  running: boolean;
  hour: number;
  minute: number;
  timezone: string;
  priceListId: number;
  markupPercent: number;
  autoCreateNew: boolean;
  nextRunAt: string | null;
}

export function getBasalamScheduleInfo(): BasalamScheduleInfo {
  const b = config.basalam;
  return {
    enabled: b.syncEnabled,
    configured: hasBasalamCredentials(),
    sepidarConfigured: hasSepidarCredentials(),
    running: isBasalamSyncRunning(),
    hour: b.syncHour,
    minute: b.syncMinute,
    timezone: b.syncTimezone,
    priceListId: b.sepidarPriceListId,
    markupPercent: b.priceMarkupPercent,
    autoCreateNew: b.autoCreateNew,
    nextRunAt: nextScheduledAt ? nextScheduledAt.toISOString() : null,
  };
}

function scheduleNextDailyTick(): void {
  if (dailyTimer) {
    clearTimeout(dailyTimer);
    dailyTimer = null;
  }
  const { syncHour: hour, syncMinute: minute, syncTimezone: timezone } = config.basalam;
  const now = new Date();
  const next = computeNextDailyRun(now, hour, minute, timezone);
  nextScheduledAt = next;
  const delayMs = Math.max(5_000, next.getTime() - now.getTime());

  dailyTimer = setTimeout(() => {
    void runBasalamSync({
      trigger: 'cron',
      source: 'sepidar_type1',
      priceListId: config.basalam.sepidarPriceListId,
      createMissing: config.basalam.autoCreateNew,
      scope: 'beauty_speaker_high',
    })
      .catch(() => {
        // Already logged and persisted safely in SeoAutomationRun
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
      sepidarPriceListId: config.basalam.sepidarPriceListId,
      autoCreateNew: config.basalam.autoCreateNew,
    },
    'Basalam daily cron scheduler armed'
  );
}

export function startBasalamScheduler(): void {
  if (!config.basalam.syncEnabled) {
    logger.info('Basalam daily cron scheduler disabled via BASALAM_SYNC_ENABLED=false');
    return;
  }
  if (!hasBasalamCredentials()) {
    logger.warn('Basalam daily cron scheduler skipped: BASALAM_TOKEN/VENDOR_ID not configured');
    return;
  }
  scheduleNextDailyTick();
}

export function stopBasalamScheduler(): void {
  if (dailyTimer) {
    clearTimeout(dailyTimer);
    dailyTimer = null;
  }
  nextScheduledAt = null;
}
