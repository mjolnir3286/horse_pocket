# Stall

A list of things coming up, one-off or repeating, with "Add to calendar", at `stall.horsepocket.com` (#156). Built from
[`templates/app`](../../templates/app) on `@hp/shared` 0.18.0. User docs are `HELP.md` and About (`src/config/site.ts`); this file is for developers.

```sh
npm ci
npm test        # src/lib/*.test.ts
npm run lint
npm run build
npm run dev
```

## Layout

| Path | What |
| --- | --- |
| `src/App.tsx` | Shell from the template: header with the app icon (`favicon.svg`) beside the name and the alerts bell, Upcoming and History tabs, side menu, Help, About, legal notice, backup and Reset. Holds the open time, range, search, form state and the alert check. |
| `src/lib/addButton.ts` | Loads and saves the floating add button's spot (`stall_add_button_v1`, as in Shed; not backed up). |
| `src/components/EventForm.tsx` | Add, edit and copy form as a shared `FullScreenView` (pinned `←`, pinned bottom buttons). Time (hidden when the **All day** checkbox is checked; a saved event with no time opens with it checked), optional end date and time, title suggestions from earlier events. The **Every** field for a repeat keeps the typed text (`intervalFieldText`, `typedInterval`, `intervalFromField` in `src/lib/events.ts`): it starts empty with placeholder `1` for a new event or an interval of 1, shows a larger interval when editing, can be cleared while editing, takes digits only up to 999, and saves 1 when left empty or 0. Cancel and Save sit side by side, pinned to the bottom. Edit has a one-tap `danger-btn` Delete with `Trash2`, like Shed's journal entry. |
| `src/components/EventList.tsx` | Event cards: tap to open the details card, a shared `ActionMenu` (⋯) on each row (Upcoming: Edit, Copy, Share, Save file, Add to calendar, Delete; History: Copy, Share, Save file, Delete), and touch-and-hold multi-select (`useMultiSelect`). |
| `src/components/EventDetailsModal.tsx` | Event details card (shared `ModalSheet` with `dismissStyle="x"`, `DetailSections`/`DetailRow`): Edit, Copy, Share and a ⋯ menu (Save file, Add to calendar, Delete) in the pinned header. Share opens the share sheet directly (shared `canShareFile` / `shareFile`, falling back to a download); Save file downloads. History leaves out Edit and Add to calendar (#404). |
| `src/components/CalendarSheet.tsx` | The Add to calendar sheet (shared `ModalSheet` with `dismissStyle="x"`; shares or downloads the .ics file, or opens a Google Calendar link). |
| `src/lib/icsImport.ts` | Reads `.ics` files (unfolding, unescaping, all-day exclusive `DTEND`, UTC to local, TZID, RRULE). |
| `src/lib/shareFile.ts` | Share and Save file for events (`eventFile`, `shareEventFile`, `saveEventFile`), built on the shared `canShareFile`, `shareFile` and `downloadTextFile`. There is no Save file / Share chooser. |
| `src/lib/shareImport.ts` | Shared events file (`{ events }`), reading shared Stall JSON and `.ics`, additive merge with duplicate skipping, and import messages. |
| `src/lib/events.ts` | Event type, repeats and next occurrence, Upcoming and History lists, ranges, search, due soon, colors. |
| `src/lib/calendar.ts` | `.ics` building (escaping, folding, RRULE), safe file names, Google Calendar link. |
| `src/lib/data.ts` | Saved data shape, `sanitizeData` and `sanitizeAlerted`. |
| `src/lib/alerts.ts` | Which events in the range to alert about, and the alerted-occurrence list. |
| `src/lib/alertsRange.ts` | The saved alerts range (`stall_alerts_range_v1`, device-local), using the shared range helpers. |

## Behavior

- Dates and times are local wall-clock values (`YYYY-MM-DD`, `HH:MM`). An empty `time` means all-day. `endDate` and `endTime` are optional (`""` when unset); an end time without an end date ends on the start date. Repeats are `{ freq, interval }`, interval 1 to 999.
- **Next occurrence:** a one-off timed event without an end is upcoming until its time passes. All-day events stay upcoming through their last day, and events with an end stay until that end. The occurrence shown is the one under way or the next one. Repeats never end. Monthly repeats on day 29 to 31 skip months without that day, and yearly Feb 29 skips non-leap years, matching an RRULE without `BYMONTHDAY`.
- **Upcoming:** each event's next occurrence, in date order. Ranges run from the open time: next day (+1 day), next 7 days, next month (same day next month, clamped), all.
- **History:** past one-off events, newest first. Repeating events always have a next date, so they stay in Upcoming.
- **Due soon:** next occurrence within 24 hours of the time the app opened, or under way then.
- **Alerts (#330):** the header bell (shared `HeaderAlertsButton`) opens the shared `AlertsSheet`. The sheet has the alerts range (`Off`, `Next day`, `Next week` default, `Next month`, `Next year`), separate from the Upcoming view filter. On open, on Refresh in the sheet, and when the range changes, `alertCandidates` takes the events whose next occurrence is within the range's forward window (`alertsWindowEdge`), and the shared `mergeAlerts` merges them into the list: deleted alerts stay out, listed alerts keep their read state, and new ones are added unread. Deleting a row or using **Clear read** records the alert ID in `stall_deleted_alerts_v1`, and IDs whose occurrence is over or whose event was deleted are dropped. With the range `Off`, checks are skipped and the bell is grayed out and crossed out. Alert rows are kept in the `alert_items` store (outside backups) with a read flag; tapping a row marks it read and opens the event. Rows whose event was deleted or whose occurrence has passed are dropped. The range is saved in `stall_alerts_range_v1`. All alert state (range, alert rows, deleted alert IDs) is device-local: it isn't exported or restored in backups, and Reset app data clears it. Notifications use the shared notification helper from `@hp/shared` 0.21.0. Keys are `<event id>@<occurrence start ms>`, so a repeating event alerts again for its next occurrence. The old `alerts` store (already-alerted occurrences) is kept in the store list so existing databases open, but is no longer read. One notification is sent through the service worker, or the page; if notifications aren't granted, the text shows as a toast. As on the web generally, checks only run while Stall is open.
- **Colors:** a new event gets the least-used palette color. The color is stored on the event, so every repeat shares it.

## Calendar export

- `.ics`: `VCALENDAR` 2.0 with one `VEVENT`, floating `DTSTART` (or `DTSTART;VALUE=DATE` with an exclusive `DTEND;VALUE=DATE` for all-day events, and `DTEND` for timed events with an end), escaped `SUMMARY`, `LOCATION` and `DESCRIPTION`, and `RRULE:FREQ=…[;INTERVAL=n]`. No `VALARM`; the calendar app uses its own default reminder. Lines are folded at 75 octets on character boundaries, with CRLF endings. The file name keeps letters, digits, spaces, `-` and `_`, cut to 50 characters.
- Google Calendar link: `https://calendar.google.com/calendar/render?action=TEMPLATE` with `text`, `dates` (start and start + 1 hour, or the end when set; date-only with an exclusive end for all-day events), `details`, `location`, and `recur=RRULE:…`.
- Opening the link is a normal navigation, so the CSP needs no new host.
- The sheet lists **Add to Google Calendar** (the Google link) first, then **Add to Device Calendar (.ics)** (#249). **Add to Device Calendar (.ics)** shares the `.ics` file through `navigator.share({ files })` when `navigator.canShare({ files })` allows it, so the user can pick any calendar app. Otherwise it downloads the file. An `AbortError` from cancelling the share is ignored; other share errors fall back to the download. Both buttons use the secondary style.
- **Details, sharing and import (0.6.0):** tapping a row opens the details card. Share and Save file write plain Stall JSON `{ events: [...] }` (`hp-stall-event-<title>-YYYY-MM-DD.json`, or `hp-stall-events-YYYY-MM-DD.json` for several). The side menu's `Import` accepts `.json` and `.ics`: shared Stall JSON and calendar files are merged additively (duplicates by id or by title, dates, times, repeat, location and notes are skipped), while Stall backups keep the restore that replaces the data after confirming.
- **Popups and views (#404):** on `@hp/shared` 0.27.0, the event form (`EventForm`) is a `FullScreenView` with a pinned top-left `←`, a scrolling body, and Delete / Cancel / Save (Cancel / Add event for a new event) pinned in the bottom bar. The Add to calendar sheet uses `ModalSheet` with `dismissStyle="x"` (pinned top-right circle `X`, no bottom Close). Search is the shared `HeaderSearch` in the header on both Upcoming and History. The event form (`.event-view`) uses z-index 72 so Edit and Copy opened from the details card (z-index 70) show on top of it; the Add to calendar sheet is the same z-index as the details card and comes after it, so it shows on top. Past events on History can't be edited; each row has a `TrashDeleteButton` that deletes the event.

## Data

The `stall_data` IndexedDB database is version 5 (#327 adds the shared `achievements` store); version 4 (#330 adds `alert_items`, the Alerts sheet rows `{ id, eventId, at, read, createdAt }`, outside backups); version 3 (#266): events one record each in `events` (each record holds its place, `saveList`; `src/lib/stores.ts`), and alerted occurrences in `alerts` (`{ key, at }` records, outside backups). Stall 0.2 saved the events as one document in the `data` store; the first start moves it once with `splitDocStore` (`@hp/shared` 0.19.0), which deletes the old document only after the new records load back the same. Saves write only changed events, and another tab's save reloads them (`onChangedElsewhere`, #152). The app data and the backup (`DATA_VERSION` 1) keep this shape:

```ts
{ events: { id, title, date, time, endDate, endTime, repeat: { freq, interval } | null, location, notes, color }[] }
```

`sanitizeData` rebuilds it from known fields for storage and imports, dropping events with a bad id, date, time or empty title and duplicate ids. An empty or missing time means all-day. Missing `endDate` and `endTime` become `""`; unusable ends, and ends before the start, are dropped. Reminder fields and settings from earlier backups are ignored. Backups use the shared `horse-pocket-backup` format; Reset app data deletes the database and the `stall_` keys and `stall-` caches.

## Achievements

Achievements (#327): the shared achievements module from `@hp/shared` with Stall's seven approved achievements in `src/lib/achievements.ts` (list plus the pure `achievementsFor` rules, tested). `App.tsx` creates the engine once and loads it at start, and calls `earn` only from the person's actions: saving a new event (Add or Copy), saving a repeating or all-day event, saving a copy, adding an event to Google Calendar or sharing/downloading it as `.ics` (not when the share is cancelled), allowing phone notifications, and searching events. Nothing is awarded on load or on import. The menu has the shared Achievements entry, and the shared toast and list screen are rendered once; the list screen holds the toast on/off setting. Achievements are kept in the shared `achievements` store (database version 5) and are not in backups. Reset deletes the whole `stall_data` database, so it clears them.

Bump `stall-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are rendered from `public/favicon.svg`.
