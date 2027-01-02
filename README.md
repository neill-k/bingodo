# bingodo

**bingodo** is a tactile, stationery-inspired task, habit, and goal bingo app built with Expo, React Native, and TypeScript. Turn daily sprints, weekly chores, and monthly milestones into stampable bingo cards—complete with expiring **Hot** countdown squares, **Boss** gold-multiplier squares, handwritten list photo OCR, two-way habit/goal syncing, and an ink-stamp stats ledger.

---

## Features

- **Three Bingo Horizons**
  - **Daily (`3×3`)**: Fast sprint card for today's priorities.
  - **Weekly (`4×4`)**: Balanced card for weekly routines, chores, and focus blocks.
  - **Monthly (`5×5`)**: Big-picture card with an anchored center `FREE SPACE` for long-range milestones.
- **Tactile Game Mechanics**
  - **Rubber-Stamp Completion**: Tap squares to stamp with animated ink marks and haptic feedback; long-press to inspect, edit, or clear; tap empty `+` slots to add tasks.
  - **Win Detection & Celebrations**: Detects rows, columns, main/anti diagonals, four corners, and full-card blackouts with an itemized XP victory ticket and warm stationery confetti.
  - **Hot Squares (`2×` Speed Bonus)**: Time-boxed tasks display a live circular countdown ring. Beat the deadline for `2×` square XP; missed deadlines cool gracefully without locking the card.
  - **Boss / Gold Squares (`2×` Line Multiplier)**: High-friction tasks get antique gold borders and double the bingo bonus for every winning line they complete.
  - **Smart Deal & Tap-to-Swap**: Smart Deal places approachable tasks in corners and clusters Hot/Boss squares along the center and diagonals while preserving stamped squares; Tap-to-Swap lets you rearrange open tiles freely.
- **Photo-to-Board OCR (`Scan` tab)**
  - Snap a photo or upload an image of a handwritten todo list, or test immediately with built-in ruled-notebook samples.
  - Runs offline on-device OCR via `tesseract.js` by default, with optional OpenAI Vision or Gemini Vision engines configurable in Settings.
  - Parses natural clues—deadlines (`by 5pm`, `before 3:30pm`, `in 45m`, `in 2h`), urgency (`!`, `!!`, `!!!`), stars (`★`), underlines (`____`), ALL CAPS, and dreaded boss keywords—into editable chips ready to deal onto any board.
- **Habits (`Habits` tab)**
  - Track daily (`d`) and weekly (`w`) rituals with accurate daily and ISO-week streaks, a 14-day ink-stamp strip, inline editing, and bidirectional sync with Daily/Weekly bingo boards.
- **Big Goals (`Goals` tab)**
  - Break ambitious projects into milestones, track progress bars, and deal individual milestones directly onto Weekly (`4×4`) or Monthly (`5×5`) boards as Boss squares with live two-way completion sync.
- **Stats & Ledger (`Stats` tab)**
  - Rank & level progression, 2×3 performance metrics (bingos, blackouts, tasks stamped, Hot speed rate, bosses conquered, best habit streak), a 10-week ink activity heatmap, a 7-day XP bar chart, receipt-style win log, OCR engine settings, and Clear All Data reset control.
- **Landing Page & Sign-In Gate**
  - Opens to a warm stationery landing page introducing `bingodo` before entering the app.
  - The workspace (Boards, Scan, Habits, Goals, Stats) unlocks after signing in with Google, starting every new user with empty boards (Monthly keeps its center FREE space), empty habits/goals, and zeroed stats.

---

## Getting Started

### Prerequisites

- Node.js 20+ and npm
- For iOS: Xcode (macOS) or the Expo Go app
- For Android: Android Studio emulator or the Expo Go app

### Install Dependencies

```bash
npm install
```

### Run the App

```bash
# Start Expo dev server (choose iOS, Android, or Web interactively)
npm start

# Run on Web
npm run web

# Run on iOS simulator
npm run ios

# Run on Android emulator
npm run android
```

### Production Web Build & Railway Server

```bash
# Build static web bundle into dist/
npm run build:web

# Serve dist/ with SPA routing, /health, and runtime /api/firebase-config
npm run serve:web
```

### Firebase Google Sign-In & Cloud Sync

`bingodo` gates the app behind Google Sign-In via Firebase Authentication (Web popup/redirect + native `expo-auth-session` ID token) and syncs each user's private state to Firebase Realtime Database (`bingodo/users/{uid}`). Signing out clears locally cached boards/trackers so data stays isolated per account.

Configure your Firebase Web App credentials either via `.env` locally (see `.env.example`), Railway service Variables (`FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_DATABASE_URL`, `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID`, or their `EXPO_PUBLIC_*` equivalents), or by pasting your Firebase config snippet from the landing page setup drawer. On Railway, `server.mjs` exposes runtime config at `/api/firebase-config`, so updating Variables takes effect immediately without rebuilding. Remember to add your live `*.up.railway.app` domain under **Firebase Console → Authentication → Settings → Authorized domains**.

---

## Architecture Overview

```text
bingodo/
├── app/                          # Expo Router screens & navigation
│   ├── _layout.tsx               # Root Stack, SafeAreaProvider, auth init, warm paper StatusBar
│   └── (tabs)/
│       ├── _layout.tsx           # Auth-gated 5-tab bar (shows LandingPage until signed in)
│       ├── index.tsx             # Main Boards screen (3×3 / 4×4 / 5×5, Swap, Smart Deal, modals)
│       ├── scan.tsx              # Photo-to-Board OCR capture, sample notes & chip editor
│       ├── habits.tsx            # Daily/Weekly habit tracker & two-way board auto-deal
│       ├── goals.tsx             # Big Goals & milestone-to-Boss board dealing
│       └── stats.tsx             # XP/Rank hero, metrics, heatmap, 7d chart, win log & settings
└── src/
    ├── types/bingodo.ts          # Core domain types (boards, squares, habits, goals, OCR, wins)
    ├── theme/stationery.ts       # Warm paper/ink/terracotta/gold/sage design tokens & shadows
    ├── engine/
    │   ├── bingo.ts              # NxN win detection, Boss 2× line multiplier & Hot 2× speed XP
    │   ├── placement.ts          # Smart Deal heuristics, FREE SPACE anchor & overflow priority
    │   ├── levels.ts             # XP thresholds, stationery rank titles, heatmap & chart builders
    │   └── __tests__/            # Vitest unit tests (bingo, placement, ocrParser)
    ├── store/
    │   ├── useBingodoStore.ts    # Persisted Zustand store (AsyncStorage) with per-user isolation
    │   ├── useAuthStore.ts       # Firebase Google Auth state & Realtime Database cloud sync
    │   └── blankState.ts         # Clean-slate initial state for new accounts
    ├── components/               # Reusable stationery UI & SVG visualizations
    │   ├── LandingPage.tsx       # Stationery landing page & Google Sign-In entry screen
    │   ├── GoogleAccountCard.tsx # Google Sign-In, cloud sync status & config drawer
    │   ├── BingoBoard.tsx        # Card header, responsive NxN grid & SVG winning-line overlays
    │   ├── BingoSquareCell.tsx   # Adaptive 3×3/4×4/5×5 cell with Boss, Hot, Cooled & Stamp states
    │   ├── HotCountdownRing.tsx  # SVG circular countdown timer (standard & compact 5×5 micro)
    │   ├── InkStampOverlay.tsx   # Animated double-ring rubber-stamp checkmark
    │   ├── ConfettiBurst.tsx     # Stationery-palette confetti animation (iOS/Android/Web)
    │   ├── CelebrationModal.tsx  # Victory ticket modal with itemized XP & multiplier breakdown
    │   ├── TaskComposerModal.tsx # Add/edit square sheet with Hot presets & Boss toggle
    │   ├── SquareDetailModal.tsx # Full square detail sheet with linked habit/goal status
    │   ├── ActivityHeatmap.tsx   # 10×7 ink-stamp activity ledger
    │   └── WeeklyXpChart.tsx     # 7-day SVG XP bar chart
    └── utils/
        ├── ocrParser.ts          # Handwritten list & clue parser (deadlines, stars, underlines, etc.)
        ├── ocrService.ts         # On-device Tesseract.js + optional OpenAI/Gemini Vision adapters
        ├── dateUtils.ts          # Local date keys, ISO-week helpers & daily/weekly streak math
        └── haptics.ts            # Cross-platform Expo haptics wrapper (safe no-op on Web)
```

---

## Testing & Verification

```bash
# Run unit test suite (Vitest — 75 tests across bingo, placement, and ocrParser)
npm test

# Static TypeScript typecheck
npm run typecheck

# ESLint check
npm run lint
```