// Real-browser cross-tab checks for Loft (#152). The test drives these from Chrome.
import { openAppDatabase, splitDocStore } from '../../../packages/shared/published/0.29.2/src/core/index.ts';
import * as persist from '../src/lib/persist.ts';
import { sanitizeView } from '../src/lib/views.ts';

const w = window as unknown as { hp: unknown; hpReady: boolean };
w.hp = { openAppDatabase, splitDocStore, persist, sanitizeView };
w.hpReady = true;
