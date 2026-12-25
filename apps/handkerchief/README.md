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
| `src/lib/scene.ts` | What stands in a room and the order to paint it. |
| `src/lib/blocks.ts` | Built 3D pieces: visible faces and the starters. |
| `src/lib/stroke.ts` | Smoothing, shape snapping, mirroring, hit tests. |
| `src/lib/catalog.ts` | Built-in wallpapers, floors, rugs, and furniture, all drawn from data. |
| `src/lib/share.ts` | Room and creation files. |
| `src/lib/render.ts`, `startBlock.ts` | Canvas drawing. |
| `src/components/` | Start screen, room, Studio editors, lists. |

Lib files except `render.ts` avoid the DOM and `@hp/shared`, so `node --test` runs them.

## Notes

- Pumpkin orange is the decorating accent and blueprint blue the Studio accent (`src/styles/app.css`).
- Floor and tabletop pieces are sets of solids, built-in or custom, so they turn four ways. Wall pieces are
  drawings laid into the wall plane. Floor pieces drawn in 0.1.0 still show, standing on the plane they face.
- Depth order: two boxes only constrain each other when they share screen, and then the one wholly on the
  far side of an axis paints first. Custom blocks may intersect, so they are split into cells.
- A wall that would hide floor behind it is drawn low and takes no wall pieces.
- Deleting a creation removes it from every room (`deleteCreation`), and Undo restores what was removed.
  0.1.0 copied it into rooms instead; Save to Creations then Delete clears such a copy.
- A rug saved by 0.1.0 with the automatic cream background loads as see-through.
- An imported room keeps its custom pieces in `room.custom` until the user picks Save to Creations.
- Data lives in IndexedDB (`handkerchief_data`: `fields`, `rooms`, `creations`, `achievements`).
- Bump `SHELL_CACHE` in `public/sw.js` when shipped files change.
