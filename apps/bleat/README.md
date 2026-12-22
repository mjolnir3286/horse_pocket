# Bleat

Notes you type or speak, served at `bleat.horsepocket.com`. Built from [`templates/app`](../../templates/app) on `@hp/shared` 0.20.0
(#154). Voice is turned into text on the device with Whisper tiny.en and Silero VAD; audio is never saved or sent.
User docs are `HELP.md` and About (`src/config/site.ts`); this file is for developers.

```sh
npm ci
npm test        # src/lib/*.test.ts
npm run lint
npm run models  # download and check the pinned model files into models-cache/ (the build does this too)
npm run build
npm run dev
```

## Layout

| Path | What |
| --- | --- |
| `src/App.tsx` | Shell from the template: header, Notes and Voice tabs (both stay mounted), the floating add button (Notes only), side menu, Help, About, legal notice, backup and Reset. Saves voice text into its note as each chunk arrives, then opens the note form. |
| `src/components/NotesView.tsx` | Note list (tapping a note opens it for reading): date chips (Any date, Today, 7 days, 30 days, Dates), sort, tag chips, the shared header search. |
| `src/components/NoteForm.tsx` | Add/edit note in the shared `FullScreenView` with the shared `hp-field` form classes: title (placeholder is the first line), text with a dictate button and a formatting bar (checklists, lists, bold, indent, code, with smart Enter for lists), tags, Delete / Cancel / Save. The dictate button listens in place (#329) and adds the text to the note field; Save while listening stops and finishes transcribing first, and Cancel or Delete stops at once. |
| `src/speech/useLiveListening.ts` | The live-listening hook (#329) used by the Voice tab and the note form: model download and load, mic capture, screen wake lock, phases, mic level, errors, and recording imports. It holds the one shared speech worker, and only one of the two can use it at a time. |
| `src/components/NoteView.tsx` | Read a note in the shared `FullScreenView` with its Markdown rendered (#336). Checklist boxes save in place when tapped; Edit opens the note form, Delete uses the shared trash icon. |
| `src/components/Markdown.tsx` | Renders the block tree from `src/lib/markdown.ts` as React elements. Note text is never treated as HTML. |
| `src/components/TagsSheet.tsx` | Popup card with the pinned circle `X`: add, rename, color (compact color selector) and delete tags, one line per tag. |
| `src/components/VoiceView.tsx` | Listen button, model download (shared `ProgressRing`), Import recording (shared `ProgressMotion`), live text. Uses `useLiveListening`. |
| `src/speech/engine.ts` | Support check, mic capture (AudioWorklet `public/capture-worklet.js`), screen wake lock, recording decode, worker client. |
| `src/speech/speech.worker.ts` | Silero VAD + Whisper on onnxruntime-web (wasm, one thread), confidence for `<unclear>`. |
| `src/lib/markdown.ts` | Bleat's small Markdown parser for notes (#336): headings, paragraphs, fenced code, nested lists and checklists, and inline bold, italic, strikethrough and code. Also the checkbox toggle and marker-free preview/title text. |
| `src/lib/format.ts` | Note form editing helpers (#336): list/checklist/number toggles, bold, code, indent/outdent, and smart Enter continuation. |
| `src/lib/chunker.ts` | VAD-driven chunks: cut at pauses, 3–15 s, 1 s overlap only when a cut falls mid-speech. |
| `src/lib/transcript.ts` | Words from tokens, `<unclear>` marking, overlap trimming, appending. |
| `src/lib/modelPack.ts` | Download, check (sha256) and store the model pack in IndexedDB `bleat_model`. |
| `src/config/speech.ts` | Every speech threshold, the `<unclear>` threshold (`UNCLEAR_BELOW`) and import limits. Tune here only. |
| `models.lock.json` | Pinned model repos, revisions, licenses, file sizes and sha256. |
| `scripts/models.mjs` | `fetch` downloads missing pinned files into `models-cache/` (gitignored) and fails on any hash mismatch; `pin` fills in hashes for a new pin. |
| `scripts/modelAssets.mjs` | Vite plugin: adds the model licenses to `licenses.txt` and writes `dist/models/<pack>/`. |

## Speech pipeline

- Runtime: `@huggingface/transformers` 4.3.2 and `onnxruntime-web` (both pinned exactly). `vite.config.ts` aliases
  `onnxruntime-web/webgpu` to the plain wasm build: about 14 MB instead of the WebGPU build's 27 MB, and one
  thread avoids needing cross-origin isolation. The wasm binary is read from IndexedDB and
  handed to ORT as `wasmBinary`, so nothing loads from a CDN.
- Models: Whisper tiny.en (q8, onnx-community/whisper-tiny.en @ `794207f`) and Silero VAD v5
  (onnx-community/silero-vad @ `e71cae9`). Transformers.js reads them through a custom cache that serves the
  IndexedDB copies; remote models are off. Each stored file is read into an `ArrayBuffer` as soon as it is
  taken from IndexedDB (up to 3 tries) and handed on as bytes, not as the stored `Blob`, and the model, processor,
  tokenizer and VAD load one after another. If loading the worker fails, the app tries again up to 3 times before
  showing an error. A load error with no useful text (such as the browser's "Failed to fetch") is shown as
  "Couldn’t load the model.".
- Voice tab text: the transcript shown on Voice is cleared when its note form closes (saved, cancelled or deleted)
  and when the user leaves the Voice tab. Leaving while listening or loading stops it the way the stop button does,
  so what's recorded is still transcribed into the note. Only the display is cleared; the note is not changed.
- Every ONNX run goes through one queue (`withOrt`); overlapping VAD and Whisper runs failed in testing.
- `<unclear>`: a logits processor records the chosen token's probability (suppressed and timestamp tokens left
  out). A word whose geometric-mean probability is below `UNCLEAR_BELOW` (0.3) becomes `<unclear>`, and a run of
  them is one marker, also across chunks. Silence adds nothing; a processing error shows as an error.
- Import: `decodeRecording` decodes at 16 kHz with `OfflineAudioContext`, up to 50 MB and 5 minutes.

## Model pack

The build (`scripts/modelAssets.mjs`) copies the ORT wasm and the pinned model files into
`dist/models/<pack>/`, split into 20,000,000-byte parts (under the 25 MB per-file limit of Cloudflare's static hosting), with `manifest.json` (sizes, parts, sha256). The pack name
carries the model revisions and the ORT version (`__BLEAT_MODEL_PACK__`), so a new pin or ORT version is a new
folder. On first use the app downloads the pack with progress, joins and checks each file, keeps it in
`bleat_model`, and deletes older packs. Vite also emits its own copy of the ORT wasm in `assets/`; it is unused
and harmless.

- The service worker does not handle `/models/` requests at all (the page downloads the model itself), and it does not precache the model (it would add about 60 MB to every install), and the model
  is not in backups. Reset deletes it (`createResetPlan` `extra`).
- CI: `.github/ci-apps.json` gives Bleat a `filesCache` on `models-cache/`, keyed on `models.lock.json`, so the
  model files are downloaded only when the pin changes. Unchanged Bleat builds reuse the cached output.

## Data

The `bleat_data` IndexedDB database (version 2, #327 adds the shared `achievements` store): `notes` and `tags` stores, one record each (`saveCollection`),
`DATA_VERSION` 1, reloaded in `onChangedElsewhere`. `sanitizeData` rebuilds both from known fields for storage and
imports. Backups use the shared `horse-pocket-backup` format. Reset deletes the database, the model store, the
`bleat_` keys and the `bleat-` caches.

CSP: `'self'` plus `'wasm-unsafe-eval'` (ORT wasm), `worker-src 'self' blob:` and `media-src 'self' blob:
mediastream:` (mic and imported files). No network calls besides the app's own files.

## Achievements

Achievements (#327): the shared achievements module from `@hp/shared` with Bleat's eight approved achievements in `src/lib/achievements.ts` (list plus the pure `achievementsFor` rules, tested). `App.tsx` creates the engine once and loads it at start, and calls `earn` only from the person's actions: saving a new typed note, mic transcription (VoiceView reports whether text came from the mic or an import), mic dictation into a note that existed before, an imported recording transcribed, adding a tag to a note, creating or editing a tag in Edit tags, searching notes, and filtering notes by tag or date. Nothing is awarded on load or on import of a backup. The menu has the shared Achievements entry, and the shared toast and list screen are rendered once; the list screen holds the toast on/off setting. Achievements are kept in the shared `achievements` store (database version 2) and are not in backups. Reset deletes the whole `bleat_data` database, so it clears them.

Bump `bleat-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are rendered
from `public/favicon.svg`.
