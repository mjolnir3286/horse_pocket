# Tencryption

Cipher puzzle game served at `tencryption.horsepocket.com`. Built from [`templates/app`](../../templates/app) on `@hp/shared` 0.27.0 (#20).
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
| `src/App.tsx` | Shell: start screen, header, Files (campaign and Bonus files) / Daily / Notebook tabs (shown once a section is open; Back returns to the start screen), Options, the seed sheet, the "What you just did" sheet, the title reveal, side menu (Replay intro), Help, About, legal notice, backup and Reset. Since #404, the seed sheet and the "What you just did" sheet are `ModalSheet` popups with `dismissStyle="x"`. |
| `src/components/StartScreen.tsx` | Title screen with Continue, Files, Daily, Notebook and Options, and the looped canvas cipher animation behind them (still with reduced motion). |
| `src/components/OptionsSheet.tsx` | Start screen Options: Music and Sound effects switches, the run seed, and Backup / Reset app data (opens the side menu). |
| `src/components/Intro.tsx` | Opening animation: HORSE POCKET feeds through the machine and comes out as TENCRYPTION. Skip/Continue; reduced motion shows the result at once. |
| `src/components/AnyPuzzle.tsx` | Picks the screen for a puzzle's kind. Keyed by puzzle so state starts fresh. |
| `src/components/PuzzleView.tsx` | Strip puzzles (files 1–6 and their dailies): brief, intercept strip, machine part, Toolbox (`StripTools`), free hints, solved card. |
| `src/components/DeceptionView.tsx`, `XorView.tsx`, `ExchangeView.tsx`, `FinaleView.tsx`, `HashView.tsx`, `StegoView.tsx` | Files 7–10 and the two bonus files, built from `Dossier.tsx` (header, hints, solved card, steppers, step dots), `EnvelopeDesk.tsx`, `ColumnGrid.tsx`, `PowerDial.tsx` and `KeyPicker.tsx`. |
| `src/components/TitleReveal.tsx` | The File 10 reward: HORSE POCKET + the intro key = TENCRYPTION, letter by letter. Opens on the File 10 win and replays from the Notebook only once File 10 has been cracked (`isRevealUnlocked`). Reduced motion shows it all at once. |
| `src/components/Toolbox.tsx` | Collapsible Toolbox, closed by default, shown on every puzzle until it is solved. Holds `ToolboxTool` sections; later instruments can be added as more tools. |
| `src/components/KeyLengthAnalyzer.tsx` | The Toolbox's Key length tool: average index of coincidence for key lengths 2–7 against English and random levels, plus repeated 3-letter runs and their spacing. |
| `src/components/ShiftWheel.tsx`, `SwapBoard.tsx`, `LetterCounter.tsx`, `WheelBank.tsx`, `CipherStrip.tsx` | Machine parts for files 1–4 and the monospace intercept strip. `LetterCounter` is the Toolbox's Frequency tool: tapping a bar picks that letter on substitution and frequency puzzles, and it is read-only (no `onSelect`) on Caesar and Vigenère puzzles. |
| `src/config/briefs.ts` | Short in-world briefs for files and dailies. |
| `src/lib/cipher.ts` | Caesar, substitution and Vigenère, letter counts, English frequencies, index of coincidence and repeat spacing, and the intro constants (key `MQWKNJBRYKU`, shown only in the title reveal after File 10). |
| `src/lib/transposition.ts`, `xor.ts`, `exchange.ts`, `hash.ts` | Columnar transposition, XOR and crib dragging, tiny Diffie–Hellman with toy fingerprints, and the toy digest, seal and 2-letter hash. |
| `src/lib/missions.ts` | Generators and checks for files 7–10 and the bonus files. |
| `src/lib/random.ts` | Seeded sfc32 PRNG, run seeds (`XXXX-XXXX`, 8 characters), local date keys. Repeatable on purpose: games only, never for real keys. |
| `src/lib/newSeed.ts` | A fresh run seed from the shared secure `randomIndex`. |
| `src/lib/phrases.ts` | Original intercept phrase bank (no quotes). |
| `src/lib/puzzles.ts` | Levels, bonus files, generators for each cipher, solvability checks, campaign (`run:<seed>:<level>`), bonus (`bonus:<seed>:<id>`) and daily (`daily:<YYYY-MM-DD>`) puzzles, answer checks. |
| `src/lib/hints.ts` | Escalating hints that never give away the full answer. |
| `src/lib/explainers.ts` | "What you just did" text and the Field Notebook notes. |
| `src/lib/sound.ts` | Web Audio ticks, clacks and a solve chime. No audio files. |
| `src/lib/music.ts` | Title music: a 16-bar D minor chiptune loop (pulse lead, triangle bass, arpeggio, low-pass filter). Starts on the first tap, ducks during puzzles, pauses while hidden. |
| `src/lib/data.ts` | Saved data shape and `sanitizeData`. |

## Puzzles

Every puzzle comes from a seeded PRNG and is regenerated until its check passes:

- **File 1, Caesar:** shift 1–25, at least 20 letters.
- **File 2, Substitution:** deranged key (no letter maps to itself), at least 12 different letters, about 45% recovered as locked givens, at least 4 left to find.
- **File 3, Frequency analysis:** 3–4 phrases (at least 110 letters, 16+ different letters), no givens; the most common plain letter is E or T with no tie and the top four are common English letters, so the tallest bars point the right way.
- **File 4, Vigenère:** a 3–4 letter keyword with no A and at least two different letters, at least 10 letters per wheel.
- **File 5, Breaking Vigenère:** a 3–5 letter keyword, 3–4 phrases (at least 120 letters); the true key length's average index of coincidence is at least 0.054 and at least 0.012 above every length from 2–7 that isn't a multiple of it. Any wheel count that reads the message solves it.
- **File 6, Transposition:** columnar, 4–5 columns in a non-identity order, X filler, at least 5 rows. Solved when the swapped columns read the padded message.
- **File 7, Deception:** three envelopes against the station rules: a genuine shift-cipher message, a decoy that breaks exactly one rule (lookalike sender, wrong channel, or a seal that doesn't match) with a wrong planted key, and a forged request for a key or pad whose toy seal checks.
- **File 8, XOR:** a 4–6 letter word under a pad, then two messages under one reused pad; the crib (with a space each side) reads as text at exactly one slider spot.
- **File 9, Key exchange:** prime 29–97 with its smallest primitive root, your secret 3–8, a unique brute-force answer, and a swapped key whose fingerprint differs.
- **File 10, Finale:** envelopes, then a Vigenère (3-letter key) layer under a 3–4 column transposition, then picking Bob's key by the fingerprint from the genuine envelope and multiplying out the shared number.
- **Bonus files:** hashing (one altered copy of three; a 4-letter toy-hash collision) and steganography (letters marked by spacing spell a hidden word; first letters are a red herring). Open from the start; solved ids are in `bonusDone`.

The daily picks one of eight single-screen kinds (Caesar, substitution, frequency, Vigenère, breaking Vigenère, transposition, hashing, steganography) from the local date, so it is the same for everyone that day.

## Data

The `tencryption_data` IndexedDB database, field store `fields` (`seed`, `solved`, `notebook`, `bonusDone`, `dailyDone`, `introSeen`, `sound`, `music`). `sound` is the Sound effects setting; `music` defaults on. `DATA_VERSION` 2. Saves and version 1 backups from 0.1.x load as they are, with `bonusDone` empty.
`sanitizeData` rebuilds it from known fields for storage and imports; backups use the shared `horse-pocket-backup` format.
Reset app data deletes the database, the `tencryption_` keys (including `tencryption_legal_ack_v1`) and `tencryption-` caches.
No network calls: the CSP allows only `'self'` (`connect-src 'self'`).

Bump `tencryption-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are rendered from `public/favicon.svg` (light scheme; maskable on the frame fill).
