# Changelog

All notable changes to Bleat are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.12] - 2026-12-24

### Changed

- The Tags manager from the side menu keeps the app header, menu button, and tabs visible (shared 0.34.0).
- Service worker shell cache `bleat-shell-v23` to `bleat-shell-v24`.

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `bleat-shell-v22` to `bleat-shell-v23`.

## [0.2.11] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `bleat-shell-v21` to `bleat-shell-v22`.

## [0.2.10] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.0.
- Tag management is gathered in the menu: **Tags** now opens the shared full-screen tags manager, with a New tag row and Rename, Color, and Delete buttons on each tag. Deleting a tag still offers Undo.
- Removed the pencil **Edit tags** button next to the tag filters on Notes.
- Help: **Edit tags** now points to Tags in the menu.
- Service worker shell cache `bleat-shell-v20` to `bleat-shell-v21`.

## [0.2.9] - 2026-12-22

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.2.8] - 2026-12-22

### Changed

- The build can also target `bleat.horsepocket.com` (subdomain move, #228). The app at `/bleat/` works as before.

## [0.2.7] - 2026-12-22

### Changed

- Removed styles that duplicated `@hp/shared`; nothing looks different.
- Service worker shell cache `bleat-shell-v19` to `bleat-shell-v20`.

## [0.2.6] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `bleat-shell-v18` to `bleat-shell-v19`.

## [0.2.5] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.0. Edit tags is the shared `ItemManagerSheet`, with the same renaming, colors, note counts and deleting as before.
- Tags in the side menu opens Edit tags without going to the Notes filters.
- Service worker shell cache `bleat-shell-v17` to `bleat-shell-v18`.

## [0.2.4] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, search bar and tab bar use the shared `AppChrome`, and the tag color picker is the shared `ColorSelect`.
- Deleting a note or a tag shows an Undo toast with a slim countdown bar. Undo puts the note back where it was, or the tag back with its links on the notes that had it.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `bleat-shell-v16` to `bleat-shell-v17`.

## [0.2.3] - 2026-12-21

### Fixed
- Android's Back button now closes the Tags sheet, the voice discard question, Help, About, and Achievements, instead of leaving Bleat.

### Changed

- Upgraded `@hp/shared` to 0.27.0 (#404).
- Reading a note and adding or editing a note are full-screen views on every screen size, with the shared back arrow pinned top-left. While reading, Delete and Edit stay in the pinned bottom bar, and the separate Close button is gone because the back arrow closes the note. While adding or editing, Delete (for an existing note), Cancel, and Save stay in the pinned bottom bar.
- The Tags sheet is a popup card with the pinned circle `X`. Each tag is one compact line: its name, a color selector, how many notes use it, and the trash can. The new-tag row has the name, the color selector, and Add on one line. Service worker shell cache `bleat-shell-v15` to `bleat-shell-v16`.
- While reading or editing a note, the Notes tab behind the note screen no longer scrolls, and closing the note returns to the same spot in the list.
- Android's Back button now closes an open note and returns to the Notes tab instead of leaving Bleat. Closing the note with Close, Cancel, Save, or Delete leaves Back working as before.
- When reading a note, Close now sits in the pinned bottom bar next to Delete and Edit, so it stays in view instead of scrolling with the note. Only the note text scrolls. Service worker shell cache `bleat-shell-v14` to `bleat-shell-v15`.

## [0.2.2] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.

## [0.2.1] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.1.

## [0.2.0] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import.
### Added

- Notes can use Markdown: bold, italic, strikethrough, inline code, code blocks, headings, bulleted and numbered lists, and checklists, shown formatted when reading a note. Tapping a note now opens it for reading, with Edit to change it. Checklist boxes can be tapped while reading and save in place; checked items are dimmed and struck through. The note form has a slim formatting bar under the note (Checklist, Bullet list, Numbered list, Bold, Indent, Outdent, Code) that sits just above the on-screen keyboard while it's open. Enter on a list or checklist line starts the next item, and Enter on an empty item ends the list. The note list preview and first-line titles leave out the Markdown markers. Service worker shell cache `bleat-shell-v9` to `bleat-shell-v10` (#336).
- The microphone in Add/Edit Note now dictates straight into the note field instead of switching to the Voice tab. It shows a compact progress ring while the speech model downloads or gets ready, turns into a stop button with the mic-level glow while listening, and shows a short message if the microphone or model fails. Save while listening finishes transcribing first, so the last words are kept (#329).
- Bleat gets eight local, one-time achievements from the shared achievements module (Jotted Down, First Words, Keep Talking, Tape Deck, Tagged, Tag Manager, Word Search, Narrowed Down), with the locked menu entry, quiet toast and toast setting. The `bleat_data` database moves to version 2 for the shared `achievements` store. Achievements aren't in backups, and Reset clears them.

### Changed

- Help no longer mentions Achievements, so they stay a surprise behind the locked menu entry (#327).
- Upgraded `@hp/shared` to 0.24.0, so About no longer links to the retired Data Collection page (#261).

### Changed
- Aligned Bleat UI with shared Horse Pocket patterns: switched NoteForm Delete to the shared red trash icon (`TrashDeleteButton`), inherited pinned bottom Cancel/Save actions and shared layout styles, and upgraded `@hp/shared` to 0.23.0 (#264, #231).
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
