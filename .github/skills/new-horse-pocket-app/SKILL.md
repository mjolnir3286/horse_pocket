---
name: new-horse-pocket-app
description: Use when building or scaffolding a new Horse Pocket app from templates/app, so it lands as one PR into next with shared code, icons, CI, and Portal tile set up.
---

# Build a new Horse Pocket app

Build a new app as **one PR** into `next`, copied from the template and wired
into shared code and CI. The repo docs hold the details; this skill is a map.

## Read first

- [templates/app/TEMPLATE.md](../../../templates/app/TEMPLATE.md): the
  step-by-step "Start a new app", the Portal tile, and "Before the PR".
- [docs/BOT_GUIDE.md](../../../docs/BOT_GUIDE.md): "To add an app", "Icons",
  "Shared app patterns", and "CI and deploy per app".
- [docs/ux-patterns.md](../../../docs/ux-patterns.md): shared UX patterns.
- [packages/shared/README.md](../../../packages/shared/README.md): the shared
  API and the pin, `resolve.dedupe`, and `paths` setup.
- [AGENTS.md](../../../AGENTS.md): hard limits, per-app rules, PR checklist.
- A recent app such as `apps/founding/` is a working example.

## Steps and reminders

These are guidelines. Adjust them when the app calls for it, and say why in
the PR.

1. Branch from the latest `origin/next` and target `next`.
2. Copy `templates/app` to `apps/<name>` without `TEMPLATE.md`, then
   follow TEMPLATE.md to rename `my-app` / `My App` everywhere (package
   name, `src/config/site.ts`, `vite.config.ts` base, manifest, `sw.js`,
   `index.html`).
3. Import primitives, icons, storage, and CSS from the pinned `@hp/shared`
   snapshot instead of copying them. Keep logic only this app uses in the app.
4. Storage: keys and caches use the app prefix, user data goes in the app's
   own IndexedDB database (`<app>_data`, `AppDatabase`), and Reset app
   data and backup export/import cover every new key.
5. Network: the template CSP allows `'self'` only. Flag any new host in the
   PR; add it to the CSP only after approval, then test the built site.
6. Set `SHELL_CACHE` in `public/sw.js` to `<app>-shell-v1`.
7. Icons: replace the placeholder `public/favicon.svg` and
   `public/icons/` PNGs with the app's icon in the shared clipped-corner
   frame (see the `pwa-icons-and-cache` skill).
8. Fill in `portal.json`. The Portal builds its tiles from each app's
   `portal.json` and `public/favicon.svg`, so the Portal itself normally
   needs no edits.
9. Help (`HELP.md`) and About: short, plain, for users, with no developer
   jargon and nothing about Achievements, which are meant to be a surprise.
10. Register the app in [`.github/ci-apps.json`](../../../.github/ci-apps.json)
    (name, path, and `site` folder; `"test": null` if it has no tests).
    That one entry covers PR checks and the deploy, so
    `deploy-cloudflare-pages.yml` still needs the new app added (see `docs/cloudflare-pages.md`). Update
    `scripts/ci/apps.test.mjs` if it lists the apps, and run
    `node --test scripts/ci/*.test.mjs`.
11. Update the repo docs for the new app: the apps table (and app labels) in
    AGENTS.md, the layout and deploy lists in docs/BOT_GUIDE.md, README.md,
    CONTRIBUTING.md's scope list if needed, and `NOTICE` for new
    dependencies or data sources.
12. Run `npm ci`, `npm test`, `npm run lint`, and `HP_SUBDOMAIN=1 npm run build` in
    the new app. Check 360px and 1280px in light and dark, and check the diff
    for accidental truncation.
13. Start `CHANGELOG.md` fresh, fill in the PR template, state AI
    assistance, and open the PR. Don't merge it.
