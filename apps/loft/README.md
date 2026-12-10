# Loft

A Couch-style book app: find books, keep a Readlist with a Finished marker (like Couch's Watchlist
and Watched), follow authors, and see recent and newly listed books. Built from `templates/app` on
`@hp/shared` 0.4.0 and now on 0.14.0, using its header search, sort menu, and filter chips. Served at
`/horse_pocket/loft/` and linked from the portal. Scope: issues #19 and #108.

- Data: Open Library's public JSON APIs, called directly (no relay, no key, no account), about one
  request per second, cached, and abortable. Pacing is per tab: each open Loft tab keeps its own queue, so two tabs can send about two requests per second together. The cache is capped at about 500 KB, oldest entries first. Covers by numeric cover id from `covers.openlibrary.org` (many redirect to archive.org / `*.us.archive.org`; those hosts are in `img-src` only).
- Daily lists: `npm run collect` writes `public/data/open-library-lists.json` (recent books and the weekly Popular list) with two paced Open Library requests. The app reads that file first. Search, author pages, followed-author works, and book details stay live. If the file is missing or a list is older than seven days, that list falls back to Open Library.
- ISBN lookups: the add card checks the ISBN-10 or ISBN-13 check digit first. A valid ISBN is looked up once (after a pause in typing, or on blur) with `search.json?isbn=`, through the same paced queue, abortable, remembered for the session, and cached for seven days (`src/lib/isbn.ts`, `src/lib/isbnLookup.ts`).
- ISBN barcode scan (#104): the add card's Scan barcode button uses the shared `BarcodeCameraScanner` and `readBarcodes` (EAN-13 only). `src/lib/isbnScan.ts` (pure, tested) accepts only an EAN-13 starting 978 or 979 with a good ISBN-13 check digit, sorts a read into ISBN, not-a-book or nothing, and picks the way in (live camera, camera app or photo, or typing when `BarcodeDetector` is missing). `src/lib/barcode.ts` is the thin wrapper over the shared reader, and `src/config/scanThresholds.ts` holds the camera limits (Shed's values, to tune on real phones). A scanned ISBN uses the same lookup as a typed one, then shows a confirm card with a To Read / Read picker (To Read = on the Readlist, Read = also Finished) before anything is saved. No OCR of printed digits. The CSP is unchanged.
- UI consistency (#175) and neutral wording (#172), on `@hp/shared` 0.14.0: a header Install button (shown only when not installed, `.pill-btn` in `app.css`), tab badges on Upcoming, Readlist and Authors (`src/lib/tabBadges.ts`; Upcoming counts followed-author works from last year onward, read at start from the 6-hour cache only and otherwise loaded by the lazy fetch), the shared icon-only search button, `installName` on the side menu, and About reduced to the credit lines. Loft's own user text no longer says "browser" or "this site".
- Storage: the `loft_data` IndexedDB database (`library` and `follows` records keyed by Open Library key, and a `view` document; `src/lib/persist.ts`). The old `loft_library_v1`, `loft_follows_v1`, and `loft_view_v1` `localStorage` keys are read once, to move old data, then removed. `localStorage` keeps `loft_cache_v1` (not backed up) and the shared `loft_legal_ack_v1`. Lists load in a fixed order: the Readlist newest added first, followed authors oldest followed first. Service worker caches `loft-shell-v11`, `loft-assets-v2`, and `loft-lists-v1` (the daily file, refreshed within six hours).
- Data version 2 (`DATA_VERSION`): each Readlist book has `finished` and `readAt` (when it was marked Finished) instead of a To Read or Read shelf. Being saved is the Readlist marker. Version 1 data and backups are no longer read, and version 1 backups are refused. The Finished eye (`hideFinished`) is part of the `view` document.
- Sort and filter: `src/lib/views.ts`, modeled on Couch's `watchlistView.ts`. Each tab builds a query for the shared `applyListQuery`.

```sh
npm install
npm test
npm run build
npm run collect
```
