import { BoardHorizon } from '../types/bingodo';

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPeriodKey(horizon: BoardHorizon, date: Date = new Date()): string {
  if (horizon === 'daily') {
    return formatLocalDateKey(date);
  }
  if (horizon === 'monthly') {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
  // ISO-like week key
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function addDaysToKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return formatLocalDateKey(dt);
}

export function getLastNDaysKeys(n: number, endDate: Date = new Date()): string[] {
  const keys: string[] = [];
  const endKey = formatLocalDateKey(endDate);
  for (let i = n - 1; i >= 0; i--) {
    keys.push(addDaysToKey(endKey, -i));
  }
  return keys;
}

function parseDateKey(dateKey: string): Date | null {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d);
}

export function computeCurrentStreak(
  completedDates: string[],
  todayKey: string = formatLocalDateKey(),
  cadence: 'daily' | 'weekly' = 'daily'
): number {
  if (cadence === 'weekly') {
    const todayDate = parseDateKey(todayKey);
    if (!todayDate) return 0;

    const weekSet = new Set<string>();
    for (const dateKey of completedDates) {
      const dt = parseDateKey(dateKey);
      if (dt) {
        weekSet.add(getPeriodKey('weekly', dt));
      }
    }

    let cursorKey = todayKey;
    let cursorWeek = getPeriodKey('weekly', todayDate);
    if (!weekSet.has(cursorWeek)) {
      cursorKey = addDaysToKey(todayKey, -7);
      const prevDate = parseDateKey(cursorKey);
      if (!prevDate) return 0;
      cursorWeek = getPeriodKey('weekly', prevDate);
      if (!weekSet.has(cursorWeek)) {
        return 0;
      }
    }

    let streak = 0;
    while (weekSet.has(cursorWeek)) {
      streak += 1;
      cursorKey = addDaysToKey(cursorKey, -7);
      const nextDate = parseDateKey(cursorKey);
      if (!nextDate) break;
      cursorWeek = getPeriodKey('weekly', nextDate);
    }
    return streak;
  }

  const set = new Set(completedDates);
  let cursor = todayKey;
  if (!set.has(cursor)) {
    const yesterday = addDaysToKey(todayKey, -1);
    if (!set.has(yesterday)) {
      return 0;
    }
    cursor = yesterday;
  }
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDaysToKey(cursor, -1);
  }
  return streak;
}

export function formatCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return '0m';
  const totalSec = Math.floor(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return `${days}d ${remH}h`;
  }
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${seconds}s`;
}

export function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatClockTime(timestamp: number): string {
  const dt = new Date(timestamp);
  return dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function deterministicAngle(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  // Range between -7 and +7 degrees for natural rubber stamp feel
  return ((Math.abs(hash) % 15) - 7);
}
