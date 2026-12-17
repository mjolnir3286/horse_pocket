/** Bleat's in-app text that more than one screen uses (#154). Kept short; Help covers the rest. */
import { mediaBlockedNote } from '@hp/shared';
import { SITE } from './site';

/** Shown over the Voice tab when the device can't run speech-to-text or has no mic. */
export const VOICE_UNAVAILABLE = 'Voice isn’t available on this device. Typed notes work as usual.';

/** Shown when the mic exists but its permission is blocked: the shared note, as Shed shows for its camera. */
export const MIC_BLOCKED_NOTE = mediaBlockedNote('Microphone', SITE.name);
