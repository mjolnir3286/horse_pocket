import { useEffect, useRef, useState } from 'react';
import { MODEL_PACK, downloadPack, isPackReady, type DownloadProgress } from '../lib/modelPack';
import type { VoiceSource } from '../lib/achievements';
import { MicCapture, ScreenAwake, SpeechWorker, decodeRecording, micBlocked } from './engine';

export type ListenPhase =
  | { kind: 'idle' }
  | { kind: 'downloading'; progress: DownloadProgress }
  | { kind: 'loading' }
  | { kind: 'listening' }
  | { kind: 'importing'; done: number; total: number; shape: number[] }
  | { kind: 'finishing' };

/** One speech worker for the app's life, shared by the Voice tab and the note form (#329). */
export const speechWorker = new SpeechWorker();
const BASE = import.meta.env.BASE_URL;

/**
 * Which user of the worker is busy, if any. The Voice tab keeps listening while the Notes tab is shown, so the
 * note form's mic waits until that work ends instead of taking the worker over.
 */
let owner: symbol | null = null;

interface LiveListeningOptions {
  /** A chunk of text came through. */
  onText: (text: string) => void;
  /** Listening or the import ended. */
  onFinished: () => void;
  /** Work started: called before the first text can arrive. */
  onBegin?: (source: VoiceSource) => void;
  onError: (message: string) => void;
}

/**
 * Live listening (#154, shared by the Voice tab and the note form, #329): the model download and load, the mic,
 * the screen wake lock, the download/loading/listening/finishing phases, the mic level, and errors. Also runs
 * recording imports for the Voice tab. Audio is never saved.
 */
export function useLiveListening({ onText, onFinished, onBegin, onError }: LiveListeningOptions) {
  const [phase, setPhaseState] = useState<ListenPhase>({ kind: 'idle' });
  const [level, setLevel] = useState(0);
  const [blockedNote, setBlockedNote] = useState(false);
  const phaseRef = useRef<ListenPhase>({ kind: 'idle' });
  const mic = useRef<MicCapture | null>(null);
  const awake = useRef(new ScreenAwake());
  const [me] = useState(() => Symbol('live-listening'));
  const handlers = useRef({ onText, onFinished, onBegin, onError });
  useEffect(() => {
    handlers.current = { onText, onFinished, onBegin, onError };
  });
  const mounted = useRef(true);
  /** Counts starts, so a start that was given up while getting ready doesn't go on to listen. */
  const run = useRef(0);
  const download = useRef<AbortController | null>(null);

  const setPhase = (next: ListenPhase) => {
    phaseRef.current = next;
    if (mounted.current) setPhaseState(next);
  };

  const release = () => {
    if (owner === me) owner = null;
  };

  const releaseMic = () => {
    mic.current?.stop();
    mic.current = null;
  };

  const finish = () => {
    releaseMic();
    awake.current.stop();
    release();
    setLevel(0);
    setPhase({ kind: 'idle' });
    handlers.current.onFinished();
  };

  const fail = (message: string) => {
    releaseMic();
    awake.current.stop();
    speechWorker.cancel();
    release();
    setLevel(0);
    setPhase({ kind: 'idle' });
    handlers.current.onError(message);
  };

  /** Gives up the current work without finishing it: the mic stops, and nothing more is transcribed. */
  const abandon = () => {
    run.current++;
    download.current?.abort();
    download.current = null;
    releaseMic();
    awake.current.stop();
    speechWorker.cancel();
    release();
    stopWhenListening.current = false;
    setLevel(0);
    setPhase({ kind: 'idle' });
  };

  // Stop everything if this view goes away mid-work.
  useEffect(() => {
    mounted.current = true;
    const awakeNow = awake.current;
    const micNow = mic;
    const runNow = run;
    return () => {
      mounted.current = false;
      if (owner !== me) return;
      runNow.current++;
      download.current?.abort();
      micNow.current?.stop();
      awakeNow.stop();
      speechWorker.cancel();
      owner = null;
    };
  }, [me]);

  /** Downloads the model the first time, then loads it into the worker. */
  const prepare = async (id: number): Promise<boolean> => {
    try {
      if (!(await isPackReady(MODEL_PACK))) {
        const controller = new AbortController();
        download.current = controller;
        setPhase({ kind: 'downloading', progress: { loaded: 0, total: 0 } });
        await downloadPack(
          BASE,
          (progress) => {
            if (run.current === id) setPhase({ kind: 'downloading', progress });
          },
          controller.signal
        );
        download.current = null;
      }
      if (run.current !== id) return false;
      setPhase({ kind: 'loading' });
      await speechWorker.load(BASE);
      return run.current === id;
    } catch (err) {
      if (run.current !== id) return false;
      const message = err instanceof Error ? err.message : '';
      // A browser fetch error here has no useful text; say what the app was doing instead.
      if (!message || /failed to fetch|load failed|networkerror/i.test(message)) fail('Couldn’t load the model.');
      else fail(message);
      return false;
    }
  };

  const startListening = async () => {
    if (phaseRef.current.kind !== 'idle') return;
    if (owner !== null && owner !== me) return;
    // Claim the worker and show "getting ready" before the first await, so a second tap, or closing the form
    // while the mic permission is checked, is handled.
    owner = me;
    const id = ++run.current;
    setPhase({ kind: 'loading' });
    if (await micBlocked()) {
      if (run.current !== id) return;
      release();
      setPhase({ kind: 'idle' });
      setBlockedNote(true);
      return;
    }
    if (run.current !== id) return;
    setBlockedNote(false);
    await awake.current.start();
    if (run.current !== id) return;
    if (!(await prepare(id))) return;
    handlers.current.onBegin?.('mic');
    speechWorker.begin({ onText: (text) => handlers.current.onText(text), onDone: finish, onError: fail });
    const capture = new MicCapture();
    mic.current = capture;
    try {
      await capture.start(BASE, (samples) => speechWorker.send({ type: 'audio', samples }, [samples.buffer]), (l) => mounted.current && setLevel(l));
      if (run.current !== id) {
        capture.stop();
        return;
      }
      setPhase({ kind: 'listening' });
    } catch (err) {
      if (run.current !== id) {
        capture.stop();
        return;
      }
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setBlockedNote(true);
        speechWorker.cancel();
        mic.current = null;
        awake.current.stop();
        release();
        setPhase({ kind: 'idle' });
        handlers.current.onFinished();
      } else fail('The microphone couldn’t start.');
    }
  };

  const stopListening = () => {
    releaseMic();
    setLevel(0);
    setPhase({ kind: 'finishing' });
    speechWorker.send({ type: 'stop' });
  };

  const importFile = async (file: File) => {
    if (phaseRef.current.kind !== 'idle') return;
    if (owner !== null && owner !== me) return;
    const decoded = await decodeRecording(file);
    if (!decoded.ok) {
      handlers.current.onError(decoded.error);
      return;
    }
    if (phaseRef.current.kind !== 'idle' || (owner !== null && owner !== me)) return;
    owner = me;
    const id = ++run.current;
    await awake.current.start();
    if (run.current !== id) return;
    if (!(await prepare(id))) return;
    handlers.current.onBegin?.('import');
    const shape = decoded.shape;
    setPhase({ kind: 'importing', done: 0, total: decoded.seconds, shape });
    speechWorker.begin({
      onText: (text) => handlers.current.onText(text),
      onProgress: (done, total) => setPhase({ kind: 'importing', done, total, shape }),
      onDone: finish,
      onError: fail,
    });
    speechWorker.send({ type: 'file', samples: decoded.samples }, [decoded.samples.buffer]);
  };

  const idleWaiters = useRef<(() => void)[]>([]);
  useEffect(() => {
    if (phase.kind !== 'idle') return;
    const waiters = idleWaiters.current;
    idleWaiters.current = [];
    for (const resolve of waiters) resolve();
  }, [phase.kind]);

  const stopWhenListening = useRef(false);
  const stopListeningRef = useRef(stopListening);
  useEffect(() => {
    stopListeningRef.current = stopListening;
  });
  /**
   * Ends the current work the way the user would: listening stops and what's recorded is transcribed.
   * Other work (processing, an import) runs to its end. Resolves when nothing is running.
   */
  const stopWork = (): Promise<void> => {
    const kind = phaseRef.current.kind;
    if (kind === 'idle') return Promise.resolve();
    const done = new Promise<void>((resolve) => idleWaiters.current.push(resolve));
    if (kind === 'listening') stopListening();
    // Still getting ready: stop as soon as listening starts.
    else if (kind === 'downloading' || kind === 'loading') stopWhenListening.current = true;
    return done;
  };
  useEffect(() => {
    if (phase.kind === 'listening' && stopWhenListening.current) {
      stopWhenListening.current = false;
      stopListeningRef.current();
    } else if (phase.kind === 'idle') stopWhenListening.current = false;
  }, [phase.kind]);

  /**
   * For closing the note form (#329). Listening stops and the last words are transcribed first, so Save keeps
   * them. A start still getting ready is given up. Resolves when nothing is running.
   */
  const stopForClose = (): Promise<void> => {
    const kind = phaseRef.current.kind;
    if (kind === 'downloading' || kind === 'loading') {
      abandon();
      return Promise.resolve();
    }
    return stopWork();
  };

  /** For Cancel in the note form (#329): stops at once and drops anything not yet transcribed. */
  const cancelWork = () => {
    if (phaseRef.current.kind === 'idle' && owner !== me) return;
    abandon();
  };

  return {
    phase,
    level,
    blockedNote,
    busy: phase.kind !== 'idle',
    startListening,
    stopListening,
    stopWork,
    stopForClose,
    cancelWork,
    importFile,
  };
}
