import { useState, type ReactNode } from 'react';
import { BookOpen, Lightbulb, Minus, Plus, RotateCcw, Stamp } from 'lucide-react';

/** The file's header: kicker, title and a short in-world brief. */
export function DossierHead({ kicker, title, brief }: { kicker: string; title: string; brief: string }) {
  return (
    <header className="dossier-head">
      <span className="dossier-kicker">{kicker}</span>
      <h2 id="puzzle-title" className="dossier-title">
        {title}
      </h2>
      <p className="dossier-brief">{brief}</p>
    </header>
  );
}

/** Free escalating hints, one tap at a time. Give it a new key when the step changes. */
export function Hints({ hints }: { hints: readonly string[] }) {
  const [count, setCount] = useState(0);
  return (
    <div className="hints">
      {hints.slice(0, count).map((h, i) => (
        <p className="hint" key={i}>
          <Lightbulb size={15} aria-hidden="true" /> {h}
        </p>
      ))}
      {count < hints.length && (
        <button type="button" className="ghost-btn hint-btn" onClick={() => setCount(count + 1)}>
          <Lightbulb size={17} aria-hidden="true" /> Hint{count > 0 ? ' ' + (count + 1) + ' of ' + hints.length : ''}
        </button>
      )}
    </div>
  );
}

/** The stamp and buttons once a file is solved. */
export function SolvedCard({ onExplain, onReplay, next, children }: { onExplain: () => void; /** Starts the puzzle over for this visit; saved progress stays. */ onReplay?: () => void; next?: ReactNode; children?: ReactNode }) {
  return (
    <div className="solved-card" role="status">
      <span className="solved-stamp">
        <Stamp size={16} aria-hidden="true" /> Decoded
      </span>
      {children}
      <div className="solved-actions">
        <button type="button" className="secondary-btn" onClick={onExplain}>
          <BookOpen size={17} aria-hidden="true" /> What you just did
        </button>
        {onReplay && (
          <button type="button" className="secondary-btn" onClick={onReplay}>
            <RotateCcw size={17} aria-hidden="true" /> Play again
          </button>
        )}
        {next}
      </div>
    </div>
  );
}

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Shown in the middle instead of the number. */
  display?: ReactNode;
}

/** A labeled number with big minus and plus buttons, like the wheel bank's. */
export function Stepper({ label, value, min, max, onChange, display }: StepperProps) {
  return (
    <div className="count-stepper" role="group" aria-label={label}>
      <span className="bank-label">{label}</span>
      <button type="button" className="step-btn" aria-label={label + ': fewer'} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus size={20} aria-hidden="true" />
      </button>
      <span className="bank-letter" aria-live="polite">
        {display ?? value}
      </span>
      <button type="button" className="step-btn" aria-label={label + ': more'} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

/** "Step 1 of 3" dots for files with more than one step. */
export function StepDots({ step, total, label = 'Step', name }: { step: number; total: number; label?: string; name?: string }) {
  const text = label + ' ' + (step + 1) + ' of ' + total + (name ? ' · ' + name : '');
  return (
    <div className="step-dots" aria-label={text}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={'step-dot' + (i < step ? ' is-done' : i === step ? ' is-current' : '')} aria-hidden="true" />
      ))}
      <span className="small muted">{text}</span>
    </div>
  );
}
