import type { GameState } from './types.ts';

export interface TutorialUi {
  tab: string;
  upgradeTab: string;
}

export const TUTORIAL: readonly { target: string; text: string }[] = [
  { target: 'stage-0', text: 'Tap Write Code to write some lines of code.' },
  { target: 'stage-1', text: 'Tap Commit to turn lines of code into commits.' },
  { target: 'buy-stage-0', text: 'Open Upgrades and speed up Write Code.' },
  { target: 'deploy', text: 'Deploy your first app in Upgrades → Apps.' },
  { target: 'tab-portal', text: 'Open Portal and tap your app to collect its Tokens.' },
];

/** Moves past every step the player has already done. -1 means finished. */
export function advanceTutorial(s: GameState, ui: TutorialUi, collected = false): void {
  const done = (step: number): boolean => {
    switch (step) {
      case 0: return s.cur[0]! > 0 || s.stages[0]!.running || s.speed[0]! > 0 || s.apps.length > 0;
      case 1: return s.cur[1]! > 0 || s.stages[1]!.running || s.apps.length > 0;
      case 2: return s.speed.some((l) => l > 0) || s.apps.length > 0;
      case 3: return s.apps.length > 0 || s.lifetime.deploys > 0;
      case 4: return collected;
      default: return false;
    }
  };
  void ui;
  while (s.tutorial >= 0 && s.tutorial < TUTORIAL.length && done(s.tutorial)) {
    s.tutorial = s.tutorial + 1 >= TUTORIAL.length ? -1 : s.tutorial + 1;
  }
}
