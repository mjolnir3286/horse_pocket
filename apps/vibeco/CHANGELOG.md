# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.3.3] - 2026-12-27

### Changed

- Terminal pipeline stage rows no longer show cycle counts like 0/3; the bars alone show progress.
- Holding ENTER with Key Repeat now repeats 4 times a second, and each repeat does one Free bot beat of work, so holding keeps pace with a bot. Single taps keep their full value. All bot tiers work 1.5 times as fast.
- Bot wording now uses AI-subscription terms: "Bot Seats" is "Bot Licenses", "Hire a rookie" is "Subscribe to a rookie", the "New Hire" achievement is "New Subscriber", and other "hire" text says "subscribe".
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
