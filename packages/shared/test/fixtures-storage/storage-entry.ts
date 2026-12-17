// Real-browser storage checks (#266, #152). The test drives these from Chrome.
import { fieldEntries, listEntries, openAppDatabase, splitDocStore } from '../../src/core/index.ts';

(window as unknown as { hp: unknown }).hp = { openAppDatabase, splitDocStore, listEntries, fieldEntries };
(window as unknown as { hpReady: boolean }).hpReady = true;
