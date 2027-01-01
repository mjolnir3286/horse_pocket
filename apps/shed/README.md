# Shed

Scan nutrition labels and log calories against a daily target, served at `shed.horsepocket.com`. Built from
[`templates/app`](../../templates/app) on `@hp/shared`. User docs are `HELP.md` and About
(`src/config/site.ts`); this file is for developers.

```sh
npm ci
npm test        # src/lib/*.test.ts
npm run lint
npm run build   # copies the on-device reader files into public/ocr/ first
npm run dev     # uses the sample food search, not the live relay
```

## Layout

| Path | What |
| --- | --- |
| `src/App.tsx` | Shell with the Today, Journal, History and Profile tabs, the floating add button, side menu (with Saved foods, Meals, and Journal types), Help, About, legal notice, backup and Reset. |
| `src/components/` | The tab views, add and edit sheets, camera scanner, water row, and journal type manager. |
| `src/lib/` | Logic with tests: label parsing, energy targets, history, journal types, food search and cache, storage. |
| `src/config/` | Credits, Help icons, food search relay, and camera scan limits. |
| `scripts/copy-ocr-assets.mjs` | Copies the Tesseract.js worker, cores and English model into `public/ocr/` (gitignored). |

## Data and network

- The `shed_data` IndexedDB database (`src/lib/persist.ts`), version 4. Stores include journal types, title colors, and profile history. The old `plan` store is emptied on upgrade.
- The add button position (`shed_add_button_v1`) and food search cache stay in `localStorage`; neither is backed up.
- Label photos are read on the device. Food search by name or barcode goes to USDA FoodData Central
  through the [couch-relay](../couch-relay/README.md) `/usda/` routes.
- Backup data version 2. Older backups migrate journal kinds into presets and ignore plan data.

See the Shed entry in [`docs/BOT_GUIDE.md`](../../docs/BOT_GUIDE.md) for design detail. Bump
`shed-shell-vN` in `public/sw.js` when shipped files change.
