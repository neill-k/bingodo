import { BingoSquare, BoardHorizon, DraftTaskInput } from '../types/bingodo';
import { deterministicAngle } from '../utils/dateUtils';
import { BOARD_SIZE_BY_HORIZON } from './bingo';

export function getCornerIndices(size: 3 | 4 | 5): number[] {
  return [0, size - 1, size * (size - 1), size * size - 1];
}

export function getCenterIndex(size: 3 | 4 | 5): number | null {
  if (size === 3) return 4;
  if (size === 5) return 12;
  return null;
}

/**
 * Priority slots for key urgent (Hot) or tough (Boss / Gold) tasks:
 * clusters them along the center & main diagonals while keeping corners approachable.
 */
export function getKeyAnchorIndices(size: 3 | 4 | 5): number[] {
  if (size === 3) {
    // Center is on both diagonals; edges next; corners stay approachable
    return [4, 1, 3, 5, 7];
  }
  if (size === 4) {
    // Inner 2x2 sits on BOTH diagonals and the center of the board!
    return [5, 6, 9, 10, 1, 2, 4, 7, 8, 11, 13, 14];
  }
  // 5x5: index 12 is FREE space; inner diagonal ring [6, 8, 16, 18] hugs center on both diagonals,
  // then inner cross [7, 11, 13, 17], then remaining non-corner slots.
  return [6, 8, 16, 18, 7, 11, 13, 17, 1, 2, 3, 5, 9, 10, 14, 15, 19, 21, 22, 23];
}

export function createFreeSpaceSquare(periodKey: string): BingoSquare {
  return {
    id: `free-${periodKey}`,
    title: 'FREE SPACE',
    notes: 'Classic monthly center bonus',
    completed: true,
    completedAt: Date.now(),
    isFreeSpace: true,
    isHot: false,
    isBoss: false,
    difficulty: 'easy',
    stampAngle: -4,
  };
}

export function createEmptyPlaceholderSquare(index: number, horizon: BoardHorizon): BingoSquare {
  const id = `open-${horizon}-${index}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    title: '',
    completed: false,
    isHot: false,
    isBoss: false,
    difficulty: 'normal',
    stampAngle: deterministicAngle(id),
  };
}

export function makeSquareFromDraft(draft: DraftTaskInput, indexSeed: number): BingoSquare {
  const id = `sq-${Date.now().toString(36)}-${indexSeed}-${Math.random().toString(36).slice(2, 6)}`;
  const isBoss = Boolean(draft.isBoss);
  const isHot = Boolean(draft.isHot && draft.deadlineAt);
  const difficulty = draft.difficulty ?? (isBoss ? 'hard' : 'normal');
  return {
    id,
    title: draft.title.trim(),
    notes: draft.notes?.trim() || undefined,
    completed: false,
    isHot,
    deadlineAt: isHot ? draft.deadlineAt : undefined,
    hotDurationMs: isHot ? draft.hotDurationMs ?? Math.max(60_000, (draft.deadlineAt ?? Date.now()) - Date.now()) : undefined,
    isBoss,
    difficulty,
    habitId: draft.habitId,
    goalId: draft.goalId,
    milestoneId: draft.milestoneId,
    stampAngle: deterministicAngle(id + draft.title),
  };
}

function getApproachabilityScore(sq: BingoSquare): number {
  // Higher = more approachable for corners
  let score = 0;
  if (!sq.isBoss) score += 30;
  if (!sq.isHot) score += 20;
  if (sq.difficulty === 'easy') score += 25;
  else if (sq.difficulty === 'normal') score += 10;
  if (sq.habitId) score += 10;
  if (sq.title.length > 0 && sq.title.length <= 22) score += 5;
  return score;
}

function getKeyPriorityScore(sq: BingoSquare): number {
  // Higher = should sit closer to center / diagonals
  let score = 0;
  if (sq.isBoss && sq.isHot) score += 100;
  else if (sq.isBoss) score += 70;
  else if (sq.isHot) score += 55;
  if (sq.difficulty === 'hard') score += 20;
  if (sq.goalId) score += 10;
  return score;
}

/**
 * Smart auto-placement:
 * 1. Anchors the Monthly 5x5 center FREE space at index 12.
 * 2. Places approachable (non-boss, non-hot, easy/habit) tasks on the 4 corners.
 * 3. Clusters key urgent (Hot) or hard (Boss/Gold) tasks along the center & diagonals.
 * 4. Fills remaining non-corner slots smoothly.
 */
export function smartPlaceSquares(
  tasks: BingoSquare[],
  horizon: BoardHorizon,
  periodKey: string
): BingoSquare[] {
  const size = BOARD_SIZE_BY_HORIZON[horizon];
  const totalSlots = size * size;
  const grid: (BingoSquare | null)[] = Array(totalSlots).fill(null);

  const freeIndex = horizon === 'monthly' ? 12 : -1;
  if (freeIndex >= 0) {
    const existingFree = tasks.find((t) => t.isFreeSpace);
    grid[freeIndex] = existingFree ?? createFreeSpaceSquare(periodKey);
  }

  const playable = tasks.filter((t) => !t.isFreeSpace && t.title.trim().length > 0).slice(0, freeIndex >= 0 ? totalSlots - 1 : totalSlots);

  const corners = getCornerIndices(size);
  const keyAnchors = getKeyAnchorIndices(size);

  // Separate key tasks (Hot or Boss or Hard) from approachable/normal tasks
  const keyTasks = playable
    .filter((t) => t.isBoss || t.isHot || t.difficulty === 'hard')
    .sort((a, b) => getKeyPriorityScore(b) - getKeyPriorityScore(a));

  const regularTasks = playable
    .filter((t) => !t.isBoss && !t.isHot && t.difficulty !== 'hard')
    .sort((a, b) => getApproachabilityScore(b) - getApproachabilityScore(a));

  // Step 1: Put approachable regular tasks into corners first so corners stay inviting
  const remainingRegular: BingoSquare[] = [];
  let cornerCursor = 0;
  for (const task of regularTasks) {
    if (cornerCursor < corners.length) {
      grid[corners[cornerCursor]] = task;
      cornerCursor += 1;
    } else {
      remainingRegular.push(task);
    }
  }

  // Step 2: Cluster key urgent / Boss tasks on center & diagonal anchors
  const overflowKeys: BingoSquare[] = [];
  let anchorCursor = 0;
  for (const task of keyTasks) {
    while (anchorCursor < keyAnchors.length && grid[keyAnchors[anchorCursor]] !== null) {
      anchorCursor += 1;
    }
    if (anchorCursor < keyAnchors.length) {
      grid[keyAnchors[anchorCursor]] = task;
      anchorCursor += 1;
    } else {
      overflowKeys.push(task);
    }
  }

  // Step 3: Fill remaining open slots (starting with inner anchors, then any empty corners)
  const remainingPool = [...remainingRegular, ...overflowKeys];
  const fillOrder = [...keyAnchors, ...corners];
  let poolIdx = 0;
  for (const slot of fillOrder) {
    if (poolIdx >= remainingPool.length) break;
    if (grid[slot] === null) {
      grid[slot] = remainingPool[poolIdx];
      poolIdx += 1;
    }
  }

  // Step 4: Fill any leftover empty slots with blank placeholders
  return grid.map((cell, idx) => cell ?? createEmptyPlaceholderSquare(idx, horizon));
}

function getOpenRetentionScore(sq: BingoSquare): number {
  // Higher = keep longer when open slots overflow; 0 = unlinked non-Boss non-Hot (displaced first)
  let score = 0;
  if (sq.isBoss) score += 40;
  if (sq.isHot) score += 30;
  if (sq.goalId || sq.milestoneId) score += 25;
  if (sq.habitId) score += 15;
  return score;
}

function selectOpenSquaresForCapacity(
  newSquares: BingoSquare[],
  keptOpenTasks: BingoSquare[],
  capacity: number
): BingoSquare[] {
  if (capacity <= 0) return [];
  const validNew = newSquares
    .filter((s) => !s.isFreeSpace && s.title.trim().length > 0)
    .slice(0, capacity);
  const remaining = capacity - validNew.length;
  if (remaining <= 0) return validNew;
  if (keptOpenTasks.length <= remaining) {
    return [...validNew, ...keptOpenTasks];
  }

  // Displace unlinked non-Boss non-Hot open squares first (lowest retention score dropped first)
  const retainedOpen = keptOpenTasks
    .map((sq, idx) => ({ sq, idx, score: getOpenRetentionScore(sq) }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
    .slice(0, remaining)
    .map((entry) => entry.sq);

  return [...validNew, ...retainedOpen];
}

/**
 * Deals new draft tasks onto an existing board:
 * preserves completed squares and free space in place, prioritizes new drafts over
 * existing open tasks when full (displacing unlinked non-Boss non-Hot open squares first),
 * and smartly places open tasks into open slots.
 */
export function dealTasksIntoBoard(
  existingSquares: BingoSquare[],
  newDrafts: DraftTaskInput[],
  horizon: BoardHorizon,
  periodKey: string,
  replaceOpenSquares: boolean = false
): BingoSquare[] {
  const size = BOARD_SIZE_BY_HORIZON[horizon];
  const totalSlots = size * size;
  const newSquares = newDrafts.map((d, i) => makeSquareFromDraft(d, i));

  // If board has no completed real tasks, do a clean smart placement of everything
  const hasCompletedUserTasks = existingSquares.some((s) => s.completed && !s.isFreeSpace);
  if (!hasCompletedUserTasks) {
    const existingFree =
      horizon === 'monthly' ? existingSquares.find((s) => s.isFreeSpace) : undefined;
    const existingOpen = replaceOpenSquares
      ? []
      : existingSquares.filter((s) => !s.isFreeSpace && s.title.trim().length > 0);
    const maxPlayable = horizon === 'monthly' ? totalSlots - 1 : totalSlots;
    const selected = selectOpenSquaresForCapacity(newSquares, existingOpen, maxPlayable);
    return smartPlaceSquares(
      existingFree ? [existingFree, ...selected] : selected,
      horizon,
      periodKey
    );
  }

  // Preserve completed squares and free space in their exact positions; smart-fill open slots
  const result = existingSquares.slice(0, totalSlots);
  const openIndices: number[] = [];
  const keptOpenTasks: BingoSquare[] = [];

  for (let i = 0; i < totalSlots; i++) {
    const sq = result[i];
    if (!sq) {
      openIndices.push(i);
    } else if (sq.isFreeSpace || sq.completed) {
      continue;
    } else {
      openIndices.push(i);
      if (!replaceOpenSquares && sq.title.trim().length > 0) {
        keptOpenTasks.push(sq);
      }
    }
  }

  const combined = selectOpenSquaresForCapacity(newSquares, keptOpenTasks, openIndices.length);
  const cornerSet = new Set(getCornerIndices(size));
  const anchorOrder = getKeyAnchorIndices(size);

  const openCorners = openIndices.filter((i) => cornerSet.has(i));
  const openAnchors = anchorOrder.filter((i) => openIndices.includes(i));

  const keyTasks = combined
    .filter((t) => t.isBoss || t.isHot || t.difficulty === 'hard')
    .sort((a, b) => getKeyPriorityScore(b) - getKeyPriorityScore(a));
  const regularTasks = combined
    .filter((t) => !t.isBoss && !t.isHot && t.difficulty !== 'hard')
    .sort((a, b) => getApproachabilityScore(b) - getApproachabilityScore(a));

  const placedIndices = new Set<number>();

  // Approachable -> open corners first
  const restRegular: BingoSquare[] = [];
  for (const t of regularTasks) {
    const slot = openCorners.find((idx) => !placedIndices.has(idx));
    if (slot !== undefined) {
      result[slot] = t;
      placedIndices.add(slot);
    } else {
      restRegular.push(t);
    }
  }

  // Key -> open center/diagonal anchors first
  const restKey: BingoSquare[] = [];
  for (const t of keyTasks) {
    const slot = openAnchors.find((idx) => !placedIndices.has(idx));
    if (slot !== undefined) {
      result[slot] = t;
      placedIndices.add(slot);
    } else {
      restKey.push(t);
    }
  }

  // Remaining open slots
  const rest = [...restRegular, ...restKey];
  const remainingSlots = [...openAnchors, ...openCorners].filter((idx) => !placedIndices.has(idx));
  for (let i = 0; i < remainingSlots.length; i++) {
    const slot = remainingSlots[i];
    result[slot] = rest[i] ?? createEmptyPlaceholderSquare(slot, horizon);
  }

  return result;
}
