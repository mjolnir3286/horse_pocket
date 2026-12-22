# Stable

Stable is an on-device notebook for the people in your life, served at `/stable/`. Built from
[`templates/app`](../../templates/app) on `@hp/shared` 0.28.0 (#387). User docs are `HELP.md` and About
(`src/config/site.ts`); this file is for developers.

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
| `src/App.tsx` | Shell: shared `AppChrome` with the Alerts bell and People search, the People and Connections tabs, the floating add button, title cards (one `ModalSheet` per open card, so Back closes them one at a time), forms, the import view, the delete `ConfirmSheet`, side menu (Import contacts, Achievements), Help, About, legal notice, backup and Reset. |
| `src/components/PeopleTab.tsx` | Tag filter chips (`FilterChips`), people rows, and the empty state with Add person and Import contacts. |
| `src/components/PersonCard.tsx` | The title card: avatar, role, tag chips, the next-date pill, and Details, Dates, Connections and Notes sections that start collapsed (shared `.help-section` styles). Edit and Delete in the pinned header. |
| `src/components/PersonForm.tsx` | Add and edit form with pinned Cancel and Save (`.hp-form-actions`), tags, `ColorSelect`, phones, emails, dates (`DateField`, year optional) and check-in cadence. |
| `src/components/ConnectionsTab.tsx` | Full-bleed SVG graph with pan, pinch, wheel and floating button zoom, floating tag filters and a floating link button, tap to highlight, a quick bar, and an off-screen list for screen readers. |
| `src/components/LinkSheet.tsx`, `NoteSheet.tsx`, `ImportSheet.tsx` | Link two people, edit a note, and the `.vcf` / Contact Picker import review (`FullScreenView`). |
| `src/lib/people.ts` | Person shape, relationship reciprocals, two-way links, tags, search, dates, check-ins and the card pill. |
| `src/lib/vcard.ts` | vCard 2.1/3.0/4.0 parser (folding, quoted-printable, charset, grouped properties) and the import rules. |
| `src/lib/graph.ts` | Deterministic force layout with a minimum gap between people. |
| `src/lib/alerts.ts`, `alertsRange.ts` | Alert candidates for the shared `AlertsSheet` and the device-local range and deleted IDs. |
| `src/lib/achievements.ts` | Achievement list and the rules that earn them. |
| `src/lib/data.ts` | Store names and `sanitizeData` (known fields only; links made two-way). |

## Data

The `stable_data` IndexedDB database: `people` (one record per person, `saveList`), `alert_items` (Alerts sheet rows,
not backed up), and the shared achievements store. `DATA_VERSION` 1. Backups use the shared `horse-pocket-backup`
format with `{ people }`; imports are rebuilt from known fields. The alerts range (`stable_alerts_range_v1`), deleted
alert IDs (`stable_deleted_alerts_v1`) and the add button spot (`stable_add_button_v1`) are in localStorage, out of
backups, and cleared by Reset. No network calls; the CSP allows only `'self'`.

## Contact import rules

A contact is offered only when it has a first and a last name (from `N`, or a two-word `FN` when `N` is empty) and at
least one phone, email or street address. Skipped: `KIND` other than individual, `X-ABShowAs:COMPANY`, `FN` equal to
`ORG` without a first and last name, business or service words in the name (LLC, Inc, Clinic, Dental, Plumbing,
Service, Support, Bank, Insurance, Pharmacy, Restaurant, Delivery and similar), and spam words (spam, scam, do not
answer, telemarketer, robocall, junk, fraud, blocked, unknown, solicitor, phishing and similar) in the name, note,
categories or `X-ABLabel`. A name already in Stable, or repeated in the file, counts as a duplicate. Each rule has
tests in `src/lib/vcard.test.ts`.

Bump `stable-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are rendered
from `public/favicon.svg` (light colors).
