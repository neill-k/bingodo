import { describe, expect, it } from 'vitest';
import { createBlankState } from '../blankState';

describe('createBlankState', () => {
  it('starts every new user with empty boards, habits, goals, and zeroed stats', () => {
    const state = createBlankState(new Date('2027-01-01T12:00:00Z'));

    // Daily 3x3: 9 empty slots, none completed
    expect(state.boards.daily.size).toBe(3);
    expect(state.boards.daily.squares).toHaveLength(9);
    expect(state.boards.daily.squares.every((sq) => sq.title === '' && !sq.completed)).toBe(true);
    expect(state.boards.daily.claimedWinIds).toEqual([]);

    // Weekly 4x4: 16 empty slots, none completed
    expect(state.boards.weekly.size).toBe(4);
    expect(state.boards.weekly.squares).toHaveLength(16);
    expect(state.boards.weekly.squares.every((sq) => sq.title === '' && !sq.completed)).toBe(true);
    expect(state.boards.weekly.claimedWinIds).toEqual([]);

    // Monthly 5x5: 25 slots, only center index 12 is FREE space
    expect(state.boards.monthly.size).toBe(5);
    expect(state.boards.monthly.squares).toHaveLength(25);
    state.boards.monthly.squares.forEach((sq, idx) => {
      if (idx === 12) {
        expect(sq.isFreeSpace).toBe(true);
        expect(sq.completed).toBe(true);
      } else {
        expect(sq.isFreeSpace).toBeFalsy();
        expect(sq.title).toBe('');
        expect(sq.completed).toBe(false);
      }
    });
    expect(state.boards.monthly.claimedWinIds).toEqual([]);

    // Trackers & stats all blank/zero
    expect(state.tasks).toEqual([]);
    expect(state.habits).toEqual([]);
    expect(state.goals).toEqual([]);
    expect(state.xp).toBe(0);
    expect(state.totalTasksCompleted).toBe(0);
    expect(state.totalBingos).toBe(0);
    expect(state.totalBlackouts).toBe(0);
    expect(state.hotAttempts).toBe(0);
    expect(state.hotSpeedWins).toBe(0);
    expect(state.bossCompleted).toBe(0);
    expect(state.winLog).toEqual([]);
    expect(state.activityByDate).toEqual({});
  });
});
