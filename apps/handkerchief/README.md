# Handkerchief (developer notes)

A cozy room designer, served at `handkerchief.horsepocket.com`, built on `@hp/shared` 0.34.0. Everything runs on
the device and the app makes no network calls. User-facing help is in [`HELP.md`](HELP.md).

```bash
npm ci && npm test && npm run lint && npm run build && npm run dev
```

## Layout

| Path | What is in it |
| --- | --- |
| `src/lib/data.ts` | Saved data and sanitizers. |
| `src/lib/iso.ts`, `room.ts` | Isometric math, 4-way rotation, depth sorting, the tile grid and walls. |
| `src/lib/stroke.ts` | Smoothing, shape snapping, mirroring, hit tests. |
| `src/lib/catalog.ts` | Built-in wallpapers, floors, rugs, and furniture, all drawn from data. |
| `src/lib/share.ts` | Room and creation files. |
| `src/lib/render.ts`, `startBlock.ts` | Canvas drawing. |
| `src/components/` | Start screen, room, Studio editors, lists. |

Lib files except `render.ts` avoid the DOM and `@hp/shared`, so `node --test` runs them.

## Notes

- Pumpkin orange is the decorating accent and blueprint blue the Studio accent (`src/styles/app.css`).
- Built-in floor furniture is a set of solids, so it has real front and back views. Custom props are flat
  drawings; a back view is optional.
- An imported room keeps its custom pieces in `room.custom` until the user picks Save to Creations.
- Data lives in IndexedDB (`handkerchief_data`: `fields`, `rooms`, `creations`, `achievements`).
- Bump `SHELL_CACHE` in `public/sw.js` when shipped files change.
