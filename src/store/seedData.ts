import {
  BigGoal,
  BingoBoardState,
  BingoSquare,
  DailyActivityRecord,
  Habit,
  WinLogEntry,
} from '../types/bingodo';
import { smartPlaceSquares } from '../engine/placement';
import {
  addDaysToKey,
  deterministicAngle,
  formatLocalDateKey,
  getPeriodKey,
} from '../utils/dateUtils';

export interface BingodoSeedState {
  boards: Record<'daily' | 'weekly' | 'monthly', BingoBoardState>;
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

function makeSeedSquare(
  id: string,
  title: string,
  opts: Partial<BingoSquare> = {}
): BingoSquare {
  return {
    id,
    title,
    completed: false,
    isHot: false,
    isBoss: false,
    difficulty: 'normal',
    stampAngle: deterministicAngle(id + title),
    ...opts,
  };
}

export function createInitialSeedState(nowDate: Date = new Date()): BingodoSeedState {
  const now = nowDate.getTime();
  const todayKey = formatLocalDateKey(nowDate);
  const dailyKey = getPeriodKey('daily', nowDate);
  const weeklyKey = getPeriodKey('weekly', nowDate);
  const monthlyKey = getPeriodKey('monthly', nowDate);

  // Build 28 days of realistic habit history
  const buildHabitDates = (pattern: number[]): string[] => {
    const dates: string[] = [];
    for (let i = 27; i >= 1; i--) {
      if (pattern[i % pattern.length] === 1) {
        dates.push(addDaysToKey(todayKey, -i));
      }
    }
    return dates;
  };

  const habits: Habit[] = [
    {
      id: 'hab-walk',
      title: '20 min morning walk',
      icon: '☀',
      cadence: 'daily',
      targetPerWeek: 6,
      autoDealHorizon: 'daily',
      completedDates: [...buildHabitDates([1, 1, 1, 1, 0, 1, 1]), todayKey],
      bestStreak: 11,
      createdAt: now - 30 * 86400_000,
    },
    {
      id: 'hab-read',
      title: 'Read 15 pages',
      icon: '✎',
      cadence: 'daily',
      targetPerWeek: 7,
      autoDealHorizon: 'daily',
      completedDates: buildHabitDates([1, 1, 0, 1, 1, 1, 1]),
      bestStreak: 9,
      createdAt: now - 28 * 86400_000,
    },
    {
      id: 'hab-stretch',
      title: 'Evening stretch (10m)',
      icon: '✿',
      cadence: 'daily',
      targetPerWeek: 5,
      autoDealHorizon: 'daily',
      completedDates: buildHabitDates([1, 0, 1, 1, 1, 0, 1]),
      bestStreak: 6,
      createdAt: now - 25 * 86400_000,
    },
    {
      id: 'hab-water',
      title: 'Hydrate 2L water',
      icon: '◈',
      cadence: 'daily',
      targetPerWeek: 7,
      autoDealHorizon: 'none',
      completedDates: [...buildHabitDates([1, 1, 1, 1, 1, 0, 1]), todayKey],
      bestStreak: 14,
      createdAt: now - 40 * 86400_000,
    },
    {
      id: 'hab-budget',
      title: 'Weekly money tidy-up',
      icon: '§',
      cadence: 'weekly',
      targetPerWeek: 1,
      autoDealHorizon: 'weekly',
      completedDates: [
        addDaysToKey(todayKey, -21),
        addDaysToKey(todayKey, -14),
        addDaysToKey(todayKey, -7),
      ],
      bestStreak: 4,
      createdAt: now - 35 * 86400_000,
    },
  ];

  const goals: BigGoal[] = [
    {
      id: 'goal-home',
      title: 'Calm Home Reset',
      description: 'Declutter key rooms and finish deferred maintenance before spring.',
      category: 'Home',
      targetDate: addDaysToKey(todayKey, 45),
      createdAt: now - 20 * 86400_000,
      milestones: [
        { id: 'ms-home-1', title: 'Clear kitchen counters & pantry', completed: true, completedAt: now - 6 * 86400_000 },
        { id: 'ms-home-2', title: 'Deep clean oven & stovetop', completed: false, isBossSuggested: true, linkedHorizon: 'weekly' },
        { id: 'ms-home-3', title: 'Declutter hall closet & donate bag', completed: false, isBossSuggested: true, linkedHorizon: 'monthly' },
        { id: 'ms-home-4', title: 'Organize garage tool shelves', completed: false, isBossSuggested: true, linkedHorizon: 'monthly' },
      ],
    },
    {
      id: 'goal-5k',
      title: 'Run a Strong 5K',
      description: 'Build steady aerobic consistency without injury.',
      category: 'Health',
      targetDate: addDaysToKey(todayKey, 60),
      createdAt: now - 18 * 86400_000,
      milestones: [
        { id: 'ms-5k-1', title: 'Complete 3 easy runs in a week', completed: true, completedAt: now - 5 * 86400_000 },
        { id: 'ms-5k-2', title: 'Run 3.5K without walking breaks', completed: true, completedAt: now - 2 * 86400_000 },
        { id: 'ms-5k-3', title: 'Hit 15K total weekly mileage', completed: false, linkedHorizon: 'weekly' },
        { id: 'ms-5k-4', title: 'Run full 5K nonstop', completed: false, isBossSuggested: true, linkedHorizon: 'monthly' },
      ],
    },
    {
      id: 'goal-finance',
      title: '2027 Financial Clarity',
      description: 'Simplify accounts, file early, and automate savings.',
      category: 'Finance',
      targetDate: addDaysToKey(todayKey, 75),
      createdAt: now - 15 * 86400_000,
      milestones: [
        { id: 'ms-fin-1', title: 'Gather all tax folders & receipts', completed: true, completedAt: now - 4 * 86400_000 },
        { id: 'ms-fin-2', title: 'Cancel 3 unused subscriptions', completed: false, linkedHorizon: 'weekly' },
        { id: 'ms-fin-3', title: 'File Q1 expense & tax prep', completed: false, isBossSuggested: true, linkedHorizon: 'monthly' },
      ],
    },
  ];

  // DAILY 3x3: approachable corners, center Boss square, 2 live Hot countdowns!
  const dailyTasks: BingoSquare[] = [
    makeSeedSquare('d-1', '20 min morning walk', {
      completed: true,
      completedAt: now - 2 * 3600_000,
      difficulty: 'easy',
      habitId: 'hab-walk',
    }),
    makeSeedSquare('d-2', 'Water houseplants', {
      completed: true,
      completedAt: now - 3600_000,
      difficulty: 'easy',
    }),
    makeSeedSquare('d-3', 'Read 15 pages', {
      difficulty: 'easy',
      habitId: 'hab-read',
    }),
    makeSeedSquare('d-4', 'Reply to family text', {
      difficulty: 'easy',
    }),
    makeSeedSquare('d-5', 'File Q1 expense report', {
      isBoss: true,
      difficulty: 'hard',
      notes: 'Counts as 2× Gold multiplier on any bingo line!',
    }),
    makeSeedSquare('d-6', 'Send invoice by 5pm', {
      isHot: true,
      deadlineAt: now + 2 * 3600_000 + 18 * 60_000,
      hotDurationMs: 4 * 3600_000,
      difficulty: 'normal',
    }),
    makeSeedSquare('d-7', 'Pick up prescription', {
      isHot: true,
      deadlineAt: now + 44 * 60_000,
      hotDurationMs: 90 * 60_000,
      difficulty: 'normal',
    }),
    makeSeedSquare('d-8', 'Evening stretch (10m)', {
      difficulty: 'easy',
      habitId: 'hab-stretch',
    }),
    makeSeedSquare('d-9', 'Prep tomorrow lunch', {
      difficulty: 'normal',
    }),
  ];

  const dailySquares = smartPlaceSquares(dailyTasks, 'daily', dailyKey);

  // WEEKLY 4x4: 16 chores & goals, inner diagonal Boss & Hot squares
  const weeklyTasks: BingoSquare[] = [
    makeSeedSquare('w-1', 'Grocery run & produce wash', { completed: true, completedAt: now - 2 * 86400_000, difficulty: 'easy' }),
    makeSeedSquare('w-2', 'Wash reusable bottles', { completed: true, completedAt: now - 86400_000, difficulty: 'easy' }),
    makeSeedSquare('w-3', 'Change bed linens', { difficulty: 'easy' }),
    makeSeedSquare('w-4', 'Weekly money tidy-up', { difficulty: 'easy', habitId: 'hab-budget' }),
    makeSeedSquare('w-5', 'Deep clean oven & stovetop', {
      isBoss: true,
      difficulty: 'hard',
      goalId: 'goal-home',
      milestoneId: 'ms-home-2',
    }),
    makeSeedSquare('w-6', 'Book dentist cleaning', { isBoss: true, difficulty: 'hard' }),
    makeSeedSquare('w-7', 'Submit slide deck', {
      isHot: true,
      deadlineAt: now + 5 * 3600_000 + 30 * 60_000,
      hotDurationMs: 12 * 3600_000,
      difficulty: 'normal',
    }),
    makeSeedSquare('w-8', 'Return library books', {
      isHot: true,
      deadlineAt: now + 9 * 3600_000,
      hotDurationMs: 24 * 3600_000,
      difficulty: 'normal',
    }),
    makeSeedSquare('w-9', 'Hit 15K weekly mileage', {
      difficulty: 'normal',
      goalId: 'goal-5k',
      milestoneId: 'ms-5k-3',
    }),
    makeSeedSquare('w-10', 'Cancel 3 unused subscriptions', {
      difficulty: 'normal',
      goalId: 'goal-finance',
      milestoneId: 'ms-fin-2',
    }),
    makeSeedSquare('w-11', 'Backup laptop photos', { completed: true, completedAt: now - 86400_000, difficulty: 'normal' }),
    makeSeedSquare('w-12', 'Call Grandma to catch up', { completed: true, completedAt: now - 3 * 86400_000, difficulty: 'easy' }),
    makeSeedSquare('w-13', 'Organize entryway shoes', { difficulty: 'normal' }),
    makeSeedSquare('w-14', 'Meal prep 3 lunches', { difficulty: 'normal' }),
    makeSeedSquare('w-15', 'Wipe down desk & monitor', { difficulty: 'easy' }),
    makeSeedSquare('w-16', 'Plan weekend hike', { difficulty: 'easy' }),
  ];

  const weeklySquares = smartPlaceSquares(weeklyTasks, 'weekly', weeklyKey);

  // MONTHLY 5x5: 24 milestones + center FREE SPACE!
  const monthlyTasks: BingoSquare[] = [
    makeSeedSquare('m-1', 'Donate 1 bag of clothes', { completed: true, completedAt: now - 8 * 86400_000, difficulty: 'easy' }),
    makeSeedSquare('m-2', 'Try a new recipe', { completed: true, completedAt: now - 5 * 86400_000, difficulty: 'easy' }),
    makeSeedSquare('m-3', 'Write 2 thank-you notes', { difficulty: 'easy' }),
    makeSeedSquare('m-4', 'Visit local museum', { difficulty: 'easy' }),
    makeSeedSquare('m-5', 'File Q1 expense & tax prep', {
      isBoss: true,
      difficulty: 'hard',
      goalId: 'goal-finance',
      milestoneId: 'ms-fin-3',
    }),
    makeSeedSquare('m-6', 'Declutter hall closet', {
      isBoss: true,
      difficulty: 'hard',
      goalId: 'goal-home',
      milestoneId: 'ms-home-3',
    }),
    makeSeedSquare('m-7', 'Run full 5K nonstop', {
      isBoss: true,
      difficulty: 'hard',
      goalId: 'goal-5k',
      milestoneId: 'ms-5k-4',
    }),
    makeSeedSquare('m-8', 'Organize garage shelves', {
      isBoss: true,
      difficulty: 'hard',
      goalId: 'goal-home',
      milestoneId: 'ms-home-4',
    }),
    makeSeedSquare('m-9', 'Renew passport forms', {
      isHot: true,
      deadlineAt: now + 3 * 86400_000,
      hotDurationMs: 7 * 86400_000,
      difficulty: 'normal',
    }),
    makeSeedSquare('m-10', 'Finish current novel', { completed: true, completedAt: now - 3 * 86400_000, difficulty: 'normal' }),
    makeSeedSquare('m-11', 'Host cozy dinner night', { difficulty: 'normal' }),
    makeSeedSquare('m-12', 'Audit phone notifications', { completed: true, completedAt: now - 10 * 86400_000, difficulty: 'easy' }),
    makeSeedSquare('m-13', 'Car tire pressure & wash', { difficulty: 'normal' }),
    makeSeedSquare('m-14', 'Update emergency kit', { difficulty: 'normal' }),
    makeSeedSquare('m-15', 'Plan spring weekend trip', { difficulty: 'normal' }),
    makeSeedSquare('m-16', 'Re-pot monstera plant', { difficulty: 'normal' }),
    makeSeedSquare('m-17', 'Clear 500 old emails', { difficulty: 'normal' }),
    makeSeedSquare('m-18', 'Sharpen kitchen knives', { difficulty: 'easy' }),
    makeSeedSquare('m-19', 'Complete 20 habit check-ins', { difficulty: 'normal' }),
    makeSeedSquare('m-20', 'Clean fridge drawers', { difficulty: 'normal' }),
    makeSeedSquare('m-21', 'Print favorite family photos', { difficulty: 'easy' }),
    makeSeedSquare('m-22', 'Zero-spend weekend', { difficulty: 'normal' }),
    makeSeedSquare('m-23', 'Fix squeaky door hinge', { difficulty: 'easy' }),
    makeSeedSquare('m-24', 'Review savings auto-transfer', { completed: true, completedAt: now - 6 * 86400_000, difficulty: 'normal' }),
  ];

  const monthlySquares = smartPlaceSquares(monthlyTasks, 'monthly', monthlyKey);

  // Activity log over last 42 days for warm heatmap & weekly chart
  const activityByDate: Record<string, DailyActivityRecord> = {};
  const sampleCounts = [3, 5, 2, 6, 4, 1, 5, 7, 3, 2, 4, 6, 0, 5, 4, 3, 6, 8, 2, 4, 5, 3, 6, 4, 7, 2, 5, 6, 3, 4, 5, 7, 4, 3, 6, 5, 4, 2, 6, 5, 4, 3];
  for (let i = 41; i >= 0; i--) {
    const dateKey = addDaysToKey(todayKey, -i);
    const tasksCompleted = sampleCounts[41 - i] ?? 3;
    const habitsCompleted = tasksCompleted > 0 ? Math.min(4, Math.max(1, tasksCompleted - 2)) : 0;
    const bingosWon = tasksCompleted >= 6 ? 1 : 0;
    const xpEarned = tasksCompleted * 25 + habitsCompleted * 15 + bingosWon * 120;
    activityByDate[dateKey] = {
      date: dateKey,
      tasksCompleted,
      habitsCompleted,
      bingosWon,
      xpEarned,
    };
  }

  const winLog: WinLogEntry[] = [
    {
      id: 'wl-1',
      horizon: 'daily',
      label: 'Diagonal Bingo',
      patternType: 'diag-main',
      points: 160,
      hadBossMultiplier: true,
      timestamp: now - 1 * 86400_000,
    },
    {
      id: 'wl-2',
      horizon: 'daily',
      label: 'Four Corners',
      patternType: 'four-corners',
      points: 90,
      hadBossMultiplier: false,
      timestamp: now - 2 * 86400_000,
    },
    {
      id: 'wl-3',
      horizon: 'weekly',
      label: 'Row 2 Bingo',
      patternType: 'row',
      points: 300,
      hadBossMultiplier: true,
      timestamp: now - 4 * 86400_000,
    },
    {
      id: 'wl-4',
      horizon: 'daily',
      label: 'Full Blackout!',
      patternType: 'blackout',
      points: 500,
      hadBossMultiplier: true,
      timestamp: now - 6 * 86400_000,
    },
  ];

  return {
    boards: {
      daily: {
        horizon: 'daily',
        size: 3,
        periodKey: dailyKey,
        squares: dailySquares,
        claimedWinIds: [],
        updatedAt: now,
      },
      weekly: {
        horizon: 'weekly',
        size: 4,
        periodKey: weeklyKey,
        squares: weeklySquares,
        claimedWinIds: [],
        updatedAt: now,
      },
      monthly: {
        horizon: 'monthly',
        size: 5,
        periodKey: monthlyKey,
        squares: monthlySquares,
        claimedWinIds: [],
        updatedAt: now,
      },
    },
    habits,
    goals,
    xp: 1240,
    totalTasksCompleted: 64,
    totalBingos: 11,
    totalBlackouts: 2,
    hotAttempts: 14,
    hotSpeedWins: 11,
    bossCompleted: 9,
    winLog,
    activityByDate,
  };
}
