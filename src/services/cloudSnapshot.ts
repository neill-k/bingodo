import {
  BigGoal,
  BingoBoardState,
  BingoSquare,
  BoardHorizon,
  DailyActivityRecord,
  GoalMilestone,
  Habit,
  Task,
  WinLogEntry,
} from '../types/bingodo';
import { normalizeHabit, normalizeTask, tasksFromBoards } from '../engine/migrateTasks';
import { createBlankState } from '../store/blankState';

export interface CloudUserSnapshot {
  boards: Record<BoardHorizon, BingoBoardState>;
  tasks: Task[];
  habits: Habit[];
  goals: BigGoal[];
  xp: number;
  totalTasksCompleted: number;
  totalBingos: number;
  totalBlackouts: number;
  hotAttempts: number;
  hotSpeedWins: number;
  bossCompleted: number;
  winLog: WinLogEntry[];
  activityByDate: Record<string, DailyActivityRecord>;
  updatedAt: number;
}

/**
 * Removes undefined values recursively before writing to Firebase Realtime Database,
 * which rejects undefined property values.
 */
export function sanitizeCloudSnapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function toArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object') {
    return Object.keys(value as Record<string, T>)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => (value as Record<string, T>)[k]);
  }
  return [];
}

function normalizeBoard(
  raw: Partial<BingoBoardState> | null | undefined,
  fallback: BingoBoardState
): BingoBoardState {
  if (!raw || typeof raw !== 'object') return fallback;
  const squares = toArray<BingoSquare>(raw.squares);
  return {
    horizon: raw.horizon ?? fallback.horizon,
    size: raw.size ?? fallback.size,
    periodKey: typeof raw.periodKey === 'string' ? raw.periodKey : fallback.periodKey,
    squares: squares.length === fallback.squares.length ? squares : fallback.squares,
    claimedWinIds: toArray<string>(raw.claimedWinIds),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : fallback.updatedAt,
  };
}

/**
 * Restores omitted empty arrays and objects after reading from Firebase Realtime Database
 * (RTDB strips empty arrays/objects on write).
 */
export function normalizeCloudSnapshot(raw: unknown): CloudUserSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<CloudUserSnapshot>;
  if (typeof data.updatedAt !== 'number' || !data.boards || typeof data.boards !== 'object') {
    return null;
  }

  const blank = createBlankState();
  const rawBoards = data.boards as Partial<Record<BoardHorizon, Partial<BingoBoardState>>>;

  const habits = toArray<Partial<Habit>>(data.habits).map((h) =>
    normalizeHabit({
      ...(h as Habit),
      completedDates: toArray<string>(h.completedDates),
    })
  );

  const boards = {
    daily: normalizeBoard(rawBoards.daily, blank.boards.daily),
    weekly: normalizeBoard(rawBoards.weekly, blank.boards.weekly),
    monthly: normalizeBoard(rawBoards.monthly, blank.boards.monthly),
  };

  const parsedTasks = toArray<Partial<Task>>(data.tasks)
    .map((task) => normalizeTask(task))
    .filter((task): task is Task => Boolean(task));
  const tasks = parsedTasks.length > 0 ? parsedTasks : tasksFromBoards(boards);

  const goals = toArray<Partial<BigGoal>>(data.goals).map((g) => ({
    ...(g as BigGoal),
    milestones: toArray<GoalMilestone>(g.milestones),
  }));

  const rawActivity =
    data.activityByDate && typeof data.activityByDate === 'object'
      ? (data.activityByDate as Record<string, Partial<DailyActivityRecord>>)
      : {};
  const activityByDate: Record<string, DailyActivityRecord> = {};
  for (const [dateKey, rec] of Object.entries(rawActivity)) {
    if (!rec || typeof rec !== 'object') continue;
    activityByDate[dateKey] = {
      date: typeof rec.date === 'string' ? rec.date : dateKey,
      tasksCompleted: typeof rec.tasksCompleted === 'number' ? rec.tasksCompleted : 0,
      habitsCompleted: typeof rec.habitsCompleted === 'number' ? rec.habitsCompleted : 0,
      bingosWon: typeof rec.bingosWon === 'number' ? rec.bingosWon : 0,
      xpEarned: typeof rec.xpEarned === 'number' ? rec.xpEarned : 0,
    };
  }

  return {
    boards,
    tasks,
    habits,
    goals,
    xp: typeof data.xp === 'number' ? data.xp : 0,
    totalTasksCompleted:
      typeof data.totalTasksCompleted === 'number' ? data.totalTasksCompleted : 0,
    totalBingos: typeof data.totalBingos === 'number' ? data.totalBingos : 0,
    totalBlackouts: typeof data.totalBlackouts === 'number' ? data.totalBlackouts : 0,
    hotAttempts: typeof data.hotAttempts === 'number' ? data.hotAttempts : 0,
    hotSpeedWins: typeof data.hotSpeedWins === 'number' ? data.hotSpeedWins : 0,
    bossCompleted: typeof data.bossCompleted === 'number' ? data.bossCompleted : 0,
    winLog: toArray<WinLogEntry>(data.winLog),
    activityByDate,
    updatedAt: data.updatedAt,
  };
}
