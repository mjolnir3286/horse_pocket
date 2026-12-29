# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.2.0] - 2026-12-29

### Added

- The Shop tab shows a badge with the number of unclaimed Easter eggs.

### Changed

- The top bar shows Tokens and Stars alongside all six stage currencies in a four-column, two-row grid, replacing the Terminal's Pipeline Outputs.
- Collect All and Auto-Collect moved from the top bar to the top of the Portal, and the spacing around Portal app icons is slightly tighter.

### Removed

- The "Message from" popup above the AI Chat tab. The unread badge remains.

### Fixed

- Tapping a Token bug inside an app now removes that bug and keeps the remaining Token bugs in their positions.

## [2.1.0] - 2026-12-28

### Changed

- Color themes are now revealed by opening apps instead of by edition, app count, and buyout conditions, and color themes, looks, and bot sprites cost fewer Stars.
- Offer Star Multiplier costs less per level and multiplies buyout offers by 2× up to 12×. Its Shop row shows the current multiplier.
- The equipped Terminal look and color theme now style the whole game, except the apps themselves and the title screen.
- The Shop's "Terminal visuals" group is now called "Themes".
- Tapping Deploy in Upgrades → Apps opens Deploy your app, where you choose the type, name, and emblem before launching.
- Hired bots again send random chat messages, and the AI Chat tab shows an unread count and a "Message from" bubble.
- The away summary lists the stage currencies and Tokens earned while you were away.
- Finding a chat Easter egg shows "Secret found."
- Tapping a boost bug saves a free boost. Upgrades → Apps shows the saved boost count and a boost button on each app.
- Each app starts with 3 bugs. Squashing all 3 earns a free boost for that app.
- A bot does not repeat its previous plain chat reply.
- Menu → Studio has a Title Screen button again.
- The boost bug has its sparkle again.
- A buyout offer in the Inbox can be declined. The next offer still arrives on the usual schedule.
- Random crawling Token bugs are back. Each one awards 2, 5, 12, or 30 Tokens by the app's edition.
- The Running, Idle, and Tap to start labels under the Terminal stage bars use the same size and height as the COST label, so stage rows no longer shift.
- The Star bug is shiny silver with a twinkling sparkle, instead of yellow with a ★ beside it.
- Portal app tiles show the Token balance above the icon and the app name below it, without the edition or app type.
- The FREE label on a boost button sits under the Zap icon, inside the button.
- The tutorial is now a six-slide walkthrough of sample screens. Finishing or skipping it starts the real game unchanged.
- An app's waiting Tokens and active boost now show in its window title bar instead of a bar at the bottom. Collecting with the app's toy sends a Token icon to the Tokens counter.
- The While you were away summary now shows inside the Terminal, with a Continue button to return to the normal Terminal.
- The offline summary and screen-reader labels now spell out LOC as "Lines of code".
- Internal cleanup removed unused code and styles and consolidated duplicated logic, with no change to the game.

### Added

- Each deployed app now has one of the five regular color themes, shown inside the app. Opening an app from the Portal reveals its color in the Shop.
- Silver and Gold metallic color themes, awarded for free after 1 and 10 buyouts.
- If the saved game can't be read, the game starts fresh and shows "Save couldn’t be read." on the title screen.

### Removed

- Manual save slots are gone from the Menu. The game keeps its single autosave, and Export and Import remain available for backups. "Reset current slot" is now "Reset game".
- Custom backgrounds are gone from the Shop. Saves that include old background choices still load, and those choices are ignored.
- The Store is now called Shop. Its toolbar button and Help entry use a star icon, showing that the Shop spends Stars.
- The Portal shows faint dashed outlines with a lock for the remaining app slots up to 12. Tapping one opens Upgrades → Apps.
- Opening an app from the Portal no longer collects its Tokens. Using the app's own toy collects them. Collect All and Auto-Collect are unchanged.
- Stage speed upgrade buttons show only the total price, without a separate level count, for every buy multiplier.
- The empty Inbox button now shows a small refresh icon and says "Nothing to see here." instead of "Still checking for buyouts…".

### Fixed

- The Terminal ad link now awards only one Star per day, and tapping it removes the other ad links from the log. Free boost messages inside an app now disappear after 2.5 seconds.
- If the device clock is moved back after saving, the game now resets its saved time and resumes progress without awarding offline earnings for that gap.

## [2.0.0] - 2026-12-28

### Changed

- VibeCo Dev 2.0 rewrites the game. Six stages (Code, Commit, Push, Build, Debug, Release) each run on their own timer and turn earlier currencies into the next one, with sliding two-currency inputs from Push down. Stage speed upgrades are paid with the previous stage's currency, and every 25th speed level doubles output and adds a small Token cost.
- Tokens now come from deployed apps in the Portal, up to a daily cap per app. Tokens pay for bot licenses, bot upgrades, milestone costs and Collect All.
- Stars come from studio buyout offers in the Inbox, the daily Star bug, daily bot kudos and claimed Easter eggs. The Store spends Stars only, on global perks, unlocked cosmetics and Easter egg claims.
- The bottom bar is now Store, Upgrades, Portal, AI Chat, Menu. The Terminal is the home view under the other views. The header shows the studio name and an Inbox mail icon; the popularity and Token price tickers are gone.
- The Terminal starts in retro CRT style with segmented bars and a bundled pixel font. Smooth bars and modern text come with the BitSoft '26 terminal visual.
- Menu adds Save and Load for three save slots. 2.0 starts with a fresh save.
- Easter eggs: retired Insider feed, kept the other 13, and added Force Push, Nice Try, CRT Degauss, Refresh Anxiety, Rubber Duck and Phished! (19 total).
- Achievements now follow 2.0 milestones.
- Stage timers sit under the stage name on each Terminal button, and spaces between time units are removed (`7m17s`, `2h0m`). Progress bars fill the width beside the button.
- Terminal stage buttons look like keyboard keys, and a running or producing stage's key looks held down.
- The Terminal log prints random coding and status lines while a stage is running, instead of produced and started lines.
- A spyware-ad link can appear in the Terminal log. Tapping it awards 1 Star once a day and opens a retro ad. Pressing the ad's bait button unlocks Phished! and sends two fish flopping off the screen.
- A pulsing stage button shows the stage's cycle time, and cycles shorter than 0.01s read `<0.01s`. Each stage's output line keeps the per-cycle amount on the left and shows the per-second rate on the right, with rates under 0.01/sec shown as `<0.01/sec`.
- The Portal tile opens `https://vibeco.horsepocket.com/` directly. GitHub Pages no longer serves `/vibeco/`.

## [0.3.5] - 2026-12-27

### Fixed

- While Token Cash-In is open, the top header and currency counts stay sharp and above the dimmed backdrop, so Clicks and Shares stay visible while trading. Tapping the header closes the sheet, and the header buttons do not open anything else.

## [0.3.4] - 2026-12-27

### Changed

- Reworked the CI pipeline into repeating 0–100 parallel cycles: each build completes `N` full cycles (overflow carries straight into the next cycle), all eight stage bars fill simultaneously at their stage weights (starting at `1.0 / 0.7 / 0.9 / 0.6 / 0.9 / 0.45 / 0.35 / 0.55`), and stage upgrades raise each stage's weight by `+0.0025/lv` up to `1.00`.
- Added a persistent bottom deploy progress bar to the Terminal CRT (continuous fill with a rotating activity cursor, static under reduced motion) and replaced repetitive stage-done spam with rate-limited user shell lines and color-coded bot activity lines.
- Tuned cycle counts, upgrade costs, max levels, and per-level bonuses across the new cycle pipeline.

### Fixed

- The tutorial now ends with 2 App Slots, and CI 1 moves on to a new '88 app, so progress no longer stalls on the first app's '98 update right after the tutorial. The App Slots upgrade starts at slot 3 with the same prices as before. Saves that already finished the tutorial with only 1 App Slot get the free second slot when loaded; slots and Shares already bought are kept.
- Saves from 0.3.3 (`pipeline: 4`), 0.3.2 (`pipeline: 3`), 0.2.0, and v1 with a build in progress now migrate cleanly to `pipeline: 5` without losing progress.

## [0.3.3] - 2026-12-27

### Changed

- Terminal pipeline stage rows no longer show cycle counts like 0/3; the bars alone show progress.
- Rebalanced build pacing around one shared work unit (1 unit per ENTER tap or Free bot tick at 4 ticks/s, tier tick sizes 1 / 1.8 / 3 / 4.8) with additive percentage upgrades, no bot cooldowns (VRAM now adds bot speed), no build-size tap scaling, revised build scales and QoL prices, tiered stage-level unlocks, +1 Click per tap (+1 Share every 20 taps), and +25% of the Token bank on edition updates.
- Horizontal upgrades now unlock and price in order: Node Links first, then Parallel CIs, then Bot Licenses. Bot Licenses require a free CI slot.
- Spike Sniper now acts as a modifier on Auto Cash-In: Auto Cash-In off never buys, Auto Cash-In on with Spike Sniper off buys below 20% bank, and both on buys only during a Token Value spike (never without one).
- Stage upgrade levels, CPU hardware (Clock Speed, Cache Size, Bus Timing, API Version) and Dev Tools again speed up only their own stages, as additive percentages.
- Bot cooldowns are back: bots work in bursts with short pauses, keeping their average speed (a Free bot averages the same as held ENTER), and VRAM shortens the pauses. AI Chat shows "Thinking…" beside a bot during its pause.
- Bots pay each work chunk's Tokens up front after the cooldown, and wait (still assigned) when the bank can't cover the next chunk.
- TOPS now boosts Agent Skill bonuses (+2% of the bonus per level) instead of stacking.
- The Daily Usage Reset fills the bank to exactly its max, and Token packs can be bought up to the bank. Billing Cycle now boosts the daily check-in grant by 3% per level.
- Upgrade row descriptions now name the mechanic and its bonus per level.
- Decoupled the 8 CI stages so they fill in parallel (slowest stage sets the pace; finished stages dim while bottlenecks stay lit) with stage weights 1×–1.75× and equal work for every new '88 app.
- Added random crawling Share bugs on shipped apps (up to 10 waiting per app, 35 / 150 / 400 / 1000 Shares by edition with a flying +Shares pop) and a rare shadowy boost bug granting saved free boosts (up to 1 per shipped app, shown in the Shipped Apps header).
- Tap Share income now awards +1 Share after a random 4–20 taps (re-rolled each time) alongside +1 Click per tap.
- Unlock locks now count total levels purchased within each upgrade category (CI Pipeline, Hardware, AI Bots) instead of lowest stage level.
- Consolidated the upgrade buy multiplier into a single saved button pinned at the top of Upgrades applying to all leveled rows (stages, Hardware, Dev Tools, AGENTS.md, Agent Skills).
- Bot sprites now bob with a two-frame animation while working (still while thinking or idle, off under reduced motion).
- Upgrade row wording: AGENTS.md reads "Collab bonus +1%/lv"; Promote shows green "▲ Speed ▼ Cooldown" and red "▲ Tokens"; 5 Star Ratings is split into "Ratings" ("Hype fade −2.5%/lv") and "Embeds" ("Boost time +2.5%/lv"); an older save keeps its Ratings level on both rows; Studio Rep perks show per-level bonuses ("Offline progress +3h/lv", "Bank size +40%/lv", "Hardware cost −5%/lv", "All stages +5%/lv"). The Token store is called a "bank" everywhere players see it.
- Bot status "No tokens" is now "Usage paused", the away summary says "The bots hit usage limits.", and the AI Chat warning says "Approaching usage limit!".
- Agent Skills again speed up only their own two stages (+15% per level), apply to that CI's crew and taps, and can be trained from the start instead of unlocking at stage level 60. Auto-Assign again favors builds whose remaining stages match a bot's skill.
- Each bot now tracks its own last AI Chat reply so it never repeats its previous line.
- Bot wording now uses AI-subscription terms: "Bot Seats" is "Bot Licenses", "Hire a rookie" is "Add a bot license", the "New Hire" achievement is "Hello, World", and other "hire" text says "subscribe".
- The tutorial no longer calls Byte "him": "Tap Byte to select him." is now "Tap to select Byte."

## [0.3.2] - 2026-12-27

### Fixed

- Scrolling past the bottom of the Upgrades list (and other scrollable views) no longer scrolls the whole page or pulls the bottom tab bar up into the middle of the screen.
- AI Chat bots now answer ordinary messages with a wider set of replies, and do not repeat the previous one.
- Holding ENTER with Key Repeat no longer stops repeating when a thumb slides a little.
- Fixed ×N upgrade multipliers on Stage Speed and Hardware to stay disabled until all N levels are affordable (and cap-safe), and expanded the multiplier cycle to ×1, ×2, ×5, ×10, ×100, and MAX.

## [0.3.1] - 2026-12-27

### Changed

- An Acquisition offer now waits until all 12 app slots are filled and every app is on BitSoft '98 or later. Offers are worth at least the round's base Stars.
- A pending offer from before that milestone is withdrawn. Banked Stars stay.
- Request Offer now waits a random 2 to 48 hours, including while away, instead of 30 minutes to 3 hours.

## [0.3.0] - 2026-12-27

### Added

- Cycle counts on each pipeline bar, with cycle caps that ramp up for later apps and BitSoft editions.
- A Daily Usage Reset at local midnight.
- Billing Cycle now adds a reset bonus of 3% of the tank per level on top of a full tank.
- The daily check-in always adds its Tokens, even past the tank.
- Unlockable Key Repeat, Auto-Assign, Auto-Update, Auto-Retarget and Spike Sniper.
- ×1, ×5, ×10 and MAX buying for vertical Hardware upgrades, and hold-to-buy on upgrade buttons.
- Shortcuts from the top numbers: Tokens opens Cash-In, Clicks opens CI Pipeline, Shares opens Hardware, and ★ opens Acquisition.

### Changed

- The menu button is on the top left.
- The Terminal console logs finished stages, ships, updates, bot stops and daily resets.
- Tokens no longer trickle in between daily resets. The reset refills the full tank instead of adding a hidden daily allowance.
- Bots use about a seventh of the Tokens they did, so one Free bot runs about 4 hours on a starting tank.
- Token packs can be bought up to the tank plus the Billing Cycle bonus.
- Retraining a bot costs 50 Tokens.
- Bots stop when the tank runs dry and wait for a small prompt's worth of Tokens.
- Bots leave their CIs only if the offline time ran out, they ran out of Tokens, or the daily reset happened while you were away.
- Stage speed upgrades take 0.2% off a stage's cycles per level.
- Auto Cash-In is a sliding switch on the Portal Token Value ticker.
- Market Demand scrolls by itself, and secret tickers show up a bit more often and stay longer.

## [0.2.0] - 2026-12-27

### Added

- A Token Value ticker on the Portal, with short rate spikes every few minutes.
- An Agent Skill picker for each bot, skill icons, and skill badges in AI Chat.

### Changed

- The pipeline is now an odometer: work fills Write Code, and each full bar steps the next one until Deploy. Fast bars draw solid with a rate.
- Bots run the whole pipeline from the start. Per-stage Automate unlocks are gone, and Clicks spent on them are returned.
- Clicks come in faster and Shares slower, with much higher prices for more CIs, bots and app slots.
- Upgrades tabs are now CI Pipeline, Hardware, AI Bots and Apps, and prices show currency icons.
- The Bots tab is now AI Chat.

### Added

- First version: a CRT title screen, a guided first run, a manual and bot-run eight-stage pipeline, twelve small apps across six genres with BitSoft editions, four Upgrades tabs, a bot chat room, unlockable themes, Acquisition, offline catch-up, and on-device backup.
