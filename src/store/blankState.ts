import {
  BigGoal,
  BingoBoardState,
  BoardHorizon,
  DailyActivityRecord,
  Habit,
  Task,
  WinLogEntry,
} from '../types/bingodo';
import { smartPlaceSquares } from '../engine/placement';
import { BOARD_SIZE_BY_HORIZON } from '../engine/bingo';
import { getPeriodKey } from '../utils/dateUtils';

export interface BingodoDataState {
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
}

function blankBoard(horizon: BoardHorizon, now: number, nowDate: Date): BingoBoardState {
  const periodKey = getPeriodKey(horizon, nowDate);
  return {
    horizon,
    size: BOARD_SIZE_BY_HORIZON[horizon],
    periodKey,
    squares: smartPlaceSquares([], horizon, periodKey),
    claimedWinIds: [],
    updatedAt: now,
  };
}

/** A brand-new user's state: empty boards (Monthly keeps its FREE space), no habits, goals, stats or history. */
export function createBlankState(nowDate: Date = new Date()): BingodoDataState {
  const now = nowDate.getTime();
  return {
    boards: {
      daily: blankBoard('daily', now, nowDate),
      weekly: blankBoard('weekly', now, nowDate),
      monthly: blankBoard('monthly', now, nowDate),
    },
    tasks: [],
    habits: [],
    goals: [],
    xp: 0,
    totalTasksCompleted: 0,
    totalBingos: 0,
    totalBlackouts: 0,
    hotAttempts: 0,
    hotSpeedWins: 0,
    bossCompleted: 0,
    winLog: [],
    activityByDate: {},
  };
}
