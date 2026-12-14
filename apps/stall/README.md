# Stall

A list of things coming up, one-off or repeating, with "Add to calendar", at `/stall/` (#156). Built from
[`templates/app`](../../templates/app) on `@hp/shared` 0.15.0. User docs are `HELP.md` and About (`src/config/site.ts`); this file is for developers.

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
| `src/App.tsx` | Shell from the template: header with Install, Upcoming and History tabs, side menu with the default reminder, Help, About, legal notice, backup and Reset. Holds the open time, range, search and form state. |
| `src/components/EventForm.tsx` | Add, edit and copy form in the shared `ModalSheet`. Edit has a two-tap Delete. |
| `src/components/EventList.tsx` | Event cards (tap to edit, copy icon, Add to calendar) and the Add to calendar sheet (.ics download or Google Calendar link). |
| `src/lib/events.ts` | Event type, repeats and next occurrence, Upcoming and History lists, ranges, search, due soon, colors, reminders. |
| `src/lib/calendar.ts` | `.ics` building (escaping, folding, RRULE, VALARM), safe file names, Google Calendar link. |
| `src/lib/data.ts` | Saved data shape and `sanitizeData`. |

## Behavior

- Dates and times are local wall-clock values (`YYYY-MM-DD`, `HH:MM`). Repeats are `{ freq, interval }`, interval 1 to 999.
- **Next occurrence:** a one-off is upcoming until its time passes. Repeats never end. Monthly repeats on day 29 to 31 skip months without that day, and yearly Feb 29 skips non-leap years, matching an RRULE without `BYMONTHDAY`.
- **Upcoming:** each event's next occurrence, in date order. Ranges run from the open time: next day (+1 day), next 7 days, next month (same day next month, clamped), all.
- **History:** past one-off events, newest first. Repeating events always have a next date, so they stay in Upcoming.
- **Due soon:** next occurrence within 24 hours of the time the app opened.
- **Colors:** a new event gets the least-used palette color. The color is stored on the event, so every repeat shares it.

## Calendar export

- `.ics`: `VCALENDAR` 2.0 with one `VEVENT`, floating `DTSTART`, escaped `SUMMARY`, `LOCATION` and `DESCRIPTION`, `RRULE:FREQ=…[;INTERVAL=n]`, and a `DISPLAY` `VALARM` when the event has a reminder. Lines are folded at 75 octets on character boundaries, with CRLF endings. The file name keeps letters, digits, spaces, `-` and `_`, cut to 50 characters.
- Google Calendar link: `https://calendar.google.com/calendar/render?action=TEMPLATE` with `text`, `dates` (start and start + 1 hour), `details`, `location`, and `recur=RRULE:…`. Google's link has no reminder parameter.
- Opening the link is a normal navigation, so the CSP needs no new host.

## Data

One document in the `stall_data` IndexedDB database, store `data`, `DATA_VERSION` 1:

```ts
{ events: { id, title, date, time, repeat: { freq, interval } | null, location, notes, color, reminder: number | null }[]; settings: { defaultReminder: number | null } }
```

`sanitizeData` rebuilds it from known fields for storage and imports, dropping events with a bad id, date, time or empty title and duplicate ids. Backups use the shared `horse-pocket-backup` format; Reset app data deletes the database and the `stall_` keys and `stall-` caches.

Bump `stall-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are rendered from `public/favicon.svg`.
