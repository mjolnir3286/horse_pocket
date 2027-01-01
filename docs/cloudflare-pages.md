# Cloudflare Pages hosting

How the Horse Pocket portal and apps are built and deployed on Cloudflare Pages (#228). These are
guidelines rather than fixed rules: follow the intent, and adjust small details when an app needs it.

The portal is hosted on Cloudflare Pages at `horsepocket.com` (project `hp-portal`), with
`www.horsepocket.com` redirecting to `https://horsepocket.com/`. Each of the 16 apps has its own
subdomain, `<app>.horsepocket.com` (project `hp-<app>`). The old `horsepocket.com/<app>/` paths
redirect (301) to `https://<app>.horsepocket.com/`. Every Portal tile links straight to its app's
subdomain. GitHub Pages is no longer used.

The temporary bridge pages that used to move saved data from `horsepocket.com/<app>/` to the
subdomains, and the `/migrate/` receiver on each subdomain, were removed when the bridges were
retired (Kale, 2027-01-01).

## Subdomain builds

- `apps/<app>/vite.config.ts` adds the `hpSubdomain(subdomain)` plugin from
  `scripts/cloudflare/subdomain.mjs`, passing the app's `apps/<app>/subdomain.json`. The plugin does
  nothing unless `HP_SUBDOMAIN=1`, so a normal `npm run build` still produces the `/<app>/` site.
- With `HP_SUBDOMAIN=1`, the build uses `/` as its base, links the portal at
  `https://horsepocket.com/`, rewrites `dist/manifest.webmanifest` (only the copy in `dist/`), and
  adds `dist/_headers`.
- `subdomain.json` also records the app's IndexedDB database (`dbName`, `dbVersion`, `stores`,
  `localStoragePrefix`) for the retired migration. The tests in `scripts/cloudflare/` still compare
  it with the app.
- PR checks build each app with `HP_SUBDOMAIN=1 npm run build`, the same as the deploy. Try it locally in the app folder with the same command.

## Portal build

- The portal builds with `npm run build` in `apps/portal/`.
- `apps/portal/public/_redirects` is copied into `dist/`. For every app it sends `/<app>` and
  `/<app>/*` to `https://<app>.horsepocket.com/` with a 301.
- Pages `_redirects` can't match on the hostname, so the `www.horsepocket.com` to
  `https://horsepocket.com/` redirect is a Cloudflare redirect rule on the zone, set up by hand.

## Deploying

- `.github/workflows/deploy-cloudflare-pages.yml` ("Deploy to Cloudflare Pages") runs on a push to
  `main` that touches one of the apps, the portal, an app's `portal.json` or `public/favicon.svg`,
  the published shared snapshots, or `apps/couch-relay/`. It tests the
  Cloudflare scripts, then `scripts/cloudflare/changed-apps.mjs` works out which apps changed and
  whether the portal or the relay changed. An app's `portal.json` counts only as a portal change.
  Test-only files (`*.test.*`, `*.spec.*`, and the test-only folders and helpers listed in
  docs/auditor.md), and each app's `README.md` and `CHANGELOG.md`, don't deploy an app, the portal
  or the relay.
  It builds only those apps with `HP_SUBDOMAIN=1`, builds the portal
  when it changed, and deploys each to its Pages project, creating the project if it doesn't exist
  yet. When no app, portal or relay changed, the build and deploy jobs are skipped, so no
  approval is asked for.
- Changes to deploy or build workflows or to `scripts/cloudflare/` don't redeploy any app or the
  portal. Each one picks up those changes the next time it deploys. To send a change to every site
  right away, such as a change to the shared headers in `scripts/cloudflare/subdomain.mjs`, open
  **Deploy to Cloudflare Pages** in GitHub Actions, choose **Run workflow** on `main`, and select
  **Redeploy every app and the portal**. That run builds and deploys all apps and the portal, and
  still waits for approval in the `cloudflare-pages` environment.
- The deploy job uses the `cloudflare-pages` environment, which is limited to `main` and waits for a
  required reviewer (Kale). One approval covers the whole publish. If the relay changed, the job
  deploys it first, then deploys the apps and the portal. The Cloudflare token is only available to
  that job's Cloudflare steps.
- After a successful "Deploy to Cloudflare Pages" run from a push to `main`, `tag-release.yml` tags the batch
  and each app version.
- Refresh daily lists (`refresh-daily-lists.yml`) writes Couch and Loft data to Cloudflare KV in the
  `daily-lists` environment. It makes no commits and starts no deploys. Couch and Loft fetch the data
  from the relay at runtime.
- Custom domains (`horsepocket.com` and `www.horsepocket.com` on `hp-portal`,
  `<app>.horsepocket.com` on `hp-<app>`) are attached by hand in the Cloudflare dashboard. Wait
  until a new domain answers over HTTPS before pointing anything at it.
- `couch-relay` deploys through the same **Deploy to Cloudflare Pages** run, before the apps, with
  `wrangler deploy` from `apps/couch-relay/`, and only with Kale's approval. Its origin allowlist includes `https://couch.horsepocket.com`,
  `https://shed.horsepocket.com`, and `https://loft.horsepocket.com`. An app that
  starts using the relay later needs its subdomain added there too.
- A Cloudflare WAF custom rule on `relay.horsepocket.com` also blocks requests whose `Origin` isn't
  on its allowed list, before they reach the Worker, and answers with Cloudflare's "Sorry, you have
  been blocked" page. When a new origin is added to the relay, Kale also adds it to that rule in the
  Cloudflare dashboard (the connector has no WAF access). If an allowed origin still gets a `403`
  block page, check that rule.

## New apps

A brand-new app launches on `<app>.horsepocket.com`:

- Add `subdomain.json` and `hpSubdomain(subdomain)` like the other apps, and add the app to
  `deploy-cloudflare-pages.yml` (its path filter and download step) and to `APPS` in
  `scripts/cloudflare/changed-apps.mjs`.
- Create its Pages project through the deploy and attach `<app>.horsepocket.com` by hand.
- Set its `portal.json` `path` to `https://<app>.horsepocket.com/`.
- Add `/<app>` and `/<app>/*` redirects for it to `apps/portal/public/_redirects`.
- If the app uses the relay, add its subdomain to the relay's origin allowlist and deploy the relay.
