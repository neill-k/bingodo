import { describe, expect, it } from 'vitest';
import { createBlankState } from '../../store/blankState';
import { squaresToBingo, syncBoardsFromCore } from '../boardSync';
import { Task } from '../../types/bingodo';

describe('board sync', () => {
  it('places today tasks onto the daily board and reports bingo progress', () => {
    const blank = createBlankState(new Date('2027-01-02T12:00:00'));
    const tasks: Task[] = [
      {
        id: 't1',
        title: 'Write brief',
        dueDate: '2027-01-02',
        completed: true,
        completedAt: new Date('2027-01-02T09:00:00').getTime(),
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: 't2',
        title: 'Call dentist',
        dueDate: '2027-01-02',
        completed: false,
        createdAt: 2,
        updatedAt: 2,
      },
    ];

    const boards = syncBoardsFromCore({
      boards: blank.boards,
      tasks,
      habits: [],
      now: new Date('2027-01-02T12:00:00'),
    });

    const titled = boards.daily.squares.filter((sq) => sq.title.trim());
    expect(titled).toHaveLength(2);
    expect(titled.some((sq) => sq.taskId === 't1' && sq.completed)).toBe(true);
    expect(squaresToBingo(boards.daily.squares, 3, 'daily')?.remaining).toBeGreaterThan(0);
  });
});
