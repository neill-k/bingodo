import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE_BY_HORIZON,
  calculateCompletionReward,
  evaluateBoardWins,
  getWinningSquareIndexSet,
  getWinPatterns,
} from '../bingo';
import { BingoSquare, BoardHorizon } from '../../types/bingodo';

function makeSquare(index: number, overrides: Partial<BingoSquare> = {}): BingoSquare {
  return {
    id: `sq-${index}`,
    title: `Task ${index}`,
    completed: false,
    isHot: false,
    isBoss: false,
    difficulty: 'normal',
    stampAngle: 0,
    ...overrides,
  };
}

function makeBoard(
  size: 3 | 4 | 5,
  completedIndices: number[] = [],
  options: {
    bossIndices?: number[];
    freeSpaceIndex?: number;
    freeSpaceCompletedFlag?: boolean;
  } = {}
): BingoSquare[] {
  const completedSet = new Set(completedIndices);
  const bossSet = new Set(options.bossIndices ?? []);
  return Array.from({ length: size * size }, (_, idx) => {
    const isFree = options.freeSpaceIndex === idx;
    return makeSquare(idx, {
      title: isFree ? 'FREE SPACE' : `Task ${idx}`,
      completed: isFree
        ? (options.freeSpaceCompletedFlag ?? true)
        : completedSet.has(idx),
      isFreeSpace: isFree ? true : undefined,
      isBoss: bossSet.has(idx),
    });
  });
}

describe('getWinPatterns', () => {
  it('generates all 10 patterns for 3x3 daily boards', () => {
    const patterns = getWinPatterns(3);
    expect(patterns).toHaveLength(10); // 3 rows + 3 cols + 2 diags + four-corners + blackout
    expect(patterns.find((p) => p.id === 'row-0')?.indices).toEqual([0, 1, 2]);
    expect(patterns.find((p) => p.id === 'col-2')?.indices).toEqual([2, 5, 8]);
    expect(patterns.find((p) => p.id === 'diag-main')?.indices).toEqual([0, 4, 8]);
    expect(patterns.find((p) => p.id === 'diag-anti')?.indices).toEqual([2, 4, 6]);
    expect(patterns.find((p) => p.id === 'four-corners')?.indices).toEqual([0, 2, 6, 8]);
    expect(patterns.find((p) => p.id === 'blackout')?.indices).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('generates all 12 patterns for 4x4 weekly boards', () => {
    const patterns = getWinPatterns(4);
    expect(patterns).toHaveLength(12); // 4 rows + 4 cols + 2 diags + four-corners + blackout
    expect(patterns.find((p) => p.id === 'row-3')?.indices).toEqual([12, 13, 14, 15]);
    expect(patterns.find((p) => p.id === 'col-1')?.indices).toEqual([1, 5, 9, 13]);
    expect(patterns.find((p) => p.id === 'diag-main')?.indices).toEqual([0, 5, 10, 15]);
    expect(patterns.find((p) => p.id === 'diag-anti')?.indices).toEqual([3, 6, 9, 12]);
    expect(patterns.find((p) => p.id === 'four-corners')?.indices).toEqual([0, 3, 12, 15]);
    expect(patterns.find((p) => p.id === 'blackout')?.indices).toHaveLength(16);
  });

  it('generates all 14 patterns for 5x5 monthly boards', () => {
    const patterns = getWinPatterns(5);
    expect(patterns).toHaveLength(14); // 5 rows + 5 cols + 2 diags + four-corners + blackout
    expect(patterns.find((p) => p.id === 'row-2')?.indices).toEqual([10, 11, 12, 13, 14]);
    expect(patterns.find((p) => p.id === 'col-2')?.indices).toEqual([2, 7, 12, 17, 22]);
    expect(patterns.find((p) => p.id === 'diag-main')?.indices).toEqual([0, 6, 12, 18, 24]);
    expect(patterns.find((p) => p.id === 'diag-anti')?.indices).toEqual([4, 8, 12, 16, 20]);
    expect(patterns.find((p) => p.id === 'four-corners')?.indices).toEqual([0, 4, 20, 24]);
    expect(patterns.find((p) => p.id === 'blackout')?.indices).toHaveLength(25);
  });
});

describe('evaluateBoardWins', () => {
  it('returns empty array if square count does not match size * size', () => {
    const board = makeBoard(3, [0, 1, 2]).slice(0, 8);
    expect(evaluateBoardWins(board, 3, 'daily')).toEqual([]);
  });

  it('returns empty array when no winning pattern is complete', () => {
    const board = makeBoard(3, [0, 1, 4, 5]);
    expect(evaluateBoardWins(board, 3, 'daily')).toEqual([]);
  });

  describe.each<{
    horizon: BoardHorizon;
    size: 3 | 4 | 5;
    lineXp: number;
    cornersXp: number;
    blackoutXp: number;
    totalPatterns: number;
  }>([
    { horizon: 'daily', size: 3, lineXp: 80, cornersXp: 90, blackoutXp: 250, totalPatterns: 10 },
    { horizon: 'weekly', size: 4, lineXp: 150, cornersXp: 170, blackoutXp: 500, totalPatterns: 12 },
    { horizon: 'monthly', size: 5, lineXp: 260, cornersXp: 300, blackoutXp: 1000, totalPatterns: 14 },
  ])('$horizon $size×$size win detection', ({ horizon, size, lineXp, cornersXp, blackoutXp, totalPatterns }) => {
    it('detects every row win', () => {
      expect(BOARD_SIZE_BY_HORIZON[horizon]).toBe(size);
      for (let r = 0; r < size; r++) {
        const indices = Array.from({ length: size }, (_, c) => r * size + c);
        const wins = evaluateBoardWins(makeBoard(size, indices), size, horizon);
        expect(wins).toHaveLength(1);
        expect(wins[0]).toMatchObject({
          id: `row-${r}`,
          type: 'row',
          indices,
          basePoints: lineXp,
          multiplier: 1,
          totalPoints: lineXp,
          hasBossMultiplier: false,
          bossCount: 0,
        });
      }
    });

    it('detects every column win', () => {
      for (let c = 0; c < size; c++) {
        const indices = Array.from({ length: size }, (_, r) => r * size + c);
        const wins = evaluateBoardWins(makeBoard(size, indices), size, horizon);
        expect(wins).toHaveLength(1);
        expect(wins[0]).toMatchObject({
          id: `col-${c}`,
          type: 'col',
          indices,
          basePoints: lineXp,
          totalPoints: lineXp,
        });
      }
    });

    it('detects main diagonal win', () => {
      const indices = Array.from({ length: size }, (_, i) => i * size + i);
      const wins = evaluateBoardWins(makeBoard(size, indices), size, horizon);
      expect(wins).toHaveLength(1);
      expect(wins[0]).toMatchObject({
        id: 'diag-main',
        type: 'diag-main',
        indices,
        basePoints: lineXp,
        totalPoints: lineXp,
      });
    });

    it('detects anti-diagonal win', () => {
      const indices = Array.from({ length: size }, (_, i) => i * size + (size - 1 - i));
      const wins = evaluateBoardWins(makeBoard(size, indices), size, horizon);
      expect(wins).toHaveLength(1);
      expect(wins[0]).toMatchObject({
        id: 'diag-anti',
        type: 'diag-anti',
        indices,
        basePoints: lineXp,
        totalPoints: lineXp,
      });
    });

    it('detects four-corners win', () => {
      const corners = [0, size - 1, size * (size - 1), size * size - 1];
      const wins = evaluateBoardWins(makeBoard(size, corners), size, horizon);
      expect(wins).toHaveLength(1);
      expect(wins[0]).toMatchObject({
        id: 'four-corners',
        type: 'four-corners',
        indices: corners,
        basePoints: cornersXp,
        totalPoints: cornersXp,
      });
    });

    it('detects full blackout alongside all line and corner patterns', () => {
      const all = Array.from({ length: size * size }, (_, i) => i);
      const wins = evaluateBoardWins(makeBoard(size, all), size, horizon);
      expect(wins).toHaveLength(totalPatterns);
      const blackout = wins.find((w) => w.id === 'blackout');
      expect(blackout).toMatchObject({
        type: 'blackout',
        basePoints: blackoutXp,
        multiplier: 1,
        totalPoints: blackoutXp,
      });
    });
  });

  describe('5x5 center FREE space', () => {
    it('counts index 12 FREE space toward row-2, col-2, diag-main, and diag-anti', () => {
      const row2 = makeBoard(5, [10, 11, 13, 14], { freeSpaceIndex: 12 });
      expect(evaluateBoardWins(row2, 5, 'monthly').map((w) => w.id)).toEqual(['row-2']);

      const col2 = makeBoard(5, [2, 7, 17, 22], { freeSpaceIndex: 12 });
      expect(evaluateBoardWins(col2, 5, 'monthly').map((w) => w.id)).toEqual(['col-2']);

      const mainDiag = makeBoard(5, [0, 6, 18, 24], { freeSpaceIndex: 12 });
      expect(evaluateBoardWins(mainDiag, 5, 'monthly').map((w) => w.id)).toEqual(['diag-main']);

      const antiDiag = makeBoard(5, [4, 8, 16, 20], { freeSpaceIndex: 12 });
      expect(evaluateBoardWins(antiDiag, 5, 'monthly').map((w) => w.id)).toEqual(['diag-anti']);
    });

    it('counts isFreeSpace even if its completed boolean is false', () => {
      const board = makeBoard(5, [0, 6, 18, 24], {
        freeSpaceIndex: 12,
        freeSpaceCompletedFlag: false,
      });
      const wins = evaluateBoardWins(board, 5, 'monthly');
      expect(wins.map((w) => w.id)).toEqual(['diag-main']);
    });

    it('counts FREE space toward monthly blackout when the other 24 squares are completed', () => {
      const other24 = Array.from({ length: 25 }, (_, i) => i).filter((i) => i !== 12);
      const board = makeBoard(5, other24, { freeSpaceIndex: 12 });
      const wins = evaluateBoardWins(board, 5, 'monthly');
      expect(wins.some((w) => w.id === 'blackout')).toBe(true);
      expect(wins).toHaveLength(14);
    });
  });

  describe('Boss / Gold square 2x line multiplier', () => {
    it('doubles points for a line passing through a Boss square', () => {
      const board = makeBoard(3, [0, 4, 8], { bossIndices: [4] });
      const wins = evaluateBoardWins(board, 3, 'daily');
      expect(wins).toHaveLength(1);
      expect(wins[0]).toMatchObject({
        id: 'diag-main',
        hasBossMultiplier: true,
        bossCount: 1,
        basePoints: 80,
        multiplier: 2,
        totalPoints: 160,
      });
    });

    it('applies a 2x multiplier (not stacked) while tracking exact bossCount for multiple Boss squares on one line', () => {
      const board = makeBoard(4, [0, 5, 10, 15], { bossIndices: [5, 10] });
      const wins = evaluateBoardWins(board, 4, 'weekly');
      expect(wins).toHaveLength(1);
      expect(wins[0]).toMatchObject({
        id: 'diag-main',
        hasBossMultiplier: true,
        bossCount: 2,
        basePoints: 150,
        multiplier: 2,
        totalPoints: 300,
      });
    });

    it('does not multiply lines that do not contain a Boss square', () => {
      // Boss is at center (4), winning line is top row [0, 1, 2]
      const board = makeBoard(3, [0, 1, 2, 4], { bossIndices: [4] });
      const wins = evaluateBoardWins(board, 3, 'daily');
      expect(wins).toHaveLength(1);
      expect(wins[0]).toMatchObject({
        id: 'row-0',
        hasBossMultiplier: false,
        bossCount: 0,
        multiplier: 1,
        totalPoints: 80,
      });
    });

    it('doubles four-corners and blackout points when containing a Boss square', () => {
      const cornersBoard = makeBoard(5, [0, 4, 20, 24], { bossIndices: [24] });
      const cornerWins = evaluateBoardWins(cornersBoard, 5, 'monthly');
      expect(cornerWins[0]).toMatchObject({
        id: 'four-corners',
        hasBossMultiplier: true,
        basePoints: 300,
        multiplier: 2,
        totalPoints: 600,
      });

      const all = Array.from({ length: 9 }, (_, i) => i);
      const blackoutBoard = makeBoard(3, all, { bossIndices: [4] });
      const blackout = evaluateBoardWins(blackoutBoard, 3, 'daily').find((w) => w.id === 'blackout');
      expect(blackout).toMatchObject({
        hasBossMultiplier: true,
        basePoints: 250,
        multiplier: 2,
        totalPoints: 500,
      });
    });
  });
});

describe('calculateCompletionReward', () => {
  it('awards base task XP by horizon for a regular square without wins', () => {
    const square = makeSquare(0);
    expect(
      calculateCompletionReward({ square, horizon: 'daily', earnedSpeedBonus: false, newWins: [] })
    ).toEqual({
      breakdown: [{ label: 'Task Stamped', points: 20, accent: 'ink' }],
      totalXp: 20,
    });

    expect(
      calculateCompletionReward({ square, horizon: 'weekly', earnedSpeedBonus: false, newWins: [] }).totalXp
    ).toBe(35);

    expect(
      calculateCompletionReward({ square, horizon: 'monthly', earnedSpeedBonus: false, newWins: [] }).totalXp
    ).toBe(60);
  });

  it('adds +25 base XP for completing a Boss square', () => {
    const bossSquare = makeSquare(4, { isBoss: true });
    const reward = calculateCompletionReward({
      square: bossSquare,
      horizon: 'daily',
      earnedSpeedBonus: false,
      newWins: [],
    });

    expect(reward).toEqual({
      breakdown: [{ label: 'Boss Square Stamped', points: 45, accent: 'boss' }],
      totalXp: 45,
    });
  });

  it('awards Hot 2x speed bonus XP when completed before deadline', () => {
    const hotSquare = makeSquare(1, { isHot: true });
    const reward = calculateCompletionReward({
      square: hotSquare,
      horizon: 'daily',
      earnedSpeedBonus: true,
      newWins: [],
    });

    // Daily base = 20, Hot 2x Speed Bonus = baseSquare + 25 = 45, total = 65
    expect(reward.breakdown).toEqual([
      { label: 'Task Stamped', points: 20, accent: 'ink' },
      { label: 'Hot 2× Speed Bonus', points: 45, accent: 'hot' },
    ]);
    expect(reward.totalXp).toBe(65);
  });

  it('stacks Boss square bonus and Hot 2x speed bonus XP', () => {
    const hotBoss = makeSquare(4, { isBoss: true, isHot: true });
    const reward = calculateCompletionReward({
      square: hotBoss,
      horizon: 'weekly',
      earnedSpeedBonus: true,
      newWins: [],
    });

    // Weekly boss base = 35 + 25 = 60, speed bonus = 60 + 25 = 85, total = 145
    expect(reward.breakdown).toEqual([
      { label: 'Boss Square Stamped', points: 60, accent: 'boss' },
      { label: 'Hot 2× Speed Bonus', points: 85, accent: 'hot' },
    ]);
    expect(reward.totalXp).toBe(145);
  });

  it('does not award speed bonus XP when earnedSpeedBonus is false (cooled Hot square)', () => {
    const cooledHot = makeSquare(1, { isHot: true, cooledAt: Date.now() - 1000 });
    const reward = calculateCompletionReward({
      square: cooledHot,
      horizon: 'daily',
      earnedSpeedBonus: false,
      newWins: [],
    });
    expect(reward.breakdown).toHaveLength(1);
    expect(reward.totalXp).toBe(20);
  });

  it('includes normal and 2x Gold Line wins in breakdown and totalXp', () => {
    const board = makeBoard(3, [0, 1, 2, 4, 8], { bossIndices: [4] });
    const wins = evaluateBoardWins(board, 3, 'daily'); // row-0 (80) + diag-main (160, 2x boss)
    const square = makeSquare(0, { isHot: true });

    const reward = calculateCompletionReward({
      square,
      horizon: 'daily',
      earnedSpeedBonus: true,
      newWins: wins,
    });

    expect(reward.breakdown).toEqual([
      { label: 'Task Stamped', points: 20, accent: 'ink' },
      { label: 'Hot 2× Speed Bonus', points: 45, accent: 'hot' },
      { label: 'Row 1 Bingo', points: 80, accent: 'sage' },
      { label: 'Diagonal Bingo (2× Gold Line)', points: 160, accent: 'boss' },
    ]);
    expect(reward.totalXp).toBe(20 + 45 + 80 + 160);
  });
});

describe('getWinningSquareIndexSet', () => {
  it('returns the union of indices from all winning patterns', () => {
    const board = makeBoard(3, [0, 1, 2, 4, 8]);
    const wins = evaluateBoardWins(board, 3, 'daily');
    const winningIndices = getWinningSquareIndexSet(wins);
    expect([...winningIndices].sort((a, b) => a - b)).toEqual([0, 1, 2, 4, 8]);
  });

  it('returns an empty set when there are no wins', () => {
    expect(getWinningSquareIndexSet([]).size).toBe(0);
  });
});
