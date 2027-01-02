import { describe, expect, it } from 'vitest';
import { createBlankState } from '../../store/blankState';
import { tasksFromBoards } from '../migrateTasks';

describe('tasksFromBoards', () => {
  it('lifts titled bingo squares into tasks without dropping existing tasks', () => {
    const blank = createBlankState(new Date('2027-01-02T12:00:00'));
    blank.boards.daily.squares[0] = {
      ...blank.boards.daily.squares[0],
      title: 'Pay rent',
      completed: false,
    };

    const tasks = tasksFromBoards(blank.boards, [
      {
        id: 'existing',
        title: 'Already a task',
        completed: false,
        createdAt: 1,
        updatedAt: 1,
      },
    ]);

    expect(tasks.map((t) => t.title).sort()).toEqual(['Already a task', 'Pay rent']);
  });
});
