// Real-browser cross-tab checks for Couch (#152). The test drives these from Chrome.
import { openAppDatabase, splitDocStore } from '../../../packages/shared/published/0.29.2/src/core/index.ts';
import * as persist from '../src/services/persist.ts';

const w = window as unknown as { hp: unknown; hpReady: boolean };
w.hp = { openAppDatabase, splitDocStore, persist };
w.hpReady = true;
