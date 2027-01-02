import { Habit } from '../types/bingodo';
import { addDaysToKey, formatLocalDateKey, getPeriodKey } from '../utils/dateUtils';

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function weekdayOf(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1).getDay();
}

export function normalizeWeekdays(weekdays: number[] | undefined): number[] {
  if (!weekdays || weekdays.length === 0) return [];
  return Array.from(new Set(weekdays.filter((d) => d >= 0 && d <= 6))).sort((a, b) => a - b);
}

export function isHabitScheduledOn(habit: Habit, dateKey: string): boolean {
  if (habit.archived) return false;
  const days = normalizeWeekdays(habit.weekdays);
  if (days.length > 0) {
    return days.includes(weekdayOf(dateKey));
  }
  if (habit.cadence === 'weekly') {
    return true;
  }
  return true;
}

export function isHabitDueToday(habit: Habit, todayKey: string = formatLocalDateKey()): boolean {
  if (habit.archived) return false;
  if (habit.completedDates.includes(todayKey)) return true;

  const days = normalizeWeekdays(habit.weekdays);
  if (days.length > 0) {
    return days.includes(weekdayOf(todayKey));
  }

  if (habit.cadence === 'weekly') {
    const week = getPeriodKey('weekly', parseDate(todayKey));
    const doneThisWeek = habit.completedDates.some(
      (key) => getPeriodKey('weekly', parseDate(key)) === week
    );
    return !doneThisWeek;
  }

  return true;
}

export function computeHabitStreak(
  habit: Habit,
  todayKey: string = formatLocalDateKey()
): number {
  const completed = new Set(habit.completedDates);
  const days = normalizeWeekdays(habit.weekdays);

  if (habit.cadence === 'weekly' && days.length === 0) {
    return computeWeeklyAnyDayStreak(habit.completedDates, todayKey);
  }

  const scheduled = (dateKey: string) =>
    days.length > 0 ? days.includes(weekdayOf(dateKey)) : true;

  let cursor = todayKey;
  if (!completed.has(cursor) || !scheduled(cursor)) {
    cursor = previousScheduledDay(todayKey, scheduled);
    if (!cursor || !completed.has(cursor)) return 0;
  }

  let streak = 0;
  while (cursor && completed.has(cursor) && scheduled(cursor)) {
    streak += 1;
    cursor = previousScheduledDay(cursor, scheduled);
  }
  return streak;
}

function previousScheduledDay(
  dateKey: string,
  scheduled: (key: string) => boolean
): string {
  let cursor = addDaysToKey(dateKey, -1);
  for (let i = 0; i < 14; i++) {
    if (scheduled(cursor)) return cursor;
    cursor = addDaysToKey(cursor, -1);
  }
  return cursor;
}

function computeWeeklyAnyDayStreak(completedDates: string[], todayKey: string): number {
  const weekSet = new Set(
    completedDates.map((key) => getPeriodKey('weekly', parseDate(key)))
  );
  let cursorWeek = getPeriodKey('weekly', parseDate(todayKey));
  if (!weekSet.has(cursorWeek)) {
    const prev = addDaysToKey(todayKey, -7);
    cursorWeek = getPeriodKey('weekly', parseDate(prev));
    if (!weekSet.has(cursorWeek)) return 0;
  }
  let streak = 0;
  let cursorKey = todayKey;
  while (weekSet.has(getPeriodKey('weekly', parseDate(cursorKey)))) {
    streak += 1;
    cursorKey = addDaysToKey(cursorKey, -7);
  }
  return streak;
}

function parseDate(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function scheduleLabel(habit: Habit): string {
  const days = normalizeWeekdays(habit.weekdays);
  if (days.length === 0) {
    return habit.cadence === 'weekly' ? 'Weekly' : 'Every day';
  }
  if (days.length === 7) return 'Every day';
  if (days.join(',') === '1,2,3,4,5') return 'Weekdays';
  if (days.join(',') === '0,6') return 'Weekends';
  return days.map((d) => WEEKDAY_LABELS[d]).join(', ');
}
