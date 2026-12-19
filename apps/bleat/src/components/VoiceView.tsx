import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { FileAudio, Mic, MicOff, Square, TriangleAlert } from 'lucide-react';
import { ProgressMotion, ProgressRing, megabytes, progressOf } from '@hp/shared';
import { MODEL_PACK, downloadPack, isPackReady, type DownloadProgress } from '../lib/modelPack';
import type { VoiceSource } from '../lib/achievements';
import { MicCapture, ScreenAwake, SpeechWorker, decodeRecording, micBlocked, type VoiceSupport } from '../speech/engine';
import { MIC_BLOCKED_NOTE, VOICE_UNAVAILABLE } from '../config/text';

type Phase =
  | { kind: 'idle' }
  | { kind: 'downloading'; progress: DownloadProgress }
  | { kind: 'loading' }
  | { kind: 'listening' }
  | { kind: 'importing'; done: number; total: number; shape: number[] }
  | { kind: 'finishing' };

interface VoiceViewProps {
  support: VoiceSupport;
  /** The note being filled: its text so far. */
  noteText: string;
  /** Lets the note form's mic start listening. */
  controlRef: Ref<VoiceControl>;
  /** A chunk of text came through: add it to the note and save. */
  onText: (text: string) => void;
  /** Listening or the import ended. */
  onFinished: () => void;
  /** Work started: the note to fill is fixed from now until onFinished. */
  onBegin: (source: VoiceSource) => void;
  onError: (message: string) => void;
}

const worker = new SpeechWorker();
const BASE = import.meta.env.BASE_URL;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * The Voice tab (#154): a large listen button with the mic level, the import button, progress while the
 * model downloads or a recording is read, and the note filling in below. Audio is never saved.
 */
export interface VoiceControl {
  /** Starts listening, downloading the model first if this is the first use. */
  start: () => void;
  /**
   * Ends the current work the way the user would: listening stops and what's recorded is transcribed.
   * Other work (processing, an import) runs to its end. Resolves when nothing is running.
   */
  stop: () => Promise<void>;
}

export function VoiceView({ support, noteText, controlRef, onText, onFinished, onBegin, onError }: VoiceViewProps) {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [modelReady, setModelReady] = useState<boolean | null>(null);
  const [level, setLevel] = useState(0);
  const [blockedNote, setBlockedNote] = useState(false);
  const mic = useRef<MicCapture | null>(null);
  const awake = useRef(new ScreenAwake());
  const fileRef = useRef<HTMLInputElement>(null);
  const atBottom = useRef(true);
  const busy = phase.kind !== 'idle';

  useEffect(() => {
    if (support !== 'ok') return;
    let live = true;
    void isPackReady(MODEL_PACK).then((ready) => live && setModelReady(ready));
    return () => {
      live = false;
    };
  }, [support]);

  // Follow the text as it fills in, unless the user scrolled up; back at the bottom, it follows again.
  useEffect(() => {
    const onScroll = () => {
      atBottom.current = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useLayoutEffect(() => {
    if (busy && atBottom.current) window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [noteText, busy]);

  // Stop everything if the tab is left mid-work (the app unmounts this view).
  useEffect(
    () => () => {
      mic.current?.stop();
      awake.current.stop();
      worker.cancel();
    },
    []
  );

  const finish = () => {
    mic.current?.stop();
    mic.current = null;
    awake.current.stop();
    setLevel(0);
    setPhase({ kind: 'idle' });
    onFinished();
  };

  const fail = (message: string) => {
    mic.current?.stop();
    mic.current = null;
    awake.current.stop();
    worker.cancel();
    setLevel(0);
    setPhase({ kind: 'idle' });
    onError(message);
  };

  /** Downloads the model the first time, then loads it into the worker. */
  const prepare = async (): Promise<boolean> => {
    try {
      if (!(await isPackReady(MODEL_PACK))) {
        setPhase({ kind: 'downloading', progress: { loaded: 0, total: 0 } });
        await downloadPack(BASE, (progress) => setPhase({ kind: 'downloading', progress }));
        setModelReady(true);
      }
      setPhase({ kind: 'loading' });
      await worker.load(BASE);
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      // A browser fetch error here has no useful text; say what the app was doing instead.
      if (!message || /failed to fetch|load failed|networkerror/i.test(message)) fail('Couldn’t load the model.');
      else fail(message);
      return false;
    }
  };

  const startListening = async () => {
    if (busy) return;
    if (await micBlocked()) {
      setBlockedNote(true);
      return;
    }
    setBlockedNote(false);
    await awake.current.start();
    if (!(await prepare())) return;
    onBegin('mic');
    worker.begin({ onText, onDone: finish, onError: fail });
    const capture = new MicCapture();
    mic.current = capture;
    try {
      await capture.start(BASE, (samples) => worker.send({ type: 'audio', samples }, [samples.buffer]), setLevel);
      setPhase({ kind: 'listening' });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setBlockedNote(true);
        worker.cancel();
        mic.current = null;
        awake.current.stop();
        setPhase({ kind: 'idle' });
        onFinished();
      } else fail('The microphone couldn’t start.');
    }
  };

  const stopListening = () => {
    mic.current?.stop();
    mic.current = null;
    setLevel(0);
    setPhase({ kind: 'finishing' });
    worker.send({ type: 'stop' });
  };

  const importFile = async (file: File) => {
    if (busy) return;
    const decoded = await decodeRecording(file);
    if (!decoded.ok) {
      onError(decoded.error);
      return;
    }
    await awake.current.start();
    if (!(await prepare())) return;
    onBegin('import');
    const shape = decoded.shape;
    setPhase({ kind: 'importing', done: 0, total: decoded.seconds, shape });
    worker.begin({
      onText,
      onProgress: (done, total) => setPhase({ kind: 'importing', done, total, shape }),
      onDone: finish,
      onError: fail,
    });
    worker.send({ type: 'file', samples: decoded.samples }, [decoded.samples.buffer]);
  };

  const idleWaiters = useRef<(() => void)[]>([]);
  useEffect(() => {
    if (phase.kind !== 'idle') return;
    const waiters = idleWaiters.current;
    idleWaiters.current = [];
    for (const resolve of waiters) resolve();
  }, [phase.kind]);

  const stopWhenListening = useRef(false);
  const stopWork = (): Promise<void> => {
    const kind = phase.kind;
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
      stopListening();
    } else if (phase.kind === 'idle') stopWhenListening.current = false;
  }, [phase.kind]);

  useImperativeHandle(controlRef, () => ({ start: () => void startListening(), stop: stopWork }));

  if (support !== 'ok') {
    return (
      <section className="view voice-view is-unavailable" aria-labelledby="voice-title">
        <h2 id="voice-title" className="visually-hidden">
          Voice
        </h2>
        <div className="voice-stage" aria-hidden="true">
          <span className="listen-btn">
            <Mic size={56} />
          </span>
        </div>
        <div className="voice-overlay" role="status">
          <MicOff size={22} aria-hidden="true" />
          <p>{support === 'checking' ? '' : VOICE_UNAVAILABLE}</p>
        </div>
      </section>
    );
  }

  const listening = phase.kind === 'listening';
  return (
    <section className="view voice-view" aria-labelledby="voice-title">
      <h2 id="voice-title" className="visually-hidden">
        Voice
      </h2>
      <div className="voice-stage">
        {phase.kind === 'downloading' ? (
          <div className="voice-progress">
            <ProgressRing
              value={progressOf(phase.progress.loaded, phase.progress.total)}
              label="Downloading the speech model"
              size={168}
              icon={<Mic size={56} />}
            />
            <p className="voice-figure" aria-hidden="true">
              {megabytes(phase.progress.loaded)} / {megabytes(phase.progress.total)} MB
            </p>
          </div>
        ) : phase.kind === 'loading' ? (
          <ProgressRing value={null} label="Getting speech-to-text ready" size={168} icon={<Mic size={56} />} />
        ) : phase.kind === 'importing' ? (
          <div className="voice-progress">
            <ProgressMotion motion="pulse" className="shape-motion">
              <span className="loudness" role="progressbar" aria-label="Transcribing the recording" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((progressOf(phase.done, phase.total) ?? 0) * 100)}>
                {phase.shape.map((v, i) => (
                  <span key={i} className={i / phase.shape.length < phase.done / Math.max(phase.total, 0.001) ? 'bar is-done' : 'bar'} style={{ height: `${8 + v * 92}%` }} />
                ))}
              </span>
            </ProgressMotion>
            <p className="voice-figure" aria-hidden="true">
              {clock(phase.done)} / {clock(phase.total)}
            </p>
          </div>
        ) : (
          <button
            type="button"
            className={`listen-btn${listening ? ' is-listening' : ''}`}
            style={{ '--level': String(level) } as CSSProperties}
            aria-label={listening ? 'Stop listening' : 'Start listening'}
            aria-pressed={listening}
            disabled={phase.kind === 'finishing'}
            onClick={() => (listening ? stopListening() : void startListening())}
          >
            <span className="level-glow" aria-hidden="true" />
            {listening ? <Square size={48} aria-hidden="true" /> : <Mic size={56} aria-hidden="true" />}
          </button>
        )}
        {phase.kind === 'finishing' && <ProgressRing value={null} label="Finishing the last words" size={40} className="finishing-ring" />}
      </div>

      {modelReady === false && phase.kind === 'idle' && (
        <p className="muted small voice-hint">Speech-to-text model: {__BLEAT_MODEL_NAME__} {__BLEAT_MODEL_SIZE__}</p>
      )}
      {blockedNote && (
        <p className="voice-warning" role="alert">
          <TriangleAlert size={16} aria-hidden="true" /> {MIC_BLOCKED_NOTE}
        </p>
      )}

      <div className="voice-actions">
        <button type="button" className="secondary-btn" disabled={busy} onClick={() => fileRef.current?.click()}>
          <FileAudio size={16} aria-hidden="true" /> Import recording
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,video/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void importFile(file);
          }}
        />
      </div>

      {(busy || noteText) && (
        <div className="card voice-note" aria-live="off">
          <p className="voice-note-text">{noteText}</p>
        </div>
      )}
    </section>
  );
}
