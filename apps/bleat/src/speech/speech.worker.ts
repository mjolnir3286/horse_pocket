/**
 * The speech worker (#154): Silero VAD cuts audio into chunks at pauses, and Whisper tiny.en (Transformers.js
 * on ONNX Runtime's WebAssembly backend) turns each chunk into text. Everything runs on the device. The model
 * files come from IndexedDB (modelPack.ts), never from the network. Audio is only held in memory, and each
 * chunk is dropped once its text is sent.
 */
import {
  AutoProcessor,
  AutoTokenizer,
  LogitsProcessor,
  LogitsProcessorList,
  WhisperForConditionalGeneration,
  env,
  type PreTrainedTokenizer,
  type Processor,
  type Tensor,
} from '@huggingface/transformers';
import * as ort from 'onnxruntime-web/wasm';
import { Chunker, type Chunk } from '../lib/chunker';
import { readPackBytes } from '../lib/modelPack';
import { appendText, toWords, trimRepeat, wordsToText, type TokenPiece } from '../lib/transcript';
import { SAMPLE_RATE, VAD_FRAME } from '../config/speech';
import type { FromWorker, ToWorker } from './protocol';

const post = (message: FromWorker) => self.postMessage(message);
const LOCAL = 'https://bleat.local/';
const WHISPER = 'whisper';

let model: WhisperForConditionalGeneration | null = null;
let processor: Processor | null = null;
let tokenizer: PreTrainedTokenizer | null = null;
let vad: ort.InferenceSession | null = null;

/** The stored file for a Transformers.js request (`https://bleat.local/whisper/config.json`), or undefined. */
async function fromStore(input: string | URL): Promise<Response | undefined> {
  const url = String(input);
  if (!url.startsWith(LOCAL)) return undefined;
  // Bytes copied into memory, not the stored Blob: Transformers.js reads this Response later, and a stored
  // Blob read at that point can fail with "Failed to fetch".
  const bytes = await readPackBytes(url.slice(LOCAL.length));
  return bytes ? new Response(bytes, { headers: { 'content-length': String(bytes.byteLength) } }) : undefined;
}

/** Transformers.js reads model files through this cache, from IndexedDB. Nothing is fetched or written. */
const packCache = {
  match: (request: string) => fromStore(request),
  put: async () => undefined,
};

/** Any other fetch Transformers.js tries gets the stored file or a 404: it never touches the network. */
async function localFetch(input: string | URL): Promise<Response> {
  return (await fromStore(input)) ?? new Response(null, { status: 404 });
}

async function init(): Promise<void> {
  if (model) return;
  const wasmBinary = await readPackBytes('ort/ort-wasm-simd-threaded.wasm');
  if (!wasmBinary) throw new Error('The speech model isn’t on this device yet.');
  // One thread: the site isn't cross-origin isolated. The binary comes from IndexedDB, not a CDN.
  for (const target of [env.backends.onnx, ort.env]) {
    if (!target.wasm) continue;
    target.wasm.wasmBinary = wasmBinary;
    // Transformers.js points this at a CDN copy on import. Clear it, so ONNX Runtime uses its bundled loader.
    target.wasm.wasmPaths = undefined;
    target.wasm.numThreads = 1;
    target.wasm.proxy = false;
  }
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = LOCAL;
  env.useBrowserCache = false;
  env.useCustomCache = true;
  env.customCache = packCache;
  env.useWasmCache = false;
  env.fetch = localFetch;

  // One at a time, so the phone holds fewer copies of the weights at once.
  const loaded = await WhisperForConditionalGeneration.from_pretrained(WHISPER, { dtype: 'q8', device: 'wasm' });
  const proc = await AutoProcessor.from_pretrained(WHISPER);
  const tok = await AutoTokenizer.from_pretrained(WHISPER);
  const vadBytes = await readPackBytes('silero/onnx/model.onnx');
  if (!vadBytes) throw new Error('The speech model isn’t on this device yet.');
  vad = await ort.InferenceSession.create(new Uint8Array(vadBytes), { executionProviders: ['wasm'] });
  model = loaded as WhisperForConditionalGeneration;
  processor = proc;
  tokenizer = tok;
}

/**
 * ONNX Runtime's single-threaded WebAssembly backend runs one model at a time: a VAD frame run while Whisper
 * is mid-chunk fails. Every model run goes through this queue.
 */
let ortTurn: Promise<unknown> = Promise.resolve();
function withOrt<T>(run: () => Promise<T>): Promise<T> {
  const next = ortTurn.then(run, run);
  ortTurn = next.catch(() => undefined);
  return next;
}

// ---- Silero VAD (v5): 512 new samples plus 64 samples of context, and a recurrent state. ----

const CONTEXT = 64;
let vadState: ort.Tensor = new ort.Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
let vadContext = new Float32Array(CONTEXT);
const sr = new ort.Tensor('int64', BigInt64Array.from([BigInt(SAMPLE_RATE)]), []);

function resetVad() {
  vadState = new ort.Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
  vadContext = new Float32Array(CONTEXT);
}

async function speechProb(frame: Float32Array): Promise<number> {
  if (!vad) return 0;
  const input = new Float32Array(CONTEXT + VAD_FRAME);
  input.set(vadContext);
  input.set(frame, CONTEXT);
  vadContext = frame.slice(VAD_FRAME - CONTEXT);
  const session = vad;
  const out = await withOrt(() => session.run({ input: new ort.Tensor('float32', input, [1, input.length]), state: vadState, sr }));
  vadState = out.stateN as ort.Tensor;
  return (out.output.data as Float32Array)[0];
}

// ---- Whisper with per-token confidence ----

/**
 * Records the probability of each token Whisper picks. At each step it keeps the step's logits; at the next
 * step the token just picked is known (the last input id), so its softmax probability can be worked out.
 */
class ConfidenceRecorder extends LogitsProcessor {
  picks: { id: number; prob: number }[] = [];
  private last: Float32Array | null = null;
  private first = true;
  private lastFirst = true;
  /**
   * Tokens Whisper never picks here (suppressed tokens, and timestamps since Bleat doesn't ask for them) are left
   * out of the probabilities, as Whisper's own logits processors leave them out after this one runs.
   */
  constructor(
    private readonly excluded: ReadonlySet<number>,
    private readonly excludedAtStart: ReadonlySet<number>,
    private readonly firstTimestamp: number
  ) {
    super();
  }

  private allowed(i: number, atStart: boolean): boolean {
    return i < this.firstTimestamp && !this.excluded.has(i) && !(atStart && this.excludedAtStart.has(i));
  }

  _call(inputIds: bigint[][], logits: Tensor): Tensor {
    const ids = inputIds[0];
    if (this.last && ids.length) {
      const id = Number(ids[ids.length - 1]);
      const row = this.last;
      const atStart = this.lastFirst;
      let max = -Infinity;
      for (let i = 0; i < row.length; i++) if (this.allowed(i, atStart) && row[i] > max) max = row[i];
      let sum = 0;
      for (let i = 0; i < row.length; i++) if (this.allowed(i, atStart)) sum += Math.exp(row[i] - max);
      this.picks.push({ id, prob: sum > 0 ? Math.exp(row[id] - max) / sum : 0 });
    }
    const vocab = logits.dims[logits.dims.length - 1];
    this.last = (logits.data as Float32Array).slice(0, vocab);
    this.lastFirst = this.first;
    this.first = false;
    return logits;
  }
}

async function transcribe(audio: Float32Array): Promise<string> {
  if (!model || !processor || !tokenizer) throw new Error('not ready');
  const { input_features } = await processor(audio);
  const config = model.generation_config as unknown as { suppress_tokens?: number[]; begin_suppress_tokens?: number[]; no_timestamps_token_id?: number } | null;
  const recorder = new ConfidenceRecorder(
    new Set(config?.suppress_tokens ?? []),
    new Set(config?.begin_suppress_tokens ?? []),
    (config?.no_timestamps_token_id ?? Number.MAX_SAFE_INTEGER - 1) + 1
  );
  const processors = new LogitsProcessorList();
  processors.push(recorder);
  const whisper = model;
  await withOrt(() => whisper.generate({ inputs: input_features, logits_processor: processors, max_new_tokens: 200 } as never));
  const special = new Set<number>((tokenizer.all_special_ids ?? []).map(Number));
  const pieces: TokenPiece[] = recorder.picks
    .filter((p) => !special.has(p.id))
    .map((p) => ({ text: tokenizer!.decode([p.id], { skip_special_tokens: true }), prob: p.prob }));
  return wordsToText(toWords(pieces));
}

// ---- Queue: chunks are transcribed one at a time, in order ----

let chunker = new Chunker();
let queue: Promise<void> = Promise.resolve();
let generation = 0;
let lastText = '';

function enqueue(chunk: Chunk, onDone?: (chunk: Chunk) => void) {
  const gen = generation;
  queue = queue.then(async () => {
    if (gen !== generation) return;
    let text = await transcribe(chunk.audio);
    if (gen !== generation) return;
    if (chunk.overlapped) text = trimRepeat(lastText, text);
    if (text) {
      lastText = appendText(lastText, text).slice(-400);
      post({ type: 'text', text });
    }
    onDone?.(chunk);
  });
  queue = queue.catch((err: unknown) => {
    if (gen === generation) post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  });
}

let pending = new Float32Array(0);

async function feed(samples: Float32Array, onChunk?: (chunk: Chunk) => void) {
  const all = new Float32Array(pending.length + samples.length);
  all.set(pending);
  all.set(samples, pending.length);
  let at = 0;
  for (; at + VAD_FRAME <= all.length; at += VAD_FRAME) {
    const frame = all.slice(at, at + VAD_FRAME);
    const chunk = chunker.push(frame, await speechProb(frame));
    if (chunk) enqueue(chunk, onChunk);
  }
  pending = all.slice(at);
}

function startStream() {
  generation += 1;
  chunker = new Chunker();
  pending = new Float32Array(0);
  lastText = '';
  resetVad();
}

let feeding: Promise<void> = Promise.resolve();

/** A processing error stops the work and is shown as an error. */
function fail(err: unknown) {
  const gen = generation;
  startStream();
  if (gen) post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
  const msg = event.data;
  if (msg.type === 'init') {
    init().then(
      () => {
        startStream();
        post({ type: 'ready' });
      },
      (err: unknown) => post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
    );
  } else if (msg.type === 'audio') {
    feeding = feeding.then(() => feed(msg.samples)).catch(fail);
  } else if (msg.type === 'stop') {
    const gen = generation;
    feeding = feeding.then(() => {
      const rest = chunker.flush();
      if (rest) enqueue(rest);
      queue = queue.then(() => {
        if (gen === generation) post({ type: 'done' });
        startStream();
      });
    });
  } else if (msg.type === 'file') {
    startStream();
    const gen = generation;
    const total = msg.samples.length / SAMPLE_RATE;
    post({ type: 'progress', done: 0, total });
    const report = (chunk: Chunk) => post({ type: 'progress', done: Math.min(total, chunk.endSeconds), total });
    feeding = feeding.then(async () => {
      // Feed in slices so a cancel can stop it between them.
      for (let at = 0; at < msg.samples.length && gen === generation; at += SAMPLE_RATE * 5) {
        await feed(msg.samples.subarray(at, at + SAMPLE_RATE * 5), report);
      }
      if (gen !== generation) return;
      const rest = chunker.flush();
      if (rest) enqueue(rest, report);
      queue = queue.then(() => {
        if (gen !== generation) return;
        post({ type: 'progress', done: total, total });
        post({ type: 'done' });
        startStream();
      });
    }).catch(fail);
  } else if (msg.type === 'cancel') {
    startStream();
  }
};
