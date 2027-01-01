import { ParsedTaskChip, TaskDifficulty } from '../types/bingodo';

const DREADED_BOSS_KEYWORDS = [
  'tax',
  'taxes',
  'dentist',
  'doctor',
  'insurance',
  'deep clean',
  'clean garage',
  'clean oven',
  'presentation',
  'slide deck',
  'budget',
  'invoice',
  'audit',
  'dmv',
  'immigration',
  'performance review',
  'refactor',
  'migrate',
  'quarterly report',
  'declutter',
  'reorganize',
  'call bank',
  'cancel subscription',
  'file paperwork',
];

const HABIT_HINT_KEYWORDS = [
  'stretch',
  'meditate',
  'journal',
  'read ',
  'walk ',
  'run ',
  'hydrate',
  'water',
  'floss',
  'vitamins',
  'workout',
  'yoga',
  'daily',
  'every day',
  'practice',
];

const EASY_QUICK_KEYWORDS = [
  'water plants',
  'reply to',
  'text ',
  'email ',
  'take out trash',
  'wipe',
  'order ',
  'buy ',
  'pick up',
  'check ',
  'pack ',
  'charge ',
  'stretch',
  'drink water',
  'make bed',
];

interface ParsedDeadline {
  deadlineAt: number;
  hotDurationMs: number;
  label: string;
  clue: string;
  matchedText: string;
}

/**
 * Parses inline time clues such as:
 * - "by 5pm", "by 5:30 pm", "before 14:30", "@ 3pm", "at 6pm", "due 4pm"
 * - "in 45m", "in 2h", "in 90 min", "in 3 hours"
 */
export function parseDeadlineClue(line: string, now: Date = new Date()): ParsedDeadline | null {
  // 1. Relative duration: "in 45m", "in 2h", "in 1.5 hours"
  const relMatch = line.match(/\b(?:in|within)\s+(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/i);
  if (relMatch) {
    const amount = parseFloat(relMatch[1]);
    const unit = relMatch[2].toLowerCase();
    const ms = unit.startsWith('h') ? Math.round(amount * 3600_000) : Math.round(amount * 60_000);
    if (ms > 0) {
      const deadlineAt = now.getTime() + ms;
      const label = unit.startsWith('h') ? `in ${amount}h` : `in ${amount}m`;
      return {
        deadlineAt,
        hotDurationMs: ms,
        label,
        clue: relMatch[0].trim(),
        matchedText: relMatch[0],
      };
    }
  }

  // 2. Clock time: "by 5pm", "before 3:30pm", "at 17:00", "due 6 pm", "(5pm)"
  const timeMatch = line.match(
    /(?:\b(?:by|before|due|at|until)\s+|@\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b(?:by|before|due|at)\s+([01]?\d|2[0-3]):([0-5]\d)\b/i
  );
  if (timeMatch) {
    let hour = 0;
    let minute = 0;
    if (timeMatch[1]) {
      hour = parseInt(timeMatch[1], 10);
      minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const meridiem = timeMatch[3].toLowerCase();
      if (hour >= 1 && hour <= 12) {
        if (meridiem === 'pm' && hour !== 12) hour += 12;
        if (meridiem === 'am' && hour === 12) hour = 0;
      }
    } else if (timeMatch[4]) {
      hour = parseInt(timeMatch[4], 10);
      minute = parseInt(timeMatch[5], 10);
    }

    const target = new Date(now.getTime());
    target.setHours(hour, minute, 0, 0);
    // If that clock time already passed today, schedule for tomorrow (or keep short if within 5 min)
    if (target.getTime() <= now.getTime() + 60_000) {
      target.setDate(target.getDate() + 1);
    }
    const hotDurationMs = Math.max(15 * 60_000, target.getTime() - now.getTime());
    const formatted = target.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: minute === 0 ? undefined : '2-digit',
    });

    return {
      deadlineAt: target.getTime(),
      hotDurationMs,
      label: `by ${formatted}`,
      clue: timeMatch[0].trim(),
      matchedText: timeMatch[0],
    };
  }

  return null;
}

/**
 * Strips leading bullet/checkbox/numbering markers and trailing emphasis punctuation
 * while keeping readable task text.
 */
function cleanTaskTitle(line: string, matchedDeadlineText?: string): string {
  let cleaned = line
    // Remove leading list bullets, checkboxes, numbers, stars
    .replace(/^\s*(?:[-–—•·●○◦▪▫➤➔→]|\[[\sxX]?\]|\(\s*\)|\d+[.)]|[★☆⭐*]+)\s*/g, '')
    // Remove leading/trailing decorative stars or exclamation clusters
    .replace(/^[★☆⭐*]+\s*/, '')
    .replace(/\s*[★☆⭐]+$/g, '')
    // Remove markdown / handwritten underline markers like ___text___ or __text__
    .replace(/_{2,}/g, '')
    // Remove inline tags like [BOSS], [HOT], (urgent), #boss
    .replace(/\s*[\[(]?\b(?:BOSS|HARD|HOT|URGENT|ASAP)\b[\])]?\s*/gi, ' ')
    // Strip trailing repeated exclamation marks
    .replace(/!{1,}$/, '')
    .trim();

  // Keep clock deadline in title if it reads naturally, or strip redundant parentheticals
  if (matchedDeadlineText) {
    cleaned = cleaned.replace(/\(\s*\)/g, '').trim();
  }

  // Collapse multiple spaces
  cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();

  // If the entire line was ALL CAPS handwritten emphasis, normalize gently to sentence case
  if (cleaned.length >= 6 && cleaned === cleaned.toUpperCase() && /[A-Z]/.test(cleaned)) {
    cleaned = cleaned.charAt(0) + cleaned.slice(1).toLowerCase();
  }

  return cleaned;
}

/**
 * Splits raw OCR or typed handwritten list text into structured task chips
 * with auto-detected Hot deadlines, Boss/Gold difficulty flags, and Habit hints.
 */
export function parseHandwrittenList(rawText: string, now: Date = new Date()): ParsedTaskChip[] {
  if (!rawText || !rawText.trim()) return [];

  // Normalize line endings and split; also detect underline-only lines right below a task!
  const rawLines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim());

  const mergedLines: { text: string; underlinedBelow: boolean }[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (!line) continue;

    // Detect handwritten underline line like "_______" or "=======" or "-------" right underneath a task
    if (/^[_\-=~]{3,}$/.test(line)) {
      if (mergedLines.length > 0) {
        mergedLines[mergedLines.length - 1].underlinedBelow = true;
      }
      continue;
    }

    // Skip obvious header lines like "TODO:", "To-Do List", "Today's list"
    if (/^(?:to[\s-]?do(?:\s+list)?|tasks?|today'?s?\s+list|this\s+week|monthly\s+goals?)\s*:?$/i.test(line)) {
      continue;
    }

    mergedLines.push({ text: line, underlinedBelow: false });
  }

  const chips: ParsedTaskChip[] = [];

  mergedLines.forEach((entry, idx) => {
    const line = entry.text;
    const lower = line.toLowerCase();
    const clues: string[] = [];

    // 1. Deadline / Urgency detection (Hot square)
    const deadline = parseDeadlineClue(line, now);
    const hasExclamations = /!{1,}/.test(line);
    const hasDoubleExclamation = /!{2,}/.test(line);
    const hasUrgentWord = /\b(urgent|asap|today|now|tonight|eod|deadline)\b/i.test(line);

    let isHot = false;
    let deadlineAt: number | undefined;
    let hotDurationMs: number | undefined;
    let deadlineLabel: string | undefined;

    if (deadline) {
      isHot = true;
      deadlineAt = deadline.deadlineAt;
      hotDurationMs = deadline.hotDurationMs;
      deadlineLabel = deadline.label;
      clues.push(`⏱ ${deadline.clue}`);
    } else if (hasDoubleExclamation || hasUrgentWord) {
      isHot = true;
      // Default urgent countdown: 3 hours
      hotDurationMs = 3 * 3600_000;
      deadlineAt = now.getTime() + hotDurationMs;
      deadlineLabel = 'in 3h';
      clues.push(hasDoubleExclamation ? '!! urgent' : 'urgent clue');
    } else if (hasExclamations) {
      isHot = true;
      hotDurationMs = 4 * 3600_000;
      deadlineAt = now.getTime() + hotDurationMs;
      deadlineLabel = 'in 4h';
      clues.push('! priority');
    }

    // 2. Boss / Gold square detection (stars, underlines, triple bangs, ALL CAPS, dreaded keywords)
    const hasStar = /[★☆⭐]|\*\s*$|^\s*\*{2,}/.test(line);
    const hasInlineUnderline = /_{2,}[^_]+_{2,}/.test(line) || entry.underlinedBelow;
    const hasTripleBang = /!{3,}/.test(line);
    const hasBossWord = /\b(boss|hard|dreaded|major|big)\b/i.test(line);
    const hasDreadedKeyword = DREADED_BOSS_KEYWORDS.some((kw) => lower.includes(kw));
    const lettersOnly = line.replace(/[^a-zA-Z]/g, '');
    const isAllCapsEmphasis = lettersOnly.length >= 7 && lettersOnly === lettersOnly.toUpperCase();

    let isBoss = false;
    if (hasStar) {
      isBoss = true;
      clues.push('★ starred');
    }
    if (hasInlineUnderline) {
      isBoss = true;
      clues.push('underlined');
    }
    if (hasTripleBang) {
      isBoss = true;
      clues.push('!!! boss');
    }
    if (hasBossWord) {
      isBoss = true;
      clues.push('tough tag');
    }
    if (hasDreadedKeyword && !isBoss) {
      isBoss = true;
      clues.push('heavy chore');
    }
    if (isAllCapsEmphasis && !isBoss) {
      isBoss = true;
      clues.push('ALL CAPS');
    }

    // 3. Habit suggestion & difficulty
    const suggestedHabit = HABIT_HINT_KEYWORDS.some((kw) => lower.includes(kw));
    const isEasyQuick = EASY_QUICK_KEYWORDS.some((kw) => lower.includes(kw));

    let difficulty: TaskDifficulty = 'normal';
    if (isBoss) difficulty = 'hard';
    else if (isEasyQuick || suggestedHabit) difficulty = 'easy';

    const title = cleanTaskTitle(line, deadline?.matchedText);
    if (!title || title.length < 2) return;

    chips.push({
      id: `chip-${idx}-${Date.now().toString(36)}`,
      title,
      rawLine: line,
      isHot,
      deadlineLabel,
      deadlineAt,
      hotDurationMs,
      isBoss,
      difficulty,
      suggestedHabit,
      clues,
    });
  });

  return chips;
}
