# Horse Pocket

**Horse Pocket** is a free set of small web apps that run in your browser.
There are no accounts, no ads, and no tracking. Your data stays on your device.

Live site: [https://horsepocket.com/](https://horsepocket.com/)

## Apps

| App | What it does | Live link |
| --- | --- | --- |
| **Portal** | Hub for every Horse Pocket app | [Open](https://horsepocket.com/) |
| **Couch** | Find where movies and shows stream, follow titles, and track upcoming episodes | [Open](https://horsepocket.com/couch/) |
| **Shed** | Scan nutrition labels on your device and log calories against a daily target | [Open](https://horsepocket.com/shed/) |
| **Wad** | Plan take-home pay, expenses, and savings goals, with local backup and restore | [Open](https://horsepocket.com/wad/) |
| **Loft** | Find books, keep a Readlist, follow authors, and see new releases | [Open](https://horsepocket.com/loft/) |
| **Turn** | Roll tabletop dice and spin a wheel of your own choices, with fair results | [Open](https://horsepocket.com/turn/) |
| **Stall** | Keep a list of things coming up, one-off or repeating, and add them to your calendar | [Open](https://horsepocket.com/stall/) |
| **Bleat** | Notes you type or speak; voice turns into text on your device | [Open](https://horsepocket.com/bleat/) |
| **Leaf** | Quizzes and flashcards from your own question banks | [Open](https://horsepocket.com/leaf/) |
| **Pffft!** | A balloon-twisting game: blow up balloons and twist them into animals and shapes | [Open](https://horsepocket.com/pffft/) |
| **Tencryption** | A cipher puzzle game: crack intercepted messages and build a cipher machine one part at a time | [Open](https://horsepocket.com/tencryption/) |
| **Sift** | Read and study the Bible offline: daily verse, reading progress, highlights, notes, and a timeline | [Open](https://horsepocket.com/sift/) |
| **Stable** | Keep the people in your life close: details, dates, check-ins, connections, and notes | [Open](https://horsepocket.com/stable/) |
| **Founding** | The U.S. founding documents offline: a daily passage, reading progress, highlights, notes, and a timeline | [Open](https://horsepocket.com/founding/) |

Couch uses one free Cloudflare Worker (`apps/couch-relay`) so its TMDB token
never ships in the public site. Everything else is a static GitHub Pages app.

## Principles

- Free, with no paid services
- No accounts, ads, or tracking
- User data stays on the device
- Conservative, neutral design, in light and dark mode
- Short, plain wording

## Repository layout

- `apps/portal/` — portal hub (`/`)
- `apps/couch/` — Couch PWA (`/couch/`), plus the daily TVmaze collector in `apps/couch/collector/`
- `apps/couch-relay/` — Cloudflare Worker that forwards an allowlist of TMDB reads
- `apps/shed/` — Shed PWA (`/shed/`)
- `apps/wad/` — Wad PWA (`/wad/`)
- `apps/loft/` — Loft PWA (`/loft/`)
- `apps/turn/` — Turn PWA (`/turn/`)
- `apps/stall/` — Stall PWA (`/stall/`)
- `apps/bleat/` — Bleat PWA (`/bleat/`)
- `apps/leaf/` — Leaf PWA (`/leaf/`)
- `apps/pffft/` — Pffft! PWA (`/pffft/`)
- `apps/tencryption/` — Tencryption PWA (`/tencryption/`)
- `apps/sift/` — Sift PWA (`/sift/`)
- `apps/stable/` — Stable PWA (`/stable/`)
- `apps/founding/` — Founding PWA (`/founding/`)
- `packages/shared/` — shared library (`@hp/shared`). Apps pin a frozen snapshot in `packages/shared/published/<version>/`
- `.github/workflows/deploy.yml` — builds every app (reusing unchanged ones) and publishes one GitHub Pages site
- `.github/workflows/pr-checks.yml`, `app-build.yml` — build and test only the apps that changed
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

# Turn
cd apps/turn && npm ci && npm test && npm run lint && npm run build && npm run dev

# Stall
cd apps/stall && npm ci && npm test && npm run lint && npm run build && npm run dev

# Bleat (the build downloads the pinned speech model files once, about 60 MB, into models-cache/)
cd apps/bleat && npm ci && npm test && npm run lint && npm run build && npm run dev

# Leaf
cd apps/leaf && npm ci && npm test && npm run lint && npm run build && npm run dev

# Pffft!
cd apps/pffft && npm ci && npm test && npm run lint && npm run build && npm run dev

# Tencryption
cd apps/tencryption && npm ci && npm test && npm run lint && npm run build && npm run dev

# Sift
cd apps/sift && npm ci && npm test && npm run lint && npm run build && npm run dev

# Stable
cd apps/stable && npm ci && npm test && npm run lint && npm run build && npm run dev

# Founding
cd apps/founding && npm ci && npm test && npm run lint && npm run build && npm run dev
```

Dev servers use the app's own path (`/`, `/couch/`, and so on) as the Vite base. Couch also has
`npm run collect` to refresh Upcoming data.

## Docs and policies

- [Contributing](CONTRIBUTING.md) — branching, commits, pull requests, AI use, and versioning
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [License](LICENSE) (MIT) and [third-party notices](NOTICE)
- [Security policy](SECURITY.md)
- Legal pages (on the live site, after the next approved publish): [Terms of Use](https://horsepocket.com/terms/), [Privacy Policy](https://horsepocket.com/privacy/)
- [AGENTS.md](AGENTS.md) and [docs/BOT_GUIDE.md](docs/BOT_GUIDE.md) — project workflow and design patterns
- [docs/auditor.md](docs/auditor.md) and [docs/team-lead.md](docs/team-lead.md) — role playbooks; [docs/rollback.md](docs/rollback.md) — how to roll back a published batch

## Roadmap

Open issues that shape upcoming work include the shared export format (#52),
import menu (#53), QR device transfer (#54), a preview stage for contributions
(#55), the contribution scaffold (#56), and statement import for Wad (#59).

## How to credit this project

The source is MIT licensed. Keep the copyright notice and permission text from
[LICENSE](LICENSE). A short credit is welcome; see [NOTICE](NOTICE) for
third-party data and libraries you must also respect.
