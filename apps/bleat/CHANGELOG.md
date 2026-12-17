# Changelog

All notable changes to Bleat are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Kale's wording: About says "Bleat lets you take notes with text or voice. Recordings are never saved.", and the Voice tab line before the first download says "Speech-to-text model: Whisper tiny.en 60 MB". The name and size come from the build (the model files in `models.lock.json` plus ONNX Runtime's WebAssembly file, rounded to whole MB).

### Added

- First version (#154), built from `templates/app` on `@hp/shared` 0.20.0. Service worker cache `bleat-shell-v1`.
- Notes: typed notes with an optional title, tags (rename, color, delete), search, date filters and sort.
  Stores `notes` and `tags` in `bleat_data` (`DATA_VERSION` 1), backed up with the shared format.
- Voice: live listening and Import recording, turned into text on the device with Whisper tiny.en and Silero VAD
  (onnxruntime-web wasm). Text is saved into the note as it comes; stopping opens the note. Low-confidence words
  show as `<unclear>` (threshold in `src/config/speech.ts`).
- The speech model downloads once with a progress ring (shared `ProgressRing`, #262), is checked by sha256 and kept
  in `bleat_model`. It is not precached by the service worker and not backed up; Reset deletes it.
- `licenses.txt` includes the Whisper (MIT, OpenAI) and Silero VAD (MIT) licenses and the packages bundled into the speech worker (Transformers.js, ONNX Runtime), which the shared `licenseNotices` doesn't see on its own (`workerPackages` in `scripts/modelAssets.mjs`).
