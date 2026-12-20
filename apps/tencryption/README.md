# Tencryption

Cipher puzzle game served at `/tencryption/`. Built from [`templates/app`](../../templates/app) on `@hp/shared` 0.25.2 (#20).
User docs are `HELP.md` and About (`src/config/site.ts`); this file is for developers.

```sh
npm ci
npm test        # src/lib/*.test.ts
npm run lint
npm run build
npm run dev
```

## Layout

| Path | What |
| --- | --- |
| `src/App.tsx` | Shell: header (app icon, sound toggle), Files / Daily / Notebook tabs, the seed sheet, the "What you just did" sheet, side menu (Replay intro), Help, About, legal notice, backup and Reset. |
| `src/components/Intro.tsx` | Opening animation: HORSE POCKET feeds through the machine and comes out as TENCRYPTION. Skip/Continue; reduced motion shows the result at once. |
| `src/components/PuzzleView.tsx` | One puzzle: brief, intercept strip, machine part, Toolbox, free hints, solved card. Keyed by puzzle so state starts fresh. |
| `src/components/Toolbox.tsx` | Collapsible Toolbox, closed by default, shown on every puzzle until it is solved. Holds `ToolboxTool` sections; later instruments can be added as more tools. |
| `src/components/ShiftWheel.tsx`, `SwapBoard.tsx`, `LetterCounter.tsx`, `WheelBank.tsx`, `CipherStrip.tsx` | Machine parts for files 1–4 and the monospace intercept strip. `LetterCounter` is the Toolbox's Frequency tool: tapping a bar picks that letter on substitution and frequency puzzles, and it is read-only (no `onSelect`) on Caesar and Vigenère puzzles. |
| `src/config/briefs.ts` | Short in-world briefs for files and dailies. |
| `src/lib/cipher.ts` | Caesar, substitution and Vigenère, letter counts, English frequencies, and the intro constants (key `MQWKNJBRYKU`, never shown in the app). |
| `src/lib/random.ts` | Seeded sfc32 PRNG, run seeds (`XXXX-XXXX`, 8 characters), local date keys. Repeatable on purpose: games only, never for real keys. |
| `src/lib/newSeed.ts` | A fresh run seed from the shared secure `randomIndex`. |
| `src/lib/phrases.ts` | Original intercept phrase bank (no quotes). |
| `src/lib/puzzles.ts` | Generators for each cipher, solvability checks, campaign (`run:<seed>:<level>`) and daily (`daily:<YYYY-MM-DD>`) puzzles, answer checks. |
| `src/lib/hints.ts` | Escalating hints that never give away the full answer. |
| `src/lib/explainers.ts` | "What you just did" text and the Field Notebook notes. |
| `src/lib/sound.ts` | Web Audio ticks, clacks and a solve chime. No audio files. |
| `src/lib/data.ts` | Saved data shape and `sanitizeData`. |

## Puzzles

Every puzzle comes from a seeded PRNG and is regenerated until its check passes:

- **File 1, Caesar:** shift 1–25, at least 20 letters.
- **File 2, Substitution:** deranged key (no letter maps to itself), at least 12 different letters, about 45% recovered as locked givens, at least 4 left to find.
- **File 3, Frequency analysis:** 3–4 phrases (at least 110 letters, 16+ different letters), no givens; the most common plain letter is E or T with no tie and the top four are common English letters, so the tallest bars point the right way.
- **File 4, Vigenère:** a 3–4 letter keyword with no A and at least two different letters, at least 10 letters per wheel.

The daily picks one of the four families from the local date, so it is the same for everyone that day.

## Data

The `tencryption_data` IndexedDB database, field store `fields` (`seed`, `solved`, `notebook`, `dailyDone`, `introSeen`, `sound`), `DATA_VERSION` 1.
`sanitizeData` rebuilds it from known fields for storage and imports; backups use the shared `horse-pocket-backup` format.
Reset app data deletes the database, the `tencryption_` keys (including `tencryption_legal_ack_v1`) and `tencryption-` caches.
No network calls: the CSP allows only `'self'` (`connect-src 'self'`).

Bump `tencryption-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are rendered from `public/favicon.svg` (light scheme; maskable on the frame fill).
