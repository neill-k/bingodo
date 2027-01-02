export type BoardHorizon = 'daily' | 'weekly' | 'monthly';

export type TaskDifficulty = 'easy' | 'normal' | 'hard';

export type SquareStatus = 'open' | 'completed';

export interface BingoSquare {
  id: string;
  title: string;
  notes?: string;
  completed: boolean;
  completedAt?: number;
  isFreeSpace?: boolean;

  // Expiring "Hot" square properties
  isHot: boolean;
  deadlineAt?: number; // epoch ms
  hotDurationMs?: number; // initial duration for ring progress
  cooledAt?: number; // set when deadline passes without completion
  earnedSpeedBonus?: boolean;

  // Boss / Gold square properties
  isBoss: boolean;

  // Difficulty helps smart placement keep corners approachable
  difficulty: TaskDifficulty;

  // Optional links to Tasks, Habits & Big Goals
  taskId?: string;
  habitId?: string;
  goalId?: string;
  milestoneId?: string;

  // Stamp visual variety (subtle deterministic rotation -8..8 deg)
  stampAngle: number;
  xpAwarded?: number;
}

export type WinPatternType =
  | 'row'
  | 'col'
  | 'diag-main'
  | 'diag-anti'
  | 'four-corners'
  | 'blackout';

export interface BingoWin {
  id: string; // e.g. 'row-0', 'col-2', 'diag-main', 'four-corners', 'blackout'
  type: WinPatternType;
  label: string;
  indices: number[];
  hasBossMultiplier: boolean;
  bossCount: number;
  basePoints: number;
  multiplier: number;
  totalPoints: number;
}

export interface BingoBoardState {
  horizon: BoardHorizon;
  size: 3 | 4 | 5;
  periodKey: string; // e.g. '2027-01-01', '2027-W01', '2027-01'
  squares: BingoSquare[];
  claimedWinIds: string[];
  updatedAt: number;
}

export interface ScoreBreakdownItem {
  label: string;
  points: number;
  accent?: 'ink' | 'hot' | 'boss' | 'sage';
}

export interface CompletionCelebration {
  id: string;
  horizon: BoardHorizon;
  squareTitle: string;
  earnedSpeedBonus: boolean;
  wasBossSquare: boolean;
  newWins: BingoWin[];
  breakdown: ScoreBreakdownItem[];
  totalXpGained: number;
  leveledUp: boolean;
  newLevel?: number;
  timestamp: number;
}

export interface Habit {
  id: string;
  title: string;
  icon: string; // short stationery emoji/symbol
  cadence: 'daily' | 'weekly';
  targetPerWeek: number; // 1..7
  autoDealHorizon: 'daily' | 'weekly' | 'none';
  completedDates: string[]; // YYYY-MM-DD local keys
  bestStreak: number;
  createdAt: number;
  archived?: boolean;
  /** 0 = Sunday … 6 = Saturday. Empty or omitted means every day (daily) or any day (weekly). */
  weekdays?: number[];
}

export interface Task {
  id: string;
  title: string;
  notes?: string;
  dueDate?: string; // YYYY-MM-DD local key
  /** Reserved for a future Today timeline. Not edited in this pass. */
  dueTime?: string; // HH:mm
  /** Reserved for time blocking. Not edited in this pass. */
  durationMinutes?: number;
  completed: boolean;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
  habitId?: string;
  goalId?: string;
  milestoneId?: string;
}

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: number;
  isBossSuggested?: boolean;
  linkedHorizon?: BoardHorizon;
}

export interface BigGoal {
  id: string;
  title: string;
  description: string;
  category: 'Health' | 'Career' | 'Home' | 'Creative' | 'Finance' | 'Personal';
  targetDate: string; // YYYY-MM-DD
  milestones: GoalMilestone[];
  createdAt: number;
}

export interface WinLogEntry {
  id: string;
  horizon: BoardHorizon;
  label: string;
  patternType: WinPatternType;
  points: number;
  hadBossMultiplier: boolean;
  timestamp: number;
}

export interface DailyActivityRecord {
  date: string; // YYYY-MM-DD
  tasksCompleted: number;
  habitsCompleted: number;
  bingosWon: number;
  xpEarned: number;
}

export interface ParsedTaskChip {
  id: string;
  title: string;
  rawLine: string;
  isHot: boolean;
  deadlineLabel?: string;
  deadlineAt?: number;
  hotDurationMs?: number;
  isBoss: boolean;
  difficulty: TaskDifficulty;
  suggestedHabit?: boolean;
  clues: string[]; // human-readable detected clues e.g. ["by 5pm", "★ star"]
}

export interface OcrSettings {
  provider: 'on-device' | 'openai' | 'gemini';
  apiKey: string;
}

export interface DraftTaskInput {
  title: string;
  notes?: string;
  isHot?: boolean;
  deadlineAt?: number;
  hotDurationMs?: number;
  isBoss?: boolean;
  difficulty?: TaskDifficulty;
  habitId?: string;
  goalId?: string;
  milestoneId?: string;
}
