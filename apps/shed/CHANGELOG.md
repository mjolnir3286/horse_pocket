# Changelog

All notable changes to Shed are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.19.0] - 2027-01-02

### Added

- Journal field kind Section, a named divider with no stored value. A type can have at most 10 fields besides sections.
- Journal types and a type's fields can be reordered. The saved type order is used in the add picker, the History Types menu, and At a glance.

### Changed

- Today’s macro bar spans the card, and Today cards share one gap.
- History week rows show a chevron, the week title drops the current year, and the date picker’s Today button uses the normal small-button style.
- Profile’s calorie goal and daily target are one card.
- The journal type editor uses the type name as its title, switch rows for At-a-glance tracking and Log again, and a compact add-field row.
- Number and choice fields on the journal form can share a row. All eight mood buttons fit on one row.
- The add-to-journal picker uses full-width rows with a chevron.
- Custom journal types with named fields (short text, long text, number, choice, mood). Medication, Thoughts, and Note are editable presets. Journal types live in the side menu.
- Today tab for the current day's food, with a compact calorie summary, a water row in fl oz, and collapsed meal cards.
- History has Food and Journal views for day, week, and month, plus At a glance.
- Profile saves a history point when an edit is committed, and graphs weight and calorie target over time.
- Custom calorie goal, optional macro targets, and month graphs for calories and weight.

### Changed

- Tabs are Today, Journal, History, and Profile. Plan and meal planning are removed. Plan data is deleted on upgrade, and older backups ignore it.
- Water is always shown in fl oz. The cups setting, hide-water setting, water target card, and add-button position card are removed. The water target is an optional field in About you. Daily water and the target cap at 999 fl oz.
- Medication title colors are stored the first time a title is logged, instead of a hash into 8 slots.
- IndexedDB `shed_data` version 4, including `subdomain.json`. Backup data version 2. Service worker shell cache `shed-shell-v58` to `shed-shell-v64`.
- Food type tags are removed. Meal tags stay.
- The last journal type cannot be deleted, and an empty type list is no longer replaced with the presets.
- Review fixes: History Food Day uses the day being viewed, journal entry details show tappable links, Journal types keep the app chrome, and Food At a glance shows the top 10 foods.
- Re-review fixes: the Today calorie bar fills, Journal type rows sit on one line, type and field names keep spaces while typing, removed choice values stay on existing entries, and Cancel on an existing entry returns to its details.

## [0.18.4] - 2027-01-01

### Changed

- Added ESLint (`npm run lint`) and addressed lint errors without changing behavior.

## [0.18.3] - 2026-12-24

### Changed

- The header and side menu show the app icon from `favicon.svg` instead of the old inline label drawing.
- Meals and Saved foods from the side menu keep the app header, menu button, and tabs visible (shared 0.34.0).
- Service worker shell cache `shed-shell-v56` to `shed-shell-v57`.

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable and apple-touch icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `shed-shell-v55` to `shed-shell-v56`.

## [0.18.2] - 2026-12-24

### Changed
- Moved to `@hp/shared` 0.33.3.
- Meals: Share in a meal's ... menu and the Share icon in a meal open the share sheet directly, or save the file where sharing files isn't supported. Save file is a separate item in the ... menu and a separate icon in the meal's header. The Save file / Share panel is gone.
- Saved foods: Import, Save file, and Share replace Import and Export. Save file saves the whole list, and Share opens the share sheet directly. The Save file / Share panel is gone.
- Service worker shell cache `shed-shell-v54` to `shed-shell-v55`.

## [0.18.1] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `shed-shell-v53` to `shed-shell-v54`.

## [0.18.0] - 2026-12-23

### Added
- Meals: a meal has an **Add food** button above its foods. It opens a searchable list of saved foods with checkboxes; foods already in the meal aren't listed. **Add** puts the checked foods in the meal at 1 serving each, and existing servings stay as they are.
- Plan: the plus on a meal slot has a **Meals / Foods** switcher. **Meals** lists saved meals with their food count and totals, with the slot's own meals first and the rest under Other meals. Picking one and tapping **Add to** the slot plans every food in that meal, with its servings, in one step. **Foods** is the same single-food picker as before. With no saved meals, the picker opens on Foods.

### Removed
- Add food: the row of saved meal buttons at the top is gone. Log a meal from Meals.

### Changed
- Service worker shell cache `shed-shell-v52` to `shed-shell-v53`.
## [0.17.2] - 2026-12-23

### Fixed
- Moved to `@hp/shared` 0.32.1, which puts the list/meal picker above detail cards. Shed's own style rule for this is removed; **Add to meal...** on the food details card still opens on top of the card (#444).
- Service worker shell cache `shed-shell-v51` to `shed-shell-v52`.

## [0.17.1] - 2026-12-23

### Changed
- Food details: **Add to meal...** on the Meals section now opens on top of the food details card instead of behind it. Adding the food to a meal updates the card's Meals section.
- Saved foods: the Export options (Save file / Share / Cancel) fill the width.
- Saved foods: the search bar moved into the pinned header area, like a main tab's header search, with Import and Export below it, so opening their options no longer moves the search. It stays in place while the list scrolls.
- Add food: the editable Day field is gone, so a food can't be logged to another past or future day from here. Add food logs to today, or to the History day it was opened from; when that day isn't today, a small read-only line shows it (for example "Day: Yesterday").
- Service worker shell cache `shed-shell-v50` to `shed-shell-v51`.

## [0.17.0] - 2026-12-23

### Added
- Add food has a **Log to day** toggle, on by default. Turn it off to save the food to Saved foods without logging it; the button reads Save food.
- Saved foods has its own search.
- Food details opens as a card like Stable's person card, using the shared detail sections: a pinned header with Log, Pencil, Delete, and X, and collapsible Nutrition, Tags & barcode, and Meals sections. Log picks the meal and servings and logs to today, with Undo. The pencil edits the saved food in place; past log entries keep their values.
- Saved foods and Meals (#444): both open full screen from the menu. Saved foods lists every saved food with a ⋮ menu (Add to meal..., Details, Delete) and touch-and-hold multi-select to add several to a meal or delete them, plus Import and Export for the whole list. Meals has Breakfast, Lunch, Dinner, and Snacks tabs, New meal, and Import; each meal has a ⋮ menu (Log meal, Rename, Share, Delete), and tapping a meal opens it full screen with Log, Pencil, Share, and X in the pinned header, editable servings, and multi-select to remove foods. Saved meals also show at the top of Add food, so one tap logs a meal. Meals are in backups and in the move to `shed.horsepocket.com`.

### Changed
- History no longer searches saved foods; that search moved to Saved foods.
- Upgraded `@hp/shared` to 0.32.0. IndexedDB `shed_data` version 3 (adds the `meals` store). Service worker shell cache `shed-shell-v48` to `shed-shell-v50`.

## [0.16.11] - 2026-12-22

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.16.10] - 2026-12-22

### Changed

- The build can also target `shed.horsepocket.com` (subdomain move, #228). The app at `/shed/` works as before.

## [0.16.9] - 2026-12-22

### Changed

- Separate maskable icons in the web app manifest.
- Uses `@hp/shared` for asset URLs, new ids, and the matching view style instead of local copies.
- Service worker shell cache `shed-shell-v47` to `shed-shell-v48`.

## [0.16.8] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `shed-shell-v46` to `shed-shell-v47`.

## [0.16.7] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, search bar and tab bar use the shared `AppChrome`, keeping Shed's mark and the search bar hidden on Profile.
- Deleting a log entry, a journal entry, a planned item, or a saved food, and removing the unlogged plan, show an Undo toast with a slim countdown bar that puts the items back where they were.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `shed-shell-v45` to `shed-shell-v46`.

## [0.16.6] - 2026-12-21

- + > Journal keeps the Medication / Thoughts / Note choice in the short popup card with the pinned circle X, and only the journal entry form opens full-screen. From that form, `←`, Cancel, and Back return to the type choice, and Back on the type choice returns to the Add choices (the X closes).
- Service worker shell cache `shed-shell-v44` to `shed-shell-v45`.

## [0.16.5] - 2026-12-21

### Changed

- Upgraded `@hp/shared` to 0.27.0 (#404).
- Food details, Edit food, Journal entry, Plan food (Add saved food), and the Add food and Add to journal forms are full-screen views with a pinned top-left `←` and their action buttons pinned at the bottom. Food details no longer has a bottom Close button.
- The + button's Add chooser is a popup with a pinned top-right circle `X`, and its Cancel button is gone.
- Service worker shell cache `shed-shell-v43` to `shed-shell-v44`.

## [0.16.4] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.

## [0.16.3] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.1.

## [0.16.2] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import.
### Changed
- Help no longer mentions Achievements, so they stay a surprise behind the locked menu entry (#327).
- The camera check (`useCameraAccess`) now comes from `@hp/shared` 0.24.0 instead of a local copy (#346).

### Fixed
- Two open tabs no longer lose each other's profile, water settings or journal filter changes (#152). Those three stores keep one record per value instead of one document (the old documents are moved once, checked first), so two tabs changing different values keep both, and a tab reloads when another tab saves.
- Restored the Add sheet styles (food search row and icon-only buttons, saved-food and medication suggestions, food facts, add choices, brand line) that were dropped by mistake in #344.

### Changed
- Aligned Shed UI with shared Horse Pocket patterns: updated `.view-title` to shared 1.3rem/750, switched edit/details/journal form Delete buttons to the shared red trash icon (`TrashDeleteButton`), pinned Cancel/Save buttons at the bottom of form sheets via `.hp-form-actions`, and upgraded `@hp/shared` to 0.23.0 (#264, #231).
- Updated shared and Shed in-app wording (About intro and disclaimer, first-visit notice, Help intro + GitHub Discussions link + on-device photos line, menu data/storage lines, trimmed food-search note, removed Tesseract.js and Lucide credits) and upgraded `@hp/shared` to 0.22.0 (#240, #244, #214).

## [0.16.1] - 2026-12-17

### Changed

- The header **Install** button is removed; Install stays in the side menu (#330). Service worker shell cache `shed-shell-v33` to `shed-shell-v34`.

## [0.16.0] - 2026-12-16

### Changed

- Simpler Add food screen (#260). The form is always shown, and the food name doubles as the search: the search button (or the keyboard's search key) looks it up in USDA, on tap only, and results show under the field. Picking one fills the form; if none is picked, the typed text stays as the name. Saved foods that match still show while typing. The barcode and Nutrition Facts label buttons sit beside the search button and open the camera. The separate Search foods and Scan a label cards, the barcode lookup field, and the Enter it myself and Search by name buttons are gone.
- Camera only: barcodes and labels are read from the live camera, never from the photo library or the camera app, so the Choose photo buttons and the file-input fallback are removed (`@hp/shared` 0.19.0 makes the camera's fallback buttons optional). Without a usable camera (no camera API, not a secure context, or no video input in `enumerateDevices()`) the two camera buttons are not shown. If camera access is blocked, the buttons stay and a tap shows a short note on how to allow it.
- A scanned barcode is still looked up in your saved foods first, then USDA. If neither has it, the number goes in the form's Barcode field and is saved with what you enter.
- Cancel on Add to journal goes back to the Food or Journal choice instead of closing. Cancel on Add food still closes the sheet.
- Help's Add food tip describes the new screen.

Service worker shell cache `shed-shell-v32` to `shed-shell-v33`.


## [0.15.3] - 2026-12-16

### Added

- `licenses.txt` in the build with the license notices of the bundled packages (`@hp/shared` 0.19.0 `licenseNotices`, #248). Tesseract's worker, cores and English model are listed too, and the worker's own `worker.min.js.LICENSE.txt` is now copied into `ocr/`. Nothing in the app links to them. Service worker shell cache `shed-shell-v31` to `shed-shell-v32`.


## [0.15.2] - 2026-12-16

### Fixed

- Phones: after swiping sideways on the bottom tab bar to change tabs, the next tap on a tab now selects it (`@hp/shared` 0.18.0, #295). Service worker shell cache `shed-shell-v30` to `shed-shell-v31`.

## [0.15.1] - 2026-12-16

### Changed

- Pinned top title bar (`@hp/shared` 0.17.0, #286): the title bar with the menu and the link back to Horse Pocket stays at the top while the page scrolls. The header search moved from inside the header into a `.header-below` block right after it, so on phones it scrolls away under the pinned title bar. Service worker shell cache `shed-shell-v29` to `shed-shell-v30`.
- Food form: the **Clear** button shows the shared red trash icon (`trash-delete-btn`) instead of an X, with the same label and behavior (#264). Service worker shell cache bumped to `shed-shell-v29`.
- Moved to `@hp/shared` 0.16.0 (#264). Shed's sheets no longer have a close X. The Add sheet steps, Edit food, Edit journal entry and Plan food keep their own Cancel (Plan food's empty state keeps **Add a food**). Saved food details, which had only the X, gets a bottom **Close** button. Escape and a tap outside still close a sheet. On open, focus goes to the sheet itself.
- Plan rows use the shared red trash button (`TrashDeleteButton`) in place of the muted trash button, with the same label and place at the row's end.
- Service worker shell cache bumped to `shed-shell-v28`.

## [0.15.0] - 2026-12-10

### Added

- Achievements (#128), from `@hp/shared`'s achievements module (#49). Ten one-time, just-for-fun achievements: First Bite (first food logged), Dear Diary (first thought journaled), Food Finder (a food search that comes back), Meds Logged (first medication journaled), Hydrated (water added), Label Reader (a label scan that finds a value), Beep! (a food found by barcode), Planner (first meal planned), Plan Followed (a planned meal eaten) and Logged In (30 foods logged). Nothing rewards eating more or less, or hitting a calorie goal, and there are none for weight. The menu has a locked Achievements entry that opens once the first one is earned, a quiet toast (with an off switch in the list), and unearned ones stay secret. They are stored on the device in their own `achievements` store, are not in backups, and Reset app data clears them. Logged In is earned the next time a food is logged whenever the log holds 30 or more, so someone who already had 30 or more is not locked out. Nothing is awarded just for opening Shed, and importing a backup earns nothing.
- Tests for each achievement's trigger rule, the list, the database upgrade from version 1 to 2 (existing data kept), and that backups don't carry achievements.

### Changed

- Moved to `@hp/shared` 0.15.0 (additive since 0.14.0: `randomIndex`, `pickRandom` and `DieIcon`, none used here).
- The database version is 2 (`DB_VERSION` in `src/lib/persist.ts`), which adds the `achievements` store. Existing stores and records are untouched. The service worker cache is bumped to `shed-shell-v27`.

## [0.14.0] - 2026-12-09

### Changed

- Moved to `@hp/shared` 0.14.0 (#172, #175). This brings the platform-neutral text (the legal notice, the startup and save-failure messages, the camera-denied message), the icon-only search button on every tab bar search, tab badge support (Shed has no badges yet), the menu heading "Data" instead of "Your Data", and no shared library line in About. The menu's Install entry now reads "Install Shed from Horse Pocket" (`installName={SITE.fullName}`, #160). The service worker cache is bumped to `shed-shell-v26`.
- Neutral wording (#172): the menu's data note says "Clearing app data erases them" and no longer explains the add button's position (#175 item 10). Shed's own camera-denied messages (label and barcode) drop "this site" and "browser settings", the label-reader download message drops "before it works offline", and Help drops "browser", "this site" and "site settings" (install, first scan, camera access and the barcode button). Help's last section is "Install and data".
- About's description leads with the daily food log against a calorie target, with scanning as one way to add food (#175 item 4).
- Food names from USDA are shorter and the same for barcode scans and search picks (#207). `savedName` (`src/lib/foodSearch.ts`) is now the USDA description with no brand in front (the brand is still the first part of a result's second line), all-caps tidied by `readableName`, a trailing package tail removed (a number with a size unit or package word at the very end: "13 Ounce Plastic Bag", "12 fl oz Bottle", "18 ONZ", "24 Pack"), and cut to about 60 characters at a word boundary. A size in the middle of a name stays, and a name is never emptied. Foods already saved and logged keep the name they have; there is no migration. Search results still list USDA's full description as their title, so size variants can be told apart.
- Help is restructured into the three sections Couch uses, Tabs, Tips, and Symbols and terms, and shrinks from 96 to 33 lines (#175 item 8). Only what a person needs to use Shed is kept: the four tabs in one line each, and short tips for adding food, searching, label scanning, planned meals, the Journal, backup, reset and install. Long procedures (moving the add button, journal views and colors, scan hints, the BMR and TDEE formula) are dropped. The #172 neutral wording and the #207 and #208 lines from this PR are kept.

### Added

- The relay's optional `packageWeight` (#199, #208) is read (trimmed, control characters removed, capped at 60 characters; `null` when missing, so older relay answers and cached results work) and shown as "Package <size>" in the "Filled in ..." line after a barcode scan or pick, and on a search result's second line. It is display only: it is not part of the food name, not saved with the food, and not in backups, so there is no storage, `DATA_VERSION` or backup change. The local sample foods include one for testing.
- Tests for the name rule (brand removed, tail stripped only at the end, cap at a word boundary) and for `packageWeight`.


## [0.13.0] - 2026-12-09

### Changed
- The old `shed_food_cache_v1` cache (and its `_mock` copy, up to 300 KB) is deleted once from localStorage when Shed starts, now that the device cache uses `shed_food_cache_v2` (#196 review).

- Barcode review fixes (#196, PR #198). The "scanned code wins" rule only remembers a code whose lookup found nothing (neither the saved foods nor USDA). A new lookup, a lookup that finds a food (saved or USDA), Clear, and loading a saved food all forget it, so a stale code can no longer be attached to an unrelated food. Saved-food matching compares barcodes with every leading zero dropped on both sides, the way the relay and the cache key do, so a food saved with the 11-digit `12345678905` matches a scan of `012345678905` (saving still stores the normalized form). A miss no longer overwrites the Barcode field of a saved food that is open for editing when that field already has a barcode.

### Added

- Barcodes on saved foods and a way forward when USDA misses (#196). The Add food form has a visible, editable **Barcode (optional)** field (`inputmode="numeric"`, 8-14 digits). A food saved with it keeps `barcode` (the normalized digits); clearing the field stores none, and a value that isn't 8-14 digits is refused with a short message. It starts filled from the barcode scanned or typed in Look up in that flow, or, when none was, from the picked USDA result's `gtinUpc`; a scanned code wins, and Clear forgets it. The field is part of backup export and import. It is optional on existing records, so there is **no IndexedDB or backup `DATA_VERSION` change** (the stores and `DATA_VERSION = 1` stay): `cleanFood` rebuilds it from known fields on every read and import, and older backups and saved foods without it still load.
- Barcode lookup order (`src/lib/foodBarcode.ts`): saved foods first, then the device cache, then the relay. A saved-food match opens that food (as picking it from the name suggestions does) and makes no request, so it works offline. With several saved foods on one barcode the most recently used wins, then the most recently created. If neither saved foods nor USDA know the barcode, Shed says "This barcode isn’t in the USDA database yet." and offers **Enter it myself** (the form's Barcode field is already filled) and **Search by name**.
- Food search results show each result's barcode and the serving size USDA lists (no dates). The relay does not return a package weight, and this issue changes nothing on the relay, so the serving size stands in for package size.

### Changed

- Barcodes are normalized one way (`normalizeBarcode` in `src/lib/foodSearch.ts`, built on `cleanUpc`) before saving, matching, caching, and sending to the relay: spaces and hyphens go, and a code longer than 12 digits that starts with 0 loses leading zeros down to 12 digits, because some Android detectors report a 12-digit UPC-A as a 13-digit EAN-13 (`0044000032029` becomes `044000032029`). EAN-8, UPC-E, and real EAN-13 codes are unchanged. The relay's `upcCandidates` only pads upward, so before this a 13-digit read of a UPC-A never matched.
- The device cache keeps barcode misses again, but only for 1 hour (`TTL.upcMiss`), because a miss costs up to 3 USDA calls at the relay and the relay doesn't cache it. The cache key moves from `shed_food_cache_v1` to `shed_food_cache_v2`, so 24-hour miss entries written by the published version are never read (Reset still clears both keys). Saved foods are checked before the cache, so a saved food always wins over a cached miss. Saving a food with a barcode also deletes a cached miss for that code (`clearCachedUpcMiss`); a cached found food is left alone. Found foods are still kept for 30 days and searches for 7. The service worker cache is bumped to `shed-shell-v25`.

## [0.12.0] - 2026-12-09

### Added

- Medication name suggestions in Add > Journal > Medication (#194): from the first typed letter, an in-app combobox lists medications already in the journal whose name starts with what was typed, matched and grouped by the shared `medKey` (trimmed, lowercased), the same key At a glance and the medication colors use, so "Vitamin D" and "VitaminD" stay separate. Most-logged first, ties to the most recently logged, capped at 6 (`src/lib/medSuggestions.ts`). Picking one fills the name as last saved and that medication's most recent non-empty dose (blank only if none of its entries has a dose); the time stays at now and both fields stay editable. Keyboard: Down/Up move, Enter picks a highlighted suggestion, Escape closes only the list (a second Escape closes the sheet), Tab closes it. Uses `role="combobox"`, `aria-activedescendant`, a listbox, and a polite live region for the count; `autocomplete="off"`, no `<datalist>`. No new storage, network, or backup change. The service worker cache is bumped to `shed-shell-v24`.
- Food search on the Add food sheet (#40): search USDA FoodData Central by name, or look up a barcode by number or with the shared camera (where the browser can read barcodes). Tapping a result fills the editable form. Lookups go through the Horse Pocket relay (`/usda/search`, `/usda/upc/<digits>`), so the app never holds a key. Results are cached on the device (`shed_food_cache_v1`, cleared by Reset, not backed up). Local dev uses sample foods instead of the relay.
- Moved to `@hp/shared` 0.13.0, which brings in 0.11.0 (the "Protect with a password" checkbox on backup export) and 0.12.0 (the achievements module, not wired into Shed yet). Barcode reading from a photo now uses the shared reader (`canReadBarcodes`, `readBarcodes`) and the barcode camera is the shared `BarcodeCameraScanner`, with Shed's four camera-problem messages passed as overrides so they still offer "type the barcode number". Shed keeps `cleanUpc`, `expandUpcE` and the relay lookup, and `BarcodeCamera.tsx` is removed.

### Changed

- A picked branded food fills the name as "<brand> <description>" (the brand name, or the brand owner if there's none), without repeating a brand the description already starts with. In browsers that can't read barcodes, the barcode field has a visible "Type the barcode number" label and a short placeholder.
- CSP `connect-src` adds `https://relay.horsepocket.com`. About credits USDA FoodData Central. The first-visit notice says what food search sends. The service worker cache is bumped to `shed-shell-v23`.
- Docs pass: Shed Help folds food search into the Adding section (three short bullets), and its Reset line lists food search results. Help and the first-visit notice say "through Horse Pocket" instead of "relay". About's USDA credit is shortened to "Food data: USDA FoodData Central"; `NOTICE` keeps the full citation.
- Header: a small muted "from Horse Pocket" line sits under the app name, at every width. The About title and the install texts say "<App> from Horse Pocket". The menu's "Install <App>" entry comes from the shared package and is unchanged for now (#160).

## [0.11.1] - 2026-12-05

### Changed

- Moved to `@hp/shared` 0.10.0, which no longer carries the moving notice. The service worker cache is bumped to `shed-shell-v21`.

### Removed

- The moving-to-horsepocket.com notice (#162). It was already hidden on the new address.

## [0.11.0] - 2026-12-05

### Changed

- Shed is served from `/shed/` on horsepocket.com instead of `/horse_pocket/shed/`. The Vite base, the manifest paths, and `BASE_PATH` follow, and the service worker cache is bumped to `shed-shell-v20` (#162). The app is named "Shed from Horse Pocket" in the install name and page title, and About says "Made by Horse Pocket" (#160).

## [0.10.1] - 2026-12-05

### Added

- A temporary message says Horse Pocket is moving to horsepocket.com at 9:00 pm EST on 4 Dec 2026 and that saved data does not move with it, with a Download backup button. On `@hp/shared` 0.9.0 (#162).

### Fixed

- The service worker fetches pages without the browser's HTTP cache and never stores a redirected response, so a permanent redirect can't stick after the address it points to is removed. Install skips any file that arrives through a redirect (#162).

## [0.10.0] - 2026-12-04

### Changed

- Shed saves your profile, foods, log, plans, water, and journal in its own browser database (IndexedDB) instead of `localStorage`, so it no longer shares the 5 MB limit with the other apps and large logs fit. The first start moves your saved data across once, shows a short loading screen, and then removes the old copy. If the move or the browser's database fails, Shed says so instead of starting empty. The add button's spot stays on the device as before. Backups work as before, and Reset app data also deletes the database. Lists load back in a fixed order: saved foods newest first, log and plans oldest first. On `@hp/shared` 0.8.0, with the service worker cache bumped to `shed-shell-v18` (#140).

### Removed

- Reset no longer clears the old default text-reading model cache key (`./eng.traineddata`) that only earlier Shed versions wrote.

### Added

- If the browser refuses to save (storage full or blocked), a message at the bottom says so and offers a Download backup button. Before, a failed save was ignored. The menu's Your Data section shows how much browser storage is used and warns when it is nearly full. On `@hp/shared` 0.7.0 (#140).

## [0.9.0] - 2026-12-03

### Added

- One floating add button on every tab (the shared `FloatingAddButton`), opening a sheet to add Food or a Journal entry, each with Add and Cancel (#117). It starts above the phone tab bar at the right, or at the bottom right on wider screens. Press and hold, then drag, to move it. It snaps to an edge and is remembered on this device (`shed_add_button_v1`, not in backups). Profile has Reset position.
- The add forms start at today, and the day can be changed.
- Name suggestions in the food form: after three letters, up to five saved foods that match, and tapping one fills the form.
- Each food has one meal tag and one food tag (Protein, Veggie, Grain, or Side). The meal tag follows the meal it is first logged under, and the food tag is guessed from the nutrition numbers (Side when unclear). Both can be changed in the add form, a food's details, and the edit sheet. Foods saved before this get tags when they are shown, with nothing to migrate.
- Journal tab with Day, Week, and Month views, type filters (remembered), an At a glance card, and search across every day. Medication colors are the same everywhere for the same name.
- Log again from a food's details, a logged food, or a journal entry opens the add form filled in.
- History search now finds every saved and logged food on any day (including a food that was logged and later deleted), and tapping a result shows its details.

### Changed

- Editing a logged food now updates the saved food, and every day it was logged picks up the change (name, nutrients, tags). The amount, meal, and day stay per entry. Logged entries with no saved-food link are matched by name (#117).
- The Journal is always on. The Profile switch is gone (this replaces the off-by-default choice from #42), and the old setting is ignored. The Add tab is replaced by the Journal tab.
- History no longer shows a Journal card or a last-taken line. Those now live in the Journal tab.
- Built on `@hp/shared` 0.6.0. The service worker cache is bumped to `shed-shell-v16`.

## [0.8.0] - 2026-12-03

### Changed

- The search field is now in the header on History, Add, and Plan (#44). It
  filters the open list as you type and clears when you change tabs. On Add,
  it filters saved foods and those results stay at the top of the screen, so
  the old search box at the bottom of Add is gone. The service worker cache
  is bumped to `shed-shell-v14`.

### Added

- Journal (#42), off by default and turned on in Profile. On the Add tab, an expandable
  **Add journal entry** card sits beside **Add food**, with three templates: Medication (name,
  dose, and a date and time that start at now), Thoughts (title, date and time, an emoji mood,
  and text), and Note (title, date and time, and text). On a day with entries, History
  has a Journal card that starts collapsed and shows the entry count. Opened, it lists each
  entry's title and time, and tapping a
  row opens the entry to edit or delete it (a medication's details also show a "last taken" note). A line at the top of History shows how long ago each
  medication was last taken ("just now", "25 min ago", "5 hours ago", "3 days ago"). Tapping it
  opens the entry with its exact date and time. A medication leaves that line 30 days after its
  last entry (`LAST_TAKEN_DAYS`), and its entries stay in History. A time set in the future
  shows the time instead of "ago".
- Journal entries never change calories, and there are no reminders, limits, or advice. Help
  notes that the Journal is not medical advice and stays on this device.
- The Journal is saved under `shed_journal_v1`, included in backups and import (rebuilt from known
  fields, with the existing size cap and unsafe-key checks), and cleared by Reset app data.
  Older backups import with the Journal off.
- The legal notice says the Journal is not medical advice or a reminder system and its entries
  stay on this device.
- The service worker cache is bumped to `shed-shell-v15`.

### Changed

- History's Breakfast, Lunch, Dinner, and Snacks cards start collapsed and show the title, the
  calorie total, and the add button. Open one to list its foods as a name and calories, and tap a
  food to see and edit it (delete is in that sheet). On other days a food still has its
  add-to-today button. A header search opens the cards so matches are never hidden.

## [0.7.1] - 2026-12-02

### Changed

- The live camera, label reading (OCR), and the OCR asset copy now come from `@hp/shared` 0.5.0 (#109).
  Shed keeps its label frame, hint wording, and limits, and nothing changes in how scanning works.
  The service worker cache is bumped to `shed-shell-v13`. The Shed build also picks up the 0.4.0
  shared search and sort styles, which Shed does not use yet.

## [0.7.0] - 2026-12-02

### Changed

- Plan only looks ahead now (#46). It runs from today to 4 weeks ahead, and
  each day shows what you planned. Past days are in History, and Plan no
  longer has the 60-day limit or the logged-meals view.
- When a planned day has passed, History asks "Did you eat these?" for the most
  recent one, with Log and Dismiss. Log adds the meal to that day. Dismiss
  removes what is left. Plans from before that day are removed without asking.
  A few days away from the app does not skip the question. Your log is never
  touched.

## [0.6.0] - 2026-12-02

### Changed

- The Today tab is now History (#46). It opens on today, and you can go back
  to your first logged day: step week by week, tap a day in the week strip, or
  use the calendar button to jump to any day. Only the week and day you are
  looking at are worked out, so a long log stays quick. The strip replaces the
  previous and next day arrows, and adds about 110px of height on phones.
  Old `#today` and `#history` links open the History tab.
- Plan's "Open in Today" is now "Open in History". The Plan tab itself is
  unchanged for now.
## [0.5.0] - 2026-12-02

### Added

- Tap a logged food on Today to edit it (#84, #45). The form shows its name,
  amount, calories and other nutrients, meal, and day. Save updates the entry
  in place, Cancel leaves it alone, and Delete is in the form. Day totals and
  the Plan summary update after a save. The values are the totals for what you
  ate, so editing an entry does not change the saved food.

### Changed

- The camera frame is bigger and a little wider (#84, #39): it fills the space
  between the top bar and the shutter, up to 92% of the screen width. The
  saved photo includes a 10% margin around the frame, so a label that spills
  slightly past the frame is still read. The light, glare, focus, and
  movement checks still look only inside the frame.

## [0.4.0] - 2026-12-02

### Added

- A water counter on Today (#84, from #42). Plus and minus change the day's
  water by 1 cup, or 4 fl oz. Pick cups or fl oz, set an optional daily goal,
  or hide the counter in Profile. With a goal, the card shows progress and
  collapses to one row. Water is saved with the day, included in backup and
  export, cleared by Reset, and never changes calories.
- A Water section in Help.

## [0.3.0] - 2026-12-02

Moved onto the app template and `@hp/shared` 0.3.0 (#84, #75). Features and
saved data are unchanged.

### Changed

- Colors, header, tabs, menu, About, toast, and install button come from the
  shared theme and components, so Shed matches Couch and Wad. Tabs can be
  swiped on phones.
- Backups use the shared `horse-pocket-backup` format, with an optional
  password. Older Shed backup files still import. Import still refuses files
  over 5 MB and unsafe keys, and rebuilds everything from known fields.
- Reset app data uses the shared reset, which clears only `shed_` keys and
  `shed-` caches. Shed's OCR model cache is still cleared too.
- The "built with" credit is now the shared default.

### Added

- A Help sheet, written in `HELP.md`, including a "Symbols and terms" section.
- A first-use legal notice (terms, privacy, and data collection), like Couch
  and Wad.

### Removed

- Shed's own copies of the menu, About, Help, backup, reset, install, and
  focus-trap code.

## [0.2.0] - 2026-11-30

### Changed

- Plan day summary is one compact line (kcal, protein, carbs, fat) that expands
  in place. Past days show what was eaten. Today and future days show what is
  planned. The Left/Over calorie number is gone from Plan (#43).

### Fixed

- Reset app data dialog now shows Reset before Cancel, like Couch and wad (#38).

### Added

- Links to the Horse Pocket Terms of Use, Privacy Policy, and Data Collection
  pages in About (#47).
- Pins `@hp/shared` 0.1.0 and shows that version in About.

## [0.1.0]

Current version when this changelog was added.
