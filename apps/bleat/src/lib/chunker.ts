/**
 * Cuts a stream of 16 kHz audio into chunks of a few seconds at pauses, using Silero VAD's per-frame
 * speech probabilities (#154). Pure: the caller runs the model and passes each frame's probability.
 * Audio only stays here until its chunk is handed on; nothing is stored.
 */
import { SAMPLE_RATE, SPEECH, VAD_FRAME } from '../config/speech.ts';

export interface Chunk {
  audio: Float32Array;
  /** True when this chunk starts with audio repeated from the previous one (it was cut mid-speech). */
  overlapped: boolean;
  /** Where the chunk ends, in seconds from the start of the stream (for import progress). */
  endSeconds: number;
}

type Settings = typeof SPEECH;
const frames = (seconds: number) => Math.max(1, Math.round((seconds * SAMPLE_RATE) / VAD_FRAME));

export class Chunker {
  private readonly s: Settings;
  private pre: Float32Array[] = [];
  private current: Float32Array[] = [];
  private speaking = false;
  private speechFrames = 0;
  private pauseFrames = 0;
  private overlapNext = false;
  private seen = 0;

  constructor(settings: Settings = SPEECH) {
    this.s = settings;
  }

  /** Adds one VAD_FRAME of audio with its speech probability. Returns a finished chunk, or null. */
  push(frame: Float32Array, prob: number): Chunk | null {
    this.seen += 1;
    const isSpeech = prob >= this.s.speechStart || (this.speaking && prob >= this.s.speechEnd);
    this.speaking = isSpeech;
    if (this.current.length === 0) {
      if (!isSpeech) {
        this.pre.push(frame);
        if (this.pre.length > frames(this.s.prePadSeconds)) this.pre.shift();
        return null;
      }
      this.current = this.pre;
      this.pre = [];
    }
    this.current.push(frame);
    if (isSpeech) {
      this.speechFrames += 1;
      this.pauseFrames = 0;
    } else this.pauseFrames += 1;

    const length = this.current.length;
    if (this.pauseFrames >= frames(this.s.longPauseSeconds)) return this.cut(false);
    if (this.pauseFrames >= frames(this.s.pauseSeconds) && length >= frames(this.s.minChunkSeconds)) return this.cut(false);
    if (length >= frames(this.s.maxChunkSeconds)) return this.cut(true);
    return null;
  }

  /** Ends the stream: returns what's left if it holds enough speech. */
  flush(): Chunk | null {
    return this.current.length ? this.cut(false) : null;
  }

  private cut(midSpeech: boolean): Chunk | null {
    const parts = this.current;
    const enough = this.speechFrames >= frames(this.s.minSpeechSeconds);
    const overlapped = this.overlapNext;
    this.current = [];
    this.speechFrames = 0;
    this.pauseFrames = 0;
    this.overlapNext = midSpeech;
    if (midSpeech) {
      // Start the next chunk with the end of this one, so a word cut in half is heard whole.
      this.current = parts.slice(-frames(this.s.overlapSeconds));
    }
    this.pre = [];
    if (!enough) return null;
    const audio = new Float32Array(parts.length * VAD_FRAME);
    parts.forEach((p, i) => audio.set(p, i * VAD_FRAME));
    return { audio, overlapped, endSeconds: (this.seen * VAD_FRAME) / SAMPLE_RATE };
  }
}

/** Loudness shape of a recording: RMS of each of `bins` equal sections, scaled so the loudest is 1. */
export function loudnessShape(samples: Float32Array, bins = 96): number[] {
  const out: number[] = [];
  const size = Math.max(1, Math.floor(samples.length / bins));
  for (let b = 0; b < bins; b++) {
    let sum = 0;
    const start = b * size;
    const end = Math.min(samples.length, start + size);
    for (let i = start; i < end; i++) sum += samples[i] * samples[i];
    out.push(end > start ? Math.sqrt(sum / (end - start)) : 0);
  }
  const max = Math.max(...out, 1e-6);
  return out.map((v) => v / max);
}
