# `@hp/shared`

Code the Horse Pocket apps (Couch, Wad, Shed, and later ones) pull in at build
time. It is modules only, not an app. The portal uses only the legal notice, from 0.1.0.

## Layout

| Folder | What | Needs React |
| --- | --- | --- |
| `src/core/` | Storage, Reset app data, URLs, legal notice state, backups (format, hardening, optional encryption), fair random pick (`randomIndex`, `pickRandom`) | no |
| `src/web/` | Browser helpers: file download and read, service worker, lazy on-device text reading (`createOcrReader`), barcode reading from a photo (`readBarcode`) | no |
| `src/ui/` | Hooks and components: `AppChrome`, `Toast` / `useToast`, `ConfirmSheet`, `ColorSelect`, `ItemManagerSheet`, `SideMenu`, `HelpSheet`, `AboutSheet`, `TabBar`, `LegalNotice`, focus trap, install prompt, tab swipe, header search, sort menu, and filter chips, the live `CameraScanner` (and its `BarcodeCameraScanner` preset), `useCameraAccess`, the `FloatingAddButton`, the achievements screen, toast and menu entry, `DieIcon`, `TrashDeleteButton`, and the `ProgressRing` for slow on-device work | yes |
| `src/styles/` | `theme.css` (tokens, base) and `chrome.css` (shell, tabs, buttons, sheets, side menu) | no |
| `src/vite/` | `securityMeta` (CSP and referrer meta tags), `helpMd` (builds Help from `HELP.md`) and `licenseNotices` (third-party `licenses.txt`) plugins, and `ocrAssets` (`copyOcrAssets`) | no |

Each app keeps its own copy of what is app-specific: its CSP host list, help text,
storage keys, data shape, and extra CSS tokens.

## Use it

Pin a snapshot in the app's `package.json`:

```json
"@hp/shared": "file:../../packages/shared/published/0.29.1"
```

That is the latest snapshot. Apps already in the repo stay on the version they pin
until their own upgrade.

The app also needs `react`, `react-dom`, and `lucide-react` (shared lists them as
peer dependencies). Because the snapshot is a symlink with no `node_modules`, tell Vite
and TypeScript to use the app's own copies.

`vite.config.ts`:

```ts
import { securityMeta } from '@hp/shared/vite';

export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react'] },
  plugins: [react(), securityMeta({ csp: [/* this app's directives */] })],
});
```

`tsconfig.app.json` (inside `compilerOptions`):

```json
"baseUrl": ".",
"paths": {
  "react": ["./node_modules/@types/react"],
  "react/*": ["./node_modules/@types/react/*"],
  "react-dom": ["./node_modules/@types/react-dom"],
  "lucide-react": ["./node_modules/lucide-react"]
}
```

Import from the package name and the CSS subpaths:

```ts
import { SideMenu, createResetPlan, hasAcknowledgedLegalNotice } from '@hp/shared';
import '@hp/shared/styles/theme.css';
import '@hp/shared/styles/chrome.css';
```

Shared source uses `.ts` import extensions and compiles under Wad's strict flags
(`verbatimModuleSyntax`, `erasableSyntaxOnly`). Keep it that way. Do not read
`import.meta.env` here; take values (such as `base`) as parameters.

## Help from `HELP.md`

Each app keeps its in-app Help in a `HELP.md` at the app root. The `helpMd` plugin reads it at
build time and the `virtual:hp-help` module gives the app plain data (strings and icon names,
never HTML) for `HelpSheet`.

```md
One intro paragraph.

## Section title

- [Camera] **Label**: What it does, in a short plain sentence. Use `inline code` if needed.
  A long item can continue on indented lines.
- **Label**: The icon in square brackets is optional.
```

Rules: one intro paragraph, then `##` sections (no `#` title), each with at least one item, and
every item needs `**Label**: text`. Section titles and item labels must be unique. Raw HTML,
unclosed backticks, or an icon name the app did not list fail the build with the line number.

`vite.config.ts`:

```ts
import { helpMd, securityMeta } from '@hp/shared/vite';

plugins: [react(), securityMeta({ csp: CSP }), helpMd({ icons: ['House', 'Square'] })],
```

In the app, add `/// <reference types="@hp/shared/virtual-help" />` to `src/vite-env.d.ts`, then:

```tsx
import help from 'virtual:hp-help';
import { House, Square } from 'lucide-react';
import { HelpSheet, resolveHelp } from '@hp/shared';

const HELP = resolveHelp(help, { House: <House size={18} />, Square: <Square size={18} /> });
// <HelpSheet appName={SITE.name} intro={HELP.intro} sections={HELP.sections} ... />
```

Keep the icon names in `vite.config.ts` and the map in sync. `resolveHelp` also throws on an
unknown name, so a mismatch shows up on the first run.

## Third-party license notices (0.19.0, #248)

`licenseNotices({ appName })` writes `licenses.txt` to the build root with the license text of every
third-party package bundled into the app, since the build strips license comments. List packages whose
files are copied into `public/` without being bundled in `extra` (Shed: Tesseract's worker, cores and model).
Nothing links to it in the app. `copyOcrAssets` also copies Tesseract's `worker.min.js.LICENSE.txt`.

```ts
plugins: [react(), securityMeta({ csp: CSP }), helpMd({ icons }), licenseNotices({ appName: 'Shed', extra: ['tesseract.js-core'] })],
```

## Search, sort, and filter

`HeaderSearch` is the one search field under the app header, outside the tabs. Since 0.17.0 it goes in a `<div className="header-below">` right after `</header>`, so on phones only the title bar stays pinned and the search scrolls away with the page. Render it
once and leave it mounted. It does not call the network and it does not save the text.
Put the string in component state. Pass `tabKey`; changing it clears the field.

| Mode | When | Placeholder | Icon | What it does |
| --- | --- | --- | --- | --- |
| `local` | List tabs | Search this list | Magnifying glass | Filters loaded rows as you type |
| `online` | Discover | Discover something new | Globe | Calls `onSubmit` with the trimmed text. The app runs its existing search |

Since 0.14.0 (#175 item 3) an icon-only magnifier submit button (accessible name "Search") sits beside
the field in both modes, so the bar looks the same on every tab. Enter still submits. In `online` mode
the button is disabled only while `busy` is true, and submitting empty text does nothing. In `local` mode submitting only
closes the on-screen keyboard, because the list already filters as you type.

Local matching is case- and accent-insensitive. The app chooses the fields (`textOf`):
title, plus author for books, or name for authors. `applyListQuery` runs the active
filters, then that search, then the active sort. `EmptyMatches` says "No matches in your
Watchlist" when you pass `Watchlist`.

`SortSelect` and `FilterChips` take the options for that screen. `ListControls` lays
chips on the left and the sort menu on the right. `pickOption` keeps a saved value only
when it is one of those options. `PlatformFilterMenu` (0.34.1) is the compact checkbox
menu Couch uses for platforms; pass `noun` to reuse it for another list.
`ReorderableList` (0.35.0) reorders rows by pointer drag or by Arrow Up/Down on the handle.

```tsx
import {
  applyListQuery,
  compareFoldedText,
  EmptyMatches,
  FilterChips,
  HeaderSearch,
  ListControls,
  SortSelect,
  type ChipOption,
  type SortOption,
} from '@hp/shared';

const types: ChipOption<'all' | 'show' | 'movie'>[] = [
  { value: 'all', label: 'All' },
  { value: 'show', label: 'Shows' },
  { value: 'movie', label: 'Movies' },
];
const sorts: SortOption<'title' | 'newest'>[] = [
  { value: 'title', label: 'Title A–Z', shortLabel: 'Title' },
  { value: 'newest', label: 'Newest to oldest', shortLabel: 'Newest' },
];

<HeaderSearch
  tabKey={tab}
  mode={tab === 'discover' ? 'online' : 'local'}
  value={query}
  onValueChange={setQuery}
  onSubmit={runDiscoverSearch}
/>

const visible = applyListQuery(items, {
  query,
  textOf: (item) => [item.title, item.author],
  filters: [type === 'all' ? () => true : (item) => item.kind === type],
  compare: (a, b) => compareFoldedText(a.title, b.title),
});

<ListControls
  filters={<FilterChips label="Filter by type" options={types} value={type} onChange={setType} />}
  sort={<SortSelect options={sorts} value={sort} onChange={setSort} />}
/>
{visible.length === 0 && <EmptyMatches listName="Watchlist" />}
```

Styles for these controls are in `chrome.css`, scoped under `hp-*` so they do not restyle
the copies still in the apps. Apps are not wired to this yet.

## Progress for slow on-device work (0.20.0, #262)

For work that takes a while on the device, such as a first-time model download or reading a photo. It shows real
progress, never a fake timer, and no wording: the visual alone shows what's happening.

- `ProgressRing({ value, label, size?, icon?, color?, motion? })`: a ring that fills with color as `value` goes from
  0 to 1 and keeps turning at a steady pace the whole time, even between updates, so a stall is visible. `value: null`
  means the total isn't known yet (it keeps moving with no fill). `label` is for screen readers only
  (`role="progressbar"` with `aria-valuenow`). The app's `icon` sits still in the middle.
- `ProgressMotion({ motion, children })`: the same steady motion around an app's own visual (`spin` or `pulse`).
- Reduced motion: with the device's reduced-motion setting on, both use a slower, gentle pulse instead of spinning.
- Pure helpers: `clampProgress`, `progressOf(done, total)` and `megabytes(bytes)` (for "12.3 / 40.0 MB").

The look is a starting point. Each app picks its icon, color (`color` or `--hp-progress-color`, else `--accent`),
size and placement. The styles are in `chrome.css`, which apps already import.

```tsx
<ProgressRing value={progressOf(loaded, total)} label="Downloading the speech model" icon={<Mic size={20} />} />
```

## Small helpers, media access and form fields (0.20.0)

- **Ids and days.** `newId()` gives a record id (`crypto.randomUUID` where available). `localDayKey(date)` gives the local
  calendar day as `YYYY-MM-DD`. Pure code and `node --test` files can import them from `@hp/shared/ids`, and
  `isPlainRecord` from `@hp/shared/safety`, without pulling in React.
- **Camera and microphone.** `hasMediaInput('audioinput' | 'videoinput')` says whether the device has the input
  (`null` when the browser can't tell). `isPermissionBlocked('camera' | 'microphone')` is true when the person blocked it.
  `mediaBlockedNote('Microphone', appName)` is the short note shown then: keep the button, and say how to allow access.
- **Form fields.** Shed's form look as namespaced classes: `hp-field` (a label and its control), `hp-field-label`,
  `hp-input` (inputs, selects, textareas), `hp-form-error`, and `hp-form-actions` with an `hp-form-spacer` between
  Delete and Cancel / Save.

## Rules shared code follows

- **Legal notice is per app.** `LegalNotice` and `hasAcknowledgedLegalNotice(appId)` use
  `<appId>_legal_ack_v1`. `createResetPlan` owns every `<appId>_*` key, so Reset app data
  clears it. It is not part of a backup. Bump `LEGAL_TERMS_VERSION` when the legal pages change.
- **Backups.** `{ format: 'horse-pocket-backup', version: 1, exportedAt, apps: { <appId>: { version, data } } }`.
  An app reads and writes only its own section and rebuilds its data from known fields. Files over
  50 MB are refused, `__proto__`, `constructor`, and `prototype` keys are rejected, and any URL
  in imported data still goes through `safeHttpUrl`. Passwords are optional and never stored.
  The Your Data menu hides the password behind a "Protect with a password" checkbox (off by default).
  Ticking it shows Password and Confirm password fields and a note that a forgotten password can't be
  recovered. Unticking clears both. The rules live in `core/backup/exportProtection.ts`:
  `setProtect(state, checked)` and `checkExportProtection(state)`, which returns `{ ok: true, password: null }`
  for a normal file, `{ ok: true, password }` to encrypt, or `{ ok: false, message, field }`.
  The encrypted file format (PBKDF2-SHA256 into AES-256-GCM) did not change in 0.11.0.
  Since 0.25.2, on browsers where `navigator.canShare({ files })` is true, Export prepares the backup and
  opens a small box under the button with **Save file**, **Share**, and **Cancel**. Share hands the file to
  the device's share sheet. Other browsers download right away (`web/shareFile.ts`).
- **No new hosts, no network calls, no secrets.**

## Test

```sh
cd packages/shared
npm install
npm run typecheck
npm test
```

`.github/workflows/shared.yml` runs both on pull requests that change `packages/shared/**`.
The tests cover `core` and list search, filter, and sort. Since 0.16.0 they also render `ModalSheet` and `TrashDeleteButton` to static
markup. Other UI components are typechecked here and rendered when an app adopts them.

## Versioning

SemVer. The working source is `src/`; frozen releases are copied to `published/<version>/`
with `npm run snapshot` and tagged `shared-v<version>`. Apps pin one snapshot and upgrade
when ready. Update `package.json`, `src/version.ts`, and `CHANGELOG.md` together. See
[CONTRIBUTING.md](../../CONTRIBUTING.md). Do not publish to npm or use Actions artifacts.

`SHARED_VERSION` is exported for code that needs the version. Since 0.14.0 the About sheet does not show it (#175 item 7).

## Saved data: the app's own database (0.8.0)

The person's data lives in IndexedDB, one database per app (`<appId>_data`), not in localStorage
(about 5 MB for the whole site, and every app shares it). Small view settings may stay in
localStorage under the app's prefix, saved with `saveUserData`. Caches keep `writeStorage`.

```ts
const database = await openAppDatabase({ appId: APP_ID, stores: ['log', 'foods', 'settings'] });
const log = await database.loadCollection<LogEntry>('log');      // each record is keyed by its id
const profile = await database.loadDoc<Profile>('settings');     // one document
void database.saveCollection('log', log, (entry) => entry.id);   // writes only what changed
void database.saveDoc('settings', profile);
```

- **Order.** Records come back in id order. Sort after loading, or keep a position field.
- **Ids must be unique.** If two records share an id, the later one wins.
- **One store, one kind.** Use a store for `saveCollection` or for `saveDoc`, not both.
- **Saves report themselves.** A refused save shows the failed-save banner. Saves never overlap. Saving a
  store again before its queued save starts writes only the newest state.
- **Startup.** `useStartupLoad(load)` runs your load once and gives `loading`, `ready` or `failed`.
  Show `StartupScreen` until it is ready. `load` opens the database, runs the move below, then reads the records.
  If IndexedDB is unavailable the app shows a message. It does not fall back to localStorage for user data.
- **Reset.** `createResetPlan` deletes `<appId>_data` and nothing else. Other databases on the site,
  such as Tesseract's `keyval-store`, are never touched.
- **Menu and banner.** `SideMenu` takes `database` and shows the app's size and the site's usage from
  `navigator.storage.estimate()` (`estimateStorage`), warning at 80%. `SaveFailureBanner` and `useSaveFailed`
  show a persistent alert with a Download backup button (`downloadPlainBackup`) while a save is refused.

### Store layout (0.19.0, #266)

Guidelines, not strict rules. Each app owns its stores, record fields and data version; shared owns the
database plumbing (names, keys, `_meta`, Reset, the backup envelope, achievements).

- **Lists go in per-record stores**, one record per item, not in one big document. `saveList` keeps the
  list's order (each record holds its place); `saveCollection` is fine when the app sorts after loading.
  Two tabs editing different items then keep both edits (#152), and a save writes only what changed.
- **Separate values** (settings, counters, the current selection) go in a field store: `saveFields` writes
  one record per field, so changing one setting doesn't rewrite the others.
- **Other tabs.** After a save, other open tabs of the app hear about it. Reload the changed stores in
  `onChangedElsewhere` and show the result, so a stale tab doesn't save over a newer edit.
- **Times** are ISO strings and calendar days `YYYY-MM-DD`; use epoch ms only with a stated reason.
  **Ids** are strings, unique in their store, and stable for the record's life.
- **What travels in a backup.** User settings worth keeping live in the database and in the backup.
  Device-only preferences (the Add button spot, the legal notice) may stay in prefixed `localStorage`.
  Caches and downloaded models stay out of backups, and Reset removes only the app's own.
- **Backups keep their shape.** The backup holds the app's data as the app uses it, not the store layout,
  so a store change needs no data version bump and older backups still import.

```ts
const database = await openAppDatabase({ appId: 'wad', stores: ['data', 'income', 'fields'], version: 3 });
const income = await database.loadList<IncomeRow>('income');            // saved order
const fields = await database.loadFields('fields');                     // { timeframe: 'monthly', ... }
void database.saveList('income', income, (row) => row.id);
void database.saveFields('fields', { timeframe, plan });
const stop = database.onChangedElsewhere((stores) => { /* reload those stores */ });
```

### Moving one document into per-record stores

An app that saved everything as one document moves it once with `splitDocStore`. It builds the new
records with `split` (from the app's sanitizer), writes them in one transaction, reads them back and checks
they match, runs the app's own `check`, marks the move done, and only then deletes the old document. Any
failure keeps the old document and returns `'failed'`; show the can't-open screen, and the next start tries
again. Keep the old store in the store list (raise `version` to add the new stores).

```ts
const result = await splitDocStore({
  appId: APP_ID,
  database,
  from: 'data',
  split: (old) => {
    const data = sanitizeData(old);
    if (!data) return null;                          // unusable: left in place, app starts empty
    return new Map([['income', listEntries(data.incomeRows, (r) => r.id)], ['fields', fieldEntries({ timeframe: data.timeframe })]]);
  },
  check: async (old) => recordSignature(await loadData(database)) === recordSignature(sanitizeData(old)),
});
if (result === 'failed') throw new Error('Could not move saved data');
```

### Moving old localStorage data

```ts
const result = await migrateFromLocalStorage({
  appId: APP_ID,
  database,
  keys: ['shed_log_v1', 'shed_foods_v1'],          // deleted only after a verified copy
  copy: async (old) => {
    const log = sanitizeLog(JSON.parse(old.shed_log_v1 ?? '[]'));
    await database.saveCollection('log', log, (e) => e.id);
    return { log: log.length };                      // expected record count per store
  },
});
if (result === 'failed') throw new Error('Could not move saved data'); // stop: the old data is untouched
```

It copies, checks the counts, marks the move done inside the database, then deletes the old keys. A
failed move keeps the old keys and is tried again at the next start. Treat `'failed'` as a startup
failure: starting on an empty database would let a later retry overwrite new edits. Remove the helper
and every call to it in a later release, once everyone has moved.

Failed saves: `saveUserData`, `reportSaveResult`, `hasSaveFailed`, and `subscribeSaveStatus` (core) track whether
the last save failed, and `AppDatabase` reports its own saves the same way.

## Floating add button (0.6.0)

`FloatingAddButton` is a round add button that floats over the app: bottom right, above the phone tab bar,
and at the bottom right of the window when the tabs are at the top (768px and wider). Tap to act. Press and
hold, then drag, to move it; it snaps to the left or right edge. It works the same with no dragging.
The app owns saving the spot, so shared touches no storage. Keep the key under the app's prefix and cover it in Reset.

```tsx
const [spot, setSpot] = useState(() => parseFloatingPosition(readJson('shed_fab_v1')));
<FloatingAddButton
  label="Add"
  position={spot}                 // FloatingPosition { x, y } from 0 to 1, or null for the default
  onPositionChange={(p) => { setSpot(p); save(p); }}
  onPress={() => openAddSheet()}
/>
```

`parseFloatingPosition` rejects anything that is not two numbers and clamps the rest, so a saved or imported
value can never put the button off screen. Fractions (not pixels) keep it on screen when the window resizes.

## Camera and text reading (0.5.0)

Shared has no limits or hint wording of its own. The app passes them in.

`CameraScanner` (import `@hp/shared/styles/camera.css` after the theme and chrome styles):

```tsx
<CameraScanner
  thresholds={SCAN_THRESHOLDS}   // ScanThresholds: light, glare, motion, focus, timing
  hints={SCAN_HINTS}             // ScanHints: starting, dark, bright, glare, moving, no-label, blurry, ok
  frameAspect={0.75}             // frame width ÷ height
  capturePad={0.1}               // saved photo = frame + this share on each side
  text={{ title: 'Scan label' }} // optional: heading, button labels, camera problem text
  onCapture={(photo, issue) => {}}
  onUnavailable={(problem) => {}}
  onUseCameraApp={() => {}}
  onChoosePhoto={() => {}}
  onClose={() => {}}
/>
```

Close or unmount `CameraScanner` in `onCapture`. After a capture its `capturing` state stays true (the shutter stays disabled),
so leaving it open leaves a dead camera. `thresholds` and `onUnavailable` are read once, when the camera starts; changing them
later has no effect until the camera is reopened.

`checkScanConfig({ thresholds, frameAspect, capturePad })` returns a list of problems (empty is fine); use it in
a test. `@hp/shared/frame-analysis` exports the pure checks for tests run with `node --test`.

`createOcrReader` (Tesseract.js stays out of shared and loads on the first read):

```ts
const reader = createOcrReader({
  app: 'shed',                                  // names the IndexedDB model entry: shed-ocr
  loadTesseract: () => import('tesseract.js'),  // lazy chunk, from the app's node_modules
  absoluteAssetUrl,                             // app helper: ocr/... as an absolute URL on this site
  parameters: ({ PSM }) => ({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK }),
});
const text = await reader.read(photo, (p) => {}); // reader.cachePath for Reset app data
```

`scripts/copy-ocr-assets.mjs` in the app (run on dev and build; add `public/ocr/` to `.gitignore`):

```js
import { fileURLToPath } from 'node:url';
import { copyOcrAssets } from '@hp/shared/ocr-assets';
copyOcrAssets({ appRoot: fileURLToPath(new URL('..', import.meta.url)) }); // not .pathname: it breaks on spaces
```

The app needs `tesseract.js` and `@tesseract.js-data/eng` as dependencies, and its CSP needs
`'wasm-unsafe-eval'` and a `worker-src` that allows the app (`'self'`). Shed uses `worker-src 'self' blob:`. The reader
loads the worker from the app (`workerBlobURL: false`), so `'self'` is what it needs; Shed keeps `blob:` because nobody has checked in a
browser that it can go. Assets come from the app itself, never a CDN. The app's Reset app data
must delete the reader's IndexedDB model entry (`reader.cachePath`, see Shed's `src/lib/reset.ts`).

## Achievements (0.12.0)

Local, just-for-fun achievements (#49). `createAchievements({ database, list })` in `core` is the engine; `useAchievements`, `AchievementToast`, `AchievementsMenuEntry`, `AchievementsScreen` and `AchievementToastToggle` in `ui` are the pieces. Each app passes its own list (id, name, short hint) and calls `earn(id)` the first time a person uses a feature.

Adoption checklist for each app (#125 to #128):

- [ ] Add `ACHIEVEMENTS_STORE` (`'achievements'`) to the app's `stores` **and raise the app's database `version`**. `onupgradeneeded` only runs on a version change, so without the bump the store is never created. The bump is safe: existing stores and data are kept.
- [ ] Create the engine once, call `load()` at startup, and call `earn(id)` where the person uses the feature.
- [ ] Put `<AchievementsMenuEntry>` in `SideMenu`'s `extraItems`, render `<AchievementToast>` once, and open `<AchievementsScreen>` from the entry.
- [ ] Keep achievements out of `exportData` and out of imports. Reset already clears them, because it deletes the whole `<appId>_data` database.
- [ ] Bump the app's service worker cache.

Saves of achievements are quiet: a failed one never shows the app's "save failed" banner. If the first load fails, `earn()` retries the load once.

## Barcodes (0.13.0)

`readBarcode` reads a barcode from a still photo with the browser's `BarcodeDetector` (Chrome and Edge on Android, ChromeOS,
and macOS; not Safari or Firefox). It runs on the device and uploads nothing. It is generic: it returns what the detector saw,
and the app does its own checks (Shed cleans and validates UPC and EAN digits, Loft will check ISBNs: 978 or 979, EAN-13).

```ts
import { canReadBarcodes, readBarcode, readBarcodes } from '@hp/shared';

const FORMATS = ['ean_13', 'upc_a', 'ean_8', 'upc_e'];
const canScan = await canReadBarcodes(FORMATS);   // false: show a "type the number" field instead
const code = await readBarcode(photo, FORMATS);   // { rawValue: '036000291452', format: 'upc_a' } or null
const all = await readBarcodes(photo, FORMATS);   // every code in the photo, in the detector's order
```

- `canReadBarcodes(formats)` is true when `BarcodeDetector` exists and reads **at least one** of the formats. `readBarcode`
  asks the detector only for the formats it supports (an unsupported name makes the browser throw), so a browser without
  `upc_e` can still read the rest. The detector's supported list is asked once.
- `photo` is a Blob (what `CameraScanner` gives `onCapture`, or a chosen file) or anything `createImageBitmap` accepts. A Blob is
  decoded to a bitmap and closed afterward; a bitmap you pass in stays yours.
- No code, an empty `formats` list, or no `BarcodeDetector` gives `null` (`[]` for `readBarcodes`). A photo that can't be
  decoded throws, so catch it and say the photo couldn't be read.
- Format names are the detector's (`ean_13`, `ean_8`, `upc_a`, `upc_e`, `code_128`, `qr_code`, ...). Shared does not list or
  check them.

`BarcodeCameraScanner` is `CameraScanner` with a barcode setup: a wide frame (`BARCODE_FRAME_ASPECT`, 1.8), a roomy saved photo
(`BARCODE_CAPTURE_PAD`, 0.15), barcode hints (`BARCODE_SCAN_HINTS`), and barcode wording (`BARCODE_CAMERA_TEXT`). The app still
passes `thresholds` and the handlers, and may override `frameAspect`, `capturePad`, `hints`, or `text`; an override replaces only
what it names, down to a single camera problem message.

The default glare hint, "Glare on the barcode. Tilt the package a little.", is product wording. Apps that scan something else,
such as Loft for books, should override it (`hints={{ glare: '...' }}`).

```tsx
<BarcodeCameraScanner
  thresholds={SCAN_THRESHOLDS}
  text={{ problems: { none: 'No camera was found. Choose a photo or type the number.' } }}
  onCapture={(photo) => { close(); void readBarcode(photo, FORMATS).then(/* ... */); }}
  onUnavailable={() => {}} onUseCameraApp={() => {}} onChoosePhoto={() => {}} onClose={close}
/>
```

`barcodeCameraProps(overrides)` returns the merged props if you use `CameraScanner` directly. Import `@hp/shared/styles/camera.css`
as for any camera. Shared has no barcode `thresholds` of its own: the light and focus limits are the app's, and Shed reuses its
label-scanner limits until someone tunes them on a real phone. Remember the CSP and Reset rules do not change: no new host and
no stored data.

## 0.14.0: tab badges, menu labels, neutral text (#175, #172)

- **`TabBar` badges.** A tab definition takes an optional `badge` number. It is hidden when missing or 0,
  and shows "99+" above 99 (`formatTabBadge` in `ui/tabBadge.ts`). The badge is read with the tab label.
- **`SideMenu` install name.** Optional `installName` is the name in the menu's Install entry
  ("Install <installName>"). It defaults to `appName`. Pass the full name ("Couch from Horse Pocket") to match
  the app's full name (#160). The menu title, storage line and reset text still use `appName`.
- **`SideMenu` data heading.** "Your Data" is now "Data" (#175 item 10).
- **Neutral text (#172).** Startup, failed-save, legal notice and camera-denied messages, the default
  `StorageUnavailableError` message, and the iOS install instructions no longer say "browser", "this site" or
  "tap". The non-iOS install instructions keep "browser menu", an install step. The browser-specific
  troubleshooting (private browsing, blocked storage) moves to the portal FAQ in an app-side follow-up.

## 0.15.0: fair random pick and die icon (#157)

For Couch and Loft's die button (random "watch next" / "read next") and Turn (#158). Nothing is stored.

```ts
import { DieIcon, pickRandom, randomIndex } from '@hp/shared';

const roll = randomIndex(20) + 1;          // a fair d20: 1 to 20
const title = pickRandom(watchlist);       // one item, each equally likely
```

- `randomIndex(n)` returns a whole number in [0, n). It uses `crypto.getRandomValues` with rejection sampling:
  draws in the small leftover slice at the top of the 32-bit range are thrown away and drawn again, so no value
  is favored. It never uses `Math.random`.
- `n` must be a whole number from 1 to 2^32 (one 32-bit draw can tell apart at most 2^32 values). 0, negative
  numbers, fractions, NaN and Infinity throw a `RangeError`. `n = 1` returns 0.
- `pickRandom(items)` returns `items[randomIndex(items.length)]` and throws a `RangeError` on an empty list.
  Check `items.length` first if an empty list is normal.
- `DieIcon` (`size`, default 20) is lucide's `Dice5`, the die symbol for the button. It is decorative
  (`aria-hidden="true"`), so give the button its own label, for example `aria-label="Pick one at random"`.

## 0.16.0: sheets without a close X, and the red trash delete button (#264)

Step 1 of the shared sheet and button cleanup. Shared only: apps adopt it in their own PRs.

**`ModalSheet`.** Sheets have no close X. One bottom button backs out: **Close** on sheets that don't save
anything (Help, About, details), **Cancel** on forms that save. Escape and a backdrop tap still close the sheet.
The sheet itself takes focus on open (before, the X did), so opening doesn't scroll down to the bottom button.
Focus stays trapped, and focus returns to the opener on close.

```tsx
<ModalSheet open={open} onClose={close} kicker="About" title={appName}>…</ModalSheet>            // Close
<ModalSheet open={open} onClose={close} kicker="Stall" title="Add event" dismiss="cancel">…    // Cancel
<ModalSheet … dismiss="cancel" showDismissButton={false}>…own Cancel next to Save…</ModalSheet>  // content has its own
```

- `dismiss`: `'close'` (default) or `'cancel'`. Sets the bottom button text unless `closeButtonText` is given.
- `closeButtonText`: unchanged; overrides `dismiss` (Help keeps "Got it").
- `showDismissButton`: default `true`. Set `false` when the content already has its own Cancel or Close, so the sheet never shows two back-out controls.
- `dismissDisabled`: default `false`. Disables the bottom button, for example Done before a form is ready.
- `closeLabel`: deprecated and no longer rendered (it named the X). Still accepted, so existing calls compile.

**`TrashDeleteButton`.** The red trash-can icon button for anything that deletes or clears, modeled on Shed's
row delete: `ghost-btn icon-btn` at 38px with a 16px lucide `Trash2`, colored with `--danger-text`. `label` is
required and becomes the `aria-label` and the tooltip (`title` overrides the tooltip). Add `row-delete` to keep it
at the row's trailing edge (`margin-left: auto`).

```tsx
<TrashDeleteButton className="row-delete" label={`Remove planned ${item.name}`} onClick={() => onDelete(item)} />
```

## 0.21.0: shared alerts (#330)

- **Deleted-alert merge** (`core/alertsMerge.ts`): `mergeAlerts` leaves out deleted IDs, keeps listed
  alerts' read state, and adds new candidates unread. `addDeletedAlertIds`, `sanitizeDeletedAlertIds`.

- **`HeaderAlertsButton`.** The header bell for apps with alerts, with an unread count badge. When the
  alerts range is `Off` it shows a grayed-out, crossed-out bell with no badge. The header has no Install
  button; Install stays in the side menu.
- **`AlertsSheet`.** The shared Alerts sheet (`ModalSheet`, bottom `Close`, no `X`): the alerts range
  dropdown, a compact icon toolbar (Refresh, Mark all read, Mark all unread, Clear read, and a notify
  button shown only while notification permission is `default`), and rows where a tap marks the alert
  read and opens the item, a check mark toggles read/unread, and the trailing red trash icon deletes it.
  Since 0.25.1 the title and toolbar stay pinned at the top and `Close` at the bottom; only the alerts
  list (or the empty/off message) scrolls between them.
- **Alerts range** (`core/alertsRange.ts`): `off`, `1d`, `1w` (default), `1m`, `1y`, with forward labels
  (Stall) or backward labels (Couch, Loft). `normalizeAlertsRange`, `alertsRangeOptions`,
  `alertsWindowEdge`, `isInAlertsWindow`.
- **Notifications** (`web/notifications.ts`): `getNotificationPermission`,
  `requestNotificationPermission`, `dispatchLocalNotification`, shared by the apps with alerts.

## 0.26.0: round markers and header icon button (#386)

- `CheckMarkerButton` / `BookmarkMarkerButton`: round 36px markers (44px tap area) for read, watched, or finished, and for saved.
  Props: `on`, `onToggle`, `label` (required, icon-only), optional `title` and `className`. They stop the click from reaching a parent row.
  Loft's `Markers.tsx` and Couch's watched and watchlist buttons are the originals; they can switch to these when they upgrade.
- `HeaderIconButton`: `icon`, `label`, `onClick`, optional `badge` count. Same slot and look as the Alerts bell; put it in `.header-actions`.
  `HeaderAlertsButton` renders through it with its old classes, so apps with alerts look the same.

## Overlay primitives: pinned sheets, full-screen views, scroll lock, and Back (#404)

Guidelines for overlays, meant to be applied with judgment rather than as rigid rules.

- `ModalSheet` is the popup card. Its header stays pinned at the top, the intro and content scroll in
  `.sheet-body`, and the bottom bar stays pinned at the bottom: the default `Close`/`Cancel` button, or the
  content's own `.hp-form-actions`. While a sheet is open the page behind can't scroll, and Android/browser
  Back closes it.
  - Read-only and detail popup cards generally suit `dismissStyle="x"`: a pinned top-right circle `X`
    (`aria-label` from `closeLabel`, otherwise "Close") instead of the bottom button. Escape, a backdrop tap,
    and Back still close it.
  - Form and confirm popups generally keep their pinned bottom buttons (`Cancel`/`Save`, and so on).
  - The default `dismissStyle="bottom"` keeps existing sheets as they were.
- `FullScreenView` is a full-screen dialog: a pinned top bar with an icon-only ← back arrow
  (`backLabel`, default "Back"), the title, an optional `kicker`, and optional `headerActions` on the right;
  a scrolling body; and an optional pinned `footer` for `Cancel`/`Save`, `Delete`/`Cancel`/`Save`, or icon
  buttons with `Done`. `backDisabled` disables the arrow. Scroll lock and Back handling are built in.
  Shared Help, Achievements, and Alerts use it; About stays a popup card with the circle `X`.
  `layout="chrome"` (0.34.0) is for menu-opened list and manager views: the view sits below the pinned app
  header and above the phone tab bar (below the whole top chrome on wider screens), so the app icon, title,
  menu button, and tabs stay usable. The side menu, sheets, and confirms still open above it. Picking a tab
  (tap or swipe) or another side menu item closes it; the back arrow, Escape, and Back close it as before.
  Edit forms, pickers, detail views, readers, Help, About, Achievements, and Alerts keep the default full screen.
- `useBodyScrollLock(active)` locks page scroll while `active` with the `position: fixed` approach from
  Bleat (#405) and restores the scroll position afterwards. It is ref-counted, so nested overlays keep the
  page locked until the last one closes. `ModalSheet`, `FullScreenView`, `SideMenu`, and `CameraScanner` use it.
- `useBackToClose(active, onClose)` adds a tagged history entry while `active`, so Back closes the overlay
  instead of leaving the page. Overlays stack: Back closes the topmost one only. Closing with a button,
  Escape, or a backdrop tap removes the overlay's entry. `onClose` is kept in a ref, so inline callbacks are fine.
  Main tabs don't add entries, so Back there stays normal browser Back.

## 0.28.0: shared top chrome, Undo toast, confirmation bar, and color dropdown (#417, #419)

### `AppChrome`

`AppChrome` renders the top of an app: the menu button, brand mark, title and byline, optional header
`actions` (Sift's Bookmarks, the Alerts bell), one optional `headerBelow` (usually `HeaderSearch`), and the
optional `TabBar`. It always puts them in the order `chrome.css` expects, so the phone rule that hides the
header's bottom divider above the search bar works on every tab.

```tsx
<AppChrome
  appName={SITE.name}
  byline={SITE.brandLine}
  iconSrc={`${import.meta.env.BASE_URL}favicon.svg`}
  onOpenMenu={() => setMenuOpen(true)}
  menuButtonRef={menuButtonRef}
  menuOpen={menuOpen}
  actions={<HeaderAlertsButton unreadCount={unread} alertsOff={range === 'off'} onOpen={() => setAlertsOpen(true)} />}
  headerBelow={<HeaderSearch tabKey={tab} mode="local" value={query} onValueChange={setQuery} />}
  headerBelowHidden={tab === 'profile'}
  tabs={TABS}
  activeTab={tab}
  onTabChange={setTab}
  swipe={isPhone}
/>
```

- Leave out `headerBelow` when a screen has no search bar or summary, and leave out `tabs` for an app without tabs.
- Prefer `headerBelowHidden` over leaving out `headerBelow` on some tabs, so `HeaderSearch` stays mounted and still clears when the tab changes.
- `hideTabs` leaves the tab bar out for a while, such as during an inline session.
- `brandMark` replaces the `<img>` for an app that draws its own mark, `iconClassName` changes the image class (Wad's `wad-mark`), and `menuId` sets `aria-controls` when the side menu uses another id.

### Undo toast and confirmation bar

`useToast` returns `{ toast, showToast, dismissToast }`. Render `<Toast toast={toast} onDismiss={dismissToast} />` once near the end of the app.

```tsx
showToast('Removed event.');
showToast('Deleted note.', { action: { label: 'Undo', onAction: () => restore(note) } });
```

A plain toast stays about 3 s. A toast with an action stays about 5 s, and tapping the action runs it once and closes the toast. A toast with an action also shows a slim countdown bar in the app's accent color along its bottom edge, which shrinks until the toast closes; with reduced motion it stays still. A new toast replaces the one on screen and restarts the countdown. The pill sits above the phone tab bar and the usual floating add button spot, and only its action button takes taps.

Guidelines for deletes and other destructive actions, to apply with judgment per app:

- **Undo toast** usually suits routine single-item deletes that are easy to restore, such as a note, a journal entry, or an event. Delete right away, keep the deleted item (and its place) until the toast closes, and put it back on **Undo**.
- **`ConfirmSheet`** usually suits heavier or multi-item actions, such as deleting a whole bank or list, clearing history, or removing something that holds other items. It is a toast-style bottom bar that matches the Undo toast, with the prompt (`title`, plus an optional short `body`) on the left and two circular buttons on the right: a neutral circle X (cancel) and a circle check (confirm), danger-tinted by default or accent-tinted with `tone="accent"`. The buttons' accessible names come from `cancelLabel` (default "Cancel") and `confirmLabel` (default "Delete"). A subtle backdrop blocks the page; a backdrop tap, Escape, and Back cancel. The side menu's `Reset app data` uses the same bar, which asks "Reset <app>?" with "All your data will be cleared. Are you sure?" under it in every app (0.29.1). `resetDescription` is optional and no longer shown.
- Small, quick-to-redo removals (unticking a check, removing one filter) usually need neither.
- Keep the wording short, such as "Deleted note." with **Undo**.

```tsx
<ConfirmSheet
  open={confirmOpen}
  title="Delete bank?"
  body="This deletes the bank and its questions."
  onConfirm={deleteBank}
  onCancel={() => setConfirmOpen(false)}
/>
```

### `ColorSelect`

A compact native dropdown that shows the chosen color as a dot, the control Bleat's tags and Stall's events use.

```tsx
<ColorSelect value={color} options={COLORS.map((c, i) => ({ value: c, label: COLOR_NAMES[i] }))} onChange={setColor} />
```

`noneLabel="No color"` adds an empty choice with the value `''`. A saved value outside `options` stays selectable as "Current color".

### `ItemManagerSheet`

A manager sheet for a list of named items (0.29.0), modeled on Bleat's Edit tags sheet: add an item, rename items inline, and delete with the red trash button. Works from a form or the side menu.

```tsx
// Tags (Bleat, Stable): color dropdown, optional usage counts
<ItemManagerSheet open={tagsOpen} kicker="Notes" title="Tags" itemNoun="tag" items={tags.map((t) => ({ ...t, count: counts.get(t.id) ?? 0 }))}
  colors={TAG_COLORS.map((c, i) => ({ value: c, label: COLOR_NAMES[i] }))} maxLength={40}
  countLabel={(n) => (n === 1 ? '1 note' : `${n} notes`)}
  onAdd={addTag} onChange={changeTag} onDelete={deleteTag} onClose={() => setTagsOpen(false)} />

// Custom fields or custom dates (Stable): no colors, Default checkbox
<ItemManagerSheet open={fieldsOpen} kicker="Menu" title="Custom fields" itemNoun="field" items={fields}
  showDefault defaultLabel="Default" onAdd={addField} onChange={changeField} onDelete={deleteField} onClose={() => setFieldsOpen(false)} />
```

`onAdd` receives `{ id, name }` plus `color` when `colors` is set and `isDefault` when `showDefault` is set. `onChange` gets the same item object back with the changed fields updated. Items with `locked: true` (or rejected by `canDelete`) show no delete button. By default the sheet closes with the pinned circle X; `dismissStyle="bottom"` pins a bottom button instead (`closeButtonText="Done"`).

## Custom lists, multi-select, and list sharing (0.30.0, #444)

Opt-in. An app that doesn't import these gets no new UI. Lists hold item ids only, so an item's state (watched, read, rating) stays in one place.

### Data

`NamedList` is `{ id, name, itemIds, category?, quantities? }`. Keep lists in their own store (`saveList`), include them in the app's backup export and import (rebuild with `sanitizeLists`), and they are cleared by Reset with the app database. All helpers return new data, so keep the old arrays for Undo. `@hp/shared/lists` loads them without React, for `node --test`.

| Need | Use |
| --- | --- |
| Create, rename, delete | `createList`, `renameList`, `deleteList` (names are unique per `category`; deleting a list keeps its items) |
| Add | `addItemsToLists(lists, listIds, itemIds)` |
| Remove from the list on screen | `removeItemsFromList(lists, listId, itemIds)`: delete `orphanedItemIds` (now on no list) from the app too, with Undo |
| Delete from All | delete the item, then `removeItemsFromAllLists` |
| What to show | `visibleItemsForList(items, lists, activeListId)`; `ALL_LISTS` shows each item once |
| Servings per item | `setListItemQuantity` |

**Meals** (a list that points at a catalog) must ignore `orphanedItemIds`: taking a food out of a meal never deletes the saved food.

### UI

```tsx
const select = useMultiSelect();

<ListFilterBar lists={lists} value={listId} onChange={(id) => { select.exit(); setListId(id); }} />
{visibleItemsForList(items, lists, listId).map((item) => (
  <article key={item.id} className="card" {...select.itemProps(item.id)}>…</article>
))}
<SelectionActionBar count={select.count} onExit={select.exit} onPrimary={() => setPicking(true)}
  onRemove={listId === ALL_LISTS ? undefined : removeSelected} />
<ListPickerSheet open={picking} onClose={() => setPicking(false)} lists={lists}
  onCreate={(name, category) => { /* createList, save, return the id */ }}
  onDone={(listIds) => { /* addItemsToLists */ setPicking(false); select.exit(); }} />
```

- Call `select.exit()` when the tab or filter changes, or `select.prune(visibleIds)` after a search. Add `data-no-select` to a control that a hold should ignore.
- Holding is about 450 ms; moving more than 10 px is a scroll. Shift+Enter on a focused card does the same.
- `SelectionActionBar` shows icon buttons only (list-minus for remove, list-plus for add); `removeLabel` and `primaryLabel` set their accessible names and tooltips. It hides the floating add button while it shows. `extraActions` adds icon buttons before remove, such as a watched toggle (0.31.0).
- `ListFilterBar` is a compact dropdown since 0.31.0. `allLabel` names its first option (default "All").
- `ActionMenu` (0.31.0) is an icon-only ellipsis button (`aria-haspopup="menu"`) that opens a small menu inside the screen. Each item is `{ label, icon, onSelect, danger? }`. It closes on an outside tap, Escape, Back, or after an item is picked, and its taps don't reach the row underneath.
- `ListManagerSheet` is full screen with the pinned back arrow since 0.31.0. Since 0.34.0 it, `TagManagerSheet`, and any `FullScreenView` with `layout="chrome"` sit below the app header and above the phone tab bar, so the side menu and tabs stay reachable.
- `ListPickerSheet` takes `allOptionLabel` to put a choice such as "Watchlist" first (returned as `ALL_OPTION`), and `hideNewList` to leave out the new-list row, for a "Remove from…" picker (0.31.0).
- Put `<ListsMenuEntry>` in `SideMenu`'s `extraItems` to open `ListManagerSheet`.
- `ListPickerSheet` takes `categories` (`{ value, label }`) to group lists such as meals. `ListManagerSheet` takes `category` to show one group (for example, the meals tab on screen) and `categories` (the values) to check imports.

### Share files

Share: on Chromium browsers, which refuse `.json` files, a list or backup is shared as a `text/plain` copy named `<name>.json.txt`, and a refused share saves the file instead (0.31.0).

One list per file, never part of a backup, and importing only adds. `ListManagerSheet` handles the buttons, file, and checks; the app supplies the items:

```tsx
<ListManagerSheet … listType="watchlist"
  getShareItems={(list) => visibleItemsForList(items, lists, list.id).map(toShared)}  // no ratings, watched marks, or logs
  parseItem={parseShared}                                                             // known fields only, safeHttpUrl for links
  onImport={(shared) => {
    const next = mergeImportedList({
      items, lists, name: shared.name, category: shared.category, imported: shared.items,
      getId: (item) => item.id, getKey: (item) => item.sourceId, getImportKey: (entry) => entry.sourceId,
      createItem: (entry, id) => ({ id, ...entry }),
    });
    save(next.items, next.lists);
  }} />
```

A list with the same name (and category) gets the missing items; otherwise a new list is made. For a whole catalog (Shed's saved foods), use `ListExportButton` with `buildCatalogFile` and `catalogFilename`, and `ListImportButton` with `parseSharedCatalogImport` and `mergeImportedItems`. Files over 50 MB and unsafe keys are refused.
