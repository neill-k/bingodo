import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  BigGoal,
  BingoBoardState,
  BingoSquare,
  BoardHorizon,
  CompletionCelebration,
  DailyActivityRecord,
  DraftTaskInput,
  Habit,
  OcrSettings,
  Task,
  WinLogEntry,
} from '../types/bingodo';
import {
  BOARD_SIZE_BY_HORIZON,
  calculateCompletionReward,
  evaluateBoardWins,
} from '../engine/bingo';
import { getLevelInfo } from '../engine/levels';
import {
  createEmptyPlaceholderSquare,
  dealTasksIntoBoard,
  makeSquareFromDraft,
  smartPlaceSquares,
} from '../engine/placement';
import {
  computeCurrentStreak,
  formatLocalDateKey,
  getPeriodKey,
} from '../utils/dateUtils';
import { createBlankState } from './blankState';
import { syncBoardsFromCore } from '../engine/boardSync';
import { computeHabitStreak } from '../engine/habitSchedule';
import { normalizeHabit, tasksFromBoards } from '../engine/migrateTasks';

interface BingodoStore {
  // Active UI state (not persisted)
  activeHorizon: BoardHorizon;
  celebration: CompletionCelebration | null;

  // Persisted domain state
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
  ocrSettings: OcrSettings;

  // Board Actions
  setActiveHorizon: (horizon: BoardHorizon) => void;
  dismissCelebration: () => void;
  toggleSquare: (horizon: BoardHorizon, squareId: string) => void;
  swapSquares: (horizon: BoardHorizon, fromIndex: number, toIndex: number) => void;
  addTaskToBoard: (horizon: BoardHorizon, draft: DraftTaskInput, targetSlotIndex?: number) => void;
  updateSquare: (horizon: BoardHorizon, squareId: string, patch: Partial<BingoSquare>) => void;
  clearSquare: (horizon: BoardHorizon, squareId: string) => void;
  dealTasksToBoard: (horizon: BoardHorizon, drafts: DraftTaskInput[], replaceOpen?: boolean) => void;
  smartRedealBoard: (horizon: BoardHorizon) => void;
  resetBoard: (horizon: BoardHorizon) => void;
  coolExpiredHotSquares: () => void;

  // Habit Actions (bidirectionally synced with boards!)
  addHabit: (input: {
    title: string;
    icon: string;
    cadence: 'daily' | 'weekly';
    targetPerWeek: number;
    autoDealHorizon: 'daily' | 'weekly' | 'none';
    weekdays?: number[];
  }) => void;
  updateHabit: (
    habitId: string,
    patch: Partial<
      Pick<Habit, 'title' | 'icon' | 'cadence' | 'targetPerWeek' | 'autoDealHorizon' | 'weekdays'>
    >
  ) => void;
  toggleHabitToday: (habitId: string) => void;
  deleteHabit: (habitId: string) => void;
  dealHabitsToBoard: (horizon: 'daily' | 'weekly') => number;

  addTask: (input: { title: string; notes?: string; dueDate?: string }) => void;
  updateTask: (taskId: string, patch: Partial<Pick<Task, 'title' | 'notes' | 'dueDate'>>) => void;
  toggleTask: (taskId: string) => void;
  deleteTask: (taskId: string) => void;
  addTasksFromTitles: (titles: string[], dueDate?: string) => number;
  syncBoardsFromTasks: () => void;

  // Big Goal Actions (linked to Boss / Monthly / Weekly squares!)
  addGoal: (input: {
    title: string;
    description: string;
    category: BigGoal['category'];
    targetDate: string;
    milestoneTitles: string[];
  }) => void;
  addMilestoneToGoal: (goalId: string, title: string, isBossSuggested?: boolean) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => void;
  sendMilestoneToBoard: (
    goalId: string,
    milestoneId: string,
    horizon: BoardHorizon,
    asBoss: boolean
  ) => boolean;
  deleteGoal: (goalId: string) => void;

  // Settings & Maintenance
  setOcrSettings: (patch: Partial<OcrSettings>) => void;
  clearAllData: () => void;
  /** Firebase uid that owns the locally cached data (null when signed out). */
  ownerUid: string | null;
  setOwnerUid: (uid: string | null) => void;
}

const ALL_HORIZONS: BoardHorizon[] = ['daily', 'weekly', 'monthly'];

interface SquareStampReceipt {
  dateKey: string;
  squareXp: number;
  tasksDelta: number;
  bossDelta: number;
  hotAttemptDelta: number;
  hotSpeedWinDelta: number;
  wasHotBeforeStamp: boolean;
  habitIncrement: number;
  prevHabitBestStreak?: { habitId: string; bestStreak: number };
}

interface WinClaimReceipt {
  winId: string;
  winLogId: string;
  points: number;
  isBlackout: boolean;
  dateKey: string;
}

interface StandaloneHabitReceipt {
  dateKey: string;
  xp: number;
  prevBestStreak: number;
}

interface StandaloneMilestoneReceipt {
  dateKey: string;
  xp: number;
  tasksDelta: number;
}

// Session receipt ledgers so un-stamping / unchecking reverses exact XP, stats & winLog entries
const squareReceipts = new Map<string, SquareStampReceipt>();
const winReceipts = new Map<string, WinClaimReceipt>();
const habitReceipts = new Map<string, StandaloneHabitReceipt>();
const milestoneReceipts = new Map<string, StandaloneMilestoneReceipt>();

function clearAllReceipts(): void {
  squareReceipts.clear();
  winReceipts.clear();
  habitReceipts.clear();
  milestoneReceipts.clear();
}

function clearHorizonReceipts(horizon: BoardHorizon): void {
  const prefix = `${horizon}:`;
  for (const key of Array.from(squareReceipts.keys())) {
    if (key.startsWith(prefix)) squareReceipts.delete(key);
  }
  for (const key of Array.from(winReceipts.keys())) {
    if (key.startsWith(prefix)) winReceipts.delete(key);
  }
}

type DomainSnapshot = Pick<
  BingodoStore,
  | 'boards'
  | 'habits'
  | 'goals'
  | 'xp'
  | 'totalTasksCompleted'
  | 'totalBingos'
  | 'totalBlackouts'
  | 'hotAttempts'
  | 'hotSpeedWins'
  | 'bossCompleted'
  | 'winLog'
  | 'activityByDate'
  | 'celebration'
>;

function extractSnapshot(state: BingodoStore): DomainSnapshot {
  return {
    boards: state.boards,
    habits: state.habits,
    goals: state.goals,
    xp: state.xp,
    totalTasksCompleted: state.totalTasksCompleted,
    totalBingos: state.totalBingos,
    totalBlackouts: state.totalBlackouts,
    hotAttempts: state.hotAttempts,
    hotSpeedWins: state.hotSpeedWins,
    bossCompleted: state.bossCompleted,
    winLog: state.winLog,
    activityByDate: state.activityByDate,
    celebration: state.celebration,
  };
}


function bumpActivity(
  activityByDate: Record<string, DailyActivityRecord>,
  dateKey: string,
  delta: Partial<Omit<DailyActivityRecord, 'date'>>
): Record<string, DailyActivityRecord> {
  const prev = activityByDate[dateKey] ?? {
    date: dateKey,
    tasksCompleted: 0,
    habitsCompleted: 0,
    bingosWon: 0,
    xpEarned: 0,
  };
  return {
    ...activityByDate,
    [dateKey]: {
      date: dateKey,
      tasksCompleted: Math.max(0, prev.tasksCompleted + (delta.tasksCompleted ?? 0)),
      habitsCompleted: Math.max(0, prev.habitsCompleted + (delta.habitsCompleted ?? 0)),
      bingosWon: Math.max(0, prev.bingosWon + (delta.bingosWon ?? 0)),
      xpEarned: Math.max(0, prev.xpEarned + (delta.xpEarned ?? 0)),
    },
  };
}

function reverseLostWins(
  snapshot: DomainSnapshot,
  horizon: BoardHorizon,
  prevBoard: BingoBoardState,
  nextSquares: BingoSquare[],
  todayKey: string
): {
  claimedWinIds: string[];
  xp: number;
  totalBingos: number;
  totalBlackouts: number;
  winLog: WinLogEntry[];
  activityByDate: Record<string, DailyActivityRecord>;
} {
  const validWinIds = evaluateBoardWins(nextSquares, prevBoard.size, horizon).map((w) => w.id);
  const claimedWinIds = prevBoard.claimedWinIds.filter((id) => validWinIds.includes(id));
  const lostWinIds = prevBoard.claimedWinIds.filter((id) => !validWinIds.includes(id));

  let xp = snapshot.xp;
  let totalBingos = snapshot.totalBingos;
  let totalBlackouts = snapshot.totalBlackouts;
  let winLog = snapshot.winLog;
  let activityByDate = snapshot.activityByDate;

  if (lostWinIds.length === 0) {
    return { claimedWinIds, xp, totalBingos, totalBlackouts, winLog, activityByDate };
  }

  const prevWins = evaluateBoardWins(prevBoard.squares, prevBoard.size, horizon);

  for (const lostId of lostWinIds) {
    const winKey = `${horizon}:${lostId}`;
    const receipt = winReceipts.get(winKey);
    if (receipt) {
      winReceipts.delete(winKey);
      xp = Math.max(0, xp - receipt.points);
      totalBingos = Math.max(0, totalBingos - 1);
      if (receipt.isBlackout) {
        totalBlackouts = Math.max(0, totalBlackouts - 1);
      }
      winLog = winLog.filter((entry) => entry.id !== receipt.winLogId);
      activityByDate = bumpActivity(activityByDate, receipt.dateKey, {
        bingosWon: -1,
        xpEarned: -receipt.points,
      });
    } else {
      const lostWin = prevWins.find((w) => w.id === lostId);
      if (!lostWin) continue;
      xp = Math.max(0, xp - lostWin.totalPoints);
      totalBingos = Math.max(0, totalBingos - 1);
      if (lostWin.type === 'blackout') {
        totalBlackouts = Math.max(0, totalBlackouts - 1);
      }
      let removedDateKey = todayKey;
      const logIdx = winLog.findIndex(
        (entry) => entry.horizon === horizon && entry.label === lostWin.label
      );
      if (logIdx !== -1) {
        removedDateKey = formatLocalDateKey(new Date(winLog[logIdx].timestamp));
        winLog = [...winLog.slice(0, logIdx), ...winLog.slice(logIdx + 1)];
      }
      activityByDate = bumpActivity(activityByDate, removedDateKey, {
        bingosWon: -1,
        xpEarned: -lostWin.totalPoints,
      });
    }
  }

  return { claimedWinIds, xp, totalBingos, totalBlackouts, winLog, activityByDate };
}

function applySquareStamp(
  snapshot: DomainSnapshot,
  horizon: BoardHorizon,
  squareId: string,
  now: number,
  todayKey: string,
  opts: {
    syncHabit: boolean;
    syncMilestone: boolean;
    extraHabitReceipt?: { habitId: string; prevBestStreak: number };
  }
): DomainSnapshot | null {
  const board = snapshot.boards[horizon];
  const idx = board.squares.findIndex((s) => s.id === squareId);
  if (idx === -1) return null;
  const target = board.squares[idx];
  if (target.isFreeSpace || !target.title.trim() || target.completed) return null;

  const isStillHot = Boolean(target.isHot && target.deadlineAt && now < target.deadlineAt);
  const cooledJustNow = Boolean(target.isHot && target.deadlineAt && now >= target.deadlineAt);

  const stampedSquare: BingoSquare = {
    ...target,
    completed: true,
    completedAt: now,
    isHot: isStillHot ? target.isHot : false,
    cooledAt: cooledJustNow ? now : target.cooledAt,
    earnedSpeedBonus: isStillHot,
  };

  const updatedSquares = board.squares.map((sq, i) => (i === idx ? stampedSquare : sq));
  const allWins = evaluateBoardWins(updatedSquares, board.size, horizon);
  const newWins = allWins.filter((w) => !board.claimedWinIds.includes(w.id));
  const claimedWinIds = Array.from(
    new Set([...board.claimedWinIds, ...newWins.map((w) => w.id)])
  );

  const { breakdown, totalXp } = calculateCompletionReward({
    square: stampedSquare,
    horizon,
    earnedSpeedBonus: isStillHot,
    newWins,
  });
  const squareOnlyXp = calculateCompletionReward({
    square: stampedSquare,
    horizon,
    earnedSpeedBonus: isStillHot,
    newWins: [],
  }).totalXp;

  const prevLevel = getLevelInfo(snapshot.xp).level;
  const nextXp = snapshot.xp + totalXp;
  const nextLevel = getLevelInfo(nextXp).level;
  const leveledUp = nextLevel > prevLevel;

  // Sync linked Habit if requested
  let updatedHabits = snapshot.habits;
  let habitIncrement = 0;
  let prevHabitBestStreak: { habitId: string; bestStreak: number } | undefined;

  if (opts.syncHabit && target.habitId) {
    updatedHabits = snapshot.habits.map((h) => {
      if (h.id !== target.habitId) return h;
      if (h.completedDates.includes(todayKey)) return h;
      habitIncrement = 1;
      prevHabitBestStreak = { habitId: h.id, bestStreak: h.bestStreak };
      const nextDates = [...h.completedDates, todayKey];
      const streak = computeCurrentStreak(nextDates, todayKey, h.cadence);
      return {
        ...h,
        completedDates: nextDates,
        bestStreak: Math.max(h.bestStreak, streak),
      };
    });
  } else if (opts.extraHabitReceipt) {
    habitIncrement = 1;
    prevHabitBestStreak = {
      habitId: opts.extraHabitReceipt.habitId,
      bestStreak: opts.extraHabitReceipt.prevBestStreak,
    };
  }

  // Sync linked Goal Milestone if requested
  let updatedGoals = snapshot.goals;
  if (opts.syncMilestone && target.goalId && target.milestoneId) {
    updatedGoals = snapshot.goals.map((g) => {
      if (g.id !== target.goalId) return g;
      return {
        ...g,
        milestones: g.milestones.map((m) =>
          m.id === target.milestoneId ? { ...m, completed: true, completedAt: now } : m
        ),
      };
    });
  }

  const newWinEntries: WinLogEntry[] = newWins.map((w, wIdx) => {
    const winLogId = `win-${now}-${wIdx}-${w.id}`;
    winReceipts.set(`${horizon}:${w.id}`, {
      winId: w.id,
      winLogId,
      points: w.totalPoints,
      isBlackout: w.type === 'blackout',
      dateKey: todayKey,
    });
    return {
      id: winLogId,
      horizon,
      label: w.label,
      patternType: w.type,
      points: w.totalPoints,
      hadBossMultiplier: w.hasBossMultiplier,
      timestamp: now,
    };
  });

  squareReceipts.set(`${horizon}:${squareId}`, {
    dateKey: todayKey,
    squareXp: squareOnlyXp,
    tasksDelta: 1,
    bossDelta: target.isBoss ? 1 : 0,
    hotAttemptDelta: isStillHot ? 1 : 0,
    hotSpeedWinDelta: isStillHot ? 1 : 0,
    wasHotBeforeStamp: isStillHot,
    habitIncrement,
    prevHabitBestStreak,
  });

  const blackoutsAdded = newWins.filter((w) => w.type === 'blackout').length;
  const shouldCelebrate =
    newWins.length > 0 || isStillHot || target.isBoss || leveledUp;

  const celebration: CompletionCelebration | null = shouldCelebrate
    ? {
        id: `cel-${now}-${squareId}`,
        horizon,
        squareTitle: target.title,
        earnedSpeedBonus: isStillHot,
        wasBossSquare: target.isBoss,
        newWins,
        breakdown,
        totalXpGained: totalXp,
        leveledUp,
        newLevel: leveledUp ? nextLevel : undefined,
        timestamp: now,
      }
    : snapshot.celebration;

  return {
    boards: {
      ...snapshot.boards,
      [horizon]: {
        ...board,
        squares: updatedSquares.map((s, i) => (i === idx ? { ...s, xpAwarded: totalXp } : s)),
        claimedWinIds,
        updatedAt: now,
      },
    },
    habits: updatedHabits,
    goals: updatedGoals,
    xp: nextXp,
    totalTasksCompleted: snapshot.totalTasksCompleted + 1,
    totalBingos: snapshot.totalBingos + newWins.length,
    totalBlackouts: snapshot.totalBlackouts + blackoutsAdded,
    hotAttempts: snapshot.hotAttempts + (isStillHot || cooledJustNow ? 1 : 0),
    hotSpeedWins: snapshot.hotSpeedWins + (isStillHot ? 1 : 0),
    bossCompleted: snapshot.bossCompleted + (target.isBoss ? 1 : 0),
    winLog: [...newWinEntries, ...snapshot.winLog].slice(0, 40),
    activityByDate: bumpActivity(snapshot.activityByDate, todayKey, {
      tasksCompleted: 1,
      habitsCompleted: habitIncrement,
      bingosWon: newWins.length,
      xpEarned: totalXp,
    }),
    celebration,
  };
}

function applySquareUnstamp(
  snapshot: DomainSnapshot,
  horizon: BoardHorizon,
  squareId: string,
  now: number,
  todayKey: string,
  opts: {
    syncHabit: boolean;
    syncMilestone: boolean;
  }
): { snapshot: DomainSnapshot; reversedHabitActivity: boolean } | null {
  const board = snapshot.boards[horizon];
  const idx = board.squares.findIndex((s) => s.id === squareId);
  if (idx === -1) return null;
  const target = board.squares[idx];
  if (target.isFreeSpace || !target.title.trim() || !target.completed) return null;

  const receiptKey = `${horizon}:${squareId}`;
  const receipt = squareReceipts.get(receiptKey);
  squareReceipts.delete(receiptKey);

  const canRestoreHot = Boolean(
    (receipt?.wasHotBeforeStamp || target.earnedSpeedBonus) &&
      target.deadlineAt &&
      now < target.deadlineAt
  );

  const updatedSquares = board.squares.map((sq, i) =>
    i === idx
      ? {
          ...sq,
          completed: false,
          completedAt: undefined,
          earnedSpeedBonus: false,
          xpAwarded: undefined,
          isHot: canRestoreHot,
          cooledAt:
            receipt?.wasHotBeforeStamp && !canRestoreHot ? now : sq.cooledAt,
        }
      : sq
  );

  // Reverse any claimed wins broken by un-stamping this square
  const winReversal = reverseLostWins(snapshot, horizon, board, updatedSquares, todayKey);

  const fallbackDateKey = target.completedAt
    ? formatLocalDateKey(new Date(target.completedAt))
    : todayKey;
  const dateKey = receipt?.dateKey ?? fallbackDateKey;
  const squareXp =
    receipt?.squareXp ??
    calculateCompletionReward({
      square: target,
      horizon,
      earnedSpeedBonus: Boolean(target.earnedSpeedBonus),
      newWins: [],
    }).totalXp;
  const tasksDelta = receipt?.tasksDelta ?? 1;
  const bossDelta = receipt?.bossDelta ?? (target.isBoss ? 1 : 0);
  const hotSpeedWinDelta = receipt?.hotSpeedWinDelta ?? (target.earnedSpeedBonus ? 1 : 0);
  const hotAttemptDelta = receipt
    ? canRestoreHot
      ? receipt.hotAttemptDelta
      : 0
    : canRestoreHot && target.earnedSpeedBonus
      ? 1
      : 0;

  let updatedHabits = snapshot.habits;
  let habitActivityToReverse = receipt?.habitIncrement ?? 0;

  if (opts.syncHabit && target.habitId) {
    updatedHabits = snapshot.habits.map((h) => {
      if (h.id !== target.habitId) return h;
      if (!h.completedDates.includes(todayKey)) return h;
      habitActivityToReverse = Math.max(habitActivityToReverse, 1);
      const nextDates = h.completedDates.filter((d) => d !== todayKey);
      const restoredBestStreak =
        receipt?.prevHabitBestStreak?.habitId === h.id
          ? receipt.prevHabitBestStreak.bestStreak
          : h.bestStreak;
      return {
        ...h,
        completedDates: nextDates,
        bestStreak: restoredBestStreak,
      };
    });
  }

  let updatedGoals = snapshot.goals;
  if (opts.syncMilestone && target.goalId && target.milestoneId) {
    updatedGoals = snapshot.goals.map((g) => {
      if (g.id !== target.goalId) return g;
      return {
        ...g,
        milestones: g.milestones.map((m) =>
          m.id === target.milestoneId
            ? { ...m, completed: false, completedAt: undefined }
            : m
        ),
      };
    });
  }

  const nextActivity = bumpActivity(winReversal.activityByDate, dateKey, {
    tasksCompleted: -tasksDelta,
    habitsCompleted: -habitActivityToReverse,
    xpEarned: -squareXp,
  });

  return {
    snapshot: {
      boards: {
        ...snapshot.boards,
        [horizon]: {
          ...board,
          squares: updatedSquares,
          claimedWinIds: winReversal.claimedWinIds,
          updatedAt: now,
        },
      },
      habits: updatedHabits,
      goals: updatedGoals,
      xp: Math.max(0, winReversal.xp - squareXp),
      totalTasksCompleted: Math.max(0, snapshot.totalTasksCompleted - tasksDelta),
      totalBingos: winReversal.totalBingos,
      totalBlackouts: winReversal.totalBlackouts,
      hotAttempts: Math.max(0, snapshot.hotAttempts - hotAttemptDelta),
      hotSpeedWins: Math.max(0, snapshot.hotSpeedWins - hotSpeedWinDelta),
      bossCompleted: Math.max(0, snapshot.bossCompleted - bossDelta),
      winLog: winReversal.winLog,
      activityByDate: nextActivity,
      celebration: null,
    },
    reversedHabitActivity: habitActivityToReverse > 0,
  };
}

export const useBingodoStore = create<BingodoStore>()(
  persist(
    (set, get) => ({
      activeHorizon: 'daily',
      celebration: null,

      ...createBlankState(),
      ownerUid: null,
      setOwnerUid: (uid) => set({ ownerUid: uid }),
      ocrSettings: {
        provider: 'on-device',
        apiKey: '',
      },

      setActiveHorizon: (horizon) => set({ activeHorizon: horizon }),
      dismissCelebration: () => set({ celebration: null }),

      toggleSquare: (horizon, squareId) => {
        const state = get();
        const board = state.boards[horizon];
        const idx = board.squares.findIndex((s) => s.id === squareId);
        if (idx === -1) return;
        const target = board.squares[idx];
        if (target.isFreeSpace || !target.title.trim()) return;

        const now = Date.now();
        const todayKey = formatLocalDateKey();
        const baseSnapshot: DomainSnapshot = {
          ...extractSnapshot(state),
          celebration: null,
        };

        if (target.completed) {
          const unstamped = applySquareUnstamp(baseSnapshot, horizon, squareId, now, todayKey, {
            syncHabit: true,
            syncMilestone: true,
          });
          if (unstamped) {
            set(unstamped.snapshot);
          }
          return;
        }

        const stamped = applySquareStamp(baseSnapshot, horizon, squareId, now, todayKey, {
          syncHabit: true,
          syncMilestone: true,
        });
        if (stamped) {
          set(stamped);
        }
      },

      swapSquares: (horizon, fromIndex, toIndex) => {
        if (fromIndex === toIndex) return;
        const state = get();
        const board = state.boards[horizon];
        const a = board.squares[fromIndex];
        const b = board.squares[toIndex];
        if (!a || !b) return;
        // Keep Monthly center FREE space anchored
        if (a.isFreeSpace || b.isFreeSpace) return;

        const nextSquares = [...board.squares];
        nextSquares[fromIndex] = b;
        nextSquares[toIndex] = a;

        // Re-evaluate existing wins after rearrangement and reverse any broken claimed wins
        const todayKey = formatLocalDateKey();
        const winReversal = reverseLostWins(
          extractSnapshot(state),
          horizon,
          board,
          nextSquares,
          todayKey
        );

        set({
          boards: {
            ...state.boards,
            [horizon]: {
              ...board,
              squares: nextSquares,
              claimedWinIds: winReversal.claimedWinIds,
              updatedAt: Date.now(),
            },
          },
          xp: winReversal.xp,
          totalBingos: winReversal.totalBingos,
          totalBlackouts: winReversal.totalBlackouts,
          winLog: winReversal.winLog,
          activityByDate: winReversal.activityByDate,
        });
      },

      addTaskToBoard: (horizon, draft, targetSlotIndex) => {
        const state = get();
        const board = state.boards[horizon];
        const trimmed = draft.title.trim();
        if (!trimmed) return;

        if (
          targetSlotIndex !== undefined &&
          board.squares[targetSlotIndex] &&
          !board.squares[targetSlotIndex].isFreeSpace
        ) {
          const prevSq = board.squares[targetSlotIndex];
          squareReceipts.delete(`${horizon}:${prevSq.id}`);
          const nextSq = makeSquareFromDraft(draft, targetSlotIndex);
          const nextSquares = board.squares.map((sq, i) =>
            i === targetSlotIndex ? nextSq : sq
          );
          const validWinIds = evaluateBoardWins(nextSquares, board.size, horizon).map((w) => w.id);
          const claimedWinIds = board.claimedWinIds.filter((id) => validWinIds.includes(id));
          set({
            boards: {
              ...state.boards,
              [horizon]: {
                ...board,
                squares: nextSquares,
                claimedWinIds,
                updatedAt: Date.now(),
              },
            },
          });
          return;
        }

        // First look for an empty placeholder slot
        const emptyIdx = board.squares.findIndex(
          (sq) => !sq.isFreeSpace && !sq.title.trim()
        );
        if (emptyIdx !== -1) {
          const nextSq = makeSquareFromDraft(draft, emptyIdx);
          const nextSquares = board.squares.map((sq, i) => (i === emptyIdx ? nextSq : sq));
          // Re-run smart placement if board has no completed tasks yet so Hot/Boss lands on center/diagonal!
          const placed = board.squares.some((s) => s.completed && !s.isFreeSpace)
            ? nextSquares
            : smartPlaceSquares(nextSquares, horizon, board.periodKey);
          set({
            boards: {
              ...state.boards,
              [horizon]: {
                ...board,
                squares: placed,
                updatedAt: Date.now(),
              },
            },
          });
          return;
        }

        // If board is full, prefer replacing an unlinked non-Boss non-Hot open square first,
        // then a non-Boss open square, then any open square.
        const isOpen = (sq: BingoSquare) => !sq.isFreeSpace && !sq.completed;
        const isLinked = (sq: BingoSquare) =>
          Boolean(sq.habitId || sq.goalId || sq.milestoneId);

        let replaceableIdx = board.squares.findIndex(
          (sq) => isOpen(sq) && !isLinked(sq) && !sq.isBoss && !sq.isHot
        );
        if (replaceableIdx === -1) {
          replaceableIdx = board.squares.findIndex((sq) => isOpen(sq) && !sq.isBoss);
        }
        if (replaceableIdx === -1) {
          replaceableIdx = board.squares.findIndex((sq) => isOpen(sq));
        }

        if (replaceableIdx !== -1) {
          const nextSq = makeSquareFromDraft(draft, replaceableIdx);
          const nextSquares = board.squares.map((sq, i) =>
            i === replaceableIdx ? nextSq : sq
          );
          set({
            boards: {
              ...state.boards,
              [horizon]: {
                ...board,
                squares: nextSquares,
                updatedAt: Date.now(),
              },
            },
          });
        }
      },

      updateSquare: (horizon, squareId, patch) => {
        const state = get();
        const board = state.boards[horizon];
        const nextSquares = board.squares.map((sq) => {
          if (sq.id !== squareId || sq.isFreeSpace) return sq;
          return { ...sq, ...patch };
        });
        set({
          boards: {
            ...state.boards,
            [horizon]: {
              ...board,
              squares: nextSquares,
              updatedAt: Date.now(),
            },
          },
        });
      },

      clearSquare: (horizon, squareId) => {
        const state = get();
        const board = state.boards[horizon];
        const idx = board.squares.findIndex((sq) => sq.id === squareId);
        if (idx === -1 || board.squares[idx].isFreeSpace) return;

        const clearedSq = board.squares[idx];
        squareReceipts.delete(`${horizon}:${squareId}`);

        const nextSquares = board.squares.map((sq, i) =>
          i === idx ? createEmptyPlaceholderSquare(i, horizon) : sq
        );
        const validWinIds = evaluateBoardWins(nextSquares, board.size, horizon).map((w) => w.id);
        const claimedWinIds = board.claimedWinIds.filter((id) => validWinIds.includes(id));
        for (const oldWinId of board.claimedWinIds) {
          if (!validWinIds.includes(oldWinId)) {
            winReceipts.delete(`${horizon}:${oldWinId}`);
          }
        }

        let nextGoals = state.goals;
        if (clearedSq.milestoneId) {
          const stillOnHorizon = nextSquares.some(
            (s) => s.milestoneId === clearedSq.milestoneId
          );
          if (!stillOnHorizon) {
            const otherHorizon = ALL_HORIZONS.find(
              (h) =>
                h !== horizon &&
                state.boards[h].squares.some((s) => s.milestoneId === clearedSq.milestoneId)
            );
            nextGoals = state.goals.map((g) => ({
              ...g,
              milestones: g.milestones.map((m) =>
                m.id === clearedSq.milestoneId && m.linkedHorizon === horizon
                  ? { ...m, linkedHorizon: otherHorizon }
                  : m
              ),
            }));
          }
        }

        set({
          boards: {
            ...state.boards,
            [horizon]: {
              ...board,
              squares: nextSquares,
              claimedWinIds,
              updatedAt: Date.now(),
            },
          },
          goals: nextGoals,
        });
      },

      dealTasksToBoard: (horizon, drafts, replaceOpen = false) => {
        const state = get();
        const board = state.boards[horizon];
        const nextSquares = dealTasksIntoBoard(
          board.squares,
          drafts,
          horizon,
          board.periodKey,
          replaceOpen
        );
        set({
          activeHorizon: horizon,
          boards: {
            ...state.boards,
            [horizon]: {
              ...board,
              squares: nextSquares,
              updatedAt: Date.now(),
            },
          },
        });
      },

      smartRedealBoard: (horizon) => {
        const state = get();
        const board = state.boards[horizon];
        const nextSquares = dealTasksIntoBoard(
          board.squares,
          [],
          horizon,
          board.periodKey,
          false
        );
        set({
          boards: {
            ...state.boards,
            [horizon]: {
              ...board,
              squares: nextSquares,
              updatedAt: Date.now(),
            },
          },
        });
      },

      resetBoard: (horizon) => {
        const state = get();
        clearHorizonReceipts(horizon);
        const periodKey = getPeriodKey(horizon);
        const size = BOARD_SIZE_BY_HORIZON[horizon];
        const emptySquares = smartPlaceSquares([], horizon, periodKey);

        const nextGoals = state.goals.map((g) => ({
          ...g,
          milestones: g.milestones.map((m) => {
            if (m.linkedHorizon !== horizon) return m;
            const otherHorizon = ALL_HORIZONS.find(
              (h) =>
                h !== horizon &&
                state.boards[h].squares.some((s) => s.milestoneId === m.id)
            );
            return { ...m, linkedHorizon: otherHorizon };
          }),
        }));

        set({
          boards: {
            ...state.boards,
            [horizon]: {
              horizon,
              size,
              periodKey,
              squares: emptySquares,
              claimedWinIds: [],
              updatedAt: Date.now(),
            },
          },
          goals: nextGoals,
        });
      },

      coolExpiredHotSquares: () => {
        const state = get();
        const now = Date.now();
        let anyChanged = false;
        let cooledCount = 0;

        const nextBoards = { ...state.boards };
        ALL_HORIZONS.forEach((horizon) => {
          const board = state.boards[horizon];
          let boardChanged = false;
          const nextSquares = board.squares.map((sq) => {
            if (!sq.completed && sq.isHot && sq.deadlineAt && now >= sq.deadlineAt) {
              boardChanged = true;
              anyChanged = true;
              cooledCount += 1;
              return {
                ...sq,
                isHot: false,
                cooledAt: now,
              };
            }
            return sq;
          });
          if (boardChanged) {
            nextBoards[horizon] = {
              ...board,
              squares: nextSquares,
              updatedAt: now,
            };
          }
        });

        if (anyChanged) {
          set({
            boards: nextBoards,
            hotAttempts: state.hotAttempts + cooledCount,
          });
        }
      },

      addHabit: (input) => {
        const state = get();
        const newHabit: Habit = {
          id: `hab-${Date.now().toString(36)}`,
          title: input.title.trim(),
          icon: input.icon || '✦',
          cadence: input.cadence,
          targetPerWeek: input.targetPerWeek,
          autoDealHorizon: input.autoDealHorizon,
          weekdays: input.weekdays,
          completedDates: [],
          bestStreak: 0,
          createdAt: Date.now(),
        };
        const habits = [newHabit, ...state.habits];
        set({
          habits,
          boards: syncBoardsFromCore({ boards: state.boards, tasks: state.tasks, habits }),
        });
      },

      updateHabit: (habitId, patch) => {
        const state = get();
        const existing = state.habits.find((h) => h.id === habitId);
        if (!existing) return;

        const todayKey = formatLocalDateKey();
        const trimmedTitle =
          patch.title !== undefined && patch.title.trim().length > 0
            ? patch.title.trim()
            : existing.title;
        const nextIcon =
          patch.icon !== undefined && patch.icon.trim().length > 0
            ? patch.icon
            : existing.icon;
        const nextCadence = patch.cadence ?? existing.cadence;
        const nextTargetPerWeek =
          patch.targetPerWeek !== undefined
            ? Math.max(1, Math.min(7, patch.targetPerWeek))
            : existing.targetPerWeek;
        const nextAutoDealHorizon = patch.autoDealHorizon ?? existing.autoDealHorizon;

        const currentStreak = computeCurrentStreak(
          existing.completedDates,
          todayKey,
          nextCadence
        );
        const nextBestStreak = Math.max(existing.bestStreak, currentStreak);

        const nextHabits = state.habits.map((h) =>
          h.id === habitId
            ? {
                ...h,
                title: trimmedTitle,
                icon: nextIcon,
                cadence: nextCadence,
                targetPerWeek: nextTargetPerWeek,
                autoDealHorizon: nextAutoDealHorizon,
                weekdays: patch.weekdays !== undefined ? patch.weekdays : h.weekdays,
                bestStreak: nextBestStreak,
              }
            : h
        );

        let nextBoards = state.boards;
        if (trimmedTitle !== existing.title) {
          const now = Date.now();
          let anyBoardChanged = false;
          const updatedBoards = { ...state.boards };
          for (const h of ALL_HORIZONS) {
            const b = state.boards[h];
            if (b.squares.some((sq) => sq.habitId === habitId)) {
              anyBoardChanged = true;
              updatedBoards[h] = {
                ...b,
                squares: b.squares.map((sq) =>
                  sq.habitId === habitId ? { ...sq, title: trimmedTitle } : sq
                ),
                updatedAt: now,
              };
            }
          }
          if (anyBoardChanged) {
            nextBoards = updatedBoards;
          }
        }

        set({
          habits: nextHabits,
          boards: syncBoardsFromCore({
            boards: nextBoards,
            tasks: state.tasks,
            habits: nextHabits,
          }),
        });
      },

      toggleHabitToday: (habitId) => {
        const state = get();
        const now = Date.now();
        const todayKey = formatLocalDateKey();
        const habit = state.habits.find((h) => h.id === habitId);
        if (!habit) return;

        const alreadyDone = habit.completedDates.includes(todayKey);

        // Find matching squares on any board
        const matchingSquares: { horizon: BoardHorizon; square: BingoSquare }[] = [];
        for (const h of ALL_HORIZONS) {
          for (const sq of state.boards[h].squares) {
            if (sq.habitId === habitId && !sq.isFreeSpace && sq.title.trim().length > 0) {
              matchingSquares.push({ horizon: h, square: sq });
            }
          }
        }

        if (!alreadyDone) {
          const nextDates = [...habit.completedDates, todayKey];
          const nextStreak = computeHabitStreak(
            { ...habit, completedDates: nextDates },
            todayKey
          );
          const prevBestStreak = habit.bestStreak;
          const updatedHabits = state.habits.map((h) =>
            h.id === habitId
              ? {
                  ...h,
                  completedDates: nextDates,
                  bestStreak: Math.max(h.bestStreak, nextStreak),
                }
              : h
          );

          const openMatches = matchingSquares.filter((m) => !m.square.completed);
          if (openMatches.length > 0) {
            let working: DomainSnapshot = {
              ...extractSnapshot(state),
              habits: updatedHabits,
              celebration: null,
            };
            openMatches.forEach((m, index) => {
              const stamped = applySquareStamp(working, m.horizon, m.square.id, now, todayKey, {
                syncHabit: false,
                syncMilestone: true,
                extraHabitReceipt:
                  index === 0 ? { habitId, prevBestStreak } : undefined,
              });
              if (stamped) {
                working = stamped;
              }
            });
            set(working);
            get().syncBoardsFromTasks();
            return;
          }

          // Standalone habit (not currently open on any board)
          const standaloneXp = 15;
          habitReceipts.set(habitId, {
            dateKey: todayKey,
            xp: standaloneXp,
            prevBestStreak,
          });
          set({
            habits: updatedHabits,
            xp: state.xp + standaloneXp,
            activityByDate: bumpActivity(state.activityByDate, todayKey, {
              habitsCompleted: 1,
              xpEarned: standaloneXp,
            }),
          });
          get().syncBoardsFromTasks();
          return;
        }

        // Unchecking habit for today
        const completedMatches = matchingSquares.filter((m) => m.square.completed);
        let restoredBestStreak = habit.bestStreak;
        for (const m of completedMatches) {
          const sqReceipt = squareReceipts.get(`${m.horizon}:${m.square.id}`);
          if (sqReceipt?.prevHabitBestStreak?.habitId === habitId) {
            restoredBestStreak = sqReceipt.prevHabitBestStreak.bestStreak;
            break;
          }
        }

        const standaloneReceipt = habitReceipts.get(habitId);
        habitReceipts.delete(habitId);
        if (completedMatches.length === 0 && standaloneReceipt) {
          restoredBestStreak = standaloneReceipt.prevBestStreak;
        }

        const nextDates = habit.completedDates.filter((d) => d !== todayKey);
        const updatedHabits = state.habits.map((h) =>
          h.id === habitId
            ? {
                ...h,
                completedDates: nextDates,
                bestStreak: restoredBestStreak,
              }
            : h
        );

        if (completedMatches.length > 0) {
          let working: DomainSnapshot = {
            ...extractSnapshot(state),
            habits: updatedHabits,
            celebration: null,
          };
          let anyReversedHabitActivity = false;
          for (const m of completedMatches) {
            const unstamped = applySquareUnstamp(working, m.horizon, m.square.id, now, todayKey, {
              syncHabit: false,
              syncMilestone: true,
            });
            if (unstamped) {
              working = unstamped.snapshot;
              if (unstamped.reversedHabitActivity) {
                anyReversedHabitActivity = true;
              }
            }
          }
          if (!anyReversedHabitActivity) {
            working = {
              ...working,
              activityByDate: bumpActivity(working.activityByDate, todayKey, {
                habitsCompleted: -1,
              }),
            };
          }
          set(working);
          get().syncBoardsFromTasks();
          return;
        }

        // Reversing standalone habit check-in
        const xpToReverse = standaloneReceipt?.xp ?? 15;
        const dateKey = standaloneReceipt?.dateKey ?? todayKey;
        set({
          habits: updatedHabits,
          xp: Math.max(0, state.xp - xpToReverse),
          activityByDate: bumpActivity(state.activityByDate, dateKey, {
            habitsCompleted: -1,
            xpEarned: -xpToReverse,
          }),
        });
        get().syncBoardsFromTasks();
      },

      deleteHabit: (habitId) => {
        habitReceipts.delete(habitId);
        set((state) => {
          const now = Date.now();
          let anyBoardChanged = false;
          const nextBoards = { ...state.boards };
          for (const h of ALL_HORIZONS) {
            const b = state.boards[h];
            if (b.squares.some((sq) => sq.habitId === habitId)) {
              anyBoardChanged = true;
              nextBoards[h] = {
                ...b,
                squares: b.squares.map((sq) =>
                  sq.habitId === habitId ? { ...sq, habitId: undefined } : sq
                ),
                updatedAt: now,
              };
            }
          }
          const habits = state.habits.filter((h) => h.id !== habitId);
          return {
            habits,
            boards: syncBoardsFromCore({
              boards: anyBoardChanged ? nextBoards : state.boards,
              tasks: state.tasks,
              habits,
            }),
          };
        });
      },

      dealHabitsToBoard: (horizon) => {
        const state = get();
        const board = state.boards[horizon];
        const existingHabitIds = new Set(
          board.squares.map((s) => s.habitId).filter(Boolean)
        );
        const eligible = state.habits.filter(
          (h) =>
            !h.archived &&
            h.autoDealHorizon === horizon &&
            !existingHabitIds.has(h.id)
        );
        if (eligible.length === 0) return 0;

        const drafts: DraftTaskInput[] = eligible.map((h) => ({
          title: h.title,
          difficulty: 'easy',
          habitId: h.id,
        }));
        const nextSquares = dealTasksIntoBoard(
          board.squares,
          drafts,
          horizon,
          board.periodKey,
          false
        );

        const eligibleIds = new Set(eligible.map((h) => h.id));
        const placedHabitIds = new Set(
          nextSquares
            .map((s) => s.habitId)
            .filter((id): id is string => Boolean(id && eligibleIds.has(id)))
        );
        if (placedHabitIds.size === 0) return 0;

        set({
          boards: {
            ...state.boards,
            [horizon]: {
              ...board,
              squares: nextSquares,
              updatedAt: Date.now(),
            },
          },
        });
        return placedHabitIds.size;
      },

      addGoal: (input) => {
        const now = Date.now();
        const newGoal: BigGoal = {
          id: `goal-${now.toString(36)}`,
          title: input.title.trim(),
          description: input.description.trim(),
          category: input.category,
          targetDate: input.targetDate,
          createdAt: now,
          milestones: input.milestoneTitles
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t, idx) => ({
              id: `ms-${now.toString(36)}-${idx}`,
              title: t,
              completed: false,
              isBossSuggested: idx === input.milestoneTitles.length - 1,
            })),
        };
        set((state) => ({ goals: [newGoal, ...state.goals] }));
      },

      addMilestoneToGoal: (goalId, title, isBossSuggested = false) => {
        const trimmed = title.trim();
        if (!trimmed) return;
        set((state) => ({
          goals: state.goals.map((g) =>
            g.id === goalId
              ? {
                  ...g,
                  milestones: [
                    ...g.milestones,
                    {
                      id: `ms-${Date.now().toString(36)}`,
                      title: trimmed,
                      completed: false,
                      isBossSuggested,
                    },
                  ],
                }
              : g
          ),
        }));
      },

      toggleMilestone: (goalId, milestoneId) => {
        const state = get();
        const goal = state.goals.find((g) => g.id === goalId);
        const milestone = goal?.milestones.find((m) => m.id === milestoneId);
        if (!goal || !milestone) return;

        const now = Date.now();
        const todayKey = formatLocalDateKey();
        const becameCompleted = !milestone.completed;

        const nextGoals = state.goals.map((g) => {
          if (g.id !== goalId) return g;
          return {
            ...g,
            milestones: g.milestones.map((m) =>
              m.id === milestoneId
                ? {
                    ...m,
                    completed: becameCompleted,
                    completedAt: becameCompleted ? now : undefined,
                  }
                : m
            ),
          };
        });

        const matchingSquares: { horizon: BoardHorizon; square: BingoSquare }[] = [];
        for (const h of ALL_HORIZONS) {
          for (const sq of state.boards[h].squares) {
            if (
              sq.milestoneId === milestoneId &&
              !sq.isFreeSpace &&
              sq.title.trim().length > 0
            ) {
              matchingSquares.push({ horizon: h, square: sq });
            }
          }
        }

        if (becameCompleted) {
          const openMatches = matchingSquares.filter((m) => !m.square.completed);
          if (openMatches.length > 0) {
            let working: DomainSnapshot = {
              ...extractSnapshot(state),
              goals: nextGoals,
              celebration: null,
            };
            for (const m of openMatches) {
              const stamped = applySquareStamp(working, m.horizon, m.square.id, now, todayKey, {
                syncHabit: true,
                syncMilestone: false,
              });
              if (stamped) {
                working = stamped;
              }
            }
            set(working);
            return;
          }

          // Standalone milestone (not open on any board)
          const standaloneXp = 40;
          milestoneReceipts.set(milestoneId, {
            dateKey: todayKey,
            xp: standaloneXp,
            tasksDelta: 1,
          });
          set({
            goals: nextGoals,
            xp: state.xp + standaloneXp,
            totalTasksCompleted: state.totalTasksCompleted + 1,
            activityByDate: bumpActivity(state.activityByDate, todayKey, {
              tasksCompleted: 1,
              xpEarned: standaloneXp,
            }),
          });
          return;
        }

        // Unchecking a completed milestone
        const completedMatches = matchingSquares.filter((m) => m.square.completed);
        const receipt = milestoneReceipts.get(milestoneId);
        milestoneReceipts.delete(milestoneId);

        if (completedMatches.length > 0) {
          let working: DomainSnapshot = {
            ...extractSnapshot(state),
            goals: nextGoals,
            celebration: null,
          };
          for (const m of completedMatches) {
            const unstamped = applySquareUnstamp(working, m.horizon, m.square.id, now, todayKey, {
              syncHabit: true,
              syncMilestone: false,
            });
            if (unstamped) {
              working = unstamped.snapshot;
            }
          }
          set(working);
          return;
        }

        // Reversing standalone milestone completion
        const fallbackDateKey = milestone.completedAt
          ? formatLocalDateKey(new Date(milestone.completedAt))
          : todayKey;
        const xpToReverse = receipt?.xp ?? 40;
        const tasksDelta = receipt?.tasksDelta ?? 1;
        const dateKey = receipt?.dateKey ?? fallbackDateKey;
        set({
          goals: nextGoals,
          xp: Math.max(0, state.xp - xpToReverse),
          totalTasksCompleted: Math.max(0, state.totalTasksCompleted - tasksDelta),
          activityByDate: bumpActivity(state.activityByDate, dateKey, {
            tasksCompleted: -tasksDelta,
            xpEarned: -xpToReverse,
          }),
        });
      },

      sendMilestoneToBoard: (goalId, milestoneId, horizon, asBoss) => {
        const state = get();
        const goal = state.goals.find((g) => g.id === goalId);
        const milestone = goal?.milestones.find((m) => m.id === milestoneId);
        if (!goal || !milestone) return false;

        const board = state.boards[horizon];
        const alreadyOnBoard = board.squares.some((s) => s.milestoneId === milestoneId);
        if (alreadyOnBoard) {
          set({ activeHorizon: horizon });
          return false;
        }

        const draft: DraftTaskInput = {
          title: milestone.title,
          notes: `Milestone for "${goal.title}"`,
          isBoss: asBoss,
          difficulty: asBoss ? 'hard' : 'normal',
          goalId: goal.id,
          milestoneId: milestone.id,
        };

        const nextSquares = dealTasksIntoBoard(
          board.squares,
          [draft],
          horizon,
          board.periodKey,
          false
        );

        const didLand = nextSquares.some((s) => s.milestoneId === milestoneId);
        if (!didLand) {
          return false;
        }

        const nextGoals = state.goals.map((g) =>
          g.id === goalId
            ? {
                ...g,
                milestones: g.milestones.map((m) =>
                  m.id === milestoneId ? { ...m, linkedHorizon: horizon } : m
                ),
              }
            : g
        );

        set({
          activeHorizon: horizon,
          boards: {
            ...state.boards,
            [horizon]: {
              ...board,
              squares: nextSquares,
              updatedAt: Date.now(),
            },
          },
          goals: nextGoals,
        });
        return true;
      },

      deleteGoal: (goalId) => {
        set((state) => {
          const targetGoal = state.goals.find((g) => g.id === goalId);
          if (targetGoal) {
            for (const m of targetGoal.milestones) {
              milestoneReceipts.delete(m.id);
            }
          }
          const now = Date.now();
          let anyBoardChanged = false;
          const nextBoards = { ...state.boards };
          for (const h of ALL_HORIZONS) {
            const b = state.boards[h];
            if (b.squares.some((sq) => sq.goalId === goalId)) {
              anyBoardChanged = true;
              nextBoards[h] = {
                ...b,
                squares: b.squares.map((sq) =>
                  sq.goalId === goalId
                    ? { ...sq, goalId: undefined, milestoneId: undefined }
                    : sq
                ),
                updatedAt: now,
              };
            }
          }
          return {
            goals: state.goals.filter((g) => g.id !== goalId),
            boards: anyBoardChanged ? nextBoards : state.boards,
          };
        });
      },

      setOcrSettings: (patch) =>
        set((state) => ({
          ocrSettings: { ...state.ocrSettings, ...patch },
        })),

      clearAllData: () => {
        clearAllReceipts();
        set({
          ...createBlankState(),
          celebration: null,
          activeHorizon: 'daily',
        });
      },

      addTask: (input) => {
        const title = input.title.trim();
        if (!title) return;
        const now = Date.now();
        const task: Task = {
          id: `task-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          notes: input.notes?.trim() || undefined,
          dueDate: input.dueDate,
          completed: false,
          createdAt: now,
          updatedAt: now,
        };
        const state = get();
        const tasks = [task, ...state.tasks];
        set({
          tasks,
          boards: syncBoardsFromCore({ boards: state.boards, tasks, habits: state.habits }),
        });
      },

      updateTask: (taskId, patch) => {
        const state = get();
        const tasks = state.tasks.map((task) =>
          task.id === taskId
            ? {
                ...task,
                title: patch.title !== undefined ? patch.title.trim() || task.title : task.title,
                notes: patch.notes !== undefined ? patch.notes.trim() || undefined : task.notes,
                dueDate: patch.dueDate !== undefined ? patch.dueDate || undefined : task.dueDate,
                updatedAt: Date.now(),
              }
            : task
        );
        set({
          tasks,
          boards: syncBoardsFromCore({ boards: state.boards, tasks, habits: state.habits }),
        });
      },

      toggleTask: (taskId) => {
        const state = get();
        const current = state.tasks.find((task) => task.id === taskId);
        if (!current) return;
        const now = Date.now();
        const todayKey = formatLocalDateKey();
        const completing = !current.completed;
        const tasks = state.tasks.map((task) =>
          task.id === taskId
            ? {
                ...task,
                completed: completing,
                completedAt: completing ? now : undefined,
                updatedAt: now,
              }
            : task
        );
        const boards = syncBoardsFromCore({
          boards: state.boards,
          tasks,
          habits: state.habits,
        });

        if (!completing) {
          set({ tasks, boards, celebration: null });
          return;
        }

        const dailyWins = evaluateBoardWins(boards.daily.squares, boards.daily.size, 'daily');
        const newWins = dailyWins.filter((win) => !state.boards.daily.claimedWinIds.includes(win.id));
        const xpGain = 20 + newWins.reduce((sum, win) => sum + win.totalPoints, 0);
        const activity = bumpActivity(state.activityByDate, todayKey, {
          tasksCompleted: 1,
          bingosWon: newWins.length,
          xpEarned: xpGain,
        });
        const celebration =
          newWins.length > 0
            ? {
                id: `cel-${now.toString(36)}`,
                horizon: 'daily' as const,
                squareTitle: current.title,
                earnedSpeedBonus: false,
                wasBossSquare: false,
                newWins,
                breakdown: [
                  { label: 'Task completed', points: 20 },
                  ...newWins.map((win) => ({ label: win.label, points: win.totalPoints })),
                ],
                totalXpGained: xpGain,
                leveledUp: getLevelInfo(state.xp + xpGain).level > getLevelInfo(state.xp).level,
                timestamp: now,
              }
            : null;

        set({
          tasks,
          boards: {
            ...boards,
            daily: {
              ...boards.daily,
              claimedWinIds: Array.from(
                new Set([...state.boards.daily.claimedWinIds, ...newWins.map((win) => win.id)])
              ),
            },
          },
          xp: state.xp + xpGain,
          totalTasksCompleted: state.totalTasksCompleted + 1,
          totalBingos: state.totalBingos + newWins.filter((win) => win.type !== 'blackout').length,
          totalBlackouts:
            state.totalBlackouts + newWins.filter((win) => win.type === 'blackout').length,
          winLog: [
            ...newWins.map((win) => ({
              id: `win-${now.toString(36)}-${win.id}`,
              horizon: 'daily' as const,
              label: win.label,
              patternType: win.type,
              points: win.totalPoints,
              hadBossMultiplier: win.hasBossMultiplier,
              timestamp: now,
            })),
            ...state.winLog,
          ],
          activityByDate: activity,
          celebration,
        });
      },

      deleteTask: (taskId) => {
        const state = get();
        const tasks = state.tasks.filter((task) => task.id !== taskId);
        set({
          tasks,
          boards: syncBoardsFromCore({ boards: state.boards, tasks, habits: state.habits }),
        });
      },

      addTasksFromTitles: (titles, dueDate) => {
        const cleaned = titles.map((title) => title.trim()).filter(Boolean);
        if (cleaned.length === 0) return 0;
        const now = Date.now();
        const created: Task[] = cleaned.map((title, index) => ({
          id: `task-${now.toString(36)}-${index}`,
          title,
          dueDate,
          completed: false,
          createdAt: now + index,
          updatedAt: now + index,
        }));
        const state = get();
        const tasks = [...created, ...state.tasks];
        set({
          tasks,
          boards: syncBoardsFromCore({ boards: state.boards, tasks, habits: state.habits }),
        });
        return created.length;
      },

      syncBoardsFromTasks: () => {
        const state = get();
        const tasks =
          state.tasks.length > 0 ? state.tasks : tasksFromBoards(state.boards, state.tasks);
        const habits = state.habits.map(normalizeHabit);
        set({
          tasks,
          habits,
          boards: syncBoardsFromCore({ boards: state.boards, tasks, habits }),
        });
      },
    }),
    {
      name: 'bingodo-storage-v2',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.syncBoardsFromTasks();
      },
      partialize: (state) => ({
        boards: state.boards,
        tasks: state.tasks,
        habits: state.habits,
        goals: state.goals,
        xp: state.xp,
        totalTasksCompleted: state.totalTasksCompleted,
        totalBingos: state.totalBingos,
        totalBlackouts: state.totalBlackouts,
        hotAttempts: state.hotAttempts,
        hotSpeedWins: state.hotSpeedWins,
        bossCompleted: state.bossCompleted,
        winLog: state.winLog,
        activityByDate: state.activityByDate,
        ocrSettings: state.ocrSettings,
        ownerUid: state.ownerUid,
      }),
    }
  )
);
