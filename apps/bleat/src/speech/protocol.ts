/** Messages between the app and the speech worker (#154). */

export type ToWorker =
  | { type: 'init'; baseUrl: string }
  /** Live listening: the next audio frames, 16 kHz mono. */
  | { type: 'audio'; samples: Float32Array }
  /** Live listening ended: transcribe what's left, then send done. */
  | { type: 'stop' }
  /** An imported recording, 16 kHz mono. */
  | { type: 'file'; samples: Float32Array }
  /** Stop and drop all queued audio. */
  | { type: 'cancel' };

export type FromWorker =
  | { type: 'ready' }
  /** Text for the note, one chunk at a time, already trimmed of words repeated from the overlap. */
  | { type: 'text'; text: string }
  /** Seconds transcribed out of the total, for an import. */
  | { type: 'progress'; done: number; total: number }
  | { type: 'done' }
  | { type: 'error'; message: string };
