import { describe, expect, it } from 'vitest';
import { todayTasks, upcomingTasks } from '../taskList';
import { Task } from '../../types/bingodo';

function task(partial: Partial<Task> & Pick<Task, 'id' | 'title'>): Task {
  return {
    completed: false,
    createdAt: 1,
    updatedAt: 1,
    ...partial,
  };
}

describe('task list grouping', () => {
  const today = '2027-01-02';

  it('puts undated, due today, overdue, and completed-today tasks on Today', () => {
    const tasks = [
      task({ id: '1', title: 'Inbox' }),
      task({ id: '2', title: 'Due today', dueDate: today }),
      task({ id: '3', title: 'Overdue', dueDate: '2027-01-01' }),
      task({ id: '4', title: 'Later', dueDate: '2027-01-04' }),
      task({
        id: '5',
        title: 'Done today',
        completed: true,
        completedAt: new Date('2027-01-02T15:00:00').getTime(),
      }),
    ];

    expect(todayTasks(tasks, today).map((t) => t.id)).toEqual(['3', '2', '1', '5']);
    expect(upcomingTasks(tasks, today).map((t) => t.id)).toEqual(['4']);
  });
});
