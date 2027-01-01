import { describe, expect, it } from 'vitest';
import { parseDeadlineClue, parseHandwrittenList } from '../../utils/ocrParser';

// Fixed reference timestamp: Friday, Jan 1, 2027 at 10:00:00 local time
const NOW = new Date(2027, 0, 1, 10, 0, 0, 0);

describe('parseDeadlineClue', () => {
  it('parses "by 5pm" to 17:00 on the same day when earlier in the day', () => {
    const result = parseDeadlineClue('Send proposal by 5pm', NOW);
    expect(result).not.toBeNull();
    const expected = new Date(2027, 0, 1, 17, 0, 0, 0).getTime();
    expect(result!.deadlineAt).toBe(expected);
    expect(result!.hotDurationMs).toBe(7 * 3600_000);
    expect(result!.clue.toLowerCase()).toBe('by 5pm');
    expect(result!.label).toMatch(/^by 5\s*PM$/i);
  });

  it('parses "before 3:30pm" with minutes preserved', () => {
    const result = parseDeadlineClue('Call client before 3:30pm', NOW);
    expect(result).not.toBeNull();
    const expected = new Date(2027, 0, 1, 15, 30, 0, 0).getTime();
    expect(result!.deadlineAt).toBe(expected);
    expect(result!.hotDurationMs).toBe(5.5 * 3600_000);
    expect(result!.clue.toLowerCase()).toBe('before 3:30pm');
    expect(result!.label).toMatch(/^by 3:30\s*PM$/i);
  });

  it('parses relative durations "in 45m" and "in 2h"', () => {
    const mins = parseDeadlineClue('Check laundry in 45m', NOW);
    expect(mins).not.toBeNull();
    expect(mins!.hotDurationMs).toBe(45 * 60_000);
    expect(mins!.deadlineAt).toBe(NOW.getTime() + 45 * 60_000);
    expect(mins!.label).toBe('in 45m');
    expect(mins!.clue).toBe('in 45m');

    const hrs = parseDeadlineClue('Ship hotfix in 2h', NOW);
    expect(hrs).not.toBeNull();
    expect(hrs!.hotDurationMs).toBe(2 * 3600_000);
    expect(hrs!.deadlineAt).toBe(NOW.getTime() + 2 * 3600_000);
    expect(hrs!.label).toBe('in 2h');
    expect(hrs!.clue).toBe('in 2h');
  });

  it('parses decimal hours and 24-hour clock times', () => {
    const decimal = parseDeadlineClue('Review PR within 1.5 hours', NOW);
    expect(decimal).not.toBeNull();
    expect(decimal!.hotDurationMs).toBe(90 * 60_000);
    expect(decimal!.label).toBe('in 1.5h');

    const clock24 = parseDeadlineClue('Submit build by 14:30', NOW);
    expect(clock24).not.toBeNull();
    expect(clock24!.deadlineAt).toBe(new Date(2027, 0, 1, 14, 30, 0, 0).getTime());
  });

  it('rolls a past clock time forward to the next day', () => {
    // 9am is already past 10am NOW
    const result = parseDeadlineClue('Drop off package by 9am', NOW);
    expect(result).not.toBeNull();
    expect(result!.deadlineAt).toBe(new Date(2027, 0, 2, 9, 0, 0, 0).getTime());
  });

  it('handles 12pm (noon) and 12am (midnight) correctly', () => {
    const noon = parseDeadlineClue('Order lunch by 12pm', NOW);
    expect(noon!.deadlineAt).toBe(new Date(2027, 0, 1, 12, 0, 0, 0).getTime());

    const midnight = parseDeadlineClue('Submit form by 12am', NOW);
    expect(midnight!.deadlineAt).toBe(new Date(2027, 0, 2, 0, 0, 0, 0).getTime());
  });

  it('returns null when no deadline clue is present', () => {
    expect(parseDeadlineClue('Buy fresh coffee beans', NOW)).toBeNull();
  });
});

describe('parseHandwrittenList', () => {
  it('returns an empty array for empty or whitespace-only input', () => {
    expect(parseHandwrittenList('', NOW)).toEqual([]);
    expect(parseHandwrittenList('   \n\t\n  ', NOW)).toEqual([]);
  });

  it('splits common bullet styles (-, •, 1., [ ]) and strips markers from titles', () => {
    const input = [
      '- Buy groceries',
      '• Water plants',
      '1. Pick up dry cleaning',
      '2) Pack gym bag',
      '[ ] Reply to Sarah',
      '[x] Make bed',
    ].join('\n');

    const chips = parseHandwrittenList(input, NOW);
    expect(chips.map((c) => c.title)).toEqual([
      'Buy groceries',
      'Water plants',
      'Pick up dry cleaning',
      'Pack gym bag',
      'Reply to Sarah',
      'Make bed',
    ]);
    expect(chips[0].rawLine).toBe('- Buy groceries');
  });

  it('ignores common list header lines', () => {
    const input = [
      'TODO:',
      'To-Do List',
      "Today's list",
      'Tasks:',
      'This week',
      'Monthly Goals:',
      '- Walk the dog',
      '• Read 20 pages',
    ].join('\n');

    const chips = parseHandwrittenList(input, NOW);
    expect(chips).toHaveLength(2);
    expect(chips.map((c) => c.title)).toEqual(['Walk the dog', 'Read 20 pages']);
  });

  it('marks tasks with inline times ("by 5pm", "before 3:30pm", "in 45m", "in 2h") as Hot', () => {
    const input = [
      '- Email landlord by 5pm',
      '• Prep demo before 3:30pm',
      '1. Take bread out of oven in 45m',
      '[ ] Push release in 2h',
    ].join('\n');

    const chips = parseHandwrittenList(input, NOW);
    expect(chips).toHaveLength(4);

    for (const chip of chips) {
      expect(chip.isHot).toBe(true);
      expect(chip.deadlineAt).toBeDefined();
      expect(chip.hotDurationMs).toBeGreaterThan(0);
    }

    expect(chips[0].deadlineAt).toBe(new Date(2027, 0, 1, 17, 0, 0, 0).getTime());
    expect(chips[1].deadlineAt).toBe(new Date(2027, 0, 1, 15, 30, 0, 0).getTime());
    expect(chips[2].hotDurationMs).toBe(45 * 60_000);
    expect(chips[2].deadlineLabel).toBe('in 45m');
    expect(chips[3].hotDurationMs).toBe(2 * 3600_000);
    expect(chips[3].deadlineLabel).toBe('in 2h');
  });

  it('interprets exclamation marks (!, !!, !!!) into Hot priority and Boss difficulty', () => {
    const input = [
      '- Call mom!',
      '- Confirm flight!!',
      '- Finish board memo!!!',
    ].join('\n');

    const chips = parseHandwrittenList(input, NOW);
    expect(chips).toHaveLength(3);

    // Single ! -> Hot (4h), not Boss
    expect(chips[0]).toMatchObject({
      title: 'Call mom',
      isHot: true,
      isBoss: false,
      hotDurationMs: 4 * 3600_000,
      deadlineLabel: 'in 4h',
    });
    expect(chips[0].clues).toContain('! priority');

    // Double !! -> Hot (3h), not Boss
    expect(chips[1]).toMatchObject({
      title: 'Confirm flight',
      isHot: true,
      isBoss: false,
      hotDurationMs: 3 * 3600_000,
      deadlineLabel: 'in 3h',
    });
    expect(chips[1].clues).toContain('!! urgent');

    // Triple !!! -> Hot (3h) AND Boss (hard)
    expect(chips[2]).toMatchObject({
      title: 'Finish board memo',
      isHot: true,
      isBoss: true,
      difficulty: 'hard',
      hotDurationMs: 3 * 3600_000,
    });
    expect(chips[2].clues).toContain('!! urgent');
    expect(chips[2].clues).toContain('!!! boss');
  });

  it('detects stars (★, ☆, ⭐) as Boss/Gold squares and strips star markers', () => {
    const input = [
      '★ Renew passport',
      '- Book summer flights ★',
      '⭐ Organize photo archive',
    ].join('\n');

    const chips = parseHandwrittenList(input, NOW);
    expect(chips).toHaveLength(3);
    for (const chip of chips) {
      expect(chip.isBoss).toBe(true);
      expect(chip.difficulty).toBe('hard');
      expect(chip.clues).toContain('★ starred');
    }
    expect(chips.map((c) => c.title)).toEqual([
      'Renew passport',
      'Book summer flights',
      'Organize photo archive',
    ]);
  });

  it('detects handwritten underline lines (____) beneath a task and inline __underlines__', () => {
    const input = [
      '__________',
      '- Rebuild garage shelves',
      '________________________',
      '- __Clean out attic__',
      '- Buy milk',
    ].join('\n');

    const chips = parseHandwrittenList(input, NOW);
    // Standalone underline lines should never become tasks
    expect(chips).toHaveLength(3);

    expect(chips[0]).toMatchObject({
      title: 'Rebuild garage shelves',
      isBoss: true,
      difficulty: 'hard',
    });
    expect(chips[0].clues).toContain('underlined');

    expect(chips[1]).toMatchObject({
      title: 'Clean out attic',
      isBoss: true,
      difficulty: 'hard',
    });
    expect(chips[1].clues).toContain('underlined');

    expect(chips[2]).toMatchObject({
      title: 'Buy milk',
      isBoss: false,
    });
  });

  it('detects ALL CAPS emphasis as Boss and normalizes title to sentence case', () => {
    const input = [
      '- SUBMIT EXPENSE REPORT',
      '- GO OUT',
    ].join('\n');

    const chips = parseHandwrittenList(input, NOW);
    expect(chips).toHaveLength(2);

    // >= 7 letters all caps -> Boss + sentence-cased title
    expect(chips[0]).toMatchObject({
      title: 'Submit expense report',
      isBoss: true,
      difficulty: 'hard',
    });
    expect(chips[0].clues).toContain('ALL CAPS');

    // Only 5 letters -> does not trigger ALL CAPS boss flag
    expect(chips[1].isBoss).toBe(false);
  });

  it('detects dreaded boss keywords as heavy-chore Boss tasks', () => {
    const input = [
      '- File taxes',
      '- Call dentist for checkup',
      '- Deep clean kitchen',
      '- Renew car insurance',
      '- Visit DMV for license',
      '- Refactor billing module',
      '- Cancel subscription to gym',
      '- Prepare quarterly report',
    ].join('\n');

    const chips = parseHandwrittenList(input, NOW);
    expect(chips).toHaveLength(8);
    for (const chip of chips) {
      expect(chip.isBoss).toBe(true);
      expect(chip.difficulty).toBe('hard');
      expect(chip.clues).toContain('heavy chore');
    }
  });

  it('detects habit hints and easy quick tasks while keeping Boss difficulty as hard', () => {
    const input = [
      '- Stretch for 10 min',
      '- Meditate before sleep',
      '- Water plants',
      '- Take out trash',
      '★ Stretch and deep clean studio',
    ].join('\n');

    const chips = parseHandwrittenList(input, NOW);
    expect(chips[0]).toMatchObject({ suggestedHabit: true, difficulty: 'easy', isBoss: false });
    expect(chips[1]).toMatchObject({ suggestedHabit: true, difficulty: 'easy', isBoss: false });
    expect(chips[2]).toMatchObject({ difficulty: 'easy', isBoss: false });
    expect(chips[3]).toMatchObject({ difficulty: 'easy', isBoss: false });
    // Boss overrides easy/habit difficulty
    expect(chips[4]).toMatchObject({ suggestedHabit: true, isBoss: true, difficulty: 'hard' });
  });

  it('handles Windows CRLF line endings and parses a full mixed handwritten note', () => {
    const raw = [
      "Today's list:",
      '- Water plants',
      '• Send client deck by 5pm!!',
      '1. Call dentist',
      '______________',
      '[ ] ★ FINISH TAX PAPERWORK',
      '- Pick up groceries in 45m',
    ].join('\r\n');

    const chips = parseHandwrittenList(raw, NOW);
    expect(chips).toHaveLength(5);

    expect(chips[0]).toMatchObject({ title: 'Water plants', isHot: false, isBoss: false, difficulty: 'easy' });
    expect(chips[1]).toMatchObject({ isHot: true, isBoss: false });
    expect(chips[2]).toMatchObject({ title: 'Call dentist', isBoss: true, difficulty: 'hard' });
    expect(chips[2].clues).toContain('underlined');
    expect(chips[3]).toMatchObject({ title: 'Finish tax paperwork', isBoss: true, difficulty: 'hard' });
    expect(chips[4]).toMatchObject({ isHot: true, deadlineLabel: 'in 45m', isBoss: false });
  });
});
