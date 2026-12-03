# `@hp/shared`

Code the Horse Pocket apps (Couch, Wad, Shed, and later ones) pull in at build
time. It is modules only, not an app. The portal does not use it.

## Layout

| Folder | What | Needs React |
| --- | --- | --- |
| `src/core/` | Storage, Reset app data, URLs, legal notice state, backups (format, hardening, optional encryption) | no |
| `src/web/` | Browser helpers: file download and read, service worker, lazy on-device text reading (`createOcrReader`) | no |
| `src/ui/` | Hooks and components: `SideMenu`, `HelpSheet`, `AboutSheet`, `TabBar`, `LegalNotice`, focus trap, install prompt, tab swipe, header search, sort menu, and filter chips, the live `CameraScanner`, and the `FloatingAddButton` | yes |
| `src/styles/` | `theme.css` (tokens, base) and `chrome.css` (shell, tabs, buttons, sheets, side menu) | no |
| `src/vite/` | `securityMeta` (CSP and referrer meta tags) and `helpMd` (builds Help from `HELP.md`) plugins, and `ocrAssets` (`copyOcrAssets`) | no |

Each app keeps its own copy of what is app-specific: its CSP host list, help text,
storage keys, data shape, and extra CSS tokens.

## Use it

Pin a snapshot in the app's `package.json`:

```json
"@hp/shared": "file:../../packages/shared/published/0.7.0"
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

## Search, sort, and filter

`HeaderSearch` is the one search field in the app header, outside the tabs. Render it
once and leave it mounted. It does not call the network and it does not save the text.
Put the string in component state. Pass `tabKey`; changing it clears the field.

| Mode | When | Placeholder | Icon | What it does |
| --- | --- | --- | --- | --- |
| `local` | List tabs | Search this list | Magnifying glass | Filters loaded rows as you type |
| `online` | Discover | Discover something new | Globe | Calls `onSubmit` with the trimmed text. The app runs its existing search |

Local matching is case- and accent-insensitive. The app chooses the fields (`textOf`):
title, plus author for books, or name for authors. `applyListQuery` runs the active
filters, then that search, then the active sort. `EmptyMatches` says "No matches in your
Watchlist" when you pass `Watchlist`.

`SortSelect` and `FilterChips` take the options for that screen. `ListControls` lays
chips on the left and the sort menu on the right. `pickOption` keeps a saved value only
when it is one of those options.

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

## Rules shared code follows

- **Legal notice is per app.** `LegalNotice` and `hasAcknowledgedLegalNotice(appId)` use
  `<appId>_legal_ack_v1`. `createResetPlan` owns every `<appId>_*` key, so Reset app data
  clears it. It is not part of a backup. Bump `LEGAL_TERMS_VERSION` when the legal pages change.
- **Backups.** `{ format: 'horse-pocket-backup', version: 1, exportedAt, apps: { <appId>: { version, data } } }`.
  An app reads and writes only its own section and rebuilds its data from known fields. Files over
  5 MB are refused, `__proto__`, `constructor`, and `prototype` keys are rejected, and any URL
  in imported data still goes through `safeHttpUrl`. Passwords are optional and never stored.
- **No new hosts, no network calls, no secrets.**

## Test

```sh
cd packages/shared
npm install
npm run typecheck
npm test
```

`.github/workflows/shared.yml` runs both when `packages/shared/**` changes.
The tests cover `core` and list search, filter, and sort. UI components are typechecked here
and rendered when an app adopts them.

## Versioning

SemVer. The working source is `src/`; frozen releases are copied to `published/<version>/`
with `npm run snapshot` and tagged `shared-v<version>`. Apps pin one snapshot and upgrade
when ready. Update `package.json`, `src/version.ts`, and `CHANGELOG.md` together. See
[CONTRIBUTING.md](../../CONTRIBUTING.md). Do not publish to npm or use Actions artifacts.

`SHARED_VERSION` is shown in each app's About sheet.

## Failed saves and storage use (0.7.0)

Browsers can refuse a save (storage full or blocked), and the apps used to ignore that.
Save the person's own data with `saveUserData(key, value)` (core) instead of `writeStorage`. It
returns `false` on failure, and a later good save clears the failure. Caches keep using `writeStorage`,
because a failed cache write is harmless.

```tsx
<SaveFailureBanner appId={APP_ID} exportData={exportData} />   // role="alert", offers Download backup
```

`SaveFailureBanner` shows while the last save failed. `useSaveFailed()` gives the same flag. `SideMenu`
shows how much localStorage the app and the whole site use, and warns at 80% of the usual 5 MB limit
(`measureLocalStorage`, `isStorageNearlyFull`). The limit is the browsers' usual value, not a promise.
`downloadPlainBackup(appId, version, data)` (web) is the banner's backup button.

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
