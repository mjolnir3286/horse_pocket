/**
 * Speech-to-text settings (#154), kept in one place like Shed's scanThresholds. Starting values, to be
 * tuned once Kale tries the MVP on his phone.
 */

/** Whisper and Silero VAD both take 16 kHz mono audio. */
export const SAMPLE_RATE = 16_000;
/** Silero VAD reads 512 samples (32 ms) at a time. */
export const VAD_FRAME = 512;

export const SPEECH = {
  /** A frame counts as speech at or above this Silero probability. */
  speechStart: 0.5,
  /** ...and as a pause below this one. In between keeps the current state. */
  speechEnd: 0.35,
  /** A pause this long (seconds) ends a chunk once it holds at least minChunkSeconds of audio. */
  pauseSeconds: 0.5,
  /** A pause this long always ends a chunk, however short. */
  longPauseSeconds: 1.2,
  /** Chunks shorter than this keep going through short pauses. */
  minChunkSeconds: 3,
  /** A chunk is cut here even mid-speech, with an overlap into the next one. Whisper takes up to 30 s. */
  maxChunkSeconds: 15,
  /** Audio kept before speech starts, so the first word isn't clipped. */
  prePadSeconds: 0.3,
  /** When a chunk is cut mid-speech, the next one repeats this much audio; repeated words are trimmed. */
  overlapSeconds: 1,
  /** Less speech than this in a chunk is ignored (a cough or a click). */
  minSpeechSeconds: 0.25,
} as const;

/**
 * A word whose model confidence (geometric mean of its tokens' probabilities) is below this becomes the
 * `<unclear>` marker instead of a guess. Several unclear words in a row make one marker.
 */
export const UNCLEAR_BELOW = 0.3;
export const UNCLEAR_MARKER = '<unclear>';

/** Imported recordings (Kale, 2026-12-16): 50 MB file cap, and a length cap that starts at 5 minutes. */
export const IMPORT_MAX_BYTES = 50 * 1000 * 1000;
export const IMPORT_MAX_SECONDS = 5 * 60;

/** Devices that report less memory than this (GB, Chrome's navigator.deviceMemory) can't run the model well. */
export const MIN_DEVICE_MEMORY_GB = 2;
