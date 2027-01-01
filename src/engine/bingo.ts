import {
  BingoSquare,
  BingoWin,
  BoardHorizon,
  ScoreBreakdownItem,
  WinPatternType,
} from '../types/bingodo';

export const BOARD_SIZE_BY_HORIZON: Record<BoardHorizon, 3 | 4 | 5> = {
  daily: 3,
  weekly: 4,
  monthly: 5,
};

export const HORIZON_LABEL: Record<BoardHorizon, string> = {
  daily: 'Daily 3×3',
  weekly: 'Weekly 4×4',
  monthly: 'Monthly 5×5',
};

const BASE_SQUARE_XP: Record<BoardHorizon, number> = {
  daily: 20,
  weekly: 35,
  monthly: 60,
};

const BASE_LINE_XP: Record<BoardHorizon, number> = {
  daily: 80,
  weekly: 150,
  monthly: 260,
};

const FOUR_CORNERS_XP: Record<BoardHorizon, number> = {
  daily: 90,
  weekly: 170,
  monthly: 300,
};

const BLACKOUT_XP: Record<BoardHorizon, number> = {
  daily: 250,
  weekly: 500,
  monthly: 1000,
};

export interface CandidatePattern {
  id: string;
  type: WinPatternType;
  label: string;
  indices: number[];
}

/**
 * Generates all possible winning patterns for an NxN bingo board:
 * rows, columns, both diagonals, four corners, and blackout.
 */
export function getWinPatterns(size: 3 | 4 | 5): CandidatePattern[] {
  const patterns: CandidatePattern[] = [];

  // Rows
  for (let r = 0; r < size; r++) {
    const indices: number[] = [];
    for (let c = 0; c < size; c++) {
      indices.push(r * size + c);
    }
    patterns.push({
      id: `row-${r}`,
      type: 'row',
      label: `Row ${r + 1} Bingo`,
      indices,
    });
  }

  // Columns
  for (let c = 0; c < size; c++) {
    const indices: number[] = [];
    for (let r = 0; r < size; r++) {
      indices.push(r * size + c);
    }
    patterns.push({
      id: `col-${c}`,
      type: 'col',
      label: `Column ${c + 1} Bingo`,
      indices,
    });
  }

  // Main diagonal (top-left to bottom-right)
  const mainDiag: number[] = [];
  for (let i = 0; i < size; i++) {
    mainDiag.push(i * size + i);
  }
  patterns.push({
    id: 'diag-main',
    type: 'diag-main',
    label: 'Diagonal Bingo',
    indices: mainDiag,
  });

  // Anti-diagonal (top-right to bottom-left)
  const antiDiag: number[] = [];
  for (let i = 0; i < size; i++) {
    antiDiag.push(i * size + (size - 1 - i));
  }
  patterns.push({
    id: 'diag-anti',
    type: 'diag-anti',
    label: 'Cross Diagonal Bingo',
    indices: antiDiag,
  });

  // Four Corners
  patterns.push({
    id: 'four-corners',
    type: 'four-corners',
    label: 'Four Corners',
    indices: [0, size - 1, size * (size - 1), size * size - 1],
  });

  // Blackout
  const allIndices = Array.from({ length: size * size }, (_, idx) => idx);
  patterns.push({
    id: 'blackout',
    type: 'blackout',
    label: 'Full Blackout!',
    indices: allIndices,
  });

  return patterns;
}

function getPatternBasePoints(type: WinPatternType, horizon: BoardHorizon): number {
  if (type === 'blackout') return BLACKOUT_XP[horizon];
  if (type === 'four-corners') return FOUR_CORNERS_XP[horizon];
  return BASE_LINE_XP[horizon];
}

/**
 * Evaluates all currently completed bingo patterns on a board.
 * Any winning line passing through a Boss / Gold square gets a 2x line multiplier.
 */
export function evaluateBoardWins(
  squares: BingoSquare[],
  size: 3 | 4 | 5,
  horizon: BoardHorizon
): BingoWin[] {
  if (squares.length !== size * size) return [];

  const patterns = getWinPatterns(size);
  const wins: BingoWin[] = [];

  for (const pattern of patterns) {
    const allComplete = pattern.indices.every((idx) => {
      const sq = squares[idx];
      return sq && (sq.completed || sq.isFreeSpace);
    });

    if (!allComplete) continue;

    const bossCount = pattern.indices.filter((idx) => squares[idx]?.isBoss).length;
    const hasBossMultiplier = bossCount > 0;
    const basePoints = getPatternBasePoints(pattern.type, horizon);
    const multiplier = hasBossMultiplier ? 2 : 1;

    wins.push({
      id: pattern.id,
      type: pattern.type,
      label: pattern.label,
      indices: pattern.indices,
      hasBossMultiplier,
      bossCount,
      basePoints,
      multiplier,
      totalPoints: basePoints * multiplier,
    });
  }

  return wins;
}

/**
 * Calculates square completion XP, 2x Hot speed bonus, and newly unlocked bingo wins.
 */
export function calculateCompletionReward(params: {
  square: BingoSquare;
  horizon: BoardHorizon;
  earnedSpeedBonus: boolean;
  newWins: BingoWin[];
}): {
  breakdown: ScoreBreakdownItem[];
  totalXp: number;
} {
  const { square, horizon, earnedSpeedBonus, newWins } = params;
  const breakdown: ScoreBreakdownItem[] = [];

  const baseSquare = BASE_SQUARE_XP[horizon] + (square.isBoss ? 25 : 0);
  breakdown.push({
    label: square.isBoss ? 'Boss Square Stamped' : 'Task Stamped',
    points: baseSquare,
    accent: square.isBoss ? 'boss' : 'ink',
  });

  if (earnedSpeedBonus) {
    // 2x speed bonus + extra speed XP
    const speedBonusXp = baseSquare + 25;
    breakdown.push({
      label: 'Hot 2× Speed Bonus',
      points: speedBonusXp,
      accent: 'hot',
    });
  }

  for (const win of newWins) {
    if (win.hasBossMultiplier) {
      breakdown.push({
        label: `${win.label} (2× Gold Line)`,
        points: win.totalPoints,
        accent: 'boss',
      });
    } else {
      breakdown.push({
        label: win.label,
        points: win.totalPoints,
        accent: 'sage',
      });
    }
  }

  const totalXp = breakdown.reduce((sum, item) => sum + item.points, 0);
  return { breakdown, totalXp };
}

/**
 * Returns the set of square indices belonging to at least one completed win pattern.
 */
export function getWinningSquareIndexSet(wins: BingoWin[]): Set<number> {
  const set = new Set<number>();
  for (const win of wins) {
    for (const idx of win.indices) {
      set.add(idx);
    }
  }
  return set;
}
