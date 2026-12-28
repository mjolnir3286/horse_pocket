# Cloudflare Pages subdomains

How Horse Pocket apps are built and deployed for their own subdomains, `<app>.horsepocket.com`,
and how saved data moves there from `horsepocket.com/<app>/` (#228). These are guidelines rather
than fixed rules: follow the intent, and adjust small details when an app needs it.

Each of the 16 apps has its own subdomain, `<app>.horsepocket.com` (a new app's, such as VibeCo Dev's,
goes live with its first release, once its custom domain is attached). Their GitHub Pages paths,
`horsepocket.com/<app>/`, serve temporary bridge pages that move saved data to the subdomain
until the bridges are retired. VibeCo, Jockey, and Handkerchief launched on their subdomains,
so they have no bridge: `writeBridges` removes `www/vibeco/`, `www/jockey/`, and
`www/handkerchief/` from the assembled GitHub Pages site, and those paths return 404.
Their Portal tiles link straight to the subdomain.

## Subdomain builds

- Each app has `apps/<app>/subdomain.json` (`appId`, `appName`, `appUrl`, `dbName`, `dbVersion`,
  `stores`, `localStoragePrefix`), which describes the app's IndexedDB database for the migration
  receiver. Keep it in step when the app's stores or database version change; the tests in
  `scripts/cloudflare/` compare it with the app.
- `apps/<app>/vite.config.ts` adds the `hpSubdomain(subdomain)` plugin from
  `scripts/cloudflare/subdomain.mjs`. The plugin does nothing unless `HP_SUBDOMAIN=1`, so the normal
  GitHub Pages build is unchanged.
- With `HP_SUBDOMAIN=1`, the build uses `/` as its base, links the portal at
  `https://horsepocket.com/`, rewrites `dist/manifest.webmanifest` and `dist/sw.js` (only the copies in
  `dist/`), and adds `dist/_headers` and the `/migrate/` receiver. The service worker leaves
  `/migrate` and `/migrate/` to the network, so the receiver is never served as the app shell.
- `/migrate/` receives the app's saved data from `https://horsepocket.com` only, and doesn't replace
  data already on the subdomain unless told to. Its messages are described at the top of
  `scripts/cloudflare/migrate-receiver/receiver.mjs`.
- Try a build locally with `HP_SUBDOMAIN=1 npm run build` in the app folder. A normal
  `npm run build` should still produce the `/<app>/` site.

## Deploying

- `.github/workflows/deploy-cloudflare-pages.yml` runs on a push to `main` that touches one of the
  apps, the published shared snapshots, `scripts/cloudflare/`, or the build workflows. It tests the
  subdomain scripts, works out which apps changed with `scripts/cloudflare/changed-apps.mjs`, builds only those with `HP_SUBDOMAIN=1`, and deploys each of them to its Pages project
  `hp-<app>`, creating the project if it doesn't exist yet.
- The deploy job uses the `cloudflare-pages` environment, which is limited to `main` and waits for a
  required reviewer (Kale). The Cloudflare token is only available to that job's Cloudflare steps.
- Custom domains (`<app>.horsepocket.com` on project `hp-<app>`) are attached by hand in the
  Cloudflare dashboard. Wait until a new subdomain answers over HTTPS before pointing anything at it.
- `couch-relay` is deployed separately, with `npx wrangler deploy` from `apps/couch-relay/` or
  through the Cloudflare API or connector, and only with Kale's approval. Its origin allowlist includes `https://couch.horsepocket.com`,
  `https://shed.horsepocket.com`, and `https://loft.horsepocket.com`. Deploy that relay change before
  Couch, Shed, or Loft go live on their subdomains, or their relay lookups get a `403`. An app that
  starts using the relay later needs its subdomain added there too.
- A Cloudflare WAF custom rule on `relay.horsepocket.com` also blocks requests whose `Origin` isn't
  on its allowed list, before they reach the Worker, and answers with Cloudflare's "Sorry, you have
  been blocked" page. When a new origin is added to the relay, Kale also adds it to that rule in the
  Cloudflare dashboard (the connector has no WAF access). If an allowed origin still gets a `403`
  block page, check that rule.

## Moving an app: the temporary bridge

Saved data belongs to one origin, so it stays at `horsepocket.com/<app>/` when the app moves. The
bridge carries it over:

1. **Stage 1:** add the subdomain build and deploy wiring, deploy, and attach the custom domain.
   The app at `horsepocket.com/<app>/` keeps working as before.
2. **Stage 2:** once the subdomain and its certificate are live, `deploy.yml` runs
   `scripts/cloudflare/bridge.mjs`, which replaces `horsepocket.com/<app>/` with a bridge page. The
   bridge reads the old origin's saved data and sends it to `<app>.horsepocket.com/migrate/`; it never
   deletes the old copy. It keeps the app's icons and manifest, so an installed copy keeps its icon.
   The bridge's Export uses `BACKUP_LAYOUT` in `bridge.mjs`, so update that when an app's stores or
   data version change.
3. **People reinstall** from the subdomain if they had the app installed, because an installed app is
   tied to its old address.
   In an installed app the bridge offers **Copy link** (the new address) instead of **Open <App>**,
   since the installed window can't open the new address in the browser.

To roll back a bridge, remove the app from `BACKUP_LAYOUT` (or the `bridge.mjs` step from
`deploy.yml`), and `/<app>/` ships the app again.

### Retiring bridges

Bridges are temporary. When the moved apps have been in use on their subdomains long enough and Kale
decides the bridges can go:

- Remove the retired apps from `BACKUP_LAYOUT`, and remove the bridge files and the `bridge.mjs` step
  if no app uses them anymore.
- Decide with Kale what `horsepocket.com/<app>/` should do then, such as a simple redirect to the
  subdomain. People who never opened the bridge would lose the automatic move, so keep a note that
  a backup exported from the old app can be imported on the subdomain.
- Update the portal tiles (`portal.json` and the portal's app list) so they link to each app's
  subdomain, if they don't already.

## New apps

A brand-new app can launch on `<app>.horsepocket.com` from day one, with no bridge.
List it in `SUBDOMAIN_ONLY` in `scripts/cloudflare/bridge.mjs` so the GitHub Pages deploy
deletes its folder, and set its `portal.json` `path` to its `subdomain.json` `appUrl`:

- Add `subdomain.json` and `hpSubdomain(subdomain)` like the other apps, and add the app to
  `deploy-cloudflare-pages.yml`.
- Create its Pages project through the deploy and attach `<app>.horsepocket.com` by hand.
- Point its portal tile at the subdomain.
- If the app uses the relay, add its subdomain to the relay's origin allowlist and deploy the relay.
