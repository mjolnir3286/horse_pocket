# Sift

Sift is an offline Bible study app served at `sift.horsepocket.com`. Built from [`templates/app`](../../templates/app) on
`@hp/shared` 0.27.0. User docs are `HELP.md` and About (`src/config/site.ts`); this file is for developers.

```sh
npm ci
npm test        # src/lib/*.test.ts
npm run lint
npm run build
npm run dev
npm run bible   # regenerate public/data/*.json from eBible.org (not needed for a normal build)
```

## Tabs

- **Daily Bread:** one verse a day from `src/lib/daily.ts`, picked from the local date (`dayNumber` and a stride
  coprime to the list, so the order looks shuffled but is the same for everyone), in the chosen translation, with the
  figure who wrote or said it (`figures.ts`) and a button that opens the verse in Read.
- **Read:** contents (Continue reading, overall progress, Old and New Testament books collapsed by default, each with
  `done/total`, a whole-book `CheckMarkerButton`, and a chapter grid with an Open / Mark read mode). A chapter is one
  scrolling page with a back arrow, check and bookmark markers, previous/next buttons and a sideways swipe on the text
  that crosses book boundaries. Tapping a verse (or a second verse for a range) opens the action bar: four highlight
  colors, remove, bookmark and Add note. Every verse carries `data-verse`; jumps from search, bookmarks, notes and
  reference chips scroll to it and pulse it (`verse-pulse`, no motion with reduced motion). Since #486, names from `figures.ts` in the verse text are tappable (`readNames.ts`: whole-word, case-sensitive matching, KJV spelling variants, and book/chapter/verse rules that pick between people who share a name or skip places and other people with that name) and open the Lineage person card (`FigureCard.tsx`, shared with Timeline) over the chapter; Android Back closes the card.
- **Timeline:** Events (8 eras on a vertical spine, collapsed by default, All / OT / NT and a person or book filter,
  inline SVG emblems from `emblems.ts`, title-card sheets with reference chips) and Lineage (`lineage.ts`: groups of
  descent, succession and set lanes; tapping a name opens the figure card with parents, children and references).
- **Notes:** standalone and verse-linked notes plus highlights, searchable from the header, with All / With notes /
  Highlights, color and book filters. Add with the floating button.

Bookmarks open from the header (`HeaderIconButton` with a count badge). Since #404, Bookmarks is a shared `FullScreenView` with a search bar and a sort menu (Newest first, Oldest first, Bible order), the Read contents have the shared `HeaderSearch` bar in the header (results replace the contents while it has text), and the reader's `←` arrow and Back return to where the chapter was opened from (Daily Bread, Read, Timeline, Notes, or Bookmarks). The note editor is a `FullScreenView` with pinned Delete / Cancel / Save, and the Timeline event and People cards are `ModalSheet` popups with `dismissStyle="x"`. Search from the reader, or Ctrl/Cmd+Shift+F from anywhere, opens the search sheet:
`parseReference` handles references like `John 3:16`, `1 Cor 13` and `Ps 23:1-4`; keywords and quoted phrases match
at word starts with All / OT / NT / This book scopes (`searchBible`, up to 200 hits).

## Layout

| Path | What |
| --- | --- |
| `src/App.tsx` | Shell: tabs, header Bookmarks button, side menu (translation setting, Achievements), Help, About, loading the chosen translation, saving. |
| `src/components/` | `DailyBread`, `ReadTab`, `SearchSheet`, `BookmarksSheet`, `TimelineTab`, `NotesTab`, `NoteEditor`, `RefChip`, `Emblem`. |
| `src/lib/books.ts` | The 66 books (USFM-style ids, names, short names, chapter counts, aliases), `findBook`, chapter keys and `stepChapter`. |
| `src/lib/bible.ts` | Translations, `loadBible` (fetch once, cached, retried after a failure), verse access, `formatRef`, `parseReference`, `searchBible`, `highlightParts`. |
| `src/lib/data.ts` | Saved data shape, `sanitizeData` and its per-record sanitizers, reading progress helpers. |
| `src/lib/figures.ts`, `timeline.ts`, `lineage.ts`, `daily.ts`, `emblems.ts` | Study content. Tests check every reference against the text. |
| `src/lib/achievements.ts` | Achievements and the actions that earn them. |
| `scripts/bible.mjs` | Builds `public/data/web.json` and `kjv.json` from eBible.org's VPL files (`--from DIR` to use already downloaded zips). |
| `scripts/bibleNotice.mjs` | Build plugin that adds the Bible text sources to `licenses.txt`. |

## Bible text

`public/data/{web,kjv}.json` are `{ id, name, books }`, where `books[b][c][v]` is the verse text (an empty string for a
verse the translation omits). Both have 66 books and 1,189 chapters (WEB 31,103 verses, KJV 31,102). They come from
eBible.org (`engwebp_vpl.zip`, `eng-kjv2006_vpl.zip`): deuterocanonical books are dropped, KJV paragraph marks and
bracketed italics markers are removed, and whitespace is collapsed. Both texts are public domain (the KJV outside the
UK); About and `licenses.txt` credit them. The files are committed, so builds and CI never download anything.

Only the chosen translation is fetched. The service worker keeps it in `sift-data-v1` (cache first), so it works
offline after the first load. Changing the text means bumping that cache name.

## Data

The `sift_data` IndexedDB database, `DB_VERSION` 1: field store `fields` (`translation`, `read` chapter keys like
`JHN.3`, `lastRead`) and per-record stores `bookmarks`, `highlights` (id `BOOK.chapter.verse`) and `notes`, plus
achievements. `DATA_VERSION` 1. `sanitizeData` rebuilds everything from known fields for storage and imports; the app
reloads in `onChangedElsewhere`. Backups use the shared `horse-pocket-backup` format (achievements are not exported).
Reset app data deletes the database and the `sift_` keys and `sift-` caches. No outside hosts; the CSP allows only
`'self'`.

Bump `sift-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are rendered from
`public/favicon.svg`.
