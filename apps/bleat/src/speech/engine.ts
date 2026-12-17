/**
 * The app side of speech-to-text (#154): device checks, the model download, the speech worker, the mic,
 * and keeping the screen awake while work runs. Audio stays in memory and is never saved.
 */
import { hasMediaInput, isPermissionBlocked } from '@hp/shared';
import { IMPORT_MAX_BYTES, IMPORT_MAX_SECONDS, MIN_DEVICE_MEMORY_GB, SAMPLE_RATE } from '../config/speech';
import { loudnessShape } from '../lib/chunker';
import type { FromWorker, ToWorker } from './protocol';

export type VoiceSupport = 'checking' | 'ok' | 'unsupported' | 'no-mic';

/** Whether this device can run the model at all, and has a mic. Nothing is downloaded to find out. */
export async function checkVoiceSupport(): Promise<Exclude<VoiceSupport, 'checking'>> {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const capable =
    typeof WebAssembly === 'object' &&
    typeof Worker === 'function' &&
    typeof indexedDB === 'object' &&
    typeof AudioWorkletNode === 'function' &&
    typeof OfflineAudioContext === 'function' &&
    !!globalThis.crypto?.subtle &&
    !!nav.mediaDevices?.getUserMedia &&
    (nav.deviceMemory === undefined || nav.deviceMemory >= MIN_DEVICE_MEMORY_GB);
  if (!capable) return 'unsupported';
  // null: the browser can't list devices, so getUserMedia answers when Voice is used.
  return (await hasMediaInput('audioinput')) === false ? 'no-mic' : 'ok';
}

/** True when the mic exists but its permission is blocked. */
export const micBlocked = () => isPermissionBlocked('microphone');

/** Keeps the screen on while listening or processing, and takes it back if the page is hidden and shown again. */
export class ScreenAwake {
  private lock: WakeLockSentinel | null = null;
  private wanted = false;
  private readonly onVisible = () => {
    if (this.wanted && document.visibilityState === 'visible') void this.acquire();
  };

  async start() {
    this.wanted = true;
    document.addEventListener('visibilitychange', this.onVisible);
    await this.acquire();
  }

  stop() {
    this.wanted = false;
    document.removeEventListener('visibilitychange', this.onVisible);
    void this.lock?.release().catch(() => undefined);
    this.lock = null;
  }

  private async acquire() {
    try {
      if ('wakeLock' in navigator && !this.lock) {
        this.lock = await navigator.wakeLock.request('screen');
        this.lock.addEventListener('release', () => {
          this.lock = null;
        });
      }
    } catch {
      // Not allowed now (battery saver, hidden page): work carries on.
    }
  }
}

export interface WorkerHandlers {
  onText: (text: string) => void;
  onProgress?: (done: number, total: number) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

/** One speech worker for the app's life. Loading the model takes a few seconds, so it's kept once loaded. */
export class SpeechWorker {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private handlers: WorkerHandlers | null = null;

  load(baseUrl: string): Promise<void> {
    if (!this.ready) {
      // A failed load (a stored file that couldn't be read this time) is tried again inside the app,
      // so the user doesn't have to keep tapping the mic.
      this.ready = this.loadWithRetries(baseUrl);
      this.ready.catch(() => {
        this.ready = null;
      });
    }
    return this.ready;
  }

  private async loadWithRetries(baseUrl: string): Promise<void> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await this.loadOnce(baseUrl);
        return;
      } catch (err) {
        lastError = err;
        this.dispose();
        if (err instanceof Error && err.message.includes('isn’t on this device yet')) break;
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    throw lastError;
  }

  private loadOnce(baseUrl: string): Promise<void> {
    const worker = new Worker(new URL('./speech.worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    const ready = new Promise<void>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<FromWorker>) => {
        const msg = event.data;
        if (msg.type === 'ready') resolve();
        else if (msg.type === 'error' && !this.handlers) reject(new Error(msg.message));
        else this.dispatch(msg);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        const message = event.message || 'Speech-to-text stopped working.';
        if (this.handlers) this.handlers.onError(message);
        else reject(new Error(message));
      };
    });
    this.send({ type: 'init', baseUrl });
    return ready;
  }

  private dispatch(msg: FromWorker) {
    const h = this.handlers;
    if (!h) return;
    if (msg.type === 'text') h.onText(msg.text);
    else if (msg.type === 'progress') h.onProgress?.(msg.done, msg.total);
    else if (msg.type === 'done') {
      this.handlers = null;
      h.onDone();
    } else if (msg.type === 'error') {
      this.handlers = null;
      h.onError(msg.message);
    }
  }

  begin(handlers: WorkerHandlers) {
    this.handlers = handlers;
  }

  send(msg: ToWorker, transfer: Transferable[] = []) {
    this.worker?.postMessage(msg, transfer);
  }

  cancel() {
    this.handlers = null;
    this.send({ type: 'cancel' });
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
    this.handlers = null;
  }
}

/** The live mic: 16 kHz frames to `onAudio` and a 0..1 level to `onLevel`. */
export class MicCapture {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;

  async start(baseUrl: string, onAudio: (samples: Float32Array) => void, onLevel: (level: number) => void) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    const ctx = new AudioContext();
    this.ctx = ctx;
    await ctx.audioWorklet.addModule(`${baseUrl}capture-worklet.js`);
    const source = ctx.createMediaStreamSource(this.stream);
    const node = new AudioWorkletNode(ctx, 'bleat-capture');
    node.port.onmessage = (event: MessageEvent<{ samples: Float32Array; level: number }>) => {
      onAudio(event.data.samples);
      // Speech RMS is roughly 0.01..0.3: spread it over the meter.
      onLevel(Math.min(1, Math.sqrt(event.data.level) * 2.2));
    };
    source.connect(node);
    // Keep the graph running without playing the mic back.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    node.connect(mute).connect(ctx.destination);
    if (ctx.state === 'suspended') await ctx.resume();
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}

export type ImportCheck =
  | { ok: true; samples: Float32Array; seconds: number; shape: number[] }
  | { ok: false; error: string };

/** Decodes a picked recording straight to 16 kHz mono in memory. The file itself is left untouched. */
export async function decodeRecording(file: File): Promise<ImportCheck> {
  if (file.size > IMPORT_MAX_BYTES) return { ok: false, error: `That file is over ${IMPORT_MAX_BYTES / 1_000_000} MB.` };
  let buffer: AudioBuffer;
  try {
    buffer = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(await file.arrayBuffer());
  } catch {
    return { ok: false, error: 'That file couldn’t be read as a recording.' };
  }
  if (buffer.duration > IMPORT_MAX_SECONDS + 0.5) {
    return { ok: false, error: `Recordings can be up to ${IMPORT_MAX_SECONDS / 60} minutes long for now.` };
  }
  const samples = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) samples[i] += data[i] / buffer.numberOfChannels;
  }
  return { ok: true, samples, seconds: buffer.duration, shape: loudnessShape(samples) };
}
