# Horse Pocket

**Horse Pocket** is a free set of small web apps that run in your browser.
There are no accounts, no ads, and no tracking. Your data stays on your device.

Live site: [https://horsepocket.com/](https://horsepocket.com/)

## Apps

| App | What it does | Live link |
| --- | --- | --- |
| **Portal** | Hub for every Horse Pocket app | [Open](https://horsepocket.com/) |
| **Couch** | Find where movies and shows stream, follow titles, and track upcoming episodes | [Open](https://couch.horsepocket.com/) |
| **Shed** | Scan nutrition labels on your device and log calories against a daily target | [Open](https://shed.horsepocket.com/) |
| **Wad** | Plan take-home pay, expenses, and savings goals, with local backup and restore | [Open](https://wad.horsepocket.com/) |
| **Loft** | Find books, keep a Readlist, follow authors, and see new releases | [Open](https://loft.horsepocket.com/) |
| **Turn** | Roll tabletop dice and spin a wheel of your own choices, with fair results | [Open](https://turn.horsepocket.com/) |
| **Stall** | Keep a list of things coming up, one-off or repeating, and add them to your calendar | [Open](https://stall.horsepocket.com/) |
| **Bleat** | Notes you type or speak; voice turns into text on your device | [Open](https://bleat.horsepocket.com/) |
| **Leaf** | Quizzes and flashcards from your own question banks | [Open](https://leaf.horsepocket.com/) |
| **Pffft!** | A balloon-twisting game: blow up balloons and twist them into animals and shapes | [Open](https://pffft.horsepocket.com/) |
| **Tencryption** | A cipher puzzle game: crack intercepted messages and build a cipher machine one part at a time | [Open](https://tencryption.horsepocket.com/) |
| **Sift** | Read and study the Bible offline: daily verse, reading progress, highlights, notes, and a timeline | [Open](https://sift.horsepocket.com/) |
| **Stable** | Keep the people in your life close: details, dates, check-ins, connections, and notes | [Open](https://stable.horsepocket.com/) |
| **Founding** | The U.S. founding documents offline: a daily passage, reading progress, highlights, notes, and a timeline | [Open](https://founding.horsepocket.com/) |
| **Jockey** | Calculators and quick reference charts: math, satellite look angles and link budgets, RF, subnets, and pinouts | [Open](https://jockey.horsepocket.com/) |
| **Handkerchief** | A cozy room designer: shape a room, decorate it, and draw your own wallpaper, rugs, and furniture | [Open](https://handkerchief.horsepocket.com/) |
| **VibeCo Dev** | An idle game: build tiny apps, subscribe to AI bots, and grow your studio | [Open](https://vibeco.horsepocket.com/) |

One free Cloudflare Worker (`apps/couch-relay`) serves Couch, Shed, and Loft, so
API keys such as the TMDB token never ship in the public site. It runs on
Cloudflare Workers at [relay.horsepocket.com](https://relay.horsepocket.com).

## Hosting

The portal ([horsepocket.com](https://horsepocket.com/)) is hosted on GitHub Pages.
All 15 apps are hosted on Cloudflare Pages, each on its own subdomain
(`<app>.horsepocket.com`). The old `horsepocket.com/<app>/` paths on GitHub Pages
temporarily serve one-time bridge pages that move saved data to the subdomain.
VibeCo, Jockey, and Handkerchief launched on their subdomains, so GitHub Pages
does not serve `/vibeco/`, `/jockey/`, or `/handkerchief/`, and their Portal tiles
link straight to the subdomain.

## Principles

- Free, with no paid services
- No accounts, ads, or tracking
- User data stays on the device
- Conservative, neutral design, in light and dark mode
- Short, plain wording

## Repository layout

- `apps/portal/` — portal hub (`/`)
- `apps/couch/` — Couch PWA (`couch.horsepocket.com`), plus the daily TVmaze collector in `apps/couch/collector/`
- `apps/couch-relay/` — Cloudflare Worker that forwards an allowlist of API reads for Couch, Shed, and Loft
- `apps/shed/` — Shed PWA (`shed.horsepocket.com`)
- `apps/wad/` — Wad PWA (`wad.horsepocket.com`)
- `apps/loft/` — Loft PWA (`loft.horsepocket.com`)
- `apps/turn/` — Turn PWA (`turn.horsepocket.com`)
- `apps/stall/` — Stall PWA (`stall.horsepocket.com`)
- `apps/bleat/` — Bleat PWA (`bleat.horsepocket.com`)
- `apps/leaf/` — Leaf PWA (`leaf.horsepocket.com`)
- `apps/pffft/` — Pffft! PWA (`pffft.horsepocket.com`)
- `apps/tencryption/` — Tencryption PWA (`tencryption.horsepocket.com`)
- `apps/sift/` — Sift PWA (`sift.horsepocket.com`)
- `apps/stable/` — Stable PWA (`stable.horsepocket.com`)
- `apps/founding/` — Founding PWA (`founding.horsepocket.com`)
- `apps/jockey/` — Jockey PWA (`jockey.horsepocket.com`)
- `apps/handkerchief/` — Handkerchief PWA (`handkerchief.horsepocket.com`)
- `apps/vibeco/` — VibeCo Dev PWA (`vibeco.horsepocket.com`)
- `packages/shared/` — shared library (`@hp/shared`). Apps pin a frozen snapshot in `packages/shared/published/<version>/`
- `.github/workflows/deploy.yml` — builds the portal and every app (reusing unchanged ones) and publishes the GitHub Pages site at `horsepocket.com` (the portal, plus the temporary bridge pages at `/<app>/`; VibeCo, Jockey, and Handkerchief are removed from that site)
- `.github/workflows/deploy-cloudflare-pages.yml` — builds each app for its subdomain and deploys it to Cloudflare Pages at `<app>.horsepocket.com`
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

# Handkerchief
cd apps/handkerchief && npm ci && npm test && npm run lint && npm run build && npm run dev

# VibeCo Dev
cd apps/vibeco && npm ci && npm test && npm run lint && npm run build && npm run dev

# Jockey
cd apps/jockey && npm ci && npm test && npm run lint && npm run build && npm run dev
```

Dev servers use the app's own path (`/`, `/couch/`, and so on) as the Vite base. Couch also has
`npm run collect` to refresh Upcoming data.

## Docs and policies

- [Contributing](CONTRIBUTING.md) — branching, commits, pull requests, AI use, and versioning
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [License](LICENSE) (MIT) and [third-party notices](NOTICE)
- [Security policy](SECURITY.md)
- Legal pages: [Terms of Use](https://horsepocket.com/terms/), [Privacy Policy](https://horsepocket.com/privacy/)
- [AGENTS.md](AGENTS.md) and [docs/BOT_GUIDE.md](docs/BOT_GUIDE.md) — project workflow and design patterns
- [docs/auditor.md](docs/auditor.md) and [docs/team-lead.md](docs/team-lead.md) — role playbooks; [docs/rollback.md](docs/rollback.md) — how to roll back a published batch

## Roadmap

Open work is tracked in the
[GitHub issues](https://github.com/mjolnir3286/horse_pocket/issues).

## How to credit this project

The source is MIT licensed. Keep the copyright notice and permission text from
[LICENSE](LICENSE). A short credit is welcome; see [NOTICE](NOTICE) for
third-party data and libraries you must also respect.
