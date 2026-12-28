/** The guided first run. Each step points at one element (`data-tut`) until it is done. */
import { bucketDone } from './economy.ts';
import { canBuild } from './engine.ts';
import type { GameState } from './types.ts';

export interface TutorialUi {
  tab: string;
  upgradeTab: string;
  selectedBot: number | null;
}

export const TUTORIAL: readonly { target: string; text: string; next?: string }[] = [
  { target: 'plus', text: 'Tap + to build your first app.' },
  { target: 'enter', text: 'Tap ENTER. Each full bar bumps the next one. Keep going until Deploy is full.' },
  { target: '', text: '' },
  { target: 'hud', text: 'Clicks buy CI upgrades, Shares buy Hardware, and Tokens fuel your bots.', next: 'Got it' },
  { target: 'tab-bots', text: 'You subscribed to Byte. Open AI Chat.' },
  { target: 'bot-0', text: 'Tap to select Byte.' },
  { target: 'ci-0', text: 'Now tap CI 1 to put Byte to work.' },
  { target: 'tab-upgrades', text: 'Byte is on the job. Open Upgrades.' },
  { target: 'sub-pipeline', text: 'Open CI Pipeline.' },
  { target: 'buy-code', text: 'Upgrade Write Code to speed up the whole CI.' },
];

/**
 * Once the tutorial is over, the studio has at least 2 App Slots, so the CI can build a second new '88 app
 * instead of being left on the first app's '98 update. Never takes a slot away.
 */
export function grantTutorialSlot(s: GameState): void {
  if (s.tutorial < 0 && s.hw.slots < 1) s.hw.slots = 1;
}

/**
 * Right when the tutorial ends, a CI still pointed at the first app's update moves to a new '88 app
 * if a slot is free. Only runs at that moment, so later choices and loaded saves keep their targets.
 */
export function aimAtNewApp(s: GameState): void {
  if (s.tutorial >= 0 || !canBuild(s, 'new')) return;
  s.cis = s.cis.map((c) => (c.target !== 'new' ? { target: 'new' } : c));
}

/** Moves past every step the player has already done. -1 means finished. */
export function advanceTutorial(s: GameState, ui: TutorialUi): void {
  const done = (step: number): boolean => {
    switch (step) {
      case 0: return ui.tab === 'terminal' || s.apps.length > 0;
      case 1: return s.apps.length > 0 || bucketDone(s, 'new');
      case 2: return s.apps.length > 0;
      case 4: return ui.tab === 'bots' || s.bots[0]?.ci === 0;
      case 5: return ui.selectedBot === 0 || s.bots[0]?.ci === 0;
      case 6: return s.bots[0]?.ci === 0;
      case 7: return ui.tab === 'upgrades' || s.stageLevels[0]! > 0;
      case 8: return ui.upgradeTab === 'pipeline' || s.stageLevels[0]! > 0;
      case 9: return s.stageLevels[0]! > 0;
      default: return false;
    }
  };
  while (s.tutorial >= 0 && done(s.tutorial)) s.tutorial = s.tutorial + 1 >= TUTORIAL.length ? -1 : s.tutorial + 1;
}
