# `@hp/shared`

Code the Horse Pocket apps (Couch, Wad, Shed, and later ones) pull in at build
time. It is modules only, not an app. The portal does not use it.

## Layout

| Folder | What | Needs React |
| --- | --- | --- |
| `src/core/` | Storage, Reset app data, URLs, legal notice state, backups (format, hardening, optional encryption) | no |
| `src/web/` | Browser helpers: file download and read, service worker | no |
| `src/ui/` | Hooks and components: `SideMenu`, `HelpSheet`, `AboutSheet`, `TabBar`, `LegalNotice`, focus trap, install prompt, tab swipe | yes |
| `src/styles/` | `theme.css` (tokens, base) and `chrome.css` (shell, tabs, buttons, sheets, side menu) | no |
| `src/vite/` | `securityMeta` plugin (CSP and referrer meta tags) | no |

Each app keeps its own copy of what is app-specific: its CSP host list, help text,
storage keys, data shape, and extra CSS tokens.

## Use it

Pin a snapshot in the app's `package.json`:

```json
"@hp/shared": "file:../../packages/shared/published/0.2.0"
```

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
The tests cover `core`; UI is checked by each app's build.

## Versioning

SemVer. The working source is `src/`; frozen releases are copied to `published/<version>/`
with `npm run snapshot` and tagged `shared-v<version>`. Apps pin one snapshot and upgrade
when ready. Update `package.json`, `src/version.ts`, and `CHANGELOG.md` together. See
[CONTRIBUTING.md](../../CONTRIBUTING.md). Do not publish to npm or use Actions artifacts.

`SHARED_VERSION` is shown in each app's About sheet.
