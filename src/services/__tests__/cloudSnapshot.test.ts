import { describe, expect, it } from 'vitest';
import { createBlankState } from '../../store/blankState';
import { normalizeCloudSnapshot, sanitizeCloudSnapshot } from '../cloudSnapshot';

describe('cloudSnapshot (Realtime Database round-trip)', () => {
  it('strips undefined values before writing', () => {
    const cleaned = sanitizeCloudSnapshot({
      title: 'Test',
      optional: undefined,
      nested: { keep: 1, drop: undefined },
    });
    expect(cleaned).toEqual({ title: 'Test', nested: { keep: 1 } });
    expect('optional' in cleaned).toBe(false);
  });

  it('rehydrates omitted empty arrays and objects returned by RTDB', () => {
    const blank = createBlankState(new Date('2027-01-01T12:00:00Z'));
    // Simulate Firebase Realtime Database stripping empty arrays/objects on write
    const rtdbStripped = {
      boards: {
        daily: {
          horizon: 'daily',
          size: 3,
          periodKey: blank.boards.daily.periodKey,
          squares: blank.boards.daily.squares,
          // claimedWinIds omitted by RTDB
          updatedAt: 1700000000000,
        },
        weekly: {
          horizon: 'weekly',
          size: 4,
          periodKey: blank.boards.weekly.periodKey,
          squares: blank.boards.weekly.squares,
          updatedAt: 1700000000000,
        },
        monthly: {
          horizon: 'monthly',
          size: 5,
          periodKey: blank.boards.monthly.periodKey,
          squares: blank.boards.monthly.squares,
          updatedAt: 1700000000000,
        },
      },
      // habits, goals, winLog, activityByDate omitted by RTDB when empty
      xp: 0,
      updatedAt: 1700000000000,
    };

    const hydrated = normalizeCloudSnapshot(rtdbStripped);
    expect(hydrated).not.toBeNull();
    expect(hydrated!.boards.daily.claimedWinIds).toEqual([]);
    expect(hydrated!.boards.daily.squares).toHaveLength(9);
    expect(hydrated!.boards.monthly.squares[12].isFreeSpace).toBe(true);
    expect(hydrated!.tasks).toEqual([]);
    expect(hydrated!.habits).toEqual([]);
    expect(hydrated!.goals).toEqual([]);
    expect(hydrated!.winLog).toEqual([]);
    expect(hydrated!.activityByDate).toEqual({});
    expect(hydrated!.totalBingos).toBe(0);
  });

  it('restores missing nested arrays inside habits and goals', () => {
    const blank = createBlankState(new Date('2027-01-01T12:00:00Z'));
    const raw = {
      boards: blank.boards,
      habits: [
        {
          id: 'h1',
          title: 'Stretch',
          cadence: 'daily',
          autoDealToBoard: true,
          bestStreak: 0,
          createdAt: 1,
          // completedDates omitted by RTDB
        },
      ],
      goals: [
        {
          id: 'g1',
          title: 'Run 10k',
          createdAt: 1,
          // milestones omitted by RTDB
        },
      ],
      updatedAt: 1700000000000,
    };

    const hydrated = normalizeCloudSnapshot(raw);
    expect(hydrated!.habits[0].completedDates).toEqual([]);
    expect(hydrated!.goals[0].milestones).toEqual([]);
  });

  it('returns null for invalid or incomplete payloads', () => {
    expect(normalizeCloudSnapshot(null)).toBeNull();
    expect(normalizeCloudSnapshot({})).toBeNull();
    expect(normalizeCloudSnapshot({ updatedAt: 123 })).toBeNull();
  });
});
