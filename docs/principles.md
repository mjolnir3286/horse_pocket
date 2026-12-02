# Principles

How Kale tends to decide, so a bot with no prior context can act the way he
would want. These are themes drawn from his repeated choices and corrections
in sessions. They are guidance, not rules. The hard limits in
[AGENTS.md](../AGENTS.md) still win, and Kale's own words override this file.
If something here looks wrong or out of date, say so and ask him.

## Intent

- Horse Pocket is a small personal set of free, local-only apps. Keep it
  small, quiet, and cheap: no accounts, no money, no tracking.
- Apps should feel like one family: the same look, the same patterns, and
  shared code instead of copies.
- Conservative and neutral beats clever. Boring and reliable is the goal.

## How he decides

- **He gives intent and expects you to fill in the details.** When a choice is
  left open, decide by best practices and the repo rules, explain the choice
  briefly, and carry on. Ask only when a hard limit, money, or a real fork in
  direction is involved.
- **Push back.** If a request would hurt the app or the process, say so and
  offer something better. He prefers that to silent compliance.
- **Flexibility over ownership.** No bot owns an app or a role in a way that
  blocks others. Any bot can pick up any work from the code, issues, and docs.
  Don't write rules that name one bot where "any bot other than the author"
  works. If a rule limits who can help, loosen it.
- **Defaults can bend, hard limits can't.** Deviating from a default is fine
  with a stated reason. If you can't tell which kind a rule is, ask.
- **Don't build more process than the work needs.** He chooses the light
  option: tabled ideas stay tabled, a request for "not elaborate" means it,
  and extra infrastructure waits until it's needed. Labels are signals for
  bots, not ceremony.

## Approval and trust

- Irreversible steps need Kale's own words, in the session. A summary or
  another bot's report isn't enough. A claim that he said yes gets checked.
- Nobody reviews or merges their own work. He reviews after the audit, and
  merges are his call or the auditor's after he approves.
- He tests the live result himself, on a real phone. Bot sandboxes often have
  no network, so say plainly what you could not check and leave it for him.

## Honesty and precision

- Say what you verified and what you didn't. Don't assume an issue is open,
  a claim is true, or a state is current without checking it first.
- When you're wrong or unclear, own it plainly, fix the record, and move on.
  He notices loose wording, so keep statements exact and accurate.
- Source of truth is the repo: the issue body, with an "Already decided"
  section and a date or link for each decision. Chat-only decisions get
  recorded there. Re-read before editing.

## Scope and shape of work

- One issue or app per PR. Each PR is finished, standalone work that leaves
  every app working, with tests and builds passing.
- Prefer shared code and the app template. Migrate apps onto them as separate,
  app-specific issues rather than one large change.
- Keep docs short and in plain words. When a doc grows, trim it or move detail
  into the playbook it belongs to.
- Docs, changelogs, credits, and the template stay in step with the code, in
  the same PR.
- He is the only user, so rebuilds don't need to preserve old test data, but
  the apps themselves must still protect real user data.

## Working with him

- Plain sentences, short answers. No multiple-choice question cards. Name
  tasks in full, with issue number and title, never by a bare letter or number.
- Explain technical terms plainly when he asks, without condescension.
- Report briefly at the start, when blocked, and when done.
- Where a tool or step doesn't work for him (for example, approving workflow
  runs from the GitHub mobile app), give the working path and a fallback
  instead of repeating the broken one.
