import type { ICycleInfo } from '@/types/snapshot';

export const CYCLE_MS = 15 * 60 * 1000;

export function getCycleInfo(now = Date.now()): ICycleInfo {
  const cycleStart = Math.floor(now / CYCLE_MS) * CYCLE_MS;
  return {
    cycleKey: `c-${cycleStart}`,
    cycleStart,
    nextRefreshAt: cycleStart + CYCLE_MS,
  };
}

export function formatLocalClock(epoch: number): string {
  if (!Number.isFinite(epoch)) return '—';
  const date = new Date(epoch);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function formatLocalDateTime(epoch: number): string {
  if (!Number.isFinite(epoch)) return '—';
  const date = new Date(epoch);
  return `${date.getMonth() + 1}月${date.getDate()}日 ${formatLocalClock(epoch)}`;
}

export function minutesUntil(epoch: number, now = Date.now()): number {
  return Math.max(0, Math.ceil((epoch - now) / 60000));
}

export function formatCycleCountdown(nextRefreshAt: number, now = Date.now()): string {
  const remainingMs = Math.max(0, nextRefreshAt - now);
  const mins = Math.floor(remainingMs / 60000);
  const secs = Math.floor((remainingMs % 60000) / 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}