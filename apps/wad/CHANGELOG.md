# Changelog

All notable changes to Wad are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.8.1] - 2027-01-01

### Changed

- Account statement import asks the AI for expenses only. Deposits and the income list are left out, because a statement deposit is take-home pay and Wad treats income as gross. Income and taxes come from a pay stub. The Income tab's Import hint is now "Pay stub". Service worker shell cache `wad-shell-v40` to `wad-shell-v41`.

## [0.8.0] - 2026-12-26

### Added

- Plan: a Loan & debt payoff calculator. Fixed term finds the monthly payment, total interest, and total paid for a loan over a set term, and an extra monthly payment shows the time and interest saved with a dashed line for no extra payment. Monthly payment finds the payoff time, total interest, and total paid for a set monthly payment, such as a credit card, and says when the payment doesn't cover the monthly interest. Saved Plan values and older backups without it still load.

## [0.7.10] - 2026-12-24

### Changed

- Money green accent, matching the app icon: `#6cc48a` in dark mode with dark text on accent fills, `#22663c` in light mode.
- Service worker shell cache `wad-shell-v38` to `wad-shell-v39`.

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable and apple-touch icons fill the square with the background and a slightly smaller glyph. `wad-icon.png` is rendered the same way. Service worker shell cache `wad-shell-v37` to `wad-shell-v38`.

## [0.7.9] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `wad-shell-v36` to `wad-shell-v37`.

## [0.7.8] - 2026-12-22

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.7.7] - 2026-12-22

### Changed

- The build can also target `wad.horsepocket.com` (subdomain move, #228). The app at `/wad/` works as before.

## [0.7.6] - 2026-12-22

### Changed

- Removed styles that duplicated `@hp/shared`; nothing looks different.
- Service worker shell cache `wad-shell-v35` to `wad-shell-v36`.

## [0.7.5] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `wad-shell-v34` to `wad-shell-v35`.

## [0.7.4] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, budget summary and tab bar use the shared `AppChrome`, keeping the tab badges.
- Deleting an income, tax or expense row shows an Undo toast with a slim countdown bar that puts the row back where it was.
- Clearing a Plan calculator shows an Undo toast that puts its values back. Clearing a calculator with nothing entered shows no toast.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `wad-shell-v33` to `wad-shell-v34`.

## [0.7.3] - 2026-12-21

- Upgraded `@hp/shared` to 0.27.0 (#404).
- The Add chooser and the Import sheet are popups with the pinned top-right circle `X`. The Add chooser no longer has a bottom Close button.
- Service worker shell cache `wad-shell-v32` to `wad-shell-v33`.

## [0.7.2] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.

## [0.7.1] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.1.

### Changed

- Add and import: the shared floating + button on the Income, Taxes and Expenses tabs opens a chooser with **Add income**, **Add tax** or **Add expense**, which adds a row and puts the cursor in its name field, and **Import**, which opens the Import sheet. The inline Add buttons under each list and the separate Import entry in the menu are gone, so the menu's backup Import is the only Import there. The + button can be dragged to either side, and its spot is saved on this device as `wad_add_button_v1` and cleared by Reset app data. The Import sheet's small label shows the tab it was opened from instead of "Menu". Service worker shell cache `wad-shell-v30` to `wad-shell-v31`.

## [0.7.0] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import. The Import sheet's file button now reads Import.

### Added

- Import: an **Import** entry in the menu opens an Import sheet with **Account statement** and **Pay stub** choices. **Copy AI instructions** copies a prompt that asks any AI to turn the document into Wad's JSON format (`wad-import`, version 1) and to leave out personal details. Paste the JSON or import a `.json` file, then review it by section (Income, Taxes, Expenses). Rows that match an existing entry by name offer Skip, Update existing, or Add as new and start on Skip; new rows start checked, and flagged transfers or card payments start unchecked. Importing only adds or updates the chosen rows and never removes anything. The pasted JSON isn't saved (#59). Service worker shell cache `wad-shell-v24` to `wad-shell-v27`.
- Plan: each calculator (Savings Goal, Compound Interest, Investment Return) has a trash icon at the top right of its title row that clears only that calculator (#339).
- Investment Return: an Annual inflation input. Above 0%, the chart and summary figures are inflation-adjusted, with each monthly contribution adjusted for when it was made, and the chart's dollar axis is labeled "Inflation-adjusted". Older saves and backups load with inflation at 0% (#339).
- Investment Return: a quiet shaded band behind the value line shows the value at annual returns 2 percentage points below and above the entered rate, replacing the area fill. The tooltip lists the value, the low–high range, and the amount contributed (#339). Service worker shell cache `wad-shell-v22` to `wad-shell-v23`.

- Upgraded `@hp/shared` to 0.24.0, so About no longer links to the retired Data Collection page (#261).

### Changed
- Help no longer mentions Achievements, so they stay a surprise behind the locked menu entry (#327).
- Upgraded `@hp/shared` to 0.23.0 for aligned shared chrome, reduced-motion coverage, and shared sheet/layout styles (#264, #231).
- Updated shared and Wad in-app wording (About disclaimer, first-visit notice, Help intro + GitHub Discussions link, menu data/storage lines, removed Recharts and Lucide credits) and upgraded `@hp/shared` to 0.22.0 (#240, #245, #214).

## [0.6.2] - 2026-12-18

### Changed

- New app icon: Kale's stack of bills with a curled top bill and a `$`, in money green, inside the shared clipped-corner frame. `favicon.svg` follows the device's light or dark mode, and the PNG icons (`wad-icon.png`, 192/512, maskable, and apple-touch) are rendered from it. Service worker shell cache `wad-shell-v19` to `wad-shell-v20`.

## [0.6.1] - 2026-12-17

### Changed

- The header **Install** button is removed; Install stays in the side menu (#330). Service worker shell cache `wad-shell-v18` to `wad-shell-v19`.

## [0.6.0] - 2026-12-16

### Changed

- Saved data is stored one record per row (#266): Income, Taxes and Expenses rows each in their own store (`income`, `taxes`, `expenses`, each record holding its place), and the display period and Plan in a `fields` store. Database `wad_data` version 3. The first start moves the old one-document `data` store across once with `splitDocStore` (`@hp/shared` 0.19.0): it writes the new records in one transaction, checks they load back exactly as before, and only then deletes the old document; if anything fails the old document stays and the app shows its can't-open screen, and the next start tries again.
- Backups are unchanged (data version 1): old backups import as before.

### Fixed

- Two open tabs no longer lose each other's edits (#152). Each save writes only the rows that changed, and a tab reloads when another tab saves.

### Added

- `licenses.txt` in the build with the license notices of the bundled packages (#248). Nothing in the app links to it.

Service worker shell cache `wad-shell-v17` to `wad-shell-v18`.


## [0.5.2] - 2026-12-16

### Fixed

- Phones: after swiping sideways on the bottom tab bar to change tabs, the next tap on a tab now selects it (`@hp/shared` 0.18.0, #295). Service worker shell cache `wad-shell-v16` to `wad-shell-v17`.

## [0.5.1] - 2026-12-16

### Changed

- Pinned top title bar (`@hp/shared` 0.17.0, #286): the title bar with the menu and the link back to Horse Pocket stays at the top while the page scrolls. The budget summary moved from inside the header into a `.header-below` block right after it, so on phones it scrolls away under the pinned title bar. Service worker shell cache `wad-shell-v15` to `wad-shell-v16`.
- Moved to `@hp/shared` 0.16.0 (#264). The delete buttons on Income, Expenses and Taxes rows are the shared red trash button (`TrashDeleteButton`) instead of an X, with the same labels. They stay in the same place: the row's trailing edge, and on phones the top right of the row.
- Service worker shell cache bumped to `wad-shell-v15`.

## [0.5.0] - 2026-12-10

### Added

- Achievements (#125): six local, just-for-fun achievements, each with the shared gold trophy: Payday (first income entered), Tax Time (first tax entered), Tracked (first expense entered), Future Planner (first Plan calculator filled in), In the Black (money left after taxes and expenses) and Budget Boss (10 entries filled in). They use the same "has a value entered" rule as the tab badges, Nothing is earned when Wad opens or when a backup is imported. After that, each is earned on your next edit in the matching tab whenever its condition holds, so existing budgets aren't locked out: for example, a budget that already has income earns Payday the next time income is edited. An Income, Taxes or Expenses edit checks that tab's achievement plus In the Black and Budget Boss; a Plan edit checks Future Planner (Kale). The menu's Achievements entry stays locked until the first one is earned. A small toast shows when one is earned and can be turned off on the Achievements screen. They are saved in their own store on this device, left out of backups, and cleared by Reset. Help explains them.

### Changed

- Moved to `@hp/shared` 0.15.0 (from 0.14.0). No breaking changes for Wad; the new random-pick helpers stay unused. Wad's database goes to version 2 to add the achievements store; existing budget data is kept. Service worker cache bumped to `wad-shell-v14`.

## [0.4.0] - 2026-12-09

### Added

- Number badges on the Income, Taxes and Expenses tabs count the entries there that have a value entered, so they affect the total. Blank or zero rows, including empty starter rows, don't count ("99+" above 99, hidden at 0). Plan has none. Help explains them (#175 item 2).

### Changed

- Moved to `@hp/shared` 0.14.0 (#172, #175, #160). The menu heading is "Data", the menu's Install entry reads "Install Wad from Horse Pocket", About no longer shows the shared library version, and shared messages (saved-data, storage and install text) no longer name the browser. Service worker cache bumped to `wad-shell-v13`.
- Wad's data note and Help say "Clearing app data erases them" and "Add to Home screen" instead of naming the browser (#172).
- Help follows Couch's layout: Tabs, Tips, and Symbols and terms, a little shorter (#175 item 8).

## [0.3.3] - 2026-12-09

### Changed

- Moved to `@hp/shared` 0.13.0 (#56). This brings in the shared 0.11.0 backup change: the Your Data menu no longer shows a password field by default. A "Protect with a password" checkbox shows a Password field and a Confirm password field, with a note that a forgotten password can't be recovered. Export is refused with a plain message if the box is ticked and the passwords are empty or don't match. The encrypted backup format is unchanged, so earlier password-protected backups still open. Shared 0.12.0 (the achievements module) is not wired into Wad; it comes later (#127), and Wad's database keeps its stores and version. Backup import checks (`prepareImport` and `sanitizeData`) are unchanged. Help's Back up line mentions the checkbox. Service worker cache bumped to `wad-shell-v12`.

## [0.3.2] - 2026-12-09

### Changed

- Header: a small muted "from Horse Pocket" line sits under the app name, at every width. The About title and the install texts say "<App> from Horse Pocket". The menu's "Install <App>" entry comes from the shared package and is unchanged for now (#160). Service worker cache bumped to `wad-shell-v11`.

## [0.3.1] - 2026-12-05

### Changed

- Dev dependency `minimatch` 11.0.10 (#164).
- Moved to `@hp/shared` 0.10.0, which no longer carries the moving notice. The service worker cache is bumped to `wad-shell-v10`.

### Removed

- The moving-to-horsepocket.com notice (#162). It was already hidden on the new address.

## [0.3.0] - 2026-12-05

### Changed

- Wad is served from `/wad/` on horsepocket.com instead of `/horse_pocket/wad/`. The Vite base, the manifest paths, and `BASE_PATH` follow, and the service worker cache is bumped to `wad-shell-v9` (#162). The app is named "Wad from Horse Pocket" in the install name and page title, and About says "Made by Horse Pocket" (#160).

## [0.2.1] - 2026-12-05

### Added

- A temporary message says Horse Pocket is moving to horsepocket.com at 9:00 pm EST on 4 Dec 2026 and that saved data does not move with it, with a Download backup button. On `@hp/shared` 0.9.0 (#162).

### Fixed

- The service worker fetches pages without the browser's HTTP cache and never stores a redirected response, so a permanent redirect can't stick after the address it points to is removed. Install skips any file that arrives through a redirect (#162).

## [0.2.0] - 2026-12-04

### Changed

- Wad saves your budget and plan in its own browser database (IndexedDB) instead of `localStorage`, so it no longer shares the 5 MB limit with the other apps. The first start moves your saved data across once, shows a short loading screen, and then removes the old copy. If the browser blocks its database, Wad says so instead of starting empty. Backups and Reset app data work as before, and Reset now also deletes the database. On `@hp/shared` 0.8.0 (#140).

### Added

- If the browser refuses to save (storage full or blocked), a message at the top says so and offers a Download backup button. The menu's Your Data section shows how much browser storage is used and warns when it is nearly full. On `@hp/shared` 0.7.0 (#140).

## [0.1.0] - 2026-12-02

Rebuilt from the app template on `@hp/shared` 0.3.0 (#58, #74). Old saved data,
backups, and CSV files are not carried over.

### Changed

- The app is named Wad. The URL and the `wad_` and `wad-` storage and cache
  prefixes stay lowercase.
- Four tabs (Income, Taxes, Expenses, Plan) at every width. The desktop
  "Budget" view that showed all three budget sections together is gone.
- Colors, header, menu, About, legal notice, and install button come from the
  shared theme and components, so Wad follows the device light or dark setting
  like Couch and Shed.
- Budget and plan are saved together in one key, `wad_data_v1`. Loading and
  importing rebuild everything from known fields and cap rows (500) and years
  (100).
- Backups use the shared `horse-pocket-backup` format, with an optional
  password. Tailwind is replaced by plain CSS on the shared tokens.
- The "built with" credit is now the shared default, and About credits
  Recharts and Lucide.

### Added

- A Help sheet, written in `HELP.md`.
- Unit tests for the data model, the budget math, and the plan calculators
  (`npm test`).

### Removed

- CSV export and import.
- The old `wad_budget_v1` and `wad_plan_v1` keys are no longer read. Reset app
  data still clears them, because it clears every `wad_` key.

### Security

- Updated the dev dependency `cross-spawn` to clear a critical advisory (a
  Windows batch-file injection in build tooling). Nothing shipped changes
  (#76).

## [0.0.1] - 2026-11-30

### Added

- Links to the Horse Pocket Terms of Use, Privacy Policy, and Data Collection
  pages in About (#47).
- Pins `@hp/shared` 0.1.0 and shows that version in About.

## [0.0.0]

Current version when this changelog was added.
