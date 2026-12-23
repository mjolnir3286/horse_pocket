// Real-browser cross-tab checks for Shed (#152). The test drives these from Chrome.
import { openAppDatabase, splitDocStore } from '../../../packages/shared/published/0.31.3/src/core/index.ts';
import * as persist from '../src/lib/persist.ts';
import { cleanProfile } from '../src/lib/storage.ts';
import { cleanWater } from '../src/lib/water.ts';
import { cleanJournal } from '../src/lib/journal.ts';

const w = window as unknown as { hp: unknown; hpReady: boolean };
w.hp = { openAppDatabase, splitDocStore, persist, cleanProfile, cleanWater, cleanJournal };
w.hpReady = true;
