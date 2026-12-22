---
name: pwa-icons-and-cache
description: Use when creating or updating a Horse Pocket app's favicon or PWA icon set (SVG and PNG, light and dark, clipped-corner frame), or when bumping an app's service worker cache.
---

# App icons and service worker cache

## Read first

- [docs/BOT_GUIDE.md](../../../docs/BOT_GUIDE.md): "Icons" (each app's icon,
  colors, and the shared clipped-corner frame) and "Design" (theme colors).
- [templates/app/TEMPLATE.md](../../../templates/app/TEMPLATE.md): placeholder
  icons and `SHELL_CACHE`.
- A recent app, such as `apps/founding/public/`, as a working example.

## Icon set

A recent app ships:

- `public/favicon.svg`: the SVG favicon, which follows the device theme with
  `prefers-color-scheme`. It is also the SVG icon in
  `public/manifest.webmanifest` and the app's Portal tile.
- `public/icons/icon-192.png` and `public/icons/icon-512.png`
- `public/icons/icon-192-maskable.png` and
  `public/icons/icon-512-maskable.png`
- `public/icons/apple-touch-icon.png`, linked from `index.html`

The template ships the four 192/512 PNGs but no apple-touch icon. Check the
app's own `index.html` and manifest for which files it references, and keep
them in step.

## Design guidelines

- Put the artwork inside the shared Horse Pocket clipped-corner frame and
  border, matching the other apps' `favicon.svg` outline.
- Keep icons flat and simple, in one or two colors from the app's theme, with
  light and dark versions.
- Reuse Kale's artwork when he provides it; don't redraw it.
- Render the PNGs from the finished `favicon.svg` so they match, and look at
  each size, including the favicon at small sizes.

## Cache bump

When an app's shipped files change, including its icons, raise the version in
`SHELL_CACHE` (`<app>-shell-vN`) in that app's `public/sw.js` so installed
apps pick up the new files. If another cache in that `sw.js` holds the
changed file, bump that cache's version too. Check the manifest and `sw.js`
paths still point at files that exist, then build the app and look at the
icons in light and dark.
