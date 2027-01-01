---
name: pr-review-and-audit
description: Use when reviewing a Horse Pocket pull request or running a repo or app audit, including Copilot code review and Prok Cop sessions, to check cohesion, security, truncation, credits, and docs.
---

# Review PRs and run audits

## Read first

- [AGENTS.md](../../../AGENTS.md): "What audits check", "Hard limits and
  defaults", "Per-app rules", and "Kale's rules".
- [docs/auditor.md](../../../docs/auditor.md): "PR review" (build-quality
  checklist) and "Audit passes".
- [docs/ux-patterns.md](../../../docs/ux-patterns.md): the shared patterns
  apps should follow.

## How to report

- Copilot sessions work as Prok Cop. Start comments with `Prok Cop:`.
- Review with comments only. Never approve, because all bots share Kale's
  account, and never merge. Only Kale's own words approve a merge into
  `next`.
- Mark each point as blocking or a suggestion. Say what you checked and what
  you didn't.

## What to check

Treat these as a checklist to adapt, not a rigid script.

- **Spec match.** The PR does what the issue and Kale's decisions asked, and
  nothing extra. Deviations from a default are explained.
- **Cohesion.** Shared code comes from `@hp/shared` instead of copies, and
  the app follows the shared UX patterns (add button, trash delete, sheets,
  toasts, Import/Export labels). `templates/app` still matches how apps are
  built.
- **Security.** No secrets or personal data. CSP hosts unchanged unless a new
  host was flagged and approved. Storage and cache keys use the app prefix and
  are covered by Reset app data and backup. Import hardening is intact (50 MB
  cap, unsafe keys, `safeHttpUrl`, rebuilt from known fields). Service
  workers delete only their own prefix. Workflows use least privilege and
  pinned actions.
- **Truncation.** Read the diff for files that lost content by accident,
  especially the ends of CSS and TypeScript files. A file that got much
  shorter without a reason in the PR is worth a closer look.
- **Cache bump.** `<app>-shell-vN` in `public/sw.js` went up if shipped
  files changed.
- **Attribution and licenses.** Licenses fit the MIT `LICENSE`; `NOTICE`
  and the About credits cover new dependencies and data sources; copied code
  is credited.
- **Docs and changelog.** User docs (About, `HELP.md`) stay short and plain;
  technical changes are in the changelogs, READMEs, or `docs/`.
- **Process.** The PR template is filled in honestly, AI assistance is stated,
  labels are set, the PR targets `next` and isn't stacked on another PR's
  branch, the branch is up to date with `next`, and CI is green.

For a full audit pass, also cover the extra items in "Audit passes" in
docs/auditor.md, and record the result in one issue labeled `audit`.
