# Loft

A Couch-style book app: find books, keep a Readlist (To Read and Read), follow authors, and see
recent and newly listed books. Built from `templates/app` on `@hp/shared` 0.3.0. Served at
`/horse_pocket/loft/` and linked from the portal. Scope: issue #19.

- Data: Open Library's public JSON APIs, called directly (no relay, no key, no account), about one
  request per second, cached, and abortable. Pacing is per tab: each open Loft tab keeps its own queue, so two tabs can send about two requests per second together. The cache is capped at about 500 KB, oldest entries first, and is cleared if a Readlist save runs out of room. Covers by numeric cover id from `covers.openlibrary.org` (many redirect to archive.org / `*.us.archive.org`; those hosts are in `img-src` only).
- Daily lists: `npm run collect` writes `public/data/open-library-lists.json` (recent books and the weekly Popular list) with two paced Open Library requests. The app reads that file first. Search, author pages, followed-author works, and book details stay live. If the file is missing or a list is older than seven days, that list falls back to Open Library.
- Storage: `loft_library_v1`, `loft_follows_v1`, `loft_view_v1`, `loft_cache_v1` (not backed up), and
  the shared `loft_legal_ack_v1`. Service worker caches `loft-shell-v2`, `loft-assets-v1`, and `loft-lists-v1` (the daily file, refreshed within six hours).
- Sort and filter: `src/lib/views.ts`, modeled on Couch's `watchlistView.ts`. It can move to shared later.

```sh
npm install
npm test
npm run build
npm run collect
```
