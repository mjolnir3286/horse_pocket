import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { FileAudio, Mic, MicOff, Square, TriangleAlert } from 'lucide-react';
import { ProgressMotion, ProgressRing, megabytes, progressOf } from '@hp/shared';
import { MODEL_PACK, isPackReady } from '../lib/modelPack';
import type { VoiceSource } from '../lib/achievements';
import { type VoiceSupport } from '../speech/engine';
import { useLiveListening } from '../speech/useLiveListening';
import { MIC_BLOCKED_NOTE, VOICE_UNAVAILABLE } from '../config/text';

interface VoiceViewProps {
  support: VoiceSupport;
  /** The note being filled: its text so far. */
  noteText: string;
  /** Lets the app stop listening, such as when leaving the Voice tab. */
  controlRef: Ref<VoiceControl>;
  /** A chunk of text came through: add it to the note and save. */
  onText: (text: string) => void;
  /** Listening or the import ended. */
  onFinished: () => void;
  /** Work started: the note to fill is fixed from now until onFinished. */
  onBegin: (source: VoiceSource) => void;
  onError: (message: string) => void;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * The Voice tab (#154): a large listen button with the mic level, the import button, progress while the
 * model downloads or a recording is read, and the note filling in below. Audio is never saved.
 */
export interface VoiceControl {
  /**
   * Ends the current work the way the user would: listening stops and what's recorded is transcribed.
   * Other work (processing, an import) runs to its end. Resolves when nothing is running.
   */
  stop: () => Promise<void>;
}

export function VoiceView({ support, noteText, controlRef, onText, onFinished, onBegin, onError }: VoiceViewProps) {
  const [modelReady, setModelReady] = useState<boolean | null>(null);
  const { phase, level, blockedNote, busy, startListening, stopListening, stopWork, importFile } = useLiveListening({
    onText,
    onFinished,
    onBegin,
    onError,
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const atBottom = useRef(true);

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

  useImperativeHandle(controlRef, () => ({ stop: stopWork }));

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
