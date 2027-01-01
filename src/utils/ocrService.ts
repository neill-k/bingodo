import { OcrSettings, ParsedTaskChip } from '../types/bingodo';
import { parseHandwrittenList } from './ocrParser';

export interface SampleHandwrittenNote {
  id: string;
  label: string;
  subtitle: string;
  horizonHint: 'daily' | 'weekly' | 'monthly';
  rawText: string;
}

/**
 * Curated handwritten-style sample lists so users can try the full
 * Photo -> OCR -> Chip Review -> Smart Deal flow immediately, even offline or without a camera.
 */
export const SAMPLE_HANDWRITTEN_NOTES: SampleHandwrittenNote[] = [
  {
    id: 'morning-desk',
    label: 'Morning Desk Sticky Note',
    subtitle: '9 daily tasks · times, stars & exclamation marks',
    horizonHint: 'daily',
    rawText: `Today's List:
- Water houseplants
- Send quarterly invoice by 5pm!!
- ★ File Q1 tax receipts ★
  _________________
- Reply to Mom's text
- Pick up prescription before 3pm!
- 20 min stretch & walk
- Deep clean coffee grinder
- Pay electric bill in 2h
- Prep lunch for tomorrow`,
  },
  {
    id: 'sunday-reset',
    label: 'Sunday Notebook Page',
    subtitle: '12 weekly chores · boss errands & deadlines',
    horizonHint: 'weekly',
    rawText: `This Week:
1. Grocery run + meal prep
2. ★ Call dentist & book cleaning ★
3. Laundry & fold linens
4. Finish slide deck by 4pm!!
5. Organize entryway shoes
6. Clean oven & stovetop ___
7. Read 30 pages
8. Drop off library books before 6pm
9. Budget check-in (20 min)
10. Backup laptop photos
11. Wash reusable water bottles
12. Stretch 15m`,
  },
  {
    id: 'monthly-notebook',
    label: 'Monthly Milestone Scratchpad',
    subtitle: '8 big milestones · stars & bold underlines',
    horizonHint: 'monthly',
    rawText: `Monthly Goals:
• ★ Complete tax return paperwork ★
• Declutter hall closet
  ===================
• Ship personal portfolio refresh
• Run 5K without stopping
• Cancel unused subscriptions
• Host dinner with friends
• Deep clean garage shelves ___
• Finish reading current novel`,
  },
];

export interface OcrResult {
  rawText: string;
  chips: ParsedTaskChip[];
  engineUsed: 'on-device-tesseract' | 'openai-vision' | 'gemini-vision' | 'sample';
  warning?: string;
}

/**
 * Runs OCR on an image URI using:
 * 1. Optional OpenAI or Gemini Vision API (if user entered an API key in Settings)
 * 2. Built-in on-device Tesseract.js OCR (works locally in browser / webview with zero API key)
 * 3. Graceful fallback with guidance so user can still edit/paste text cleanly
 */
export async function extractTasksFromImage(
  imageUri: string,
  settings: OcrSettings,
  onProgress?: (status: string, progress: number) => void
): Promise<OcrResult> {
  // Optional cloud vision upgrade when user has saved an API key in Settings
  if (settings.provider === 'openai' && settings.apiKey.trim()) {
    try {
      onProgress?.('Reading handwriting with OpenAI Vision…', 0.45);
      const text = await runOpenAIVision(imageUri, settings.apiKey.trim());
      onProgress?.('Tagging deadlines & boss tasks…', 0.9);
      return {
        rawText: text,
        chips: parseHandwrittenList(text),
        engineUsed: 'openai-vision',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Vision request failed';
      return {
        rawText: '',
        chips: [],
        engineUsed: 'openai-vision',
        warning: `OpenAI Vision failed (${msg}). Try on-device OCR or edit manually.`,
      };
    }
  }

  if (settings.provider === 'gemini' && settings.apiKey.trim()) {
    try {
      onProgress?.('Reading handwriting with Gemini Vision…', 0.45);
      const text = await runGeminiVision(imageUri, settings.apiKey.trim());
      onProgress?.('Tagging deadlines & boss tasks…', 0.9);
      return {
        rawText: text,
        chips: parseHandwrittenList(text),
        engineUsed: 'gemini-vision',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Vision request failed';
      return {
        rawText: '',
        chips: [],
        engineUsed: 'gemini-vision',
        warning: `Gemini Vision failed (${msg}). Try on-device OCR or edit manually.`,
      };
    }
  }

  // Default: On-device Tesseract.js OCR (zero API key required!)
  try {
    onProgress?.('Loading on-device OCR engine…', 0.2);
    const Tesseract = await import('tesseract.js');
    const result = await Tesseract.recognize(imageUri, 'eng', {
      logger: (m: { status?: string; progress?: number }) => {
        if (m.status) {
          onProgress?.(
            m.status === 'recognizing text' ? 'Reading list lines…' : 'Preparing image…',
            Math.max(0.25, Math.min(0.92, m.progress ?? 0.5))
          );
        }
      },
    });
    const rawText = result?.data?.text?.trim() ?? '';
    onProgress?.('Tagging urgency & boss clues…', 0.98);
    const chips = parseHandwrittenList(rawText);
    return {
      rawText,
      chips,
      engineUsed: 'on-device-tesseract',
      warning:
        chips.length === 0
          ? 'Could not detect clear lines in that photo. You can tweak the transcript below or add chips directly.'
          : undefined,
    };
  } catch {
    return {
      rawText: '',
      chips: [],
      engineUsed: 'on-device-tesseract',
      warning:
        'On-device OCR is unavailable on this runtime. Paste or type lines below, or enable a Vision API key in Stats → Settings.',
    };
  }
}

async function imageUriToBase64(uri: string): Promise<{ base64: string; mimeType: string }> {
  if (uri.startsWith('data:')) {
    const [header, data] = uri.split(',');
    const mimeMatch = header.match(/data:([^;]+);/);
    return { base64: data, mimeType: mimeMatch?.[1] ?? 'image/jpeg' };
  }
  const response = await fetch(uri);
  const blob = await response.blob();
  const mimeType = blob.type || 'image/jpeg';
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const [, base64] = res.split(',');
      if (!base64) reject(new Error('Failed to encode image'));
      else resolve({ base64, mimeType });
    };
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(blob);
  });
}

async function runOpenAIVision(imageUri: string, apiKey: string): Promise<string> {
  const { base64, mimeType } = await imageUriToBase64(imageUri);
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Transcribe this handwritten todo list line by line. Preserve stars (★), exclamation marks (!), times ("by 5pm"), and wrap underlined tasks with __underlined__. Return ONLY the plain list lines.',
            },
            {
              type: 'image_url',
              image_url: { url: `data:${mimeType};base64,${base64}` },
            },
          ],
        },
      ],
      max_tokens: 500,
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json?.choices?.[0]?.message?.content?.trim() ?? '';
}

async function runGeminiVision(imageUri: string, apiKey: string): Promise<string> {
  const { base64, mimeType } = await imageUriToBase64(imageUri);
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Transcribe this handwritten todo list line by line. Preserve stars (★), exclamation marks (!), times ("by 5pm"), and wrap underlined tasks with __underlined__. Return ONLY the plain list lines.',
              },
              { inline_data: { mime_type: mimeType, data: base64 } },
            ],
          },
        ],
      }),
    }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
}
