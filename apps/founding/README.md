# Founding (developer notes)

Founding is an offline reader for the U.S. founding documents, served at `founding.horsepocket.com`. It is laid out like
Sift: Daily, Read, Timeline and Notes tabs, Bookmarks in the header, and the same reader, highlights, notes,
search and Back behavior, built on `@hp/shared` 0.29.1. User-facing help is in [`HELP.md`](HELP.md).

```bash
npm ci && npm test && npm run lint && npm run build && npm run dev
```

## Text

`public/data/library.json` holds the whole library (`{ version, docs: [{ id, author, date, sections: [{ id,
label, paras, heads?, notes?, title?, author? }] }] }`). The ids must match `src/lib/catalog.ts`;
`src/lib/library.test.ts` checks that, along with completeness and that every daily passage and link exists.
The text was converted once, on 2026-12-22, from these transcriptions. It is not typed or reworded by hand.

| Documents | Source |
| --- | --- |
| Declaration, Constitution, Amendments I–X and XI–XXVII | National Archives transcripts (`archives.gov/founding-docs/`: `declaration-transcript`, `constitution-transcript`, `bill-of-rights-transcript`, `amendments-11-27`) |
| Articles of Confederation, Northwest Ordinance | National Archives milestone documents |
| Articles signature list | Wikisource, "Articles of Confederation and Perpetual Union" |
| Virginia Declaration of Rights | National Archives, `founding-docs/virginia-declaration-of-rights` |
| The Federalist, Nos. 1–85 | Project Gutenberg eBook #1404 |
| Centinel I, Federal Farmer I–II, Brutus I, X, XI, XV | Constitution Society, `constitution.org/1-Constitution/afp/` |
| Cato III | Project Gutenberg eBook #31891 (P. L. Ford, *Essays on the Constitution*) |
| Patrick Henry, June 5, 1788 | *Elliot's Debates*, vol. 3, Online Library of Liberty copy |
| Mayflower Compact, Washington's Farewell Address | Avalon Project, Yale Law School |
| Gettysburg Address (Bliss copy) | Wikisource |
| Code of Conduct, Articles I–VI (EO 10631 as amended by EO 12017 and EO 12633) | National Archives, `archives.gov/federal-register/codification/executive-order/10631.html` |

Cleanup applied during conversion:

- Web and edition furniture is removed: navigation, page markers, `[sic]`, footnote numbers without notes,
  and the Archives' notes about amendments later changed or superseded (with their asterisks).
- Editors' bracketed words in the Brutus transcriptions are kept, without their `?`.
- Where Gutenberg prints two versions of a Federalist paragraph, the first is kept. The authors' own
  footnotes are kept below each essay. The attribution line (`HAMILTON`, `MADISON`) and title are shown as
  the essay's heading.
- The documents' spellings and punctuation are otherwise unchanged.

Timeline summaries (`src/lib/timeline.ts`) and the Founders directory (`src/lib/founders.ts`) are Founding's
own, not source text. Pseudonymous Anti-Federalist essays are not attributed to a person.

## Saved data

IndexedDB `founding_data` (read sections, last spot, bookmarks, highlights, notes, achievements) and
`founding_add_button_v1` in localStorage. Backups leave out achievements and the button spot. Imports are
rebuilt from known fields (`src/lib/data.ts`).

## Offline and CSP

The CSP allows only the app's own files. The service worker precaches the shell and `data/library.json`;
bump `founding-data-vN` when the text changes and `founding-shell-vN` when anything else ships.
