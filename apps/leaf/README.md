# Leaf

Local, private quiz, study, and flashcard app for middle and high school studying. Part of Horse Pocket.

## Development

```bash
cd apps/leaf
npm ci
npm test
npm run lint
npm run build
npm run dev
```

## Architecture

- **Storage:** IndexedDB via `@hp/shared` (`openAppDatabase`), store `leaf`. All data (banks, quizzes, results, starter seed flag) lives on-device.
- **Core logic (`src/lib/`):** Pure TypeScript modules testable via `node --experimental-strip-types --test`:
  - `data.ts` — data types, caps, and hardened `sanitizeData` (rebuilds from known fields, rejects prototype-pollution keys).
  - `starter.ts` — first-run general-knowledge starter bank (6 questions) and starter quiz.
  - `quizEngine.ts` — Fisher-Yates shuffling, order-dependent answer detection (pinned phrases & letter references), select-many all-or-nothing and partial credit scoring, and score bands.
  - `bankJson.ts` — `leaf-bank` JSON format export, Copy AI instructions prompt, and hardened forgiving parser with markdown-fence stripping and per-question partial import.
  - `achievements.ts` — Leaf achievements list and unlock helpers.
- **UI (`src/components/` & `src/App.tsx`):** Three tabs (`Quiz`, `Banks`, `Results`) plus full-focus `Study`, `Exam`, and `Flashcards` session views, reusing `@hp/shared` chrome, sheets, FAB, trash-delete, and backup/reset.
