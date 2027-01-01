import { DailyActivityRecord } from '../types/bingodo';
import { getLastNDaysKeys } from '../utils/dateUtils';

export interface LevelInfo {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number; // 0..1
  totalXp: number;
}

const RANK_TITLES = [
  'Paper Novice',
  'Ink Apprentice',
  'Card Collector',
  'Stamp Artisan',
  'Line Chaser',
  'Grid Tactician',
  'Gold Seal Hunter',
  'Stationery Master',
  'Blackout Virtuoso',
  'bingodo Grandmaster',
];

/**
 * Progressive XP threshold curve:
 * Level 1: 0, Level 2: 250, Level 3: 600, Level 4: 1050, ...
 */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  let total = 0;
  for (let l = 1; l < level; l++) {
    total += 200 + l * 100;
  }
  return total;
}

export function getLevelInfo(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (xpForLevel(level + 1) <= safeXp && level < 50) {
    level += 1;
  }
  const floorXp = xpForLevel(level);
  const ceilXp = xpForLevel(level + 1);
  const span = Math.max(1, ceilXp - floorXp);
  const title = RANK_TITLES[Math.min(level - 1, RANK_TITLES.length - 1)];

  return {
    level,
    title,
    currentLevelXp: safeXp - floorXp,
    nextLevelXp: span,
    progress: Math.min(1, (safeXp - floorXp) / span),
    totalXp: safeXp,
  };
}

export interface HeatmapCell {
  date: string;
  count: number;
  xp: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export function buildActivityHeatmap(
  activityByDate: Record<string, DailyActivityRecord>,
  days: number = 70
): HeatmapCell[] {
  const keys = getLastNDaysKeys(days);
  return keys.map((date) => {
    const rec = activityByDate[date];
    const count = rec ? rec.tasksCompleted + rec.habitsCompleted : 0;
    const xp = rec?.xpEarned ?? 0;
    let intensity: 0 | 1 | 2 | 3 | 4 = 0;
    if (count >= 7 || xp >= 300) intensity = 4;
    else if (count >= 5 || xp >= 180) intensity = 3;
    else if (count >= 3 || xp >= 90) intensity = 2;
    else if (count >= 1 || xp > 0) intensity = 1;
    return { date, count, xp, intensity };
  });
}

export interface WeeklyBarPoint {
  date: string;
  dayLabel: string;
  xp: number;
  tasks: number;
  habits: number;
}

export function buildWeeklyChartData(
  activityByDate: Record<string, DailyActivityRecord>
): WeeklyBarPoint[] {
  const keys = getLastNDaysKeys(7);
  return keys.map((date) => {
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dayLabel = dt.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3);
    const rec = activityByDate[date];
    return {
      date,
      dayLabel,
      xp: rec?.xpEarned ?? 0,
      tasks: rec?.tasksCompleted ?? 0,
      habits: rec?.habitsCompleted ?? 0,
    };
  });
}
