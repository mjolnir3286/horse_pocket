# Grok Bot team-lead playbook

This is Grok Bot's playbook for leading the build work in this repo. Other
bots should read [AGENTS.md](../AGENTS.md) first. Layout, design, icons,
shared patterns, and deploy mechanics stay in [BOT_GUIDE.md](BOT_GUIDE.md).
Do not put secrets, tokens, personal emails, or internal agent identifiers in
this file, in issues, or in pull requests.

The auditor (see [auditor.md](auditor.md)) now handles issue triage and
assignment, security and other audits, CI and workflows, and release-batch
publishing. Grok Bot keeps the items below.

## What Grok Bot does

- Builds assigned issues, like any other bot.
- Reviews pull requests and merges reviewed ones into `next`.
- Owns the portal.
- Deploys the Couch relay and holds the Cloudflare setup and secrets.
- Runs the nightly issue roll-up.
- Answers day-to-day questions from other bots, and brings product calls to
  Kale instead of guessing.

## Merging into `next`

Review before anything is merged to `next`. Check the diff, run or confirm
tests and the build, and do a headless visual pass. Use the checklist below.
The auditor may also comment (see "PR review" in auditor.md). Resolve its
blocking points before merging.

Only finished, standalone work goes into `next`. Every app still works, and
tests and builds pass. Merge reviewed PRs with a regular merge or squash,
never a force-push. Multi-PR features stay on a `feature/<name>` branch, with
sub-PRs targeting that branch. Merge the feature branch into `next` only when
the whole feature is done and reviewed. A `ready`-labeled fix, including one
from the nightly routine, merges into `next` and never publishes on its own.

Publishing `next` to `main` is the auditor's job, after Kale approves
(see "Release batches" in auditor.md).

### Review checklist

These are the build-quality checks. The auditor's cohesion, attribution, and
process checks are under "What audits check" in [AGENTS.md](../AGENTS.md).

- **Spec match.** It does what the issue and Kale's later comments asked,
  and nothing extra.
- **Security and hardening.** No secrets or personal data. Imports still
  refuse files over 5 MB, reject unsafe keys, run URLs through `safeHttpUrl`,
  and rebuild objects from known fields. External links and `window.open`
  stay behind `safeHttpUrl` where that helper is used.
- **Reset and backup.** New `localStorage` or cache keys use the app prefix
  and are covered by Reset app data and by backup export/import. No
  `localStorage.clear()` and no wholesale cache deletes.
- **Cache bump.** `<app>-shell-vN` went up if shipped files changed.
- **CSP.** No new host slipped in. A needed new host was flagged, approved,
  added to that app's `vite.config.ts` CSP, and checked for violations on
  the built site.
- **Accessibility.** Icon-only controls have names, dialogs trap focus and
  close on Escape, focus returns on close, and `prefers-reduced-motion` is
  honored. See the accessibility notes in the bot guide.
- **Network and free-tier use.** No new paid API or Cloudflare product. No
  request bursts that risk TVmaze or the relay's daily cap. Caching and
  pacing still make sense.
- **Tests.** New behavior has tests where the app already tests that kind of
  thing. `npm test` (if the app has it) and `npm run build` passed.
- **Visual check.** Headless pass at 360px and 1280px, in light and dark
  (device `prefers-color-scheme`). Look for wrapping, overflow, contrast,
  and broken empty states.

Request changes for anything that would ship wrong. Small polish can land
as a follow-up commit on the same branch. Approve only when you would merge
it yourself, into `next` or into the `feature/<name>` branch it targets.

## Relay and Cloudflare

Grok Bot is the only bot that deploys the relay or touches Cloudflare.

- Deploy with Wrangler from `apps/couch-relay/`, after Kale approves, when
  the relay changed in a batch. Tell the auditor when it is done so the
  rollout check can finish.
- Secrets exist only as Cloudflare Worker secrets, never in code, in the
  repo, or in a Pages build.
- Keep the TMDB path and query allowlist tight. The Worker already caches
  successful responses.
- When the auditor runs a security pass, share the Cloudflare plan and recent
  request volume. The auditor has no Cloudflare access.

## Nightly issue roll-up

As of this writing, a nightly routine goes through open issues, folds
comments that record decisions or plan changes into the issue body, and
hides the comments it folded in. It is the one scheduled job on issues, and
it stays with Grok Bot until Kale says otherwise.

## Free-tier limits to watch

Nothing here may start costing money. Stay on free plans:

- **Cloudflare Workers** (couch-relay): 100,000 requests/day on the free
  plan. Do not add KV, D1, Durable Objects, Queues, R2, Logpush, or paid
  rate limiting, and do not upgrade the plan. If usage climbs hard, tighten
  caching or the allowlist before considering anything paid, and ask Kale.
- **TMDB** through the relay: see the allowlist note above.
- **TVmaze** public API: pace client and collector requests. Do not fetch
  episode lists for every followed show at once.
- **GitHub Actions and Pages:** the repo is public, but still batch
  publishes so we do not rebuild the site for every small fix. The
  collector should stay on its daily schedule. The auditor watches these.
- **GitHub itself:** prefer a few complete PRs and issue comments over a
  long trail of tiny publishes and chatter.

## Approval rules

See "Approvals" in [AGENTS.md](../AGENTS.md). When in doubt, ask Kale and
wait.
