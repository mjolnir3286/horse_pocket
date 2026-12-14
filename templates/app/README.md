# My App

Short technical description of My App, served at `/my-app/`. Built from [`templates/app`](../../templates/app)
on `@hp/shared` 0.15.0. User docs are `HELP.md` and About (`src/config/site.ts`); this file is for developers.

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
| `src/App.tsx` | Shell from the template: header with the app icon (`favicon.svg`) beside the name and Install, tabs, the floating add button, side menu, Help, About, legal notice, backup and Reset. |
| `src/config/site.ts` | App id, base path, title, About text and credits. |
| `src/lib/addButton.ts` | Loads and saves the floating add button's spot (`my-app_add_button_v1`, not backed up). |
| `src/lib/data.ts` | Saved data shape and `sanitizeData`. |
| `src/lib/app.test.ts` | Checks the shared pin, base path, service worker prefix and CSP. |

## Data

One document in the `my-app_data` IndexedDB database, store `data`, `DATA_VERSION` 1. `sanitizeData`
rebuilds it from known fields for storage and imports. Backups use the shared `horse-pocket-backup` format;
Reset app data deletes the database and the `my-app_` keys and `my-app-` caches. No network calls; the CSP
allows only `'self'`.

Bump `my-app-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are
placeholders rendered from `public/favicon.svg`; replace them with the app's own icon.
