# Horse Pocket

**Horse Pocket** is a free set of small web apps that run in your browser.
There are no accounts, no ads, and no tracking. Your data stays on your device.

Live site: [https://mjolnir3286.github.io/horse_pocket/](https://mjolnir3286.github.io/horse_pocket/)

## Apps

| App | What it does | Live link |
| --- | --- | --- |
| **Portal** | Hub for every Horse Pocket app | [Open](https://mjolnir3286.github.io/horse_pocket/) |
| **Couch** | Find where movies and shows stream, follow titles, and track upcoming episodes | [Open](https://mjolnir3286.github.io/horse_pocket/couch/) |
| **Shed** | Scan nutrition labels on your device and log calories against a daily target | [Open](https://mjolnir3286.github.io/horse_pocket/shed/) |
| **Wad** | Plan take-home pay, expenses, and savings goals, with local backup and restore | [Open](https://mjolnir3286.github.io/horse_pocket/wad/) |
| **Loft** | Find books, keep a Readlist, follow authors, and see new releases | [Open](https://mjolnir3286.github.io/horse_pocket/loft/) |

Planned: **Tencryption** (a small game).

Couch uses one free Cloudflare Worker (`apps/couch-relay`) so its TMDB token
never ships in the public site. Everything else is a static GitHub Pages app.

## Principles

- Free, with no paid services
- No accounts, ads, or tracking
- User data stays on the device
- Conservative, neutral design, in light and dark mode
- Short, plain wording

## Repository layout

- `apps/portal/` — portal hub (`/horse_pocket/`)
- `apps/couch/` — Couch PWA (`/horse_pocket/couch/`), plus the daily TVmaze/RSS collector in `apps/couch/collector/`
- `apps/couch-relay/` — Cloudflare Worker that forwards an allowlist of TMDB reads
- `apps/shed/` — Shed PWA (`/horse_pocket/shed/`)
- `apps/wad/` — Wad PWA (`/horse_pocket/wad/`)
- `apps/loft/` — Loft PWA (`/horse_pocket/loft/`)
- `packages/shared/` — shared library (`@hp/shared`). Apps pin a frozen snapshot in `packages/shared/published/<version>/`
- `.github/workflows/deploy.yml` — builds every app and publishes one GitHub Pages site
- `.github/workflows/collect.yml` — runs Couch's Upcoming collector daily at 12:00 UTC (7:00 AM America/New_York)

Each app has its own `package.json` and lockfile. There is no root workspace.
The `www/` folder is the Pages artifact, not a source tree.

## Run and test locally

```bash
# Portal
cd apps/portal && npm ci && npm run build && npm run dev

# Couch
cd apps/couch && npm ci && npm test && npm run build && npm run dev

# Shed
cd apps/shed && npm ci && npm test && npm run build && npm run dev

# Wad
cd apps/wad && npm ci && npm test && npm run build && npm run dev

# Loft
cd apps/loft && npm ci && npm test && npm run build && npm run dev
```

Dev servers use `/horse_pocket/…` as the Vite base. Couch also has
`npm run collect` to refresh Upcoming data.

## Docs and policies

- [Contributing](CONTRIBUTING.md) — branching, commits, pull requests, AI use, and versioning
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [License](LICENSE) (MIT) and [third-party notices](NOTICE)
- [Security policy](SECURITY.md)
- Legal pages (on the live site, after the next approved publish): [Terms of Use](https://mjolnir3286.github.io/horse_pocket/terms/), [Privacy Policy](https://mjolnir3286.github.io/horse_pocket/privacy/), [Data Collection](https://mjolnir3286.github.io/horse_pocket/data/)
- [AGENTS.md](AGENTS.md) and [docs/BOT_GUIDE.md](docs/BOT_GUIDE.md) — project workflow and design patterns

## Roadmap

Open issues that shape upcoming work include the shared export format (#52),
import menu (#53), QR device transfer (#54), a preview stage for contributions
(#55), the contribution scaffold (#56), an Android app milestone (#57), and
statement import for Wad (#59).

## How to credit this project

The source is MIT licensed. Keep the copyright notice and permission text from
[LICENSE](LICENSE). A short credit is welcome; see [NOTICE](NOTICE) for
third-party data and libraries you must also respect.
