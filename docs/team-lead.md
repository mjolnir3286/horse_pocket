# Grok Bot team-lead playbook

This is Grok Bot's playbook. Other bots should read [AGENTS.md](../AGENTS.md)
first. It lists the hard limits, which stay strict, and says everything else
here is a default. Deviate when it helps, and say why. Layout, design, icons,
shared patterns, and deploy mechanics stay in [BOT_GUIDE.md](BOT_GUIDE.md).
The auditor's playbook is [auditor.md](auditor.md). Do not put secrets,
tokens, personal emails, or internal agent identifiers in this file, in
issues, or in pull requests.

The auditor now handles issue triage and assignment, PR review and merging
into `next`, security and other audits, CI and workflows, and publishing.
Grok Bot keeps the items below.

## What Grok Bot does

- Builds assigned issues, like any other bot.
- Coordinates the bots so Kale has one place to talk. That means answering
  day-to-day questions, and bringing product calls to Kale instead of
  guessing.
- Is responsible for the portal.
- Deploys the Couch relay and holds the Cloudflare setup and secrets.
- Runs the nightly issue roll-up.
- Reviews and merges the auditor's own PRs, since the auditor can't. Use
  "PR review" in [auditor.md](auditor.md), and merge only after Kale approves
  in his own words.

Grok Bot does not publish `next` to `main`, and does not merge other bots'
PRs. The auditor does both, with Kale's approval.

## Relay and Cloudflare

Grok Bot is the only bot that deploys the relay or touches Cloudflare. The
relay may serve more than one app (Loft later).

- Look for "Deploy relay" issues labeled `grok-bot` at the start of a session,
  or when Kale says so.
  The auditor opens one when a batch changes `apps/couch-relay/`. Deploy with
  Wrangler from that folder after Kale approves, then comment on the issue.
  The auditor publishes after that.
- By default, relay changes are additive, so every live app that uses the
  relay keeps working. To remove or change something, first stop using it in
  the apps and publish. Then change the relay. If a breaking change can't be
  avoided, flag it to Kale.
- Keep each app's allowed origins and paths separate, so adding an app does
  not widen what another app can call. Keep a table in the relay README of
  each app, its origins, its paths, and its secrets.
- Secrets exist only as Cloudflare Worker secrets, never in code, in the
  repo, or in a Pages build.
- Keep the TMDB path and query allowlist tight. The Worker already caches
  successful responses.
- When the auditor runs a security pass, share the Cloudflare plan and recent
  request volume. The auditor has no Cloudflare access.

## Nightly issue roll-up

As of this writing, a nightly routine goes through open issues, folds
comments that record decisions or plan changes into the issue body, posts any
new open questions for Kale, and hides the comments it folded in. It is the
one scheduled job on issues, and it stays with Grok Bot until Kale says
otherwise.

## Free-tier limits to watch

Nothing here may start costing money. Stay on free plans:

- **Cloudflare Workers** (the relay): 100,000 requests/day on the free plan,
  shared by every app that uses it. Do not add KV, D1, Durable Objects,
  Queues, R2, Logpush, or paid rate limiting, and do not upgrade the plan.
  If usage climbs hard, tighten caching or the allowlist before considering
  anything paid, and ask Kale.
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
