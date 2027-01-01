import { describe, expect, it } from 'vitest';
import {
  createFreeSpaceSquare,
  dealTasksIntoBoard,
  getCenterIndex,
  getCornerIndices,
  getKeyAnchorIndices,
  makeSquareFromDraft,
  smartPlaceSquares,
} from '../placement';
import { BingoSquare, DraftTaskInput } from '../../types/bingodo';

function makeTask(id: string, title: string, overrides: Partial<BingoSquare> = {}): BingoSquare {
  return {
    id,
    title,
    completed: false,
    isHot: false,
    isBoss: false,
    difficulty: 'normal',
    stampAngle: 0,
    ...overrides,
  };
}

describe('board geometry helpers', () => {
  it('returns accurate corner indices for 3x3, 4x4, and 5x5 boards', () => {
    expect(getCornerIndices(3)).toEqual([0, 2, 6, 8]);
    expect(getCornerIndices(4)).toEqual([0, 3, 12, 15]);
    expect(getCornerIndices(5)).toEqual([0, 4, 20, 24]);
  });

  it('returns center index for odd boards and null for 4x4', () => {
    expect(getCenterIndex(3)).toBe(4);
    expect(getCenterIndex(4)).toBeNull();
    expect(getCenterIndex(5)).toBe(12);
  });

  it('partitions every board cleanly into corners, key anchors, and optional 5x5 free space', () => {
    for (const size of [3, 4, 5] as const) {
      const corners = getCornerIndices(size);
      const anchors = getKeyAnchorIndices(size);
      const combined = [...corners, ...anchors, ...(size === 5 ? [12] : [])];
      expect(combined).toHaveLength(size * size);
      expect(new Set(combined).size).toBe(size * size);
      // Key anchors must never include corners
      for (const c of corners) {
        expect(anchors).not.toContain(c);
      }
    }
  });
});

describe('makeSquareFromDraft', () => {
  it('sets isHot only when both isHot and deadlineAt are provided', () => {
    const hotWithoutDeadline = makeSquareFromDraft({ title: 'Call mom', isHot: true }, 0);
    expect(hotWithoutDeadline.isHot).toBe(false);
    expect(hotWithoutDeadline.deadlineAt).toBeUndefined();

    const deadlineAt = Date.now() + 3600_000;
    const validHot = makeSquareFromDraft({ title: 'Submit report', isHot: true, deadlineAt }, 1);
    expect(validHot.isHot).toBe(true);
    expect(validHot.deadlineAt).toBe(deadlineAt);
    expect(validHot.hotDurationMs).toBeGreaterThanOrEqual(60_000);
  });

  it('defaults difficulty to hard for Boss drafts and normal otherwise', () => {
    const boss = makeSquareFromDraft({ title: 'File taxes', isBoss: true }, 0);
    expect(boss.difficulty).toBe('hard');

    const regular = makeSquareFromDraft({ title: 'Walk dog' }, 1);
    expect(regular.difficulty).toBe('normal');
  });
});

describe('smartPlaceSquares', () => {
  it('keeps corners approachable by placing easy/normal tasks in corners first (3x3)', () => {
    const tasks: BingoSquare[] = [
      makeTask('boss-1', 'File taxes', { isBoss: true, difficulty: 'hard' }),
      makeTask('hot-1', 'Send deck by 5pm', { isHot: true, deadlineAt: Date.now() + 3600_000 }),
      makeTask('hard-1', 'Refactor DB', { difficulty: 'hard' }),
      makeTask('easy-1', 'Water plants', { difficulty: 'easy', habitId: 'h1' }),
      makeTask('easy-2', 'Stretch 10m', { difficulty: 'easy' }),
      makeTask('norm-1', 'Reply to email', { difficulty: 'normal' }),
      makeTask('norm-2', 'Buy groceries', { difficulty: 'normal' }),
      makeTask('norm-3', 'Organize receipts and folders for the month', { difficulty: 'normal' }),
    ];

    const grid = smartPlaceSquares(tasks, 'daily', '2027-01-01');
    expect(grid).toHaveLength(9);

    // All 4 corners [0, 2, 6, 8] should be approachable non-boss, non-hot, non-hard tasks
    const corners = getCornerIndices(3).map((idx) => grid[idx]);
    for (const sq of corners) {
      expect(sq.isBoss).toBe(false);
      expect(sq.isHot).toBe(false);
      expect(sq.difficulty).not.toBe('hard');
    }
    // The top-scoring approachable task (easy + habit + short title) gets first corner
    expect(grid[0].id).toBe('easy-1');
    expect(grid[2].id).toBe('easy-2');
    // The least approachable regular task (long normal title) is left out of corners
    expect(corners.map((c) => c.id)).not.toContain('norm-3');
  });

  it('clusters Boss and Hot tasks along center and diagonals by priority (3x3)', () => {
    const tasks: BingoSquare[] = [
      makeTask('e1', 'Make bed', { difficulty: 'easy' }),
      makeTask('e2', 'Drink water', { difficulty: 'easy' }),
      makeTask('e3', 'Walk dog', { difficulty: 'easy' }),
      makeTask('e4', 'Floss', { difficulty: 'easy' }),
      makeTask('hot-only', 'Reply before 3pm', { isHot: true, deadlineAt: Date.now() + 3600_000 }),
      makeTask('boss-only', 'Deep clean garage', { isBoss: true, difficulty: 'hard' }),
      makeTask('boss-hot', 'Submit tax return', {
        isBoss: true,
        isHot: true,
        deadlineAt: Date.now() + 7200_000,
        difficulty: 'hard',
      }),
    ];

    const grid = smartPlaceSquares(tasks, 'daily', '2027-01-01');

    // Center (index 4) sits on both diagonals and gets highest priority (Boss + Hot)
    expect(grid[4].id).toBe('boss-hot');
    // Remaining Boss and Hot tasks occupy inner edge anchors [1, 3, 5, 7], never corners
    expect(grid[1].id).toBe('boss-only');
    expect(grid[3].id).toBe('hot-only');
  });

  it('clusters Boss and Hot tasks into the inner 2x2 diagonal core on Weekly 4x4 boards', () => {
    const regular = Array.from({ length: 6 }, (_, i) =>
      makeTask(`reg-${i}`, `Quick task ${i}`, { difficulty: 'easy' })
    );
    const keyTasks: BingoSquare[] = [
      makeTask('k-boss-hot', 'Quarterly audit', { isBoss: true, isHot: true, difficulty: 'hard' }),
      makeTask('k-boss-goal', 'Ship launch milestone', { isBoss: true, difficulty: 'hard', goalId: 'g1' }),
      makeTask('k-boss', 'Call insurance', { isBoss: true, difficulty: 'hard' }),
      makeTask('k-hot', 'Send invoice by 5pm', { isHot: true, deadlineAt: Date.now() + 3600_000 }),
    ];

    const grid = smartPlaceSquares([...regular, ...keyTasks], 'weekly', '2027-W01');
    expect(grid).toHaveLength(16);

    // Corners [0, 3, 12, 15] remain approachable regular tasks
    for (const cIdx of getCornerIndices(4)) {
      expect(grid[cIdx].id).toMatch(/^reg-/);
    }

    // Inner 2x2 [5, 6, 9, 10] holds all 4 key tasks in priority order
    expect(grid[5].id).toBe('k-boss-hot');
    expect(grid[6].id).toBe('k-boss-goal');
    expect(grid[9].id).toBe('k-boss');
    expect(grid[10].id).toBe('k-hot');
  });

  it('anchors Monthly 5x5 FREE SPACE at index 12 and hugs it with key tasks on both diagonals', () => {
    const regular = Array.from({ length: 8 }, (_, i) =>
      makeTask(`reg-${i}`, `Easy ${i}`, { difficulty: 'easy' })
    );
    const keyTasks: BingoSquare[] = [
      makeTask('b1', 'Boss 1', { isBoss: true, isHot: true, difficulty: 'hard' }),
      makeTask('b2', 'Boss 2', { isBoss: true, difficulty: 'hard' }),
      makeTask('b3', 'Boss 3', { isBoss: true, difficulty: 'hard' }),
      makeTask('h1', 'Hot 1', { isHot: true, deadlineAt: Date.now() + 3600_000 }),
      makeTask('h2', 'Hot 2', { isHot: true, deadlineAt: Date.now() + 3600_000 }),
    ];

    const grid = smartPlaceSquares([...regular, ...keyTasks], 'monthly', '2027-01');
    expect(grid).toHaveLength(25);

    // Index 12 is always FREE SPACE
    expect(grid[12].isFreeSpace).toBe(true);
    expect(grid[12].title).toBe('FREE SPACE');
    expect(grid[12].completed).toBe(true);
    expect(grid[12].id).toBe('free-2027-01');

    // Corners [0, 4, 20, 24] are approachable regular tasks
    for (const cIdx of getCornerIndices(5)) {
      expect(grid[cIdx].id).toMatch(/^reg-/);
    }

    // Top 4 key tasks occupy the inner diagonal ring [6, 8, 16, 18]
    expect([grid[6].id, grid[8].id, grid[16].id, grid[18].id]).toEqual(['b1', 'b2', 'b3', 'h1']);
    // 5th key task goes to the inner cross [7, 11, 13, 17]
    expect(grid[7].id).toBe('h2');
  });

  it('reuses an existing FREE SPACE square when provided for Monthly 5x5', () => {
    const customFree = createFreeSpaceSquare('2027-01');
    customFree.notes = 'Custom preserved note';

    const grid = smartPlaceSquares([customFree, makeTask('t1', 'Read book')], 'monthly', '2027-01');
    expect(grid[12]).toBe(customFree);
    expect(grid[12].notes).toBe('Custom preserved note');
  });

  it('fills unused slots with blank placeholders and skips empty-title tasks', () => {
    const tasks = [
      makeTask('blank', '   '),
      makeTask('real', 'Walk dog', { difficulty: 'easy' }),
    ];
    const grid = smartPlaceSquares(tasks, 'daily', '2027-01-01');
    expect(grid).toHaveLength(9);
    const nonEmpty = grid.filter((sq) => sq.title.trim().length > 0);
    expect(nonEmpty).toHaveLength(1);
    expect(nonEmpty[0].id).toBe('real');
    expect(grid.filter((sq) => sq.title === '')).toHaveLength(8);
  });

  it('spills overflow key tasks into corners only when all non-corner anchors are filled', () => {
    // 3x3 has 5 non-corner anchors [4, 1, 3, 5, 7]; 7 Boss tasks must spill 2 into corners
    const sevenBosses = Array.from({ length: 7 }, (_, i) =>
      makeTask(`boss-${i}`, `Boss ${i}`, { isBoss: true, difficulty: 'hard' })
    );
    const grid = smartPlaceSquares(sevenBosses, 'daily', '2027-01-01');
    const placedIds = grid.filter((sq) => sq.title !== '').map((sq) => sq.id);
    expect(placedIds).toHaveLength(7);
    // All 5 key anchors are occupied by bosses first
    for (const anchorIdx of getKeyAnchorIndices(3)) {
      expect(grid[anchorIdx].isBoss).toBe(true);
    }
  });
});

describe('dealTasksIntoBoard', () => {
  it('preserves completed squares in their exact indices while smart-placing open and new tasks', () => {
    const existing = smartPlaceSquares(
      [
        makeTask('done-corner', 'Morning walk', { completed: true, completedAt: 1000, difficulty: 'easy' }),
        makeTask('done-center', 'Finish taxes', { completed: true, completedAt: 2000, isBoss: true, difficulty: 'hard' }),
        makeTask('open-existing', 'Water plants', { difficulty: 'easy' }),
      ],
      'daily',
      '2027-01-01'
    );

    const doneCornerIndex = existing.findIndex((s) => s.id === 'done-corner');
    const doneCenterIndex = existing.findIndex((s) => s.id === 'done-center');
    expect(doneCornerIndex).toBe(0);
    expect(doneCenterIndex).toBe(4);

    const newDrafts: DraftTaskInput[] = [
      { title: 'Dentist appointment', isBoss: true, difficulty: 'hard' },
      { title: 'Reply to email', difficulty: 'easy' },
      { title: 'Send report by 5pm', isHot: true, deadlineAt: Date.now() + 3600_000 },
    ];

    const updated = dealTasksIntoBoard(existing, newDrafts, 'daily', '2027-01-01', false);

    // Completed squares remain at their exact original positions
    expect(updated[doneCornerIndex].id).toBe('done-corner');
    expect(updated[doneCornerIndex].completed).toBe(true);
    expect(updated[doneCenterIndex].id).toBe('done-center');
    expect(updated[doneCenterIndex].completed).toBe(true);

    // Existing open task is retained alongside the 3 newly dealt tasks
    const titles = updated.filter((s) => s.title.trim().length > 0).map((s) => s.title);
    expect(titles).toContain('Water plants');
    expect(titles).toContain('Dentist appointment');
    expect(titles).toContain('Reply to email');
    expect(titles).toContain('Send report by 5pm');

    // Newly dealt Boss & Hot tasks land in open anchors [1, 3, 5, 7], not open corners [2, 6, 8]
    const dentistIdx = updated.findIndex((s) => s.title === 'Dentist appointment');
    const hotIdx = updated.findIndex((s) => s.title === 'Send report by 5pm');
    expect([1, 3, 5, 7]).toContain(dentistIdx);
    expect([1, 3, 5, 7]).toContain(hotIdx);

    // Approachable tasks land in open corners [2, 6, 8]
    const plantsIdx = updated.findIndex((s) => s.title === 'Water plants');
    const emailIdx = updated.findIndex((s) => s.title === 'Reply to email');
    expect([2, 6, 8]).toContain(plantsIdx);
    expect([2, 6, 8]).toContain(emailIdx);
  });

  it('replaces existing open squares when replaceOpenSquares is true while preserving completed squares', () => {
    const existing = smartPlaceSquares(
      [
        makeTask('done-1', 'Already done', { completed: true, completedAt: 1000, difficulty: 'easy' }),
        makeTask('old-open', 'Discard me', { difficulty: 'normal' }),
      ],
      'daily',
      '2027-01-01'
    );
    const doneIdx = existing.findIndex((s) => s.id === 'done-1');

    const updated = dealTasksIntoBoard(
      existing,
      [{ title: 'Fresh task', difficulty: 'easy' }],
      'daily',
      '2027-01-01',
      true
    );

    expect(updated[doneIdx].id).toBe('done-1');
    expect(updated[doneIdx].completed).toBe(true);
    expect(updated.some((s) => s.title === 'Discard me')).toBe(false);
    expect(updated.some((s) => s.title === 'Fresh task')).toBe(true);
  });

  it('preserves Monthly 5x5 FREE SPACE at index 12 alongside completed squares', () => {
    const existing = smartPlaceSquares(
      [makeTask('done-m', 'Completed monthly milestone', { completed: true, completedAt: 5000, isBoss: true })],
      'monthly',
      '2027-01'
    );
    const doneIdx = existing.findIndex((s) => s.id === 'done-m');
    expect(existing[12].isFreeSpace).toBe(true);

    const updated = dealTasksIntoBoard(
      existing,
      [
        { title: 'New monthly boss', isBoss: true },
        { title: 'Easy monthly win', difficulty: 'easy' },
      ],
      'monthly',
      '2027-01'
    );

    expect(updated).toHaveLength(25);
    expect(updated[12].isFreeSpace).toBe(true);
    expect(updated[doneIdx].id).toBe('done-m');
    expect(updated[doneIdx].completed).toBe(true);
    expect(updated.some((s) => s.title === 'New monthly boss')).toBe(true);
    expect(updated.some((s) => s.title === 'Easy monthly win')).toBe(true);
  });

  it('performs clean smart placement when board has no completed user tasks (only FREE space on monthly)', () => {
    const existing = smartPlaceSquares(
      [makeTask('open-1', 'Existing task', { difficulty: 'easy' })],
      'monthly',
      '2027-01'
    );
    // Only index 12 FREE SPACE is completed
    const updated = dealTasksIntoBoard(
      existing,
      [{ title: 'Big Boss Project', isBoss: true }],
      'monthly',
      '2027-01',
      false
    );

    expect(updated[12].isFreeSpace).toBe(true);
    // Boss task should be placed on the prime inner diagonal slot 6
    expect(updated[6].title).toBe('Big Boss Project');
    // Approachable existing task stays in corner 0
    expect(updated[0].title).toBe('Existing task');
  });

  it('prioritizes new drafts on a full board and displaces unlinked normal tasks before Boss/Hot/linked tasks', () => {
    const fullExisting = smartPlaceSquares(
      [
        makeTask('keep-boss', 'Existing Boss', { isBoss: true, difficulty: 'hard' }),
        makeTask('keep-hot', 'Existing Hot', { isHot: true, deadlineAt: Date.now() + 3600_000 }),
        makeTask('keep-goal', 'Linked Milestone', { goalId: 'g1', milestoneId: 'm1' }),
        makeTask('keep-habit', 'Linked Habit', { habitId: 'h1', difficulty: 'easy' }),
        makeTask('drop-1', 'Unlinked Normal 1', { difficulty: 'normal' }),
        makeTask('drop-2', 'Unlinked Normal 2', { difficulty: 'normal' }),
        makeTask('drop-3', 'Unlinked Normal 3', { difficulty: 'easy' }),
        makeTask('drop-4', 'Unlinked Normal 4', { difficulty: 'easy' }),
        makeTask('drop-5', 'Unlinked Normal 5', { difficulty: 'normal' }),
      ],
      'daily',
      '2027-01-01'
    );

    const newDrafts: DraftTaskInput[] = [
      { title: 'New Scan Task A' },
      { title: 'New Scan Task B', isBoss: true },
      { title: 'New Scan Task C', habitId: 'h2' },
    ];

    const updated = dealTasksIntoBoard(fullExisting, newDrafts, 'daily', '2027-01-01', false);
    const titles = updated.map((s) => s.title);

    // All 3 newly dealt tasks must land on the board
    expect(titles).toContain('New Scan Task A');
    expect(titles).toContain('New Scan Task B');
    expect(titles).toContain('New Scan Task C');

    // High-retention existing squares (Boss, Hot, Goal, Habit) are kept
    expect(titles).toContain('Existing Boss');
    expect(titles).toContain('Existing Hot');
    expect(titles).toContain('Linked Milestone');
    expect(titles).toContain('Linked Habit');

    // Only unlinked normal open tasks were displaced (2 kept out of 5)
    const remainingUnlinked = titles.filter((t) => t.startsWith('Unlinked Normal'));
    expect(remainingUnlinked).toHaveLength(2);
  });

  it('preserves completed squares and high-retention open squares when dealing onto a full board with stamps', () => {
    const fullWithStamps = smartPlaceSquares(
      [
        makeTask('done-0', 'Stamped Task 1', { completed: true, completedAt: 1000, difficulty: 'easy' }),
        makeTask('done-1', 'Stamped Task 2', { completed: true, completedAt: 2000, difficulty: 'easy' }),
        makeTask('open-boss', 'Open Boss', { isBoss: true, difficulty: 'hard' }),
        makeTask('open-hot', 'Open Hot', { isHot: true, deadlineAt: Date.now() + 3600_000 }),
        makeTask('open-goal', 'Open Goal', { goalId: 'g1', milestoneId: 'm1' }),
        makeTask('open-habit', 'Open Habit', { habitId: 'h1', difficulty: 'easy' }),
        makeTask('open-plain-1', 'Plain 1', { difficulty: 'normal' }),
        makeTask('open-plain-2', 'Plain 2', { difficulty: 'normal' }),
        makeTask('open-plain-3', 'Plain 3', { difficulty: 'normal' }),
      ],
      'daily',
      '2027-01-01'
    );

    const done0Idx = fullWithStamps.findIndex((s) => s.id === 'done-0');
    const done1Idx = fullWithStamps.findIndex((s) => s.id === 'done-1');

    const updated = dealTasksIntoBoard(
      fullWithStamps,
      [
        { title: 'Brand New Milestone', isBoss: true, goalId: 'g2', milestoneId: 'm2' },
        { title: 'Brand New Habit', habitId: 'h2' },
      ],
      'daily',
      '2027-01-01',
      false
    );

    // Completed squares stay anchored at exact indices
    expect(updated[done0Idx].id).toBe('done-0');
    expect(updated[done1Idx].id).toBe('done-1');

    const titles = updated.map((s) => s.title);
    expect(titles).toContain('Brand New Milestone');
    expect(titles).toContain('Brand New Habit');
    expect(titles).toContain('Open Boss');
    expect(titles).toContain('Open Hot');
    expect(titles).toContain('Open Goal');
    expect(titles).toContain('Open Habit');
    // 2 of the 3 plain unlinked tasks were displaced
    expect(titles.filter((t) => t.startsWith('Plain '))).toHaveLength(1);
  });

  it('leaves a 100% stamped board untouched when dealing new drafts', () => {
    const allCompleted = smartPlaceSquares(
      Array.from({ length: 9 }, (_, i) =>
        makeTask(`done-${i}`, `Completed ${i}`, { completed: true, completedAt: 1000 + i })
      ),
      'daily',
      '2027-01-01'
    );

    const updated = dealTasksIntoBoard(
      allCompleted,
      [{ title: 'Should Not Overwrite', isBoss: true }],
      'daily',
      '2027-01-01',
      false
    );

    expect(updated.map((s) => s.id)).toEqual(allCompleted.map((s) => s.id));
    expect(updated.some((s) => s.title === 'Should Not Overwrite')).toBe(false);
  });
});

