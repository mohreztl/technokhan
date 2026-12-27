import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeNextDailyRun } from './sepidar-scheduler';

describe('Sepidar daily cron scheduler', () => {
  it('schedules same-day Tehran run when current Tehran time is before target', () => {
    // 2026-12-27 00:00:00 UTC === 2026-12-27 03:30:00 Asia/Tehran (+03:30)
    // Wait: 2026-12-26 23:00:00 UTC === 2026-12-27 02:30:00 Asia/Tehran
    const now = new Date('2026-12-26T23:00:00.000Z');
    const next = computeNextDailyRun(now, 3, 15, 'Asia/Tehran');
    // 03:15 Asia/Tehran === 23:45 UTC on 2026-12-26
    assert.equal(next.toISOString(), '2026-12-26T23:45:00.000Z');
  });

  it('schedules next-day Tehran run when current Tehran time is at or past target', () => {
    // 2026-12-26 23:45:00 UTC === 2026-12-27 03:15:00 Asia/Tehran
    const nowAt = new Date('2026-12-26T23:45:00.000Z');
    const nextAt = computeNextDailyRun(nowAt, 3, 15, 'Asia/Tehran');
    assert.equal(nextAt.toISOString(), '2026-12-27T23:45:00.000Z');

    // 2026-12-27 07:30:00 UTC === 2026-12-27 11:00:00 Asia/Tehran
    const nowAfter = new Date('2026-12-27T07:30:00.000Z');
    const nextAfter = computeNextDailyRun(nowAfter, 3, 15, 'Asia/Tehran');
    assert.equal(nextAfter.toISOString(), '2026-12-27T23:45:00.000Z');
  });
});
