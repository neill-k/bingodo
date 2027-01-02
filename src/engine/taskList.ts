import { Task } from '../types/bingodo';
import { formatLocalDateKey } from '../utils/dateUtils';

export function isTaskDueToday(task: Task, todayKey: string = formatLocalDateKey()): boolean {
  if (task.completed) {
    return Boolean(task.completedAt && formatLocalDateKey(new Date(task.completedAt)) === todayKey);
  }
  if (!task.dueDate) return true;
  return task.dueDate <= todayKey;
}

export function isTaskUpcoming(task: Task, todayKey: string = formatLocalDateKey()): boolean {
  if (task.completed) return false;
  return Boolean(task.dueDate && task.dueDate > todayKey);
}

export function sortTasksForList(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const aDue = a.dueDate ?? '9999-99-99';
    const bDue = b.dueDate ?? '9999-99-99';
    if (aDue !== bDue) return aDue.localeCompare(bDue);
    return a.createdAt - b.createdAt;
  });
}

export function todayTasks(tasks: Task[], todayKey: string = formatLocalDateKey()): Task[] {
  return sortTasksForList(tasks.filter((task) => isTaskDueToday(task, todayKey)));
}

export function upcomingTasks(tasks: Task[], todayKey: string = formatLocalDateKey()): Task[] {
  return sortTasksForList(tasks.filter((task) => isTaskUpcoming(task, todayKey)));
}

export function overdueLabel(task: Task, todayKey: string = formatLocalDateKey()): string | null {
  if (task.completed || !task.dueDate || task.dueDate >= todayKey) return null;
  return 'Overdue';
}
