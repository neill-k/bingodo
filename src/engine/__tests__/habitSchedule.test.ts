import { describe, expect, it } from 'vitest';
import { computeHabitStreak, isHabitDueToday, scheduleLabel } from '../habitSchedule';
import { Habit } from '../../types/bingodo';

function habit(partial: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    title: 'Walk',
    icon: '',
    cadence: 'daily',
    targetPerWeek: 7,
    autoDealHorizon: 'daily',
    completedDates: [],
    bestStreak: 0,
    createdAt: 1,
    ...partial,
  };
}

describe('habit schedule', () => {
  it('shows weekday habits only on selected days', () => {
    const weekdays = habit({ weekdays: [1, 2, 3, 4, 5] });
    expect(isHabitDueToday(weekdays, '2027-01-01')).toBe(true); // Friday
    expect(isHabitDueToday(weekdays, '2027-01-02')).toBe(false); // Saturday
    expect(scheduleLabel(weekdays)).toBe('Weekdays');
  });

  it('counts streaks across scheduled days only', () => {
    const weekdays = habit({
      weekdays: [1, 2, 3, 4, 5],
      completedDates: ['2026-12-31', '2027-01-01'],
    });
    expect(computeHabitStreak(weekdays, '2027-01-02')).toBe(2);
  });
});
