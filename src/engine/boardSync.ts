import {
  BingoBoardState,
  BingoSquare,
  BoardHorizon,
  Habit,
  Task,
} from '../types/bingodo';
import { BOARD_SIZE_BY_HORIZON, evaluateBoardWins } from './bingo';
import { isHabitDueToday } from './habitSchedule';
import { isTaskDueToday } from './taskList';
import { createEmptyPlaceholderSquare, createFreeSpaceSquare } from './placement';
import { formatLocalDateKey, getPeriodKey } from '../utils/dateUtils';

interface BoardItem {
  key: string;
  title: string;
  notes?: string;
  completed: boolean;
  completedAt?: number;
  taskId?: string;
  habitId?: string;
  goalId?: string;
  milestoneId?: string;
}

export function squaresToBingo(
  squares: BingoSquare[],
  size: 3 | 4 | 5,
  horizon: BoardHorizon
): { remaining: number; label: string } | null {
  const wins = evaluateBoardWins(squares, size, horizon);
  if (wins.length > 0) {
    return { remaining: 0, label: wins.length === 1 ? 'Bingo' : `${wins.length} bingos` };
  }

  let best = Number.POSITIVE_INFINITY;
  const patterns = [
    ...Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => r * size + c)
    ),
    ...Array.from({ length: size }, (_, c) =>
      Array.from({ length: size }, (_, r) => r * size + c)
    ),
    Array.from({ length: size }, (_, i) => i * size + i),
    Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)),
  ];

  for (const indices of patterns) {
    const remaining = indices.filter((idx) => {
      const sq = squares[idx];
      return sq && !sq.completed && !sq.isFreeSpace;
    }).length;
    const filled = indices.some((idx) => squares[idx]?.title.trim() || squares[idx]?.isFreeSpace);
    if (filled && remaining > 0 && remaining < best) best = remaining;
  }

  if (!Number.isFinite(best)) return null;
  return {
    remaining: best,
    label: best === 1 ? '1 square to bingo' : `${best} squares to bingo`,
  };
}

export function syncBoardsFromCore(params: {
  boards: Record<BoardHorizon, BingoBoardState>;
  tasks: Task[];
  habits: Habit[];
  now?: Date;
}): Record<BoardHorizon, BingoBoardState> {
  const now = params.now ?? new Date();
  const todayKey = formatLocalDateKey(now);
  return {
    daily: syncHorizon('daily', params.boards.daily, params.tasks, params.habits, now, todayKey),
    weekly: syncHorizon('weekly', params.boards.weekly, params.tasks, params.habits, now, todayKey),
    monthly: syncHorizon('monthly', params.boards.monthly, params.tasks, params.habits, now, todayKey),
  };
}

function syncHorizon(
  horizon: BoardHorizon,
  board: BingoBoardState,
  tasks: Task[],
  habits: Habit[],
  now: Date,
  todayKey: string
): BingoBoardState {
  const size = BOARD_SIZE_BY_HORIZON[horizon];
  const periodKey = getPeriodKey(horizon, now);
  const items = collectItems(horizon, tasks, habits, todayKey, now);
  const capacity = size * size - (horizon === 'monthly' ? 1 : 0);
  const selected = items.slice(0, capacity);

  const previousByKey = new Map<string, BingoSquare>();
  for (const square of board.squares) {
    if (square.taskId) previousByKey.set(`task:${square.taskId}`, square);
    if (square.habitId) previousByKey.set(`habit:${square.habitId}`, square);
  }

  const nextSquares: BingoSquare[] = [];
  let itemIndex = 0;
  for (let i = 0; i < size * size; i++) {
    if (horizon === 'monthly' && i === 12) {
      nextSquares.push(createFreeSpaceSquare(periodKey));
      continue;
    }
    const item = selected[itemIndex];
    itemIndex += 1;
    if (!item) {
      nextSquares.push(createEmptyPlaceholderSquare(i, horizon));
      continue;
    }
    const prev = previousByKey.get(item.key);
    nextSquares.push({
      id: prev?.id ?? `sq-${item.key}`,
      title: item.title,
      notes: item.notes,
      completed: item.completed,
      completedAt: item.completed ? item.completedAt ?? prev?.completedAt ?? now.getTime() : undefined,
      isHot: false,
      isBoss: Boolean(item.milestoneId),
      difficulty: item.milestoneId ? 'hard' : 'normal',
      taskId: item.taskId,
      habitId: item.habitId,
      goalId: item.goalId,
      milestoneId: item.milestoneId,
      stampAngle: 0,
    });
  }

  const wins = evaluateBoardWins(nextSquares, size, horizon);
  const claimedWinIds = wins.map((win) => win.id);

  return {
    horizon,
    size,
    periodKey,
    squares: nextSquares,
    claimedWinIds: board.periodKey === periodKey ? Array.from(new Set([...board.claimedWinIds, ...claimedWinIds])) : claimedWinIds,
    updatedAt: now.getTime(),
  };
}

function collectItems(
  horizon: BoardHorizon,
  tasks: Task[],
  habits: Habit[],
  todayKey: string,
  now: Date
): BoardItem[] {
  const items: BoardItem[] = [];

  if (horizon === 'daily') {
    for (const habit of habits) {
      if (!isHabitDueToday(habit, todayKey) && !habit.completedDates.includes(todayKey)) continue;
      if (habit.archived) continue;
      items.push({
        key: `habit:${habit.id}`,
        title: habit.title,
        completed: habit.completedDates.includes(todayKey),
        habitId: habit.id,
      });
    }
    for (const task of tasks) {
      if (!isTaskDueToday(task, todayKey)) continue;
      items.push(taskItem(task));
    }
  } else if (horizon === 'weekly') {
    const week = getPeriodKey('weekly', now);
    for (const habit of habits) {
      if (habit.archived) continue;
      if (habit.cadence !== 'weekly' && habit.autoDealHorizon !== 'weekly') continue;
      const doneThisWeek = habit.completedDates.some(
        (key) => getPeriodKey('weekly', parseDate(key)) === week
      );
      items.push({
        key: `habit:${habit.id}`,
        title: habit.title,
        completed: doneThisWeek,
        habitId: habit.id,
      });
    }
    for (const task of tasks) {
      if (task.completed) {
        if (!task.completedAt) continue;
        if (getPeriodKey('weekly', new Date(task.completedAt)) !== week) continue;
      } else if (task.dueDate && getPeriodKey('weekly', parseDate(task.dueDate)) !== week && task.dueDate > todayKey) {
        continue;
      }
      items.push(taskItem(task));
    }
  } else {
    const month = getPeriodKey('monthly', now);
    for (const task of tasks) {
      if (task.completed) {
        if (!task.completedAt) continue;
        if (getPeriodKey('monthly', new Date(task.completedAt)) !== month) continue;
      } else if (task.dueDate && getPeriodKey('monthly', parseDate(task.dueDate)) !== month && task.dueDate > todayKey) {
        continue;
      }
      items.push(taskItem(task));
    }
  }

  return items.sort((a, b) => Number(a.completed) - Number(b.completed));
}

function taskItem(task: Task): BoardItem {
  return {
    key: `task:${task.id}`,
    title: task.title,
    notes: task.notes,
    completed: task.completed,
    completedAt: task.completedAt,
    taskId: task.id,
    goalId: task.goalId,
    milestoneId: task.milestoneId,
  };
}

function parseDate(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}
