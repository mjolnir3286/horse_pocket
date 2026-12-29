export const TUTORIAL: readonly {
  view: 'terminal' | 'upgrades' | 'portal';
  upgradeTab: 'stages' | 'apps';
  target: string;
  text: string;
}[] = [
  { view: 'terminal', upgradeTab: 'stages', target: 'stage-0', text: 'Tap Code to write lines of code. Each stage turns earlier currencies into the next one, from lines of code up to releases.' },
  { view: 'terminal', upgradeTab: 'stages', target: 'tab-upgrades', text: 'Open Upgrades to speed up your stages.' },
  { view: 'upgrades', upgradeTab: 'stages', target: 'buy-stage-0', text: 'Speed up Code with lines of code.' },
  { view: 'upgrades', upgradeTab: 'stages', target: 'tab-portal', text: 'Your apps live in Portal, where you use them to collect Tokens.' },
  { view: 'portal', upgradeTab: 'stages', target: 'slot-empty', text: 'Tap an empty slot to deploy an app.' },
  { view: 'upgrades', upgradeTab: 'apps', target: 'deploy', text: 'Deploy your first app.' },
];
