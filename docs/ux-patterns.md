# Horse Pocket UX patterns

These are guidelines and best practices for keeping Horse Pocket apps familiar across the suite.
Follow the intent rather than clinging to rigid wording; small adjustments that fit an app's
purpose are welcome when noted in the PR.

## Visual consistency, per-app color

- Import shared chrome and theme tokens from `@hp/shared` (`styles/theme.css` and `styles/chrome.css`)
  instead of copying or overriding shared sizes, fonts, padding, or z-index layers.
- Each app keeps its own color theme and genuinely app-specific features (including its own
  progress/loading indicator style).
- Use the shared layout and text helpers from `chrome.css` (`.view`, `.view-title`, `.card`,
  `.pill-btn`, `.muted`, `.small`, `.visually-hidden`) rather than redefining them per app.

## Navigation and header

- Use the shared `TabBar` (bottom on phones with `touch-action: pan-y` to avoid pinch-zoom,
  under the header on desktop).
- Keep Install in the side menu rather than the header.
- Put a header shortcut in `.header-actions` with the shared `HeaderIconButton` (icon, label and an
  optional count badge), as Sift's Bookmarks does; the Alerts bell (`HeaderAlertsButton`) is built on it.
- Prefer the shared `AppChrome` for the header, the optional `.header-below`, and the `TabBar`, so they stay in the order `chrome.css` expects (0.28.0, #417).
- Use `HeaderSearch` in `.header-below` with a specific placeholder for each tab
  (for example `"Search Readlist"`, `"Search upcoming"`, `"Search Platforms"`).
- When an app has a daily collected list (like Couch and Loft Upcoming), show an
  `"Updated <date>"` status line instead of a raw item count.

## Adding, copying, and deleting

- **Add:** Use the shared draggable `FloatingAddButton` where an app adds items, and give
  `.app-main` bottom padding (`72px`) so the last row clears the button.
- Managing a list of named items (tags, custom fields, custom dates) can use the shared `ItemManagerSheet` (0.29.0), modeled on Bleat's Edit tags sheet, from a form or the side menu.
- **Delete:** Use the shared red trash-can icon button (`TrashDeleteButton`) for deleting
  items in both list rows (`className="row-delete"`) and edit forms, always with a clear
  accessible `label`.
- **Undo or confirm:** A routine single-item delete usually suits the shared Undo toast (`useToast` / `Toast`, 0.28.0, #419); heavier or multi-item deletes usually suit `ConfirmSheet`, a toast-style bottom bar that matches the Undo toast with a circle X (cancel) and a circle check (confirm). The side menu's `Reset app data` uses the same bar. Use judgment per app; see the shared README.
- **Copy:** Use the shared `ghost-btn icon-btn copy-icon-btn` style with a `Copy` icon and
  clear `aria-label`. On list rows, place it with the trailing row actions; on detail sheets,
  use `ModalSheet`'s `titleAside` (`.sheet-title-row`).

- **Marking read or saved:** Use the shared round `CheckMarkerButton` (read or done) and
  `BookmarkMarkerButton` (saved) with a clear `label`, like Sift's chapter and book markers, instead of
  a new toggle style.

## Custom lists and multi-select (opt-in)

For apps where people group their own items (#444). Use the shared pieces (shared README, "Custom lists") rather than
new ones.

- Main tabs show every item once under **All** (or the app's own name for it, such as **Watchlist**). `ListFilterBar`
  is a compact dropdown with that first choice, then each list, and appears only once a list exists (0.31.0).
- Tap and hold a card to select, tap others to toggle. The pinned `SelectionActionBar` shows the count, then
  icon buttons: list-minus for **Remove from list** (only while a list is showing), list-plus for **Add to list**,
  and a circle `X`. Escape and Back exit.
- **Add to list** opens the full-screen `ListPickerSheet` (checkboxes, new list, pinned Cancel / Done).
- Removing an item from its only list removes it from All too, with Undo. Deleting a list keeps its items.
  Meals never delete the saved foods they point at.
- Creating, renaming, deleting, exporting and importing lists live in the side menu (`ListManagerSheet`), which opens
  with the pinned back arrow (0.31.0), below the app header and above the phone tab bar since shared 0.34.0.
- `ActionMenu` is the ellipsis (⋮) button with a small menu of labeled actions, each with a mini icon (0.31.0). When
  an action also appears as an icon button, such as on the selection bar, use the same icon.
- A shared list file is separate from a backup: one list per file, importing only adds.

## Sheets and forms

- Use `ModalSheet` from `@hp/shared` for popup cards and `FullScreenView` for full-screen views (#404).
  Both keep the page behind from scrolling and let Android/browser Back close them; nested overlays close one at a time.
- **Popup cards**: the header stays pinned at the top and the bottom actions stay pinned, so neither needs scrolling.
  Read-only and detail cards (About, title or book cards) generally use the pinned top-right circle `X`
  (`dismissStyle="x"`). Short forms generally keep their pinned bottom buttons. Confirms use the toast-style `ConfirmSheet` bar (0.28.0).
- **Full-screen views** (Help, Achievements, Alerts, longer editors): pinned top bar with an icon-only `←`
  back arrow and title, a scrolling body, and an optional pinned bottom bar (`Cancel` / `Save`, and so on).
- **Read-only sheets** without `dismissStyle="x"` keep one bottom `Close` button.
- **Form sheets**: put `Cancel` (left) and `Save` / `Add` (right) side by side inside
  `.hp-form-actions` (with `TrashDeleteButton` on the far left and `.hp-form-spacer` in
  between when editing). Inside `.modal-sheet`, `.hp-form-actions` stays pinned to the bottom
  so `Cancel` and `Save` are always reachable without scrolling.

## Toasts and reduced motion

- Use the shared `.toast` and `.achievement-toast` styles from `@hp/shared`; achievement
  toasts automatically stack beneath regular toasts.
- New apps can use the shared `Toast` / `useToast` pill (0.28.0), which sits above the phone tab bar and can carry an **Undo** action, with a slim accent countdown bar along its bottom edge.
- Keep animations respectful of `prefers-reduced-motion: reduce` (shared chrome covers
  sheets, drawer, toasts, FAB, alerts refresh, and progress).

## Local file import and export

- Buttons that pick or save a local file use **Import** (`FileUp`) and **Export** (`FileDown`),
  including the backup buttons in the shared menu.
- Avoid the word "upload" for these, and leave the format off the button when only one format
  is accepted. Mention JSON in Help or the AI instructions instead.
