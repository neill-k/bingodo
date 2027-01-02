import { BingoBoardState, BoardHorizon, Habit, Task } from '../types/bingodo';
import { formatLocalDateKey } from '../utils/dateUtils';

const HORIZONS: BoardHorizon[] = ['daily', 'weekly', 'monthly'];

export function normalizeHabit(habit: Habit): Habit {
  return {
    ...habit,
    completedDates: Array.isArray(habit.completedDates) ? habit.completedDates : [],
    weekdays: Array.isArray(habit.weekdays) ? habit.weekdays : undefined,
    icon: habit.icon || '',
    cadence: habit.cadence === 'weekly' ? 'weekly' : 'daily',
    targetPerWeek: habit.targetPerWeek || (habit.cadence === 'weekly' ? 1 : 7),
    autoDealHorizon: habit.autoDealHorizon ?? (habit.cadence === 'weekly' ? 'weekly' : 'daily'),
  };
}

export function tasksFromBoards(
  boards: Record<BoardHorizon, BingoBoardState>,
  existing: Task[] = [],
  now: number = Date.now()
): Task[] {
  const byId = new Map(existing.map((task) => [task.id, task]));
  const seenTitles = new Set(
    existing.map((task) => `${task.title.trim().toLowerCase()}::${task.dueDate ?? ''}`)
  );
  const todayKey = formatLocalDateKey(new Date(now));
  const next = [...existing];

  for (const horizon of HORIZONS) {
    const board = boards[horizon];
    if (!board) continue;
    for (const square of board.squares) {
      if (square.isFreeSpace || !square.title.trim()) continue;
      if (square.taskId && byId.has(square.taskId)) continue;
      if (square.habitId) continue;

      const dueDate =
        horizon === 'daily'
          ? board.periodKey || todayKey
          : undefined;
      const key = `${square.title.trim().toLowerCase()}::${dueDate ?? ''}`;
      if (seenTitles.has(key)) continue;

      const task: Task = {
        id: square.taskId || `task-${square.id}`,
        title: square.title.trim(),
        notes: square.notes,
        dueDate,
        completed: Boolean(square.completed),
        completedAt: square.completedAt,
        createdAt: now,
        updatedAt: now,
        goalId: square.goalId,
        milestoneId: square.milestoneId,
      };
      next.push(task);
      byId.set(task.id, task);
      seenTitles.add(key);
    }
  }

  return next;
}

export function normalizeTask(raw: Partial<Task>, fallbackNow: number = Date.now()): Task | null {
  if (!raw || typeof raw.id !== 'string' || typeof raw.title !== 'string') return null;
  return {
    id: raw.id,
    title: raw.title,
    notes: raw.notes,
    dueDate: raw.dueDate,
    dueTime: raw.dueTime,
    durationMinutes: raw.durationMinutes,
    completed: Boolean(raw.completed),
    completedAt: raw.completedAt,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : fallbackNow,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : fallbackNow,
    habitId: raw.habitId,
    goalId: raw.goalId,
    milestoneId: raw.milestoneId,
  };
}
