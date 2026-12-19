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

- **Storage:** IndexedDB via `@hp/shared` (`openAppDatabase`), store `leaf`. All data (banks, quizzes, results, starter seed flag, per-question stats) lives on-device and is included in the menu backup Export/Import.
- **Core logic (`src/lib/`):** Pure TypeScript modules testable via `node --experimental-strip-types --test`:
  - `data.ts` — data types, caps, and hardened `sanitizeData` (rebuilds from known fields, rejects prototype-pollution keys). `questionStats` (`{ attempts, misses, lastMissedAt? }` per question id) is optional on load and import, defaults to `{}`, keeps only stats for existing questions, and is updated by `recordSessionStats` when a graded Study or Exam session finishes.
  - `starter.ts` — first-run general-knowledge starter bank (6 questions) and starter quiz.
  - `quizEngine.ts` — Fisher-Yates shuffling, order-dependent answer detection (pinned phrases & letter references), select-many all-or-nothing and partial credit scoring, score bands, and `drawMostMissedQuestionIds` (ranks missed questions by misses, then miss rate, then most recent miss).
  - `bankJson.ts` — `leaf-bank` JSON format export, Copy AI instructions prompt, and hardened forgiving parser with markdown-fence stripping and per-question partial import.
  - `achievements.ts` — Leaf achievements list and unlock helpers.
- **UI (`src/components/` & `src/App.tsx`):** Three tabs (`Quiz`, `Banks`, `Results`). The Quiz tab + button opens a chooser (`AutoQuizSheet`) for Auto: Most Missed, Auto: Random (both with optional bank selection and a question count), or Custom (the existing quiz form). On the Banks tab top level, the + button opens a chooser (`BankAddSheet`) with New bank (the bank name dialog) and Import (`ImportBankSheet`); inside an opened bank, + adds a question to that bank. Quizzes have a `selectionMode` of `random`, `most-missed`, or `manual`; a `most-missed` quiz redraws its questions from current stats when started, plus full-focus `Study`, `Exam`, and `Flashcards` session views, reusing `@hp/shared` chrome, sheets, FAB, trash-delete, and backup/reset.
