# Changelog

All notable changes to Bleat are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- Updated shared in-app wording (About dev notice, first-visit notice, Help intro + GitHub Discussions link, menu data/storage lines, removed Lucide credit) and upgraded `@hp/shared` to 0.22.0 (#240, #214).

## [0.1.3] - 2026-12-17

### Changed

- The header **Install** button is removed; Install stays in the side menu (#330). Service worker shell cache `bleat-shell-v3` to `bleat-shell-v4`.

## [0.1.2] - 2026-12-17

### Fixed

- Voice: starting the mic after a page refresh could fail many times in a row with "Failed to fetch" until the saved model finally loaded. Stored model files are now read into memory as soon as they come out of IndexedDB and passed to the speech engine as bytes instead of as stored Blobs, a failed read is tried again, the models load one at a time, and a failed load is retried inside the app up to 3 times. A load error without useful text now says "Couldn’t load the model.". Service worker caches `bleat-shell-v2` to `bleat-shell-v3` and `bleat-assets-v2` to `bleat-assets-v3`.

### Changed

- Voice: shorter error messages: "Couldn’t load the model.", "File couldn’t be read.", "Download interrupted. Try again." (was "The speech model download was interrupted. Check the connection and try again.") and "Couldn’t download the model." (was "The speech model couldn’t be downloaded. Check the connection and try again.").
- Voice: the transcript on the Voice tab is cleared when its note form closes and when leaving the Voice tab. Leaving while listening or loading stops it like the stop button, so the text is still saved in the note.

## [0.1.1] - 2026-12-17

### Fixed

- Voice: the speech model download no longer goes through the service worker, which passed every `/models/` request on with its own fetch. A dropped connection is retried up to 4 times per piece and continues from the bytes already received (Range request), and files already downloaded and checked are kept for the next try. A network failure now says "The speech model download was interrupted. Check the connection and try again." instead of "Failed to fetch". Service worker caches `bleat-shell-v1` to `bleat-shell-v2` and `bleat-assets-v1` to `bleat-assets-v2`.

### Added

- Edit tags (the pencil on Notes) can add a tag ahead of time, with a name and an optional color, checked like a new tag in the note form. The empty list says "No tags yet."

## [0.1.0] - 2026-12-17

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

### Changed

- Kale's wording: About says "Bleat lets you take notes with text or voice. Recordings are never saved.", and the Voice tab line before the first download says "Speech-to-text model: Whisper tiny.en 60 MB". The name and size come from the build (the model files in `models.lock.json` plus ONNX Runtime's WebAssembly file, rounded to whole MB).

